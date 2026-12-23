// The one place that decides who may do what. Every page and action starts with one of these.
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { family, familyOwner, marriage, parentChild, person } from "@/db/schema";
import { auth } from "./auth";

export const getUser = cache(async () => (await auth.api.getSession({ headers: await headers() }))?.user ?? null);

export async function requireUser() {
  return (await getUser()) ?? redirect("/login");
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/");
  return user;
}

type User = Awaited<ReturnType<typeof requireUser>>;

async function ownersOf(familyIds: (string | null)[]) {
  const ids = familyIds.filter((id) => id !== null);
  if (!ids.length) return [];
  const rows = await db
    .select({ userId: familyOwner.userId })
    .from(familyOwner)
    .innerJoin(family, and(eq(family.id, familyOwner.familyId), isNull(family.deletedAt)))
    .where(inArray(familyOwner.familyId, ids));
  return rows.map((r) => r.userId);
}

export async function canEditFamily(user: User, familyId: string) {
  return user.role === "admin" || (await ownersOf([familyId])).includes(user.id);
}

// Owners of the birth family. If it is not known or has no owners, owners of the family of a husband, wife or child.
export async function canEditPerson(user: User, personId: string) {
  if (user.role === "admin") return true;
  const live = and(eq(person.id, personId), isNull(person.deletedAt));
  const [found] = await db.select({ familyId: person.homeFamilyId }).from(person).where(live);
  if (!found) return false;
  const owners = await ownersOf([found.familyId]);
  if (owners.length) return owners.includes(user.id);
  const [pairs, links] = await Promise.all([
    db
      .select({ a: marriage.partner1Id, b: marriage.partner2Id })
      .from(marriage)
      .where(and(isNull(marriage.deletedAt), or(eq(marriage.partner1Id, personId), eq(marriage.partner2Id, personId)))),
    db
      .select({ id: parentChild.childId })
      .from(parentChild)
      .where(and(isNull(parentChild.deletedAt), eq(parentChild.parentId, personId))),
  ]);
  const near = [...pairs.flatMap((p) => [p.a, p.b]), ...links.map((l) => l.id)].filter((id) => id !== null && id !== personId) as string[];
  if (!near.length) return false;
  const families = await db.select({ id: person.homeFamilyId }).from(person).where(and(inArray(person.id, near), isNull(person.deletedAt)));
  return (await ownersOf(families.map((f) => f.id))).includes(user.id);
}

// Whether someone born into this family can be added. A family nobody owns yet is open to whoever is adding a relative.
export async function canAddTo(user: User, familyId: string | null) {
  if (user.role === "admin" || !familyId) return true;
  const owners = await ownersOf([familyId]);
  return !owners.length || owners.includes(user.id);
}

// Owners on either side
export async function canEditMarriage(user: User, pair: { partner1Id: string; partner2Id: string | null }) {
  return (await canEditPerson(user, pair.partner1Id)) || (!!pair.partner2Id && canEditPerson(user, pair.partner2Id));
}
