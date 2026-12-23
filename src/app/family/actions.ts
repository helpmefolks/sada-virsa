"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { event, family, media, person, story } from "@/db/schema";
import { requireAdmin, requireRights } from "@/lib/access";
import { attempt, Refused } from "@/lib/attempt";
import { type Landscape, landscapes } from "@/lib/landscapes";
import { addPerson, choice, savePlace, text } from "@/lib/save";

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
    const values = details(form);
    const [made] = await db.transaction(async (tx) =>
      tx.insert(family).values({ ...values, ancestralPlaceId: await savePlace(tx, user, form, "from"), createdBy: user.id }).returning({ id: family.id }),
    );
    revalidatePath("/", "layout");
    redirect(`/family/${made.id}`);
  });
}

export async function updateFamily(familyId: string, form: FormData) {
  return attempt(async () => {
    const user = await allowed(familyId);
    const values = details(form);
    await db.transaction(async (tx) => {
      await tx.update(family).set({ ...values, ancestralPlaceId: await savePlace(tx, user, form, "from") }).where(eq(family.id, familyId));
    });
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
    const [[photo], [tale]] = await Promise.all([
      db.select({ id: media.id }).from(media).where(and(eq(media.familyId, familyId), isNull(media.deletedAt))).limit(1),
      db.select({ id: story.id }).from(story).where(and(eq(story.familyId, familyId), isNull(story.deletedAt))).limit(1),
    ]);
    if (photo || tale) throw new Refused("This family still has photos or stories. Delete those first.");
    const gone = { deletedAt: new Date() };
    await db.transaction(async (tx) => {
      await tx.update(event).set(gone).where(and(eq(event.familyId, familyId), isNull(event.deletedAt)));
      await tx.update(family).set(gone).where(eq(family.id, familyId));
    });
    revalidatePath("/", "layout");
    redirect("/");
  });
}
