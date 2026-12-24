// The story of a family tree, year by year: who arrives, who marries and what happened. Nothing here is stored.
import type { LooseDate } from "./dates";
import type { Graph, Happening, Marriage } from "./world";

export type Scene = { year: number; born: string[]; wed: Marriage[]; events: Happening[]; who: string[] };
export type Tale = { from: Map<string, number>; wed: Map<string, number>; scenes: Scene[] };

const year = (d: LooseDate | null | undefined) => (d ? Number(d.date.slice(0, 4)) : null);

// ids: everyone in the tree. families: the one the tree is about, and any opened inside it
export function taleOf(graph: Graph, ids: string[], families: string[]): Tale {
  const here = new Set(ids.filter((id) => graph.person(id)));
  const near = (people: { id: string }[]) => people.map((p) => p.id).filter((id) => here.has(id));
  const birth = (id: string) => year(graph.person(id)!.birth);
  const weddings = graph.allMarriages.filter((m) => here.has(m.a) && here.has(m.b));
  // Those from another family arrive when they marry, everyone else when they are born
  const joins = (id: string) => !families.includes(graph.person(id)!.homeFamilyId ?? "") && !near(graph.parents(id)).length && graph.partners(id).some((p) => here.has(p));

  const from = new Map<string, number>();
  const know = (id: string, y: number | null | undefined) => y != null && Number.isFinite(y) && from.set(id, y);
  for (const id of here) know(id, joins(id) ? Math.min(...weddings.filter((m) => m.a === id || m.b === id).map((m) => year(m.date) ?? Infinity)) : birth(id));
  // Without a date, close to their nearest relatives
  for (let found = true; found; ) {
    found = false;
    for (const id of here) {
      if (from.has(id)) continue;
      const of = (list: string[]) => list.flatMap((p) => from.get(p) ?? []);
      const children = of(near(graph.children(id)));
      const parents = of(near(graph.parents(id)));
      const brothers = of(near(graph.parents(id).flatMap((p) => graph.children(p.id))));
      const partners = of(graph.partners(id).filter((p) => here.has(p)));
      if (joins(id)) know(id, children.length ? Math.min(...children) - 1 : partners.length ? partners[0] + 23 : null);
      else know(id, brothers.length ? Math.max(...brothers) : children.length ? Math.min(...children) - 25 : parents.length ? Math.max(...parents) + 2 : partners.length ? partners[0] : null);
      found ||= from.has(id);
    }
  }
  const first = Math.min(...from.values());
  for (const id of here) if (!from.has(id)) know(id, first);
  // Parents are there before their children
  for (let moved = true; moved; ) {
    moved = false;
    for (const id of here)
      for (const parent of near(graph.parents(id)))
        if (from.get(parent)! > from.get(id)!) {
          from.set(parent, from.get(id)!);
          moved = true;
        }
  }

  const wed = new Map(weddings.map((m) => [m.id, Math.max(from.get(m.a)!, from.get(m.b)!, year(m.date) ?? 0)]));
  const events = graph.eventsOf(families[0]).filter((e) => e.date);
  const years = [...new Set([...from.values(), ...wed.values(), ...events.map((e) => year(e.date)!)])].filter(Number.isFinite).sort((a, b) => a - b);
  const scenes = years.map((y) => {
    const born = [...here].filter((id) => !joins(id) && from.get(id) === y && birth(id) === y);
    const now = weddings.filter((m) => wed.get(m.id) === y && year(m.date) === y);
    return { year: y, born, wed: now, events: events.filter((e) => year(e.date) === y), who: [...[...here].filter((id) => from.get(id) === y), ...now.flatMap((m) => [m.a, m.b])] };
  });
  return { from, wed, scenes };
}
