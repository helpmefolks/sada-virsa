import { preconnect } from "react-dom";
import { requireRights } from "@/lib/access";
import { Shell } from "./shell";
import "./dock.css";
import "./sea.css";
import "./tree.css";
import "./help.css";

// Loads every family this person may see, once. Moving between trees and the sea only changes the address, so nothing has to load again.
export default async function TreeLayout({ children }: { children: React.ReactNode }) {
  const { user, admin, view: world, seen, linked, owners, accounts, editFamily, editPerson, editMarriage, addTo } = await requireRights();
  // Photos come from another server, so the browser starts connecting to it early
  if (world.photos.length) preconnect(new URL(world.photos[0].small).origin);
  const ids = (list: { id: string }[], allowed: (id: string) => boolean) => list.map((x) => x.id).filter(allowed);
  // An email is only needed to tell apart two accounts with the same name
  const label = (a: { name: string; email: string }) => (accounts.filter((x) => x.name === a.name).length > 1 ? `${a.name} (${a.email})` : a.name);
  const ownersOf = (id: string) => accounts.filter((a) => owners.some((o) => o.familyId === id && o.userId === a.id));
  const mine = ids(world.families, editFamily);
  const brief = (a: (typeof accounts)[number]) => ({ id: a.id, label: label(a), off: !!a.off });
  return (
    <Shell
      world={world}
      you={seen.person(linked.get(user.id) ?? "")?.id ?? null}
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
