import { notFound } from "next/navigation";
import { requireRights } from "@/lib/access";
import { Tree } from "./tree";
import "./tree.css";

export default async function FamilyPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, world, graph, linked, editFamily, editPerson, editMarriage, addTo } = await requireRights();
  const family = graph.family((await params).id);
  if (!family) notFound();
  const ids = (list: { id: string }[], allowed: (id: string) => boolean) => list.map((x) => x.id).filter(allowed);
  return (
    <Tree
      key={family.id}
      familyId={family.id}
      world={world}
      you={linked.get(user.id) ?? null}
      can={{
        editFamily: editFamily(family.id),
        edit: [...ids(world.people, editPerson), ...ids(world.marriages, editMarriage)],
        addTo: ids(world.families, addTo),
      }}
    />
  );
}
