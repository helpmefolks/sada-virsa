// The writes shared by the family, person and marriage actions. Call them inside a transaction.
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { event, family, familyOwner, marriage, parentChild, person, place } from "@/db/schema";
import type { Rights } from "./access";
import { Refused } from "./attempt";
import type { LooseDate } from "./dates";
import { leftOut, nameOf, placeParts, type World } from "./world";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// One save: all of it or none, with the database told who is saving, for the change log. Every write to the trees goes through here.
export const saving = <T>(userId: string, work: (tx: Tx) => Promise<T>) =>
  db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.user', ${userId}, true)`);
    return work(tx);
  });

// Sends several questions or writes in one trip, in no certain order, so only those that don't depend on each other.
// Waits for every one, so none can arrive after a rollback.
export async function together<T extends readonly unknown[]>(work: readonly [...{ [K in keyof T]: PromiseLike<T[K]> }]) {
  const sent = work.map((w) => Promise.resolve(w));
  await Promise.allSettled(sent);
  return (await Promise.all(sent)) as unknown as T;
}
export type Gender = "male" | "female" | "other" | null;

export const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export function choice<T extends string>(form: FormData, name: string, allowed: readonly T[]) {
  const value = text(form, name);
  return allowed.find((a) => a === value) ?? null;
}

// Name, and living or deceased: all that a new person needs
export async function addPerson(tx: Tx, userId: string, form: FormData, gender: Gender, homeFamilyId: string | null) {
  const birthName = text(form, "name");
  const lifeStatus = choice(form, "life", ["living", "deceased"]);
  if (!birthName) throw new Refused("Add a name.");
  if (!lifeStatus) throw new Refused("Choose living or no longer with us.");
  const [made] = await tx.insert(person).values({ birthName, lifeStatus, gender, homeFamilyId, createdBy: userId }).returning({ id: person.id });
  return made.id;
}

export function checkFamily(rights: Rights, familyId: string | null) {
  if (!familyId) return null;
  const found = rights.seen.family(familyId);
  if (!found) throw new Refused("That family no longer exists.");
  if (!rights.addTo(familyId)) throw new Refused("Only owners of the {surname} family can add people born into it.", { surname: found.surname });
  return familyId;
}

// The birth family chosen on the form: not known, an existing one, or a new one. The id is for a form about two people.
export async function chosenFamily(tx: Tx, rights: Rights, form: FormData, id = "") {
  const value = text(form, `family${id}`);
  if (value !== "new") return checkFamily(rights, value || null);
  const surname = text(form, `surname${id}`);
  if (!surname) throw new Refused("Add the name of the new family.");
  const [made] = await tx.insert(family).values({ surname, createdBy: rights.user.id }).returning({ id: family.id });
  if (!rights.admin) await tx.insert(familyOwner).values({ familyId: made.id, userId: rights.user.id });
  return made.id;
}

export function keepInTrees(before: World, after: World) {
  const lost = leftOut(before, after).map(nameOf);
  if (lost.length) throw new Refused("That would leave {names} outside every tree. First choose the family they were born into, or delete them.", { names: lost });
}

async function parentsOf(tx: Tx, childId: string) {
  return tx
    .select({ id: person.id, gender: person.gender, homeFamilyId: person.homeFamilyId })
    .from(parentChild)
    .innerJoin(person, eq(person.id, parentChild.parentId))
    .where(and(eq(parentChild.childId, childId), isNull(parentChild.deletedAt)));
}

export async function linkParent(tx: Tx, userId: string, parentId: string, childId: string) {
  // One link at a time, so two people saving at once can't get past the checks below
  await tx.execute(sql`select pg_advisory_xact_lock(1)`);
  const [parents, { rows }] = await together([
    parentsOf(tx, childId),
    tx.execute(sql`
      with recursive below(id) as (
        select ${childId}::uuid
        union
        select link.child_id from parent_child link join below on link.parent_id = below.id where link.deleted_at is null
      )
      select 1 from below where id = ${parentId}::uuid`),
  ]);
  if (parents.some((p) => p.id === parentId)) return;
  if (parents.length >= 2) throw new Refused("They already have two parents.");
  if (rows.length) throw new Refused("That would make someone their own ancestor.");
  await tx.insert(parentChild).values({ parentId, childId, createdBy: userId });
}

