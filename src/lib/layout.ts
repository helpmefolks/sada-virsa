// Works out where everyone in one family's tree goes. Nothing here is stored.
import type { Graph, Marriage, Person } from "./world";

export const W = 138; // room for one person
export const ROW = 292; // from one generation to the next
export const MID = 52; // height of the rings, from the top of a portrait
export const BAR = 203; // height of the line that children hang from
const GAP = 26;
export const FEET = 66;

export type Spot = { x: number; y: number; gen: number };
export type Union = {
  key: string;
  a: string;
  b: string | null; // null when only one parent is known
  // beside: next to each other. over: someone stands between them. far: they each stand in their own branch.
  shape: "beside" | "over" | "far" | "alone";
  marriage: Marriage | null;
  nth: number; // 1st, 2nd... or 0 when there was only one
  kids: string[];
  count: number; // children who can be folded away
  folded: boolean;
  level: number; // lowers the line when it would run into another
};
// A window onto another family. up: above someone born there. down: below a couple whose children belong there. child: among their other children.
export type Door = { key: string; familyId: string; place: "up" | "down" | "child"; at: string; count: number };
export type Layout = ReturnType<typeof layout>;

// One couple (or person) with everyone below them. x is the distance from the middle of the couple above.
// edges: how far left and right it reaches at each generation, so branches can sit close without touching.
type Unit = { row: string[]; unions: Union[]; kids: { unit: Unit | string; x: number }[]; edges: [number, number][] };
const pairKey = (a: string, b: string) => [a, b].sort().join("+");

