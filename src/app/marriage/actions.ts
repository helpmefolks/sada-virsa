"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { marriage } from "@/db/schema";
import { canEditMarriage, requireUser } from "@/lib/access";
import { attempt, Refused, type Result } from "@/lib/attempt";
import { readDate } from "@/lib/dates";
import { getMarriage } from "@/lib/people";
import { choice, removeMarriages, saveDate } from "@/lib/save";

async function allowed(marriageId: string) {
  const user = await requireUser();
  const found = await getMarriage(marriageId);
  if (!found || !(await canEditMarriage(user, found))) throw new Refused("You can’t edit this marriage.");
  return { user, marriage: found };
}

export async function updateMarriage(marriageId: string, _: Result, form: FormData) {
  return attempt(async () => {
    const { user, marriage: before } = await allowed(marriageId);
    const date = readDate(form, "date");
    await db.transaction(async (tx) => {
      const status = choice(form, "status", ["current", "divorced", "unknown"]) ?? before.status;
      await tx.update(marriage).set({ status }).where(eq(marriage.id, marriageId));
      await saveDate(tx, user.id, { marriageId }, "marriage", date);
    });
    revalidatePath("/", "layout");
    redirect(`/person/${before.partner1Id}`);
  });
}

export async function deleteMarriage(marriageId: string, _: Result) {
  return attempt(async () => {
    const { marriage: before } = await allowed(marriageId);
    await db.transaction((tx) => removeMarriages(tx, [marriageId]));
    revalidatePath("/", "layout");
    redirect(`/person/${before.partner1Id}`);
  });
}