// For someone just added, who has no parents or children yet
export async function linkNewChild(tx: Tx, userId: string, parentIds: string[], childId: string) {
  await tx.insert(parentChild).values(parentIds.map((parentId) => ({ parentId, childId, createdBy: userId })));
}

const between = (a: string, b: string) =>
  and(
    isNull(marriage.deletedAt),
    or(and(eq(marriage.partner1Id, a), eq(marriage.partner2Id, b)), and(eq(marriage.partner1Id, b), eq(marriage.partner2Id, a))),
  );

// Returns false if they were already married
export async function marry(tx: Tx, userId: string, a: string, b: string) {
  const [existing] = await tx.select({ id: marriage.id }).from(marriage).where(between(a, b));
  if (existing) return false;
  await tx.insert(marriage).values({ partner1Id: a, partner2Id: b, createdBy: userId });
  return true;
}

// A place chosen from the list comes with its id. A new one needs a village and a state.
export async function savePlace(tx: Tx, { user, admin, places }: Rights, form: FormData, field: string) {
  const read = (key: string) => {
    const value = text(form, key).replace(/\s+/g, " ");
    if (value.length > 120) throw new Refused("That place name is too long.");
    return value || null;
  };
  const name = read(field);
  if (!name) return null;
  const given = Object.fromEntries(placeParts.map((k) => [k, read(`${field}-${k}`)])) as Record<(typeof placeParts)[number], string | null>;
  const id = text(form, `${field}-id`);
  let known: Rights["places"][number] | undefined;
  if (id) {
    known = places.find((p) => p.id === id);
    if (!known) throw new Refused("That place is no longer here. Choose another.");
  } else {
    if (!given.state) throw new Refused("Add the state {place} is in.", { place: name });
    // Already here after all, unless something about it differs
    known = places.find((p) => p.name.toLowerCase() === name.toLowerCase() && placeParts.every((k) => !given[k] || !p[k] || p[k].toLowerCase() === given[k].toLowerCase()));
  }
  if (!known) {
    const [made] = await tx.insert(place).values({ name, ...given, createdBy: user.id }).returning({ id: place.id });
    places.push({ ...made, name, ...given }); // the same form may name it again
    return made.id;
  }
  // Others use this place too, so an owner can only fill in what is missing. The admin can correct it.
  const old = known;
  const fix = !!id && admin;
  if (fix && old.state && form.has(`${field}-state`) && !given.state) throw new Refused("Add the state {place} is in.", { place: old.name });
  const news = placeParts.filter((k) => form.has(`${field}-${k}`) && (fix ? given[k] !== old[k] : given[k] && !old[k]));
  if (news.length) {
    const better = Object.fromEntries(news.map((k) => [k, given[k]]));
    await tx.update(place).set(better).where(eq(place.id, old.id));
    Object.assign(old, better);
  }
  return old.id;
}

// When and where someone was born, died or married live only in events, and so does where they live now. With neither, the event goes.
export async function saveMoment(
  tx: Tx,
  userId: string,
  owner: { personId: string } | { marriageId: string },
  type: "birth" | "death" | "marriage" | "home",
  date: LooseDate | null,
  placeId: string | null,
) {
  const mine = "personId" in owner ? eq(event.personId, owner.personId) : eq(event.marriageId, owner.marriageId);
  const values = date || placeId ? { startDate: date?.date ?? null, datePrecision: date?.precision ?? ("exact" as const), placeId } : null;
  const kept = await tx.update(event).set(values ?? { deletedAt: new Date() }).where(and(mine, eq(event.type, type), isNull(event.deletedAt))).returning({ id: event.id });
  if (values && !kept.length) await tx.insert(event).values({ ...owner, type, ...values, createdBy: userId });
}

export async function removeMarriages(tx: Tx, ids: string[]) {
  if (!ids.length) return;
  const gone = { deletedAt: new Date() };
  await together([
    tx.update(event).set(gone).where(and(inArray(event.marriageId, ids), isNull(event.deletedAt))),
    tx.update(marriage).set(gone).where(inArray(marriage.id, ids)),
  ]);
}
