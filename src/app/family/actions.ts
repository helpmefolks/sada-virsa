"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { event, family } from "@/db/schema";
import { requireRights } from "@/lib/access";
import { attempt, Refused } from "@/lib/attempt";
import { type Landscape, landscapes } from "@/lib/landscapes";
import { addPerson, choice, savePlace, saving, text, together } from "@/lib/save";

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
  return rights;
}

export async function createFamily(form: FormData) {
  return attempt(async () => {
    const rights = await requireRights();
    if (!rights.admin) redirect("/");
    const values = details(form);
    const [made] = await saving(rights.user.id, async (tx) => {
      const ancestralPlaceId = await savePlace(tx, rights, form, "from");
      return tx.insert(family).values({ ...values, ancestralPlaceId, createdBy: rights.user.id }).returning({ id: family.id });
    });
    revalidatePath("/", "layout");
    redirect(`/family/${made.id}`);
  });
}

export async function updateFamily(familyId: string, form: FormData) {
  return attempt(async () => {
    const rights = await allowed(familyId);
    const values = details(form);
    await saving(rights.user.id, async (tx) => {
      const ancestralPlaceId = await savePlace(tx, rights, form, "from");
      await tx.update(family).set({ ...values, ancestralPlaceId }).where(eq(family.id, familyId));
    });
    revalidatePath("/", "layout");
  });
}

// Everyone after the first is added as someone's relative, so nobody is left unconnected
export async function addFirstPerson(familyId: string, form: FormData) {
  return attempt(async () => {
    const { user, graph } = await allowed(familyId);
    if (graph.people.some((p) => p.homeFamilyId === familyId)) throw new Refused("This family already has people. Open one of them and add a relative.");
    const id = await saving(user.id, (tx) => addPerson(tx, user.id, form, choice(form, "gender", ["male", "female"]), familyId));
    revalidatePath("/", "layout");
    return id;
  });
}

export async function deleteFamily(familyId: string) {
  return attempt(async () => {
    const { user, world } = await allowed(familyId);
    if (world.people.some((p) => p.homeFamilyId === familyId)) throw new Refused("This family still has people in it.");
    if ([...world.photos, ...world.stories].some((x) => x.familyId === familyId)) throw new Refused("This family still has photos or stories. Delete those first.");
    const gone = { deletedAt: new Date() };
    await saving(user.id, (tx) =>
      together([
        tx.update(event).set(gone).where(and(eq(event.familyId, familyId), isNull(event.deletedAt))),
        tx.update(family).set(gone).where(eq(family.id, familyId)),
      ]),
    );
    revalidatePath("/", "layout");
    redirect("/");
  });
}
