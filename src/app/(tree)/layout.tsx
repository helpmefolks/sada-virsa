import { requireRights } from "@/lib/access";
import { Shell } from "./shell";
import "./sea.css";
import "./tree.css";

// Loads every family once. Moving between trees and the sea only changes the address, so nothing has to load again.
export default async function TreeLayout({ children }: { children: React.ReactNode }) {
  const { user, admin, world, linked, editFamily, editPerson, editMarriage, addTo } = await requireRights();
  const ids = (list: { id: string }[], allowed: (id: string) => boolean) => list.map((x) => x.id).filter(allowed);
  return (
    <Shell
      world={world}
      you={linked.get(user.id) ?? null}
      admin={admin}
      can={{
        families: ids(world.families, editFamily),
        edit: [...ids(world.people, editPerson), ...ids(world.marriages, editMarriage)],
        addTo: ids(world.families, addTo),
      }}
    >
      {children}
    </Shell>
  );
}
