import { asc } from "drizzle-orm";
import { db } from "@/db";
import { user as accountTable } from "@/db/schema";
import { requireRights } from "@/lib/access";
import { Shell } from "./shell";
import "./sea.css";
import "./tree.css";

// Loads every family once. Moving between trees and the sea only changes the address, so nothing has to load again.
export default async function TreeLayout({ children }: { children: React.ReactNode }) {
  const { user, admin, world, linked, owners, editFamily, editPerson, editMarriage, addTo } = await requireRights();
  const ids = (list: { id: string }[], allowed: (id: string) => boolean) => list.map((x) => x.id).filter(allowed);
  const accounts = await db.select({ id: accountTable.id, name: accountTable.name, email: accountTable.email, off: accountTable.banned }).from(accountTable).orderBy(asc(accountTable.name));
  // An email is only needed to tell apart two accounts with the same name
  const label = (a: { name: string; email: string }) => (accounts.filter((x) => x.name === a.name).length > 1 ? `${a.name} (${a.email})` : a.name);
  const ownersOf = (id: string) => accounts.filter((a) => owners.some((o) => o.familyId === id && o.userId === a.id));
  const mine = ids(world.families, editFamily);
  const brief = (a: (typeof accounts)[number]) => ({ id: a.id, label: label(a), off: !!a.off });
  return (
    <Shell
      world={world}
      you={linked.get(user.id) ?? null}
      admin={admin}
      can={{
        families: mine,
        edit: [...ids(world.people, editPerson), ...ids(world.marriages, editMarriage)],
        addTo: ids(world.families, addTo),
        owners: Object.fromEntries(world.families.map((f) => [f.id, ownersOf(f.id).filter((a) => !a.off).map((a) => a.name)])),
        care: { admin, owners: Object.fromEntries(mine.map((id) => [id, ownersOf(id).map(brief)])), accounts: mine.length ? accounts.map(brief) : [] },
      }}
    >
      {children}
    </Shell>
  );
}
