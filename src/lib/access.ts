// The one place that decides who may do what. Every page and action starts here.
import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import { load } from "./load";

export const getUser = cache(async () => (await auth.api.getSession({ headers: await headers() }))?.user ?? null);

export async function requireUser() {
  return (await getUser()) ?? redirect("/login");
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/");
  return user;
}

// The signed-in user, the family data, and what this user may change in it
export async function requireRights() {
  if (!getSessionCookie(await headers())) redirect("/login");
  // Both at once to save time. Nothing loaded is used unless the account is good.
  const [user, data] = await Promise.all([requireUser(), load()]);
  const { graph, owners } = data;
  const admin = user.role === "admin";
  const ownersOf = (familyIds: (string | null)[]) => owners.filter((o) => familyIds.includes(o.familyId)).map((o) => o.userId);

  const editFamily = (id: string) => !!graph.family(id) && (admin || ownersOf([id]).includes(user.id));

  // Owners of the birth family. If it is not known or has no owners, owners of the family of a husband, wife or child.
  const editPerson = (id: string) => {
    const person = graph.person(id);
    if (!person) return false;
    if (admin) return true;
    const own = ownersOf([person.homeFamilyId]);
    if (own.length) return own.includes(user.id);
    const near = [...graph.partners(id).map((p) => graph.person(p)!), ...graph.children(id)];
    return ownersOf(near.map((p) => p.homeFamilyId)).includes(user.id);
  };

  // Owners on either side
  const editMarriage = (id: string) => {
    const m = data.world.marriages.find((x) => x.id === id);
    return !!m && (editPerson(m.a) || editPerson(m.b));
  };

  // Whether someone born into this family can be added. A family nobody owns yet is open to whoever is adding a relative.
  const addTo = (familyId: string) => {
    const own = ownersOf([familyId]);
    return admin || !own.length || own.includes(user.id);
  };
  return { user, admin, ...data, editFamily, editPerson, editMarriage, addTo };
}
export type Rights = Awaited<ReturnType<typeof requireRights>>;
