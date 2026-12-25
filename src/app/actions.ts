"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/access";
import { noteAccess } from "@/lib/access-log";
import { auth } from "@/lib/auth";
import { getT } from "@/lib/server-language";

export type Result = { error?: string; done?: boolean } | null;

export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}

export async function changePassword(_: Result, form: FormData): Promise<Result> {
  const me = await requireUser();
  const t = await getT();
  const currentPassword = String(form.get("current") ?? "");
  const newPassword = String(form.get("new") ?? "");
  if (newPassword.length < 8) return { error: t("Use at least 8 characters.") };
  if (newPassword !== form.get("repeat")) return { error: t("The two new passwords are different.") };
  try {
    await auth.api.changePassword({
      headers: await headers(),
      body: { currentPassword, newPassword, revokeOtherSessions: true },
    });
    await noteAccess({ by: me.id, did: "password-changed", whom: me.id });
    return { done: true };
  } catch (e) {
    if (e instanceof APIError && e.body?.code === "INVALID_PASSWORD") return { error: t("Your current password is not right.") };
    if (e instanceof APIError) return { error: e.message };
    throw e;
  }
}
