"use server";

import { randomInt } from "node:crypto";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { db } from "@/db";
import { person } from "@/db/schema";
import { requireAdmin } from "@/lib/access";
import { attempt, Refused } from "@/lib/attempt";
import { auth } from "@/lib/auth";
import { load } from "@/lib/load";

export type Result = { error?: string; password?: string; email?: string } | null;

// Easy to read out: no letters or numbers that look alike
function temporaryPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyz23456789";
  const part = () => Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join("");
  return `${part()}-${part()}-${part()}`;
}

export async function createAccount(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!name || !email) return { error: "Add a name and an email." };
  const password = temporaryPassword();
  try {
    await auth.api.createUser({ headers: await headers(), body: { name, email, password, role: "user" } });
  } catch (e) {
    if (e instanceof APIError) return { error: e.message };
    throw e;
  }
  revalidatePath("/accounts");
  return { email, password };
}

export async function resetPassword(userId: string, _: Result): Promise<Result> {
  const me = await requireAdmin();
  if (userId === me.id) return { error: "Use Change password for your own account." };
  const password = temporaryPassword();
  const request = { headers: await headers() };
  await auth.api.setUserPassword({ ...request, body: { userId, newPassword: password } });
  await auth.api.revokeUserSessions({ ...request, body: { userId } }); // a reset alone leaves old devices signed in
  return { password };
}

// Turning an account off also signs it out everywhere
export async function setAccountOn(userId: string, on: boolean) {
  const me = await requireAdmin();
  if (userId === me.id) return;
  const request = { headers: await headers(), body: { userId } };
  await (on ? auth.api.unbanUser(request) : auth.api.banUser(request));
  revalidatePath("/accounts");
}

// Which person in the tree an account belongs to. An empty choice removes the link.
export async function linkAccount(userId: string, personId: string) {
  return attempt(async () => {
    await requireAdmin();
    const { graph, linked } = await load();
    if (personId && !graph.person(personId)) throw new Refused("Choose a person.");
    if ([...linked].some(([user, id]) => id === personId && user !== userId)) throw new Refused("Another account already has this person.");
    await db.transaction(async (tx) => {
      await tx.update(person).set({ linkedUserId: null }).where(eq(person.linkedUserId, userId));
      if (personId) await tx.update(person).set({ linkedUserId: userId }).where(eq(person.id, personId));
    });
    revalidatePath("/", "layout");
  });
}
