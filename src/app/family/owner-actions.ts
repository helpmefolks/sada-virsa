"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { familyOwner, user } from "@/db/schema";
import { requireRights } from "@/lib/access";
import { attempt, Refused } from "@/lib/attempt";
import { text } from "@/lib/save";

// Any owner can bring in another. Only the admin can remove one, so nobody can lock someone out of their own family.
export async function addOwner(familyId: string, form: FormData) {
  return attempt(async () => {
    const { editFamily } = await requireRights();
    if (!editFamily(familyId)) throw new Refused("You can’t change who looks after this family.");
    const [account] = await db.select({ id: user.id, off: user.banned }).from(user).where(eq(user.id, text(form, "account")));
    if (!account || account.off) throw new Refused("Choose an account that is turned on.");
    await db.insert(familyOwner).values({ familyId, userId: account.id }).onConflictDoNothing();
    revalidatePath("/", "layout");
  });
}

export async function removeOwner(familyId: string, userId: string) {
  return attempt(async () => {
    const { admin, graph } = await requireRights();
    if (!admin || !graph.family(familyId)) throw new Refused("Only the admin can remove an owner.");
    await db.delete(familyOwner).where(and(eq(familyOwner.familyId, familyId), eq(familyOwner.userId, userId)));
    revalidatePath("/", "layout");
  });
}
