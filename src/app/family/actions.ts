"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { family, person } from "@/db/schema";
import { requireAdmin, requireRights } from "@/lib/access";
import { attempt, Refused } from "@/lib/attempt";
import { type Landscape, landscapes } from "@/lib/landscapes";
import { addPerson, choice, text } from "@/lib/save";

function details(form: FormData) {
  const surname = text(form, "surname");
  const landscape = choice(form, "landscape", Object.keys(landscapes) as Landscape[]);
  if (!surname) throw new Refused("Add a family name.");
  if (!landscape) throw new Refused("Choose a landscape.");
  return { surname, landscape, origin: text(form, "origin") || null };
}

async function allowed(familyId: string) {
  const rights = await requireRights();
  if (!rights.editFamily(familyId)) throw new Refused("You can’t edit this family.");
  return rights.user;
}

export async function createFamily(form: FormData) {
  return attempt(async () => {
    const user = await requireAdmin();
    const [made] = await db.insert(family).values({ ...details(form), createdBy: user.id }).returning({ id: family.id });
    revalidatePath("/", "layout");
    redirect(`/family/${made.id}`);
  });
}

export async function updateFamily(familyId: string, form: FormData) {
  return attempt(async () => {
    await allowed(familyId);
    await db.update(family).set(details(form)).where(eq(family.id, familyId));
    revalidatePath("/", "layout");
  });
}

const members = (familyId: string) => and(eq(person.homeFamilyId, familyId), isNull(person.deletedAt));

// Everyone after the first is added as someone's relative, so nobody is left unconnected
export async function addFirstPerson(familyId: string, form: FormData) {
  return attempt(async () => {
    const user = await allowed(familyId);
    const id = await db.transaction(async (tx) => {
      const [someone] = await tx.select({ id: person.id }).from(person).where(members(familyId)).limit(1);
      if (someone) throw new Refused("This family already has people. Open one of them and add a relative.");
      return addPerson(tx, user.id, form, choice(form, "gender", ["male", "female"]), familyId);
    });
    revalidatePath("/", "layout");
    return id;
  });
}

export async function deleteFamily(familyId: string) {
  return attempt(async () => {
    await allowed(familyId);
    const [someone] = await db.select({ id: person.id }).from(person).where(members(familyId)).limit(1);
    if (someone) throw new Refused("This family still has people in it.");
    await db.update(family).set({ deletedAt: new Date() }).where(eq(family.id, familyId));
    revalidatePath("/", "layout");
    redirect("/");
  });
}
