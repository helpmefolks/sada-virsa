"use server";

// Events, photos and stories
import { and, eq, inArray, isNull, notInArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { event, media, mediaPerson, person, source, story, storyPerson } from "@/db/schema";
import { requireRights, type Rights } from "@/lib/access";
import { attempt, Refused } from "@/lib/attempt";
import { readDate } from "@/lib/dates";
import { dropPhoto, storePhoto } from "@/lib/files";
import { savePlace, saving, text, together, type Tx } from "@/lib/save";
import { onlyPortrait } from "@/lib/world";

export type About = { kind: "person" | "marriage" | "family"; id: string };

const refresh = () => revalidatePath("/", "layout");
const gone = () => ({ deletedAt: new Date() });

// Checks that something may be added here, and finds the family that will look after it: one this user can edit
function homeFor({ graph, world, editFamily, editPerson, editMarriage }: Rights, about: About) {
  if (about.kind === "family") {
    if (!editFamily(about.id)) throw new Refused("You can’t edit this family.");
    return about.id;
  }
  const marriage = about.kind === "marriage" ? world.marriages.find((m) => m.id === about.id) : undefined;
  if (marriage ? !editMarriage(marriage.id) : !editPerson(about.id)) throw new Refused(marriage ? "You can’t edit this marriage." : "You can’t edit this person.");
  const people = marriage ? [marriage.a, marriage.b] : [about.id];
  const near = people.flatMap((id) => [...graph.partners(id), ...graph.children(id).map((c) => c.id)]);
  const homes = [...people, ...near].flatMap((id) => graph.person(id)?.homeFamilyId ?? []);
  const home = homes.find(editFamily) ?? graph.familyOf(people[0]);
  if (!home) throw new Refused("That person isn’t in a tree.");
  return home;
}

const chosen = ({ seen }: Rights, form: FormData, name: string) => [...new Set(form.getAll(name).map(String))].filter((id) => seen.person(id));
// Those already on a photo or story whom this user can't see. The form doesn't show them, so they stay.
const unseen = ({ seen }: Rights, tagged: { people: string[] } | undefined) => tagged?.people.filter((id) => !seen.person(id)) ?? [];

/* ---------- Events ---------- */

async function eventValues(tx: Tx, rights: Rights, form: FormData) {
  const title = text(form, "title");
  if (!title) throw new Refused("Say what happened.");
  const date = readDate(form, "date");
  const until = text(form, "until");
  if (until && !/^\d{4}$/.test(until)) throw new Refused("“Until” should be a year, such as 1970.");
  if (until && !date) throw new Refused("Add when it started too.");
  if (until && until < date!.date.slice(0, 4)) throw new Refused("It can’t end before it started.");
  if (until && Number(until) > new Date().getFullYear()) throw new Refused("That date is in the future.");
  return {
    title,
    description: text(form, "text") || null,
    startDate: date?.date ?? null,
    datePrecision: date?.precision ?? ("exact" as const),
    endDate: until ? `${until}-01-01` : null,
    placeId: await savePlace(tx, rights, form, "place"),
  };
}

export async function addEvent(about: About, form: FormData) {
  return attempt(async () => {
    const rights = await requireRights();
    homeFor(rights, about);
    if (about.kind === "marriage") throw new Refused("Add this to one of the two people.");
    const owner = about.kind === "family" ? { familyId: about.id } : { personId: about.id };
    const [made] = await saving(rights.user.id, async (tx) => tx.insert(event).values({ ...owner, type: "other", ...(await eventValues(tx, rights, form)), createdBy: rights.user.id }).returning({ id: event.id }));
    refresh();
    return made.id;
  });
}

function theirEvent(rights: Rights, id: string) {
  const found = rights.world.events.find((e) => e.id === id);
  if (!found || !(found.personId ? rights.editPerson(found.personId) : rights.editFamily(found.familyId!))) throw new Refused("You can’t change this.");
  return found;
}

export async function updateEvent(id: string, form: FormData) {
  return attempt(async () => {
    const rights = await requireRights();
    const old = theirEvent(rights, id);
    const same = <C extends typeof media.date | typeof media.placeId>(column: C, value: string | null) => (value ? eq(column, value) : isNull(column));
    await saving(rights.user.id, async (tx) => {
      const values = await eventValues(tx, rights, form);
      await together([
        tx.update(event).set(values).where(eq(event.id, id)),
        // Its photos follow, unless they were given a date or place of their own
        tx.update(media)
          .set({ date: values.startDate, datePrecision: values.startDate ? values.datePrecision : null, placeId: values.placeId })
          .where(and(eq(media.eventId, id), same(media.date, old.date?.date ?? null), same(media.placeId, old.place?.id ?? null))),
      ]);
    });
    refresh();
  });
}

export async function deleteEvent(id: string) {
  return attempt(async () => {
    const rights = await requireRights();
    theirEvent(rights, id);
    // Its photos stay in the album
    await saving(rights.user.id, (tx) => together([
      tx.update(event).set(gone()).where(eq(event.id, id)),
      tx.update(media).set({ eventId: null }).where(eq(media.eventId, id)),
    ]));
    refresh();
  });
}

/* ---------- Photos ---------- */

// The event a photo shows: null for none, and undefined if the form doesn't say
function eventIn(rights: Rights, form: FormData, now?: string | null) {
  if (!form.has("event")) return undefined;
  const id = text(form, "event");
  if (!id) return now && !rights.view.events.some((e) => e.id === now) ? undefined : null; // one they can’t see is kept
  return id === now ? rights.world.events.find((e) => e.id === id) : theirEvent(rights, id);
}

async function savePhotoDetails(tx: Tx, rights: Rights, id: string, form: FormData) {
  const before = rights.world.photos.find((p) => p.id === id);
  const its = eventIn(rights, form, before?.eventId);
  // Added together with an event, it was taken then and there
  const plain = its && !form.has("date-year");
  const date = plain ? its.date : readDate(form, "date");
  const placeId = plain ? (its.place?.id ?? null) : await savePlace(tx, rights, form, "place");
  const people = [...chosen(rights, form, "people"), ...unseen(rights, before)];

  // Someone's profile photo changes only if this user may edit that person
  const faces = chosen(rights, form, "profile").filter((p) => people.includes(p) && rights.editPerson(p));
  const cleared = rights.world.people.filter((p) => p.photoId === id && !faces.includes(p.id) && rights.editPerson(p.id)).map((p) => p.id);
  await together([
    tx.update(media).set({ caption: text(form, "caption") || null, date: date?.date ?? null, datePrecision: date?.precision ?? null, placeId, eventId: its === undefined ? undefined : (its?.id ?? null) }).where(eq(media.id, id)),
    tx.delete(mediaPerson).where(and(eq(mediaPerson.mediaId, id), notInArray(mediaPerson.personId, people))),
    ...(people.length ? [tx.insert(mediaPerson).values(people.map((personId) => ({ mediaId: id, personId }))).onConflictDoNothing()] : []),
    ...(faces.length ? [tx.update(person).set({ profilePhotoId: id }).where(inArray(person.id, faces))] : []),
    ...(cleared.length ? [tx.update(person).set({ profilePhotoId: null }).where(and(inArray(person.id, cleared), eq(person.profilePhotoId, id)))] : []),
  ]);
}

// The portrait that a new one takes the place of, if this user may delete it
function replaced(rights: Rights, about: About, form: FormData) {
  const { graph, editPerson, editFamily } = rights;
  const its = about.kind === "person" && editPerson(about.id) ? graph.person(about.id) : undefined;
  const which = form.get("replace");
  if (!its || (which !== "profile" && which !== "young") || !chosen(rights, form, which).includes(its.id)) return null;
  const old = onlyPortrait(graph, its.id, which === "young" ? its.youngId : its.photoId);
  return old && editFamily(old.familyId) ? old.id : null;
}

export async function addPhoto(about: About, form: FormData) {
  return attempt(async () => {
    const rights = await requireRights();
    const familyId = homeFor(rights, about);
    // Finds mistakes before anything is stored
    readDate(form, "date");
    eventIn(rights, form);
    const old = replaced(rights, about, form);
    const fileKey = await storePhoto(form);
    let unused: { key: string }[] = [];
    try {
      await saving(rights.user.id, async (tx) => {
        const [made] = await tx.insert(media).values({ familyId, type: "photo", fileKey, createdBy: rights.user.id }).returning({ id: media.id });
        await savePhotoDetails(tx, rights, made.id, form);
        const young = chosen(rights, form, "young").filter(rights.editPerson);
        if (young.length) await tx.update(person).set({ youngPhotoId: made.id }).where(inArray(person.id, young));
        if (old) unused = await tx.update(media).set(gone()).where(and(eq(media.id, old), isNull(media.eventId), isNull(media.deletedAt))).returning({ key: media.fileKey });
      });
    } catch (e) {
      await dropPhoto(fileKey).catch(() => {});
      throw e;
    }
    await dropFiles(unused);
    refresh();
  });
}

// The photo is already gone from the site, so a file that can't be deleted now is no reason to stop
async function dropFiles(photos: { key: string }[]) {
  for (const { key } of photos) await dropPhoto(key).catch(() => console.error("Could not delete the files of a photo"));
}

async function allowedPhoto(id: string) {
  const rights = await requireRights();
  const found = rights.world.photos.find((p) => p.id === id);
  if (!found || !rights.editFamily(found.familyId)) throw new Refused("You can’t change this photo.");
  return rights;
}

export async function updatePhoto(id: string, form: FormData) {
  return attempt(async () => {
    const rights = await allowedPhoto(id);
    await saving(rights.user.id, (tx) => savePhotoDetails(tx, rights, id, form));
    refresh();
  });
}

export async function deletePhoto(id: string) {
  return attempt(async () => {
    const { user } = await allowedPhoto(id);
    await dropFiles(await saving(user.id, async (tx) => tx.update(media).set(gone()).where(and(eq(media.id, id), isNull(media.deletedAt))).returning({ key: media.fileKey })));
    refresh();
  });
}

// A photo they are already in, or none to go back to the drawn face. The photo itself stays.
export async function setProfilePhoto(personId: string, photoId: string | null) {
  return choosePhoto(personId, photoId, "profilePhotoId");
}

// The one from when they were young, for then and now
export async function setYoungPhoto(personId: string, photoId: string | null) {
  return choosePhoto(personId, photoId, "youngPhotoId");
}

function choosePhoto(personId: string, photoId: string | null, which: "profilePhotoId" | "youngPhotoId") {
  return attempt(async () => {
    const { user, editPerson, view } = await requireRights();
    if (!editPerson(personId)) throw new Refused("You can’t edit this person.");
    if (photoId !== null && !view.photos.some((p) => p.id === photoId && p.people.includes(personId))) throw new Refused("Choose a photo they are in.");
    await saving(user.id, async (tx) => tx.update(person).set({ [which]: photoId }).where(eq(person.id, personId)));
    refresh();
  });
}

/* ---------- Stories ---------- */

function storyValues(form: FormData) {
  const values = { title: text(form, "title"), text: text(form, "text") };
  if (!values.title) throw new Refused("Give the story a title.");
  if (!values.text) throw new Refused("Write the story.");
  return values;
}

async function tagStory(tx: Tx, rights: Rights, storyId: string, form: FormData) {
  const people = [...chosen(rights, form, "people"), ...unseen(rights, rights.world.stories.find((s) => s.id === storyId))];
  await together([
    tx.delete(storyPerson).where(and(eq(storyPerson.storyId, storyId), notInArray(storyPerson.personId, people))),
    ...(people.length ? [tx.insert(storyPerson).values(people.map((personId) => ({ storyId, personId }))).onConflictDoNothing()] : []),
  ]);
}

// Where the story comes from, which is optional
async function saveSource(tx: Tx, rights: Rights, storyId: string, form: FormData) {
  const description = text(form, "source");
  const its = and(eq(source.recordType, "story"), eq(source.recordId, storyId), isNull(source.deletedAt));
  const kept = await tx.update(source).set(description ? { description } : gone()).where(its).returning({ id: source.id });
  // The table needs a certainty, but the form doesn't ask for one
  if (description && !kept.length) await tx.insert(source).values({ recordType: "story", recordId: storyId, description, certainty: "certain", createdBy: rights.user.id });
}

export async function addStory(about: About, form: FormData) {
  return attempt(async () => {
    const rights = await requireRights();
    const familyId = homeFor(rights, about);
    const values = storyValues(form);
    await saving(rights.user.id, async (tx) => {
      const [made] = await tx.insert(story).values({ ...values, familyId, authorId: rights.user.id, createdBy: rights.user.id }).returning({ id: story.id });
      await together([tagStory(tx, rights, made.id, form), saveSource(tx, rights, made.id, form)]);
    });
    refresh();
  });
}

async function allowedStory(id: string) {
  const rights = await requireRights();
  const found = rights.world.stories.find((s) => s.id === id);
  if (!found || !rights.editFamily(found.familyId)) throw new Refused("You can’t change this story.");
  return rights;
}

export async function updateStory(id: string, form: FormData) {
  return attempt(async () => {
    const rights = await allowedStory(id);
    const values = storyValues(form);
    await saving(rights.user.id, async (tx) => {
      await together([tx.update(story).set(values).where(eq(story.id, id)), tagStory(tx, rights, id, form), saveSource(tx, rights, id, form)]);
    });
    refresh();
  });
}

export async function deleteStory(id: string) {
  return attempt(async () => {
    const { user } = await allowedStory(id);
    await saving(user.id, async (tx) => tx.update(story).set(gone()).where(eq(story.id, id)));
    refresh();
  });
}
