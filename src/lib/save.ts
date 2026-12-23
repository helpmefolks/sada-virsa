// The writes shared by the family, person and marriage actions. Call them inside a transaction.
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import type { db } from "@/db";
import { event, marriage, parentChild, person } from "@/db/schema";
import { Refused } from "./attempt";
import type { LooseDate } from "./dates";
import { leftOut, nameOf, type World } from "./world";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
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
  if (!lifeStatus) throw new Refused("Choose living or deceased.");
  const [made] = await tx.insert(person).values({ birthName, lifeStatus, gender, homeFamilyId, createdBy: userId }).returning({ id: person.id });
  return made.id;
}

export function keepInTrees(before: World, after: World) {
  const lost = leftOut(before, after).map(nameOf);
  if (lost.length) throw new Refused(`That would leave ${lost.join(" and ")} outside every tree. First choose the family they were born into, or delete them.`);
}

export async function parentsOf(tx: Tx, childId: string) {
  return tx
    .select({ id: person.id, gender: person.gender, homeFamilyId: person.homeFamilyId })
    .from(parentChild)
    .innerJoin(person, eq(person.id, parentChild.parentId))
    .where(and(eq(parentChild.childId, childId), isNull(parentChild.deletedAt)));
}

export async function linkParent(tx: Tx, userId: string, parentId: string, childId: string) {
  // One link at a time, so two people saving at once can't get past the checks below
  await tx.execute(sql`select pg_advisory_xact_lock(1)`);
  const parents = await parentsOf(tx, childId);
  if (parents.some((p) => p.id === parentId)) return;
  if (parents.length >= 2) throw new Refused("They already have two parents.");
  const { rows } = await tx.execute(sql`
    with recursive below(id) as (
      select ${childId}::uuid
      union
      select link.child_id from parent_child link join below on link.parent_id = below.id where link.deleted_at is null
    )
    select 1 from below where id = ${parentId}::uuid`);
  if (rows.length) throw new Refused("That would make someone their own ancestor.");
  await tx.insert(parentChild).values({ parentId, childId, createdBy: userId });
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

// Dates live only in events. An empty date removes the event.
export async function saveDate(
  tx: Tx,
  userId: string,
  owner: { personId: string } | { marriageId: string },
  type: "birth" | "death" | "marriage",
  value: LooseDate | null,
) {
  const mine = "personId" in owner ? eq(event.personId, owner.personId) : eq(event.marriageId, owner.marriageId);
  const [existing] = await tx.select({ id: event.id }).from(event).where(and(mine, eq(event.type, type), isNull(event.deletedAt)));
  const dates = value && { startDate: value.date, datePrecision: value.precision };
  if (existing) await tx.update(event).set(dates ?? { deletedAt: new Date() }).where(eq(event.id, existing.id));
  else if (dates) await tx.insert(event).values({ ...owner, type, ...dates, createdBy: userId });
}

export async function removeMarriages(tx: Tx, ids: string[]) {
  if (!ids.length) return;
  const gone = { deletedAt: new Date() };
  await tx.update(event).set(gone).where(and(inArray(event.marriageId, ids), isNull(event.deletedAt)));
  await tx.update(marriage).set(gone).where(inArray(marriage.id, ids));
}