// also: other families opened inside this tree
export function layout(graph: Graph, familyId: string, folded: Set<string>, hold?: { id: string; x: number; y: number }, also: string[] = []) {
  const families = new Set([familyId, ...also]);
  const home = (id: string) => graph.person(id)?.homeFamilyId ?? null;
  const mine = (id: string) => families.has(home(id) ?? "");
  const open = (id: string) => home(id) === null || mine(id); // not known to belong to another family
  // Born here, or with no known family but closest to this one
  const ours = new Set(graph.people.filter((p) => families.has(graph.familyOf(p.id) ?? "")).map((p) => p.id));
  const core = graph.people.filter((p) => mine(p.id)).map((p) => p.id);
  const born = new Map<string, number>();
  for (const p of graph.people) if (p.homeFamilyId) born.set(p.homeFamilyId, (born.get(p.homeFamilyId) ?? 0) + 1);

  // The parents someone stands under in this tree. A parent from another family is shown only when no other is known.
  const above = (id: string) => {
    const parents = graph.parents(id);
    if (!mine(id)) return home(id) === null ? parents.filter((p) => ours.has(p.id)) : [];
    const near = parents.filter((p) => open(p.id));
    return near.length ? near : parents.slice(0, 1);
  };
  const underParents = (id: string) => above(id).length > 0;

  const placed = new Set<string>();
  const joined = new Set<string>();
  const doors: Door[] = [];
  const doorCount = (g: string | null): g is string => !!g && !families.has(g) && !!graph.family(g);

  function unit(id: string): Unit {
    placed.add(id);
    const row = [id];
    const unions: Union[] = [];
    const kids: { union: Union; ids: string[] }[] = [];

    const join = (a: string, b: string | null, shape: Union["shape"], onlyMine = false) => {
      const key = b ? pairKey(a, b) : a;
      if (joined.has(key)) return;
      joined.add(key);
      const marriage = b ? (graph.marriages(a).find((m) => m.a === b || m.b === b) ?? null) : null;
      const turn = [a, b].map((p) => (p && marriage && graph.marriages(p).length > 1 ? graph.marriages(p).indexOf(marriage) + 1 : 0)).find(Boolean) ?? 0;
      const all = graph.children(a).filter((c) => (b ? graph.parents(c.id).some((p) => p.id === b) : graph.parents(c.id).length === 1));
      const own = all.filter((c) => (onlyMine ? ours.has(c.id) : open(c.id)) && !placed.has(c.id)).map((c) => c.id);
      const union: Union = { key, a, b, shape, marriage, nth: turn, kids: [], count: own.length, folded: folded.has(key), level: 0 };
      unions.push(union);
      kids.push({ union, ids: own });
      const elsewhere = new Map<string, number>();
      for (const c of all) if (doorCount(home(c.id))) elsewhere.set(home(c.id)!, (elsewhere.get(home(c.id)!) ?? 0) + 1);
      for (const [g, count] of elsewhere) {
        const alone = !own.length && elsewhere.size === 1;
        doors.push({ key: `${key}>${g}`, familyId: g, place: alone ? "down" : "child", at: key, count });
      }
    };

    const partners = graph.partners(id);
    const beside = partners.filter((p) => !placed.has(p) && !underParents(p));
    beside.forEach((p) => placed.add(p));
    if (beside.length === 1) {
      const [p] = beside;
      // Men on the left, so a couple stands the same way in both of their families' trees
      if (graph.person(p)!.gender === "male" || graph.person(id)!.gender === "female") row.unshift(p);
      else row.push(p);
    } else beside.forEach((p, i) => (i ? row.push(p) : row.unshift(p)));
    const near = (a: string, b: string) => (Math.abs(row.indexOf(a) - row.indexOf(b)) === 1 ? "beside" : "over");
    for (const p of partners) join(id, p, beside.includes(p) ? near(id, p) : "far");
    join(id, null, "alone");

    // Then the other marriages of the husbands and wives. For someone from another family, only those with children here.
    const queue = [...beside];
    for (const p of queue) {
      const native = mine(p);
      const has = (other: string | null) =>
        graph.children(p).some((c) => ours.has(c.id) && !placed.has(c.id) && (other ? graph.parents(c.id).some((x) => x.id === other) : graph.parents(c.id).length === 1));
      for (const other of graph.partners(p)) {
        if (joined.has(pairKey(p, other)) || !(native || has(other))) continue;
        if (placed.has(other) || underParents(other)) {
          join(p, other, row.includes(other) ? near(p, other) : "far", !native);
          continue;
        }
        placed.add(other);
        row.push(other);
        queue.push(other);
        join(p, other, near(p, other), !native);
      }
      if (native || has(null)) join(p, null, "alone", !native);
    }

    // Children stand in the same order as the couples above them
    const order = (u: Union) => {
      const a = row.indexOf(u.a);
      const b = u.b && u.shape !== "far" ? row.indexOf(u.b) : a;
      return u.shape === "over" ? b - 0.5 * Math.sign(b - a) : (a + b) / 2;
    };
    const units: (Unit | string)[] = [];
    for (const { union, ids } of kids.sort((x, y) => order(x.union) - order(y.union))) {
      const under = ids.filter((k) => !placed.has(k)).map((k) => [k, unit(k)] as const);
      if (!union.folded) {
        union.kids = under.map(([k]) => k);
        units.push(...under.map(([, u]) => u));
      }
      for (const d of doors) if (d.place === "child" && d.at === union.key && !union.folded) units.push(d.key);
    }

    // Set the children side by side, each as close as the branch before allows, then centre them
    const taken: [number, number][] = [];
    const placedKids = units.map((u) => {
      const edges: [number, number][] = typeof u === "string" ? [[-45, 145]] : u.edges;
      const x = Math.max(...edges.map(([left], d) => (taken[d] ? taken[d][1] + GAP - left : -Infinity)));
      const at = Number.isFinite(x) ? x : 0;
      edges.forEach(([left, right], d) => (taken[d] = [Math.min(taken[d]?.[0] ?? Infinity, at + left), Math.max(taken[d]?.[1] ?? -Infinity, at + right)]));
      return { unit: u, x: at };
    });
    const middle = taken.length ? (taken[0][0] + taken[0][1]) / 2 : 0;
    for (const k of placedKids) k.x -= middle;
    const below = taken.map(([l, r]): [number, number] => [l - middle, r - middle]);
    const half = (row.length * W) / 2;
    const spots = Object.fromEntries(row.map((p, i) => [p, { x: (i + 0.5) * W - half }]));
    for (const u of unions) {
      // Room for the line down to the children, and for a window below a couple
      const x = knotX(u, spots);
      const window = doors.some((d) => d.place === "down" && d.at === u.key);
      if (!window && !below.length) continue;
      const [l, r] = window ? [x - 60, x + 130] : [x - 10, x + 10];
      below[0] = [Math.min(below[0]?.[0] ?? l, l), Math.max(below[0]?.[1] ?? r, r)];
    }
    return { row, unions, kids: placedKids, edges: [[-half, half], ...below] };
  }

  // The oldest known person above someone, as far as this family goes
  const top = (id: string) => {
    const seen = new Set([id]);
    for (let at = id; ; ) {
      const parents = above(at).filter((p) => !seen.has(p.id));
      const next = parents.find((p) => mine(p.id)) ?? parents[0];
      if (!next) return at;
      seen.add((at = next.id));
    }
  };
  const size = (id: string, seen = new Set<string>()): number => {
    if (seen.has(id)) return 0;
    seen.add(id);
    return 1 + graph.children(id).reduce((s, c) => s + (open(c.id) ? size(c.id, seen) : 0), 0);
  };
  const main = new Set(core.filter((id) => home(id) === familyId).map(top));
  const tops = [...new Set(core.map(top))].map((id) => ({ id, size: size(id) })).sort((a, b) => Number(main.has(b.id)) - Number(main.has(a.id)) || b.size - a.size);
  // Someone who married into a branch stands there, not in a branch of their own
  const roots = tops.filter((t) => !graph.partners(t.id).some((p) => mine(p) && underParents(p)));
  // People with no known family who belong here only through a relative
  const others = [...ours].filter((id) => !mine(id));
  const branches: { id: string; unit: Unit }[] = [];
  for (const id of [...roots.map((t) => t.id), ...tops.map((t) => t.id), ...core, ...others]) if (!placed.has(id)) branches.push({ id, unit: unit(id) });

  // Separate branches start at the generation their birth years suggest
  const year = (p?: Person) => (p?.birth ? Number(p.birth.date.slice(0, 4)) : null);
  const first = year(graph.person(branches[0]?.id));
  const steps: number[] = [];
  const gens: Map<string, number>[] = [];
  const ties: (string | undefined)[] = []; // who in an earlier branch someone here married
  branches.forEach(({ id, unit: u }, i) => {
    const y = year(graph.person(id));
    steps[i] = first && y ? Math.round((y - first) / 28) : 0;
    const gen = (gens[i] = new Map<string, number>());
    const walk = (at: Unit, n: number) => {
      at.row.forEach((p) => gen.set(p, n));
      at.kids.forEach((k) => typeof k.unit !== "string" && walk(k.unit, n + 1));
    };
    walk(u, 0);
    if (!also.length) return;
    // A family opened here stands level with the marriage that joins it
    for (const [p, n] of gen)
      for (const partner of graph.partners(p)) {
        const j = gens.findIndex((g, k) => k < i && g.has(partner));
        if (j < 0) continue;
        steps[i] = steps[j] + gens[j].get(partner)! - n;
        ties[i] = partner;
        return;
      }
  });
  const lift = Math.min(0, ...steps);

  const at: Record<string, Spot> = {};
  const unions: Union[] = [];
  const put = (u: Unit, middle: number, gen: number) => {
    u.row.forEach((id, i) => (at[id] = { x: middle + (i + 0.5 - u.row.length / 2) * W, y: gen * ROW, gen }));
    unions.push(...u.unions);
    for (const { unit: kid, x } of u.kids)
      if (typeof kid === "string") at[kid] = { x: middle + x, y: (gen + 1) * ROW + 10, gen: gen + 1 };
      else put(kid, middle + x, gen + 1);
    // Lines must not run into each other. One that another line comes down through goes lower.
    const lines = u.unions.flatMap((union) => {
      const ends = [...union.kids, ...doors.filter((d) => d.place === "child" && d.at === union.key).map((d) => d.key)].filter((k) => at[k]);
      const knot = knotX(union, at);
      const xs = [knot, ...ends.map((k) => at[k].x)];
      return ends.length ? [{ union, knot, from: Math.min(...xs) - 6, to: Math.max(...xs) + 6 }] : [];
    });
    const meet = (a: (typeof lines)[0], b: (typeof lines)[0]) => a.from <= b.to && b.from <= a.to;
    const through = (l: (typeof lines)[0]) => lines.filter((o) => o !== l && o.from <= l.knot && l.knot <= o.to).length;
    const set: typeof lines = [];
    for (const l of lines.sort((a, b) => through(b) - through(a))) {
      while (set.some((o) => o.union.level === l.union.level && meet(o, l))) l.union.level++;
      set.push(l);
    }
  };
  // Side by side, a family opened here on the side of the marriage that joins it
  let [from, to] = [0, 0];
  branches.forEach(({ unit: u }, i) => {
    const left = Math.min(...u.edges.map(([l]) => l));
    const right = Math.max(...u.edges.map(([, r]) => r));
    const tie = ties[i];
    const before = tie && at[tie].x < (from + to) / 2;
    put(u, before ? from - GAP * 3 - right : to - left, steps[i] - lift);
    if (before) from -= right - left + GAP * 3;
    else to += right - left + GAP * 3;
  });

  // Marriages between two people who both stand here for other reasons
  for (const m of graph.allMarriages)
    if (at[m.a] && at[m.b] && !joined.has(pairKey(m.a, m.b)))
      unions.push({ key: pairKey(m.a, m.b), a: m.a, b: m.b, shape: "far", marriage: m, nth: 0, kids: [], count: 0, folded: false, level: 0 });
  // Windows below people who are folded away go with them
  const drawn = new Map(unions.map((u) => [u.key, u]));
  const shown = doors.filter((d) => (d.place === "child" ? at[d.key] : drawn.has(d.at)));

  // Above someone who joined this family, where their own parents would be
  for (const id of Object.keys(at)) {
    if (!graph.person(id) || underParents(id)) continue;
    const own = home(id);
    const g = own && !families.has(own) ? own : graph.parents(id).map((p) => home(p.id)).find(doorCount);
    if (!doorCount(g ?? null) || (born.get(g!) ?? 0) < 2) continue;
    if (shown.some((d) => d.familyId === g && d.place !== "up" && unions.some((u) => u.key === d.at && (u.a === id || u.b === id)))) continue;
    shown.push({ key: `${id}^${g}`, familyId: g!, place: "up", at: id, count: 0 });
  }

  // Keep one person where they were, so the tree changes around them
  const spot = hold && at[hold.id];
  const dx = spot ? hold.x - spot.x : 0;
  const dy = spot ? hold.y - spot.y : 0;
  for (const s of Object.values(at)) {
    s.x += dx;
    s.y += dy;
  }
  const spots = Object.values(at);
  const last = Math.max(0, ...spots.map((s) => s.gen));
  const deep = Math.max(last, ...shown.filter((d) => d.place === "down").map((d) => at[drawn.get(d.at)!.a].gen + 0.55));
  const hills = Array.from({ length: last + 1 }, (_, gen) => ({
    y: dy + gen * ROW + FEET,
    busy: [
      ...spots.filter((s) => s.gen === gen).map((s) => [s.x - 70, s.x + 70]),
      ...shown
        .filter((d) => d.place === "down")
        .map((d) => drawn.get(d.at)!)
        .filter((u) => at[u.a].gen === gen - 1)
        .map((u) => [knotX(u, at) - 90, knotX(u, at) + 90]),
    ],
  }));
  const xs = spots.length ? spots.map((s) => s.x) : [dx];
  const lead = branches[0]?.unit.row.map((id) => at[id].x) ?? [dx];
  return {
    at,
    unions,
    doors: shown,
    hills,
    centre: lead.reduce((s, v) => s + v, 0) / lead.length,
    x0: Math.min(...xs) - 74,
    x1: Math.max(...xs) + 74,
    y0: dy - 96,
    y1: dy + deep * ROW + 168,
  };
}

// The same tree with more room between people and generations, to fill a sheet of paper
export function spread(tree: Layout, across: number, row: number): Layout {
  const more = row - ROW;
  return {
    ...tree,
    at: Object.fromEntries(Object.entries(tree.at).map(([id, s]) => [id, { ...s, x: s.x * across, y: s.y + s.gen * more }])),
    hills: tree.hills.map((h, gen) => ({
      y: h.y + gen * more,
      busy: h.busy.map(([l, r]) => [l, r].map((x) => x + ((l + r) / 2) * (across - 1))),
    })),
    centre: tree.centre * across,
    x0: (tree.x0 + 74) * across - 74,
    x1: (tree.x1 - 74) * across + 74,
    y1: tree.y1 + ((tree.y1 - 168) / ROW) * more,
  };
}

// Where a couple's line to their children starts
export function knotX(u: Union, at: Record<string, { x: number }>) {
  const a = at[u.a].x;
  if (!u.b || u.shape === "far" || u.shape === "alone" || !at[u.b]) return a;
  const b = at[u.b].x;
  return u.shape === "over" ? b - (Math.sign(b - a) * W) / 2 : (a + b) / 2;
}
