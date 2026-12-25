"use server";

import { APIError } from "better-auth/api";
import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { event, family, familyOwner, marriage, media, parentChild, person, place, source, story, user } from "@/db/schema";
import { requireAdmin } from "@/lib/access";
import { accessLine, noteAccess } from "@/lib/access-log";
import { attempt, Refused } from "@/lib/attempt";
import { auth } from "@/lib/auth";
import { load } from "@/lib/load";
import { saving, together } from "@/lib/save";

// Typed by the admin, who passes it on. Anything goes if it is long enough.
function passwordFrom(form: FormData) {
  const password = String(form.get("password") ?? "").trim();
  if (password.length < 8) throw new Refused("Use at least 8 characters.");
  if (password.length > 128) throw new Refused("That password is too long.");
  return password;
}

export async function createAccount(form: FormData) {
  return attempt(async () => {
    const [me, found] = await Promise.all([requireAdmin(), load()]);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    if (!name || !email) throw new Refused("Add a name and an email.");
    const password = passwordFrom(form);
    const personId = String(form.get("person") ?? "");
    checkPerson(found, personId);
    const made = await auth.api.createUser({ headers: await headers(), body: { name, email, password, role: "user" } }).catch((e) => {
      if (e instanceof APIError && e.body?.code?.startsWith("USER_ALREADY_EXISTS")) throw new Refused("An account with this email already exists.");
      if (e instanceof APIError && e.body?.code === "INVALID_EMAIL") throw new Refused("That email doesn’t look right.");
      throw e;
    });
    await noteAccess({ by: me.id, did: "created", whom: made.user.id });
    if (personId) await link(found, me.id, made.user.id, personId, false);
    revalidatePath("/", "layout");
  });
}

export async function resetPassword(userId: string, form: FormData) {
  return attempt(async () => {
    const me = await requireAdmin();
    if (userId === me.id) throw new Refused("Use Change password for your own account.");
    const newPassword = passwordFrom(form);
    const request = { headers: await headers() };
    await auth.api.setUserPassword({ ...request, body: { userId, newPassword } });
    await noteAccess({ by: me.id, did: "password-reset", whom: userId });
    await auth.api.revokeUserSessions({ ...request, body: { userId } }); // a new password alone leaves old devices signed in
  });
}

// Turning an account off also signs it out everywhere
export async function setAccountOn(userId: string, on: boolean) {
  return attempt(async () => {
    const me = await requireAdmin();
    if (userId === me.id) return;
    const request = { headers: await headers(), body: { userId } };
    await (on ? auth.api.unbanUser(request) : auth.api.banUser(request));
    await noteAccess({ by: me.id, did: on ? "turned-on" : "turned-off", whom: userId });
    revalidatePath("/accounts");
  });
}

type Found = Awaited<ReturnType<typeof load>>;

// Links an account to a person and makes it an owner of that person's family. The family of the person it had before is given up.
async function link({ graph, linked }: Found, by: string, userId: string, personId: string, admin: boolean) {
  const before = linked.get(userId);
  if ((before ?? "") === personId) return;
  const [old, now] = [before, personId].map((id) => (id ? graph.familyOf(id) : null));
  await saving(by, async (tx) => {
    await tx.update(person).set({ linkedUserId: null }).where(eq(person.linkedUserId, userId));
    if (personId) await tx.update(person).set({ linkedUserId: userId }).where(eq(person.id, personId));
    if (admin) return; // the admin can edit everything already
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
    const [me, found] = await Promise.all([requireAdmin(), load()]);
    checkPerson(found, personId, userId);
    const account = found.accounts.find((a) => a.id === userId);
    if (!account) throw new Refused("That account no longer exists.");
    await link(found, me.id, userId, personId, account.role === "admin");
    revalidatePath("/", "layout");
  });
}

// Deletes the account for good. Everything they added to the trees stays, and is recorded as the admin's from then on.
export async function deleteAccount(userId: string) {
  return attempt(async () => {
    const me = await requireAdmin();
    if (userId === me.id) throw new Refused("You can’t delete your own account.");
    await saving(me.id, async (tx) => {
      // A story says who added it, so they can't disappear
      const told = await tx.$count(story, and(eq(story.authorId, userId), isNull(story.deletedAt)));
      if (told) throw new Refused(told === 1 ? "They added a story on this site. Turn the account off instead, so their name stays on it." : "They added {n} stories on this site. Turn the account off instead, so their name stays on them.", { n: told });
      await tx.update(story).set({ authorId: me.id, updatedAt: sql`${story.updatedAt}` }).where(eq(story.authorId, userId));
      await together([family, person, marriage, parentChild, event, place, media, story, source].map((table) => tx.update(table).set({ createdBy: me.id, updatedAt: sql`${table.updatedAt}` }).where(eq(table.createdBy, userId))));
      await accessLine(tx, { by: me.id, did: "deleted", whom: userId });
      await tx.delete(user).where(eq(user.id, userId)); // also ends their sessions, ownership and link to a person
    });
    revalidatePath("/", "layout");
  });
}
