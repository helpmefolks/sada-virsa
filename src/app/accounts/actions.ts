"use server";

import { randomInt } from "node:crypto";
import { APIError } from "better-auth/api";
import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { db } from "@/db";
import { event, family, familyOwner, marriage, media, parentChild, person, place, source, story, user } from "@/db/schema";
import { requireAdmin } from "@/lib/access";
import { attempt, Refused } from "@/lib/attempt";
import { auth } from "@/lib/auth";
import { load } from "@/lib/load";
import { together } from "@/lib/save";
import { getT } from "@/lib/server-language";

export type Result = { error?: string; password?: string; email?: string } | null;

// Easy to read out: no letters or numbers that look alike
function temporaryPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyz23456789";
  const part = () => Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join("");
  return `${part()}-${part()}-${part()}`;
}

export async function createAccount(_: Result, form: FormData): Promise<Result> {
  const [, found] = await Promise.all([requireAdmin(), load()]);
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!name || !email) return { error: (await getT())("Add a name and an email.") };
  const personId = String(form.get("person") ?? "");
  const password = temporaryPassword();
  try {
    checkPerson(found, personId);
    const made = await auth.api.createUser({ headers: await headers(), body: { name, email, password, role: "user" } });
    if (personId) await link(found, made.user.id, personId, false);
  } catch (e) {
    if (e instanceof Refused) return { error: (await getT())(e.key, e.values) };
    if (e instanceof APIError) return { error: e.body?.code?.startsWith("USER_ALREADY_EXISTS") ? (await getT())("An account with this email already exists.") : e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return { email, password };
}

export async function resetPassword(userId: string, _: Result): Promise<Result> {
  const me = await requireAdmin();
  if (userId === me.id) return { error: (await getT())("Use Change password for your own account.") };
  const password = temporaryPassword();
  const request = { headers: await headers() };
  await auth.api.setUserPassword({ ...request, body: { userId, newPassword: password } });
  await auth.api.revokeUserSessions({ ...request, body: { userId } }); // a reset alone leaves old devices signed in
  return { password };
}

// Turning an account off also signs it out everywhere
export async function setAccountOn(userId: string, on: boolean) {
  return attempt(async () => {
    const me = await requireAdmin();
    if (userId === me.id) return;
    const request = { headers: await headers(), body: { userId } };
    await (on ? auth.api.unbanUser(request) : auth.api.banUser(request));
    revalidatePath("/accounts");
  });
}

type Found = Awaited<ReturnType<typeof load>>;

// Links an account to a person and makes it an owner of that person's family. The family of the person it had before is given up.
async function link({ graph, linked }: Found, userId: string, personId: string, admin: boolean) {
  const before = linked.get(userId);
  const [old, now] = [before, personId].map((id) => (id ? graph.familyOf(id) : null));
  await db.transaction(async (tx) => {
    await tx.update(person).set({ linkedUserId: null }).where(eq(person.linkedUserId, userId));
    if (personId) await tx.update(person).set({ linkedUserId: userId }).where(eq(person.id, personId));
    if (admin || before === personId) return; // the admin can edit everything already
    if (old && old !== now) await tx.delete(familyOwner).where(and(eq(familyOwner.familyId, old), eq(familyOwner.userId, userId)));
    if (now) await tx.insert(familyOwner).values({ familyId: now, userId }).onConflictDoNothing();
  });
}

function checkPerson({ graph, linked }: Found, personId: string, userId?: string) {
  if (personId && !graph.person(personId)) throw new Refused("Choose a person.");
  if (personId && [...linked].some(([user, id]) => id === personId && user !== userId)) throw new Refused("Another account already has this person.");
}

// An empty choice removes the link
export async function linkAccount(userId: string, personId: string) {
  return attempt(async () => {
    const [, found] = await Promise.all([requireAdmin(), load()]);
    checkPerson(found, personId, userId);
    const account = found.accounts.find((a) => a.id === userId);
    if (!account) throw new Refused("That account no longer exists.");
    await link(found, userId, personId, account.role === "admin");
    revalidatePath("/", "layout");
  });
}

// Deletes the account for good. Everything they added to the trees stays, and is recorded as the admin's from then on.
export async function deleteAccount(userId: string) {
  return attempt(async () => {
    const me = await requireAdmin();
    if (userId === me.id) throw new Refused("You can’t delete your own account.");
    await db.transaction(async (tx) => {
      // A story says who added it, so they can't disappear
      const told = await tx.$count(story, and(eq(story.authorId, userId), isNull(story.deletedAt)));
      if (told) throw new Refused(told === 1 ? "They added a story on this site. Turn the account off instead, so their name stays on it." : "They added {n} stories on this site. Turn the account off instead, so their name stays on them.", { n: told });
      await tx.update(story).set({ authorId: me.id, updatedAt: sql`${story.updatedAt}` }).where(eq(story.authorId, userId));
      await together([family, person, marriage, parentChild, event, place, media, story, source].map((table) => tx.update(table).set({ createdBy: me.id, updatedAt: sql`${table.updatedAt}` }).where(eq(table.createdBy, userId))));
      await tx.delete(user).where(eq(user.id, userId)); // also ends their sessions, ownership and link to a person
    });
    revalidatePath("/", "layout");
  });
}
