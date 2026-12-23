"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { marriage } from "@/db/schema";
import { requireRights } from "@/lib/access";
import { attempt, Refused } from "@/lib/attempt";
import { readDate } from "@/lib/dates";
import { choice, keepInTrees, removeMarriages, saveMoment, savePlace } from "@/lib/save";

async function allowed(marriageId: string) {
  const rights = await requireRights();
  if (!rights.editMarriage(marriageId)) throw new Refused("You can’t edit this marriage.");
  return rights;
}

export async function updateMarriage(marriageId: string, form: FormData) {
  return attempt(async () => {
    const { user } = await allowed(marriageId);
    const date = readDate(form, "date");
    await db.transaction(async (tx) => {
      const status = choice(form, "status", ["current", "divorced", "unknown"]) ?? undefined;
      await tx.update(marriage).set({ status, updatedAt: new Date() }).where(eq(marriage.id, marriageId));
      await saveMoment(tx, user.id, { marriageId }, "marriage", date, await savePlace(tx, user.id, form, "place"));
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
