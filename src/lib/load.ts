// The one place that reads family data. Deleted rows are always left out.
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";
import { db } from "@/db";
import { event, family, familyOwner, marriage, parentChild, person } from "@/db/schema";
import type { LooseDate, Precision } from "./dates";
import { connect, type World } from "./world";

const birth = alias(event, "birth");
const death = alias(event, "death");
const loose = (date: string | null, precision: Precision | null): LooseDate | null =>
  date && precision ? { date, precision } : null;

export const load = cache(async () => {
  const [families, rows, marriages, links, owners] = await Promise.all([
    db
      .select({ id: family.id, surname: family.surname, origin: family.origin, landscape: family.landscape })
      .from(family)
      .where(isNull(family.deletedAt))
      .orderBy(asc(family.surname)),
    db
      .select({ person, bd: birth.startDate, bp: birth.datePrecision, dd: death.startDate, dp: death.datePrecision })
      .from(person)
      .leftJoin(birth, and(eq(birth.personId, person.id), eq(birth.type, "birth"), isNull(birth.deletedAt)))
      .leftJoin(death, and(eq(death.personId, person.id), eq(death.type, "death"), isNull(death.deletedAt)))
      .where(isNull(person.deletedAt))
      .orderBy(sql`${birth.startDate} nulls last`, asc(person.birthName), asc(person.id)),
    db
      .select({ id: marriage.id, a: marriage.partner1Id, b: marriage.partner2Id, status: marriage.status, date: event.startDate, precision: event.datePrecision })
      .from(marriage)
      .leftJoin(event, and(eq(event.marriageId, marriage.id), eq(event.type, "marriage"), isNull(event.deletedAt)))
      .where(isNull(marriage.deletedAt))
      .orderBy(sql`${event.startDate} nulls last`, asc(marriage.createdAt), asc(marriage.id)),
    db
      .select({ parentId: parentChild.parentId, childId: parentChild.childId })
      .from(parentChild)
      .where(isNull(parentChild.deletedAt))
      .orderBy(asc(parentChild.createdAt), asc(parentChild.id)),
    db.select().from(familyOwner),
  ]);
  const here = new Set(rows.map((r) => r.person.id));
  const world: World = {
    families,
    people: rows.map(({ person: p, bd, bp, dd, dp }) => ({
      id: p.id,
      homeFamilyId: families.some((f) => f.id === p.homeFamilyId) ? p.homeFamilyId : null,
      birthName: p.birthName,
      currentName: p.currentName,
      nickname: p.nickname,
      gender: p.gender,
      lifeStatus: p.lifeStatus,
      birthOrder: p.birthOrder,
      bio: p.bio,
      birth: loose(bd, bp),
      death: loose(dd, dp),
    })),
    marriages: marriages.flatMap(({ date, precision, b, ...m }) =>
      b && here.has(m.a) && here.has(b) ? [{ ...m, b, date: loose(date, precision) }] : [],
    ),
    links: links.filter((l) => here.has(l.parentId) && here.has(l.childId)),
  };
  const linked = new Map(rows.flatMap(({ person: p }) => (p.linkedUserId ? [[p.linkedUserId, p.id] as const] : [])));
  return { world, graph: connect(world), owners, linked };
});
