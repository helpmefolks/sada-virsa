// The one place that decides who may do what. Every page and action starts with one of these.
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";

export const getUser = cache(async () => (await auth.api.getSession({ headers: await headers() }))?.user ?? null);

export async function requireUser() {
  return (await getUser()) ?? redirect("/login");
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/");
  return user;
}
