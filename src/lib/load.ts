// The one place that reads family data. Deleted rows are always left out.
import { and, asc, desc, eq, getTableColumns, getTableName, isNull, notInArray, sql } from "drizzle-orm";
import { alias, type PgTable } from "drizzle-orm/pg-core";
import { cache } from "react";
import { db, oneTrip } from "@/db";
import { accessLog, account as login, changeLog, event, family, familyOwner, marriage, media, mediaPerson, parentChild, person, place, source, story, storyPerson, user } from "@/db/schema";
import type { LooseDate, Precision } from "./dates";
import { photoLinks } from "./files";
import { connect, type World } from "./world";

const birth = alias(event, "birth");
const death = alias(event, "death");
const itsSource = and(eq(source.recordType, "story"), eq(source.recordId, story.id), isNull(source.deletedAt));
const loose = (date: string | null, precision: Precision | null): LooseDate | null =>
  date && precision ? { date, precision } : null;

export const load = cache(async () => {
  const [families, rows, marriages, links, owners, places, moments, pictures, inPhotos, stories, inStories, accounts] = await oneTrip((ask) => Promise.all([
    ask
      .select({ id: family.id, surname: family.surname, origin: family.origin, fromId: family.ancestralPlaceId, landscape: family.landscape })
      .from(family)
      .where(isNull(family.deletedAt))
      .orderBy(asc(family.surname)),
    ask
      .select({ person, bd: birth.startDate, bp: birth.datePrecision, bl: birth.placeId, dd: death.startDate, dp: death.datePrecision, dl: death.placeId })
      .from(person)
      .leftJoin(birth, and(eq(birth.personId, person.id), eq(birth.type, "birth"), isNull(birth.deletedAt)))
      .leftJoin(death, and(eq(death.personId, person.id), eq(death.type, "death"), isNull(death.deletedAt)))
      .where(isNull(person.deletedAt))
      .orderBy(sql`${birth.startDate} nulls last`, asc(person.birthName), asc(person.id)),
    ask
      .select({ id: marriage.id, a: marriage.partner1Id, b: marriage.partner2Id, status: marriage.status, date: event.startDate, precision: event.datePrecision, placeId: event.placeId })
      .from(marriage)
      .leftJoin(event, and(eq(event.marriageId, marriage.id), eq(event.type, "marriage"), isNull(event.deletedAt)))
      .where(isNull(marriage.deletedAt))
      .orderBy(sql`${event.startDate} nulls last`, asc(marriage.createdAt), asc(marriage.id)),
    ask
      .select({ parentId: parentChild.parentId, childId: parentChild.childId })
      .from(parentChild)
      .where(isNull(parentChild.deletedAt))
      .orderBy(asc(parentChild.createdAt), asc(parentChild.id)),
    ask.select().from(familyOwner),
    ask.select({ id: place.id, name: place.name, district: place.district, state: place.state, country: place.country }).from(place).where(isNull(place.deletedAt)).orderBy(asc(place.name), asc(place.createdAt), asc(place.id)),
    ask
      .select()
      .from(event)
      .where(and(notInArray(event.type, ["birth", "death", "marriage"]), isNull(event.marriageId), isNull(event.deletedAt)))
      .orderBy(sql`${event.startDate} nulls last`, asc(event.createdAt)),
    ask.select().from(media).where(and(eq(media.type, "photo"), isNull(media.deletedAt))).orderBy(sql`${media.date} nulls last`, asc(media.createdAt)),
    ask.select().from(mediaPerson),
    ask.select({ story, author: user.name, source: source.description }).from(story).innerJoin(user, eq(user.id, story.authorId)).leftJoin(source, itsSource).where(isNull(story.deletedAt)).orderBy(asc(story.createdAt)),
    ask.select().from(storyPerson),
    ask.select({ id: user.id, name: user.name, email: user.email, role: user.role, off: user.banned }).from(user).orderBy(asc(user.name)),
  ]));
  const events = moments.filter((e) => e.type !== "home");
  const homes = new Map(moments.filter((e) => e.type === "home").map((e) => [e.personId, e.placeId]));
  const placesById = new Map(places.map((p) => [p.id, p]));
  const placeOf = (id: string | null) => (id ? (placesById.get(id) ?? null) : null);
  const used = new Set([...families.map((f) => f.fromId), ...rows.flatMap((r) => [r.bl, r.dl]), ...[...marriages, ...moments, ...pictures].map((x) => x.placeId)]);
  const photos = await Promise.all(pictures.map(async (m) => ({ ...m, ...(await photoLinks(m.fileKey)) })));
  const smallOf = new Map(photos.map((p) => [p.id, p.small]));
  const here = new Set(rows.map((r) => r.person.id));
  const world: World = {
    families: families.map(({ fromId, ...f }) => ({ ...f, from: placeOf(fromId) })),
    people: rows.map(({ person: p, bd, bp, bl, dd, dp, dl }) => ({
      id: p.id,
      homeFamilyId: families.some((f) => f.id === p.homeFamilyId) ? p.homeFamilyId : null,
      birthName: p.birthName,
      currentName: p.currentName,
      nickname: p.nickname,
      gender: p.gender,
      lifeStatus: p.lifeStatus,
      birthOrder: p.birthOrder,
      avatar: p.avatar,
      bio: p.bio,
      birth: loose(bd, bp),
      birthPlace: placeOf(bl),
      death: loose(dd, dp),
      deathPlace: placeOf(dl),
      livesIn: p.lifeStatus === "living" ? placeOf(homes.get(p.id) ?? null) : null,
      photo: smallOf.get(p.profilePhotoId ?? "") ?? null,
      photoId: smallOf.has(p.profilePhotoId ?? "") ? p.profilePhotoId : null,
      // Only while they are still marked as being in it
      youngId: smallOf.has(p.youngPhotoId ?? "") && inPhotos.some((t) => t.mediaId === p.youngPhotoId && t.personId === p.id) ? p.youngPhotoId : null,
    })),
    marriages: marriages.flatMap(({ date, precision, placeId, b, ...m }) =>
      b && here.has(m.a) && here.has(b) ? [{ ...m, b, date: loose(date, precision), place: placeOf(placeId) }] : [],
    ),
    links: links.filter((l) => here.has(l.parentId) && here.has(l.childId)),
    events: events.map((e) => ({
      id: e.id,
      personId: e.personId,
      familyId: e.familyId,
      title: e.title ?? e.type,
      text: e.description,
      date: loose(e.startDate, e.datePrecision),
      until: e.endDate?.slice(0, 4) ?? null,
      place: placeOf(e.placeId),
    })),
    photos: photos.map(({ id, familyId, eventId, caption, date, datePrecision, placeId, large, small }) => ({
      id,
      familyId,
      eventId: events.some((e) => e.id === eventId) ? eventId : null,
      caption,
      date: loose(date, datePrecision),
      place: placeOf(placeId),
      people: inPhotos.filter((t) => t.mediaId === id && here.has(t.personId)).map((t) => t.personId),
      large,
      small,
    })),
    stories: stories.map(({ story: s, author, source }) => ({
      id: s.id,
      familyId: s.familyId,
      title: s.title,
      text: s.text,
      source,
      author,
      people: inStories.filter((t) => t.storyId === s.id && here.has(t.personId)).map((t) => t.personId),
    })),
    places: places.filter((p) => used.has(p.id)),
  };
  const linked = new Map(rows.flatMap(({ person: p }) => (p.linkedUserId ? [[p.linkedUserId, p.id] as const] : [])));
  // Where each photo is stored. For the server only.
  const fileKeys = new Map(pictures.map((m) => [m.id, m.fileKey]));
  return { world, graph: connect(world), owners, linked, places, accounts, fileKeys };
});

