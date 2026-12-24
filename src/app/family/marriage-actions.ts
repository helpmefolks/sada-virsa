"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { marriage, person } from "@/db/schema";
import { requireRights } from "@/lib/access";
import { attempt, Refused } from "@/lib/attempt";
import { readDate } from "@/lib/dates";
import { choice, chosenFamily, keepInTrees, removeMarriages, saveMoment, savePlace, text, together } from "@/lib/save";
import { nameOf } from "@/lib/world";

async function allowed(marriageId: string) {
  const rights = await requireRights();
  if (!rights.editMarriage(marriageId)) throw new Refused("You can’t edit this marriage.");
  return rights;
}

export async function updateMarriage(marriageId: string, form: FormData) {
  return attempt(async () => {
    const rights = await allowed(marriageId);
    const { user, graph, world } = rights;
    const date = readDate(form, "date");
    const { a, b } = world.marriages.find((m) => m.id === marriageId)!;
    // A birth family that was not known when they married
    const found = [a, b].filter((id) => !graph.person(id)!.homeFamilyId && text(form, `family-${id}`));
    for (const id of found) if (!rights.editPerson(id)) throw new Refused("You can’t edit {name}.", { name: nameOf(graph.person(id)!) });
    await db.transaction(async (tx) => {
      const status = choice(form, "status", ["current", "divorced", "unknown"]) ?? undefined;
      const placeId = await savePlace(tx, rights, form, "place");
      await together([
        tx.update(marriage).set({ status, updatedAt: new Date() }).where(eq(marriage.id, marriageId)),
        saveMoment(tx, user.id, { marriageId }, "marriage", date, placeId),
      ]);
      for (const id of found) await tx.update(person).set({ homeFamilyId: await chosenFamily(tx, rights, form, `-${id}`) }).where(eq(person.id, id));
    });
    revalidatePath("/", "layout");
  });
}

export async function deleteMarriage(marriageId: string) {
  return attempt(async () => {
    const { world } = await allowed(marriageId);
    keepInTrees(world, { ...world, marriages: world.marriages.filter((m) => m.id !== marriageId) });
    await db.transaction((tx) => removeMarriages(tx, [marriageId]));
    revalidatePath("/", "layout");
  });
}
