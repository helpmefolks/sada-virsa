"use server";

import { randomInt } from "node:crypto";
import { APIError } from "better-auth/api";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireAdmin } from "@/lib/access";
import { auth } from "@/lib/auth";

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