// Every table in the order an empty database can take it, with what has to wait or stay behind
const WHOLE: [table: PgTable, later?: string[], secret?: string[]][] = [
  [user],
  [login, [], ["password", "access_token", "refresh_token", "id_token"]],
  [place],
  [family, ["photo_id"]], // the photos come after the families and people they belong to
  [person, ["profile_photo_id", "young_photo_id"]],
  [marriage],
  [parentChild],
  [event],
  [media],
  [mediaPerson],
  [story],
  [storyPerson],
  [source],
  [familyOwner],
  [changeLog],
  [accessLog],
];

// SQL that fills an empty database with exactly what this one holds, deleted rows too, since others may point at them. No passwords.
async function rebuildSql(tx: Pick<typeof db, "execute">) {
  const first: string[] = [];
  const last: string[] = [];
  for (const [table, later = [], secret = []] of WHOLE) {
    const name = `"${getTableName(table)}"`;
    const read = async (columns: string) => {
      const { rows } = await tx.execute<{ all: string }>(sql.raw(`select coalesce(jsonb_agg(${columns}), '[]')::text as "all" from ${name} t`));
      return `jsonb_populate_recordset(null::${name}, '${rows[0].all.replaceAll("'", "''")}')`;
    };
    first.push(`insert into ${name} select * from ${await read(["to_jsonb(t)", ...[...later, ...secret].map((c) => `'${c}'`)].join(" - "))};`);
    if (later.length) last.push(`update ${name} t set ${later.map((c) => `${c} = r.${c}`).join(", ")} from ${await read(`jsonb_build_object(${["id", ...later].map((c) => `'${c}', t.${c}`).join(", ")})`)} r where r.id = t.id;`);
  }
  return ["begin;", "set local app.quiet = 'on'; -- the logs come with it, so filling it is not logged again", ...first, ...last, "commit;", ""].join("\n");
}

