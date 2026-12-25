"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { familyOwner } from "@/db/schema";
import { requireRights } from "@/lib/access";
import { attempt, Refused } from "@/lib/attempt";
import { saving, text } from "@/lib/save";

// Any owner can bring in another. Only the admin can remove one, so nobody can lock someone out of their own family.
export async function addOwner(familyId: string, form: FormData) {
  return attempt(async () => {
    const { user, editFamily, accounts } = await requireRights();
    if (!editFamily(familyId)) throw new Refused("You can’t change who looks after this family.");
    const account = accounts.find((a) => a.id === text(form, "account"));
    if (!account || account.off) throw new Refused("Choose an account that is turned on.");
    await saving(user.id, async (tx) => tx.insert(familyOwner).values({ familyId, userId: account.id }).onConflictDoNothing());
    revalidatePath("/", "layout");
  });
}

export async function removeOwner(familyId: string, userId: string) {
  return attempt(async () => {
    const { user, admin, graph } = await requireRights();
    if (!admin || !graph.family(familyId)) throw new Refused("Only the admin can remove an owner.");
    await saving(user.id, async (tx) => tx.delete(familyOwner).where(and(eq(familyOwner.familyId, familyId), eq(familyOwner.userId, userId))));
    revalidatePath("/", "layout");
  });
}
