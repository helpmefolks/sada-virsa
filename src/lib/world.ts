// Every family, person, marriage and parent link, and simple ways to walk between them.
// Safe to use in the browser: it holds nothing about accounts.
import type { LooseDate } from "./dates";
import type { Landscape } from "./landscapes";

export type Family = { id: string; surname: string; origin: string | null; landscape: Landscape };
export type Person = {
  id: string;
  homeFamilyId: string | null;
  birthName: string;
  currentName: string | null;
  nickname: string | null;
  gender: "male" | "female" | "other" | null;
  lifeStatus: "living" | "deceased" | "unknown";
  birthOrder: number | null;
  bio: string | null;
  birth: LooseDate | null;
  death: LooseDate | null;
};
export type Marriage = { id: string; a: string; b: string; status: "current" | "divorced" | "unknown"; date: LooseDate | null };
export type World = { families: Family[]; people: Person[]; marriages: Marriage[]; links: { parentId: string; childId: string }[] };

export const nameOf = (p: Person) => p.currentName || p.birthName;

const bySibling = (a: Person, b: Person) =>
  a.birthOrder && b.birthOrder ? a.birthOrder - b.birthOrder : (a.birth?.date ?? "9999").localeCompare(b.birth?.date ?? "9999");

export function connect(world: World) {
  const people = new Map(world.people.map((p) => [p.id, p]));
  const families = new Map(world.families.map((f) => [f.id, f]));
  const parentIds = new Map<string, string[]>();
  const childIds = new Map<string, string[]>();
  const marriageLists = new Map<string, Marriage[]>();
  const add = <T>(map: Map<string, T[]>, key: string, value: T) => map.set(key, [...(map.get(key) ?? []), value]);
  for (const l of world.links) {
    add(parentIds, l.childId, l.parentId);
    add(childIds, l.parentId, l.childId);
  }
  for (const m of world.marriages) {
    add(marriageLists, m.a, m);
    add(marriageLists, m.b, m);
  }
  const find = (ids: string[] = []) => ids.flatMap((id) => people.get(id) ?? []);

  const graph = {
    families: world.families,
    people: world.people,
    allMarriages: world.marriages,
    person: (id: string) => people.get(id),
    family: (id: string | null) => (id ? families.get(id) : undefined),
    // Father first
    parents: (id: string) => find(parentIds.get(id)).sort((a, b) => Number(a.gender === "female") - Number(b.gender === "female")),
    children: (id: string) => find(childIds.get(id)).sort(bySibling),
    marriages: (id: string) => marriageLists.get(id) ?? [],
    partner: (m: Marriage, id: string) => people.get(m.a === id ? m.b : m.a)!,
    // Husbands and wives in order, then anyone they had children with
    partners(id: string) {
      const married = graph.marriages(id).map((m) => graph.partner(m, id).id);
      const others = graph.children(id).flatMap((c) => parentIds.get(c.id)!.filter((p) => p !== id));
      return [...new Set([...married, ...others])];
    },
    // The family whose tree shows this person: their own, or the closest relative's
    familyOf(id: string) {
      const seen = new Set([id]);
      for (const at of seen) {
        const home = people.get(at)?.homeFamilyId;
        if (home) return home;
        for (const next of [...graph.partners(at), ...(childIds.get(at) ?? []), ...(parentIds.get(at) ?? [])]) seen.add(next);
      }
      return null;
    },
    // Children of this person who have no other parent recorded
    withOneParent: (id: string, except?: string) =>
      graph.children(id).filter((c) => parentIds.get(c.id)!.length === 1 && c.id !== except),
  };
  return graph;
}
export type Graph = ReturnType<typeof connect>;

// People a change would leave outside every tree, where nobody could find them again
export function leftOut(before: World, after: World) {
  const [was, now] = [connect(before), connect(after)];
  return after.people.filter((p) => !now.familyOf(p.id) && was.familyOf(p.id));
}