// Every row that isn't deleted, as it is stored, with names beside the ids. For the admin's download.
export async function loadEverything() {
  return db.transaction(
    async (tx) => {
      const families = await tx.select().from(family).where(isNull(family.deletedAt)).orderBy(asc(family.surname));
      const people = await tx.select().from(person).where(isNull(person.deletedAt)).orderBy(asc(person.birthName));
      const marriages = await tx.select().from(marriage).where(isNull(marriage.deletedAt)).orderBy(asc(marriage.createdAt));
      const links = await tx.select().from(parentChild).where(isNull(parentChild.deletedAt)).orderBy(asc(parentChild.createdAt));
      const events = await tx.select().from(event).where(isNull(event.deletedAt)).orderBy(sql`${event.startDate} nulls last`);
      const places = await tx.select().from(place).where(isNull(place.deletedAt)).orderBy(asc(place.name));
      const photos = await tx.select().from(media).where(isNull(media.deletedAt)).orderBy(asc(media.createdAt));
      const inPhotos = await tx.select().from(mediaPerson);
      const stories = await tx.select().from(story).where(isNull(story.deletedAt)).orderBy(asc(story.createdAt));
      const inStories = await tx.select().from(storyPerson);
      const sources = await tx.select({ id: story.id, text: source.description }).from(story).innerJoin(source, itsSource);
      const owners = await tx.select().from(familyOwner);
      const accounts = await tx.select({ id: user.id, name: user.name, email: user.email }).from(user).orderBy(asc(user.name));

      const familyName = new Map(families.map((f) => [f.id, f.surname]));
      const personName = new Map(people.map((p) => [p.id, p.currentName ?? p.birthName]));
      const placeName = new Map(places.map((p) => [p.id, p.name]));
      const account = new Map(accounts.map((a) => [a.id, a]));
      const couple = new Map(marriages.map((m) => [m.id, [m.partner1Id, m.partner2Id].map((id) => personName.get(id ?? "") ?? "not known").join(" and ")]));
      const look = (names: Map<string, string>, id: string | null) => (id ? (names.get(id) ?? null) : null);
      const tagged = (ids: string[]) => {
        const here = ids.filter((id) => personName.has(id));
        return { people: here.map((id) => personName.get(id)).join("; "), people_ids: here.join(" ") };
      };

      // The readable columns come first, then the stored ones under their names in the database
      const sheet = <R extends object>(table: PgTable, rows: R[], extra: string[], names: (row: R) => Record<string, unknown>) => {
        const stored = Object.entries(getTableColumns(table)).filter(([key]) => key !== "deletedAt");
        return {
          columns: [...extra, ...stored.map(([, column]) => column.name)],
          rows: rows.map((r) => ({ ...names(r), ...Object.fromEntries(stored.map(([key, column]) => [column.name, r[key as keyof R]])) })),
        };
      };
      const tables = {
        families: sheet(family, families, ["comes_from"], (f) => ({ comes_from: look(placeName, f.ancestralPlaceId) })),
        people: sheet(person, people, ["family"], (p) => ({ family: look(familyName, p.homeFamilyId) })),
        "parents-and-children": sheet(parentChild, links, ["parent", "child"], (l) => ({ parent: look(personName, l.parentId), child: look(personName, l.childId) })),
        marriages: sheet(marriage, marriages, ["couple"], (m) => ({ couple: couple.get(m.id) })),
        events: sheet(event, events, ["about", "place"], (e) => ({
          about: look(personName, e.personId) ?? look(couple, e.marriageId) ?? look(familyName, e.familyId),
          place: look(placeName, e.placeId),
        })),
        places: sheet(place, places, [], () => ({})),
        stories: sheet(story, stories, ["family", "source", "added_by", "people", "people_ids"], (s) => ({
          family: look(familyName, s.familyId),
          source: sources.find((x) => x.id === s.id)?.text,
          added_by: account.get(s.authorId)?.name,
          ...tagged(inStories.filter((t) => t.storyId === s.id).map((t) => t.personId)),
        })),
        photos: sheet(media, photos, ["family", "place", "people", "people_ids"], (m) => ({
          family: look(familyName, m.familyId),
          place: look(placeName, m.placeId),
          ...tagged(inPhotos.filter((t) => t.mediaId === m.id).map((t) => t.personId)),
        })),
        owners: sheet(familyOwner, owners.filter((o) => familyName.has(o.familyId)), ["family", "name", "email"], (o) => ({
          family: look(familyName, o.familyId),
          name: account.get(o.userId)?.name,
          email: account.get(o.userId)?.email,
        })),
        accounts: { columns: ["id", "name", "email"], rows: accounts },
      };
      return { tables, photoKeys: photos.map((p) => p.fileKey), rebuild: await rebuildSql(tx) };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" }, // one moment in time, and it can't change anything
  );
}

// Every save ever made, with the names of what it was about, deleted rows too. For the admin's page of changes.
export async function loadChanges() {
  const [log, families, people, marriages, links, events, places, photos, inPhotos, stories, sources] = await oneTrip((ask) => Promise.all([
    ask
      .select({ at: changeLog.at, savedAt: changeLog.savedAt, byId: changeLog.byId, byName: changeLog.byName, table: changeLog.tableName, recordId: changeLog.recordId, did: changeLog.did, before: changeLog.before, after: changeLog.after })
      .from(changeLog)
      .orderBy(asc(changeLog.at)),
    ask.select({ id: family.id, surname: family.surname, deleted: family.deletedAt }).from(family),
    ask.select({ id: person.id, birthName: person.birthName, currentName: person.currentName, familyId: person.homeFamilyId }).from(person),
    ask.select({ id: marriage.id, a: marriage.partner1Id, b: marriage.partner2Id, deleted: marriage.deletedAt }).from(marriage),
    ask.select({ id: parentChild.id, a: parentChild.parentId, b: parentChild.childId }).from(parentChild),
    ask.select({ id: event.id, type: event.type, title: event.title, personId: event.personId, marriageId: event.marriageId, familyId: event.familyId }).from(event),
    ask.select({ id: place.id, name: place.name, district: place.district, state: place.state, country: place.country }).from(place),
    ask.select({ id: media.id, caption: media.caption, familyId: media.familyId, deleted: media.deletedAt }).from(media),
    ask.select().from(mediaPerson),
    ask.select({ id: story.id, title: story.title, familyId: story.familyId, deleted: story.deletedAt }).from(story),
    ask.select({ id: source.id, storyId: source.recordId }).from(source).where(eq(source.recordType, "story")),
  ]));
  return { log, families, people, marriages, links, events, places, photos, inPhotos, stories, sources };
}

// Sign-ins, accounts, who can edit, and downloads. For the admin only.
export const loadAccessLog = () => db.select().from(accessLog).orderBy(desc(accessLog.at));
