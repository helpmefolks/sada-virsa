// Everything the pages read about families and people. Deleted rows are always left out.
import { and, asc, count, eq, inArray, isNull, or, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { event, family, marriage, parentChild, person } from "@/db/schema";
import type { LooseDate, Precision } from "./dates";

export const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

const birth = alias(event, "birth");
const death = alias(event, "death");
const loose = (date: string | null, precision: Precision | null): LooseDate | null =>
  date && precision ? { date, precision } : null;

export async function findPeople(where?: SQL) {
  const rows = await db
    .select({ person, familyName: family.surname, bd: birth.startDate, bp: birth.datePrecision, dd: death.startDate, dp: death.datePrecision })
    .from(person)
    .leftJoin(family, and(eq(family.id, person.homeFamilyId), isNull(family.deletedAt)))
    .leftJoin(birth, and(eq(birth.personId, person.id), eq(birth.type, "birth"), isNull(birth.deletedAt)))
    .leftJoin(death, and(eq(death.personId, person.id), eq(death.type, "death"), isNull(death.deletedAt)))
    .where(and(isNull(person.deletedAt), where))
    .orderBy(sql`${birth.startDate} nulls last`, asc(person.birthName));
  return rows.map((r) => ({
    ...r.person,
    name: r.person.currentName || r.person.birthName,
    familyName: r.familyName,
    birth: loose(r.bd, r.bp),
    death: loose(r.dd, r.dp),
  }));
}
export type Person = Awaited<ReturnType<typeof findPeople>>[number];

const bySibling = (a: Person, b: Person) =>
  a.birthOrder && b.birthOrder ? a.birthOrder - b.birthOrder : (a.birth?.date ?? "9999").localeCompare(b.birth?.date ?? "9999");

export async function getFamilies() {
  return db
    .select({
      id: family.id,
      surname: family.surname,
      origin: family.origin,
      landscape: family.landscape,
      people: count(person.id),
    })
    .from(family)
    .leftJoin(person, and(eq(person.homeFamilyId, family.id), isNull(person.deletedAt)))
    .where(isNull(family.deletedAt))
    .groupBy(family.id)
    .orderBy(asc(family.surname));
}

export async function getFamily(id: string) {
  if (!isId(id)) return null;
  const [found] = await db.select().from(family).where(and(eq(family.id, id), isNull(family.deletedAt)));
  return found ?? null;
}

export async function getMarriages(personIds: string[]) {
  if (!personIds.length) return [];
  const rows = await db
    .select({ marriage, date: event.startDate, precision: event.datePrecision })
    .from(marriage)
    .leftJoin(event, and(eq(event.marriageId, marriage.id), eq(event.type, "marriage"), isNull(event.deletedAt)))
    .where(and(isNull(marriage.deletedAt), or(inArray(marriage.partner1Id, personIds), inArray(marriage.partner2Id, personIds))))
    .orderBy(sql`${event.startDate} nulls last`, asc(marriage.createdAt));
  return rows.map((r) => ({ ...r.marriage, date: loose(r.date, r.precision) }));
}

export async function getMarriage(id: string) {
  if (!isId(id)) return null;
  const [row] = await db.select().from(marriage).where(and(eq(marriage.id, id), isNull(marriage.deletedAt)));
  return row ? (await getMarriages([row.partner1Id])).find((m) => m.id === id)! : null;
}

export async function getPerson(id: string) {
  if (!isId(id)) return null;
  const [[found], links, marriages] = await Promise.all([
    findPeople(eq(person.id, id)),
    db
      .select({ parentId: parentChild.parentId, childId: parentChild.childId })
      .from(parentChild)
      .where(and(isNull(parentChild.deletedAt), or(eq(parentChild.parentId, id), eq(parentChild.childId, id)))),
    getMarriages([id]),
  ]);
  if (!found) return null;
  const parentIds = links.filter((l) => l.childId === id).map((l) => l.parentId);
  const childIds = links.filter((l) => l.parentId === id).map((l) => l.childId);
  const partnerIds = marriages.flatMap((m) => [m.partner1Id, m.partner2Id ?? id]).filter((p) => p !== id);
  const near = [...new Set([...parentIds, ...childIds, ...partnerIds])];
  const people = near.length ? await findPeople(inArray(person.id, near)) : [];
  const pick = (ids: string[]) => people.filter((p) => ids.includes(p.id));
  return {
    ...found,
    parents: pick(parentIds).sort((a, b) => Number(a.gender === "female") - Number(b.gender === "female")),
    children: pick(childIds).sort(bySibling),
    marriages: marriages.map((m) => ({ ...m, partner: people.find((p) => p.id === (m.partner1Id === id ? m.partner2Id : m.partner1Id)) ?? null })),
  };
}

// The children of these people who have only one parent recorded, so the other may still need linking
export async function withOneParent(parentIds: string[], except?: string) {
  if (!parentIds.length) return [];
  const found = await findPeople(
    sql`${person.id} in (select ${parentChild.childId} from ${parentChild} where ${parentChild.deletedAt} is null
      group by ${parentChild.childId} having count(*) = 1 and bool_and(${inArray(parentChild.parentId, parentIds)}))`,
  );
  return found.filter((p) => p.id !== except).sort(bySibling);
}
