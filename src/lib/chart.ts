// Works out where the islands and the routes between them go on the sea of all families. Nothing here is stored.
import { type Family, type Graph, type Marriage } from "./world";

export type Island = { family: Family; people: number; small: boolean; size: number; x: number; y: number };
type Route = { key: string; a: string; b: string; marriages: Marriage[]; line: string; x: number; y: number };
type Point = { x: number; y: number };
type Box = Point & { w: number; h: number }; // half its width and height

export const FACES = 3; // couples shown on one route before "+2"

// Families joined by a marriage, once for each pair of families
function crossings(graph: Graph) {
  const pairs = new Map<string, { key: string; a: string; b: string; marriages: Marriage[] }>();
  for (const m of graph.allMarriages) {
    const [a, b] = [m.a, m.b].map((id) => graph.family(graph.person(id)!.homeFamilyId)?.id).sort();
    if (!a || !b || a === b) continue;
    const key = `${a}+${b}`;
    if (!pairs.has(key)) pairs.set(key, { key, a, b, marriages: [] });
    pairs.get(key)!.marriages.push(m);
  }
  return [...pairs.values()];
}

const meet = (a: Box, b: Box, gap = 0) => Math.abs(a.x - b.x) < a.w + b.w + gap && Math.abs(a.y - b.y) < a.h + b.h + gap;
const inside = (p: Point, b: Box, gap: number) => Math.abs(p.x - b.x) < b.w + gap && Math.abs(p.y - b.y) < b.h + gap;
const steps = Array.from({ length: 19 }, (_, i) => 0.05 + i * 0.05);

// A gentle curve from one island to another
function curve(a: Point, b: Point, bend: number) {
  const mx = (a.x + b.x) / 2 + (b.y - a.y) * bend;
  const my = (a.y + b.y) / 2 - (b.x - a.x) * bend;
  const at = (t: number) => ({ x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * mx + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * my + t * t * b.y });
  // The line is only written out at the end, not for every place that is tried
  const line = () => `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  const points = steps.map(at);
  const [x0, x1, y0, y1] = [Math.min(a.x, b.x, mx), Math.max(a.x, b.x, mx), Math.min(a.y, b.y, my), Math.max(a.y, b.y, my)];
  // Whether it passes through a box. Most are nowhere near it, which is quick to see.
  const crosses = (q: Box, gap: number) =>
    q.x + q.w + gap > x0 && q.x - q.w - gap < x1 && q.y + q.h + gap > y0 && q.y - q.h - gap < y1 && points.some((p) => inside(p, q, gap));
  return { line, crosses, middle: at(0.5) };
}

type Chart = { islands: Island[]; routes: Route[]; width: number; height: number };
const drawn = new Map<string, Chart>();

// With an own family, that island is in the very middle and the others gather around it
export function chart(graph: Graph, screen: number, height: number, own: string | null = null) {
  // Worked out again only when something on it has changed
  const key = JSON.stringify([screen, height, own, graph.families, graph.allMarriages, graph.people.map((p) => [p.id, p.homeFamilyId])]);
  let made = drawn.get(key);
  if (!made) {
    if (drawn.size > 7) drawn.clear();
    drawn.set(key, (made = seatAll(graph, screen, height, own)));
  }
  return made;
}

function seatAll(graph: Graph, screen: number, height: number, own: string | null, wider = 0): Chart {
  const phone = screen <= 760;
  const top = phone ? 122 : 96;
  const foot = phone ? 78 : 40; // so “Made by” stands under the lowest island
  const pairs = crossings(graph);
  // With many routes a phone is too narrow, so the sea is wider and moves sideways too
  const width = phone && pairs.length > 14 ? Math.max(screen, 440 + pairs.length * 13) + wider : screen + wider;
  const count = new Map<string, number>();
  for (const p of graph.people) if (p.homeFamilyId) count.set(p.homeFamilyId, (count.get(p.homeFamilyId) ?? 0) + 1);
  const most = Math.max(1, ...count.values());
  const big = graph.families.filter((f) => (count.get(f.id) ?? 0) > 2).length;
  const full = phone ? (pairs.length > 6 ? 138 : 176) : Math.max(210, Math.min(360, Math.sqrt((width * height) / Math.max(3, big)) * 0.56));

  const isles = new Map<string, Island & Box>();
  for (const family of graph.families) {
    const people = count.get(family.id) ?? 0;
    const small = people <= 2 && big > 0;
    const size = small ? (phone ? 66 : 96) : full * (0.82 + (0.18 * people) / most);
    // Room for the land, with its name ("’s Family" is 9 letters) count and place below, and "Your family" above
    const name = (family.surname.length + 9) * (small ? 4.4 : 0) + 6;
    const from = family.from ? Math.min(66, family.from.name.length * 3.6 + 14) : 0;
    isles.set(family.id, { family, people, small, size, x: 0, y: 0, w: Math.max(size / 2, name, from), h: size * 0.36 + (small ? (phone ? 30 : 36) : phone ? 15 : 19) + (from && 16) + (family.id === own ? 24 : 0) });
  }
  const seat = (id: string) => isles.get(id)!;
  const faces = (r: { marriages: Marriage[] }): Omit<Box, keyof Point> => {
    const n = Math.min(FACES, r.marriages.length);
    return { w: phone ? n * 24 : n > 1 ? n * 48 : 62, h: phone ? 16 : n > 1 ? 30 : 38 };
  };

  // Most joined families first, each followed by those it is joined to
  const joined = new Map(graph.families.map((f) => [f.id, pairs.filter((p) => p.a === f.id || p.b === f.id)]));
  const other = (p: { a: string; b: string }, id: string) => (p.a === id ? p.b : p.a);
  const rank = [...graph.families].sort((p, q) => joined.get(q.id)!.length - joined.get(p.id)!.length || seat(q.id).people - seat(p.id).people).map((f) => f.id);
  if (own) rank.sort((a, b) => Number(b === own) - Number(a === own));
  const order: string[] = [];
  for (const start of rank) {
    const queue = order.includes(start) ? [] : [start];
    for (const id of queue) {
      order.push(id);
      const next = joined.get(id)!.map((p) => other(p, id)).filter((k) => !order.includes(k) && !queue.includes(k));
      queue.push(...next.sort((p, q) => rank.indexOf(p) - rank.indexOf(q)));
    }
  }

  const placed = new Set<string>();
  const bends = new Map<string, number>();
  const draw = (p: (typeof pairs)[0], bend = bends.get(p.key) ?? 0.12) => curve(seat(p.a), seat(p.b), bend);
  // What is wrong with one route: islands or couples in its way
  const trouble = (p: (typeof pairs)[0], c: ReturnType<typeof curve>, limit = Infinity) => {
    const pair: Box = { ...c.middle, ...faces(p) };
    let bad = Math.max(0, pair.w + 14 - pair.x, pair.x + pair.w + 14 - width) * 30;
    for (const id of placed) {
      const isle = seat(id);
      if (meet(pair, isle, 4)) bad += 1500;
      if (id !== p.a && id !== p.b && c.crosses(isle, 6)) bad += 3000;
      if (bad > limit) return bad;
    }
    return bad;
  };
  const between = () => pairs.filter((p) => placed.has(p.a) && placed.has(p.b));

  // Tries places around those already there and keeps the best
  function settle(id: string) {
    if (id === own && placed.size > 1) return; // the middle stays the middle
    const me = seat(id);
    placed.delete(id);
    const others = [...placed].map(seat);
    const rest = between().map((p) => {
      const c = draw(p);
      return { c, box: { ...c.middle, ...faces(p) } };
    });
    placed.add(id);
    const mine = joined.get(id)!.filter((p) => placed.has(other(p, id)));
    const cx = width / 2;
    const cy = own ? 0 : others.length ? others.reduce((s, o) => s + o.y, 0) / others.length : 0;
    const reach = full * 1.7;
    const y0 = others.length ? Math.min(...others.map((o) => o.y)) - reach : 0;
    const y1 = others.length ? Math.max(...others.map((o) => o.y)) + reach : 0;
    const step = phone ? (width > screen ? 32 : 16) : 40;
    let best = { cost: Infinity, x: cx, y: 0 };
    if (id === own) {
      me.x = cx;
      return;
    }
    const edge = me.w + 12;
    const friends = mine.map((p) => seat(other(p, id)));
    const apart = phone ? 135 : 240;
    const gap = phone ? 8 : 16;
    // Joined families close by, everyone gathered in the shape of the screen
    const wish = (x: number, y: number, limit: number) => {
      const down = ((y - cy) * width) / height;
      let cost = Math.sqrt((x - cx) ** 2 + down * down) * (friends.length ? 0.22 : 0.8);
      // With your own island in the middle, the others stay on the screen if they can
      if (own) cost += Math.max(0, me.h + top - y - height / 2, me.h + 40 + y - height / 2) * 4;
      for (const f of friends) {
        if (cost >= limit) return cost;
        cost += Math.abs(Math.sqrt((x - f.x) ** 2 + (y - f.y) ** 2) - apart);
      }
      return cost;
    };
    const free = (x: number, y: number) => {
      me.x = x;
      me.y = y;
      for (const o of others) if (meet(me, o, gap)) return false;
      return true;
    };
    const attempt = (x: number, y: number) => {
      let cost = wish(x, y, best.cost);
      if (cost >= best.cost || !free(x, y)) return;
      for (const r of rest) cost += (r.c.crosses(me, 6) ? 3000 : 0) + (meet(r.box, me, 4) ? 1500 : 0);
      if (cost >= best.cost) return;
      for (const p of mine) {
        const c = draw(p);
        cost += trouble(p, c, best.cost - cost);
        const pair = { ...c.middle, ...faces(p) };
        for (const r of rest) if (meet(r.box, pair)) cost += 900;
        else if (r.c.crosses(pair, 0)) cost += 300;
        if (cost >= best.cost) return;
      }
      best = { cost, x, y };
    };
    const everywhere = (visit: (x: number, y: number) => void) => {
      for (let x = edge; x <= Math.max(edge, width - edge); x += step) for (let y = y0; y <= y1; y += step) visit(x, y);
    };
    // The most wished for place goes first, so most of the others can be passed over quickly
    let first = { cost: Infinity, x: cx, y: 0 };
    everywhere((x, y) => {
      const cost = wish(x, y, first.cost);
      if (cost < first.cost && free(x, y)) first = { cost, x, y };
    });
    if (first.cost < Infinity) attempt(first.x, first.y);
    everywhere(attempt);
    me.x = best.x;
    me.y = best.y;
  }
  // Bends a route the other way, or more, when something is in its way
  const bend = () => {
    for (const p of between()) {
      const boxes = between().filter((o) => o !== p).map((o) => ({ ...draw(o).middle, ...faces(o) }));
      const cost = (k: number) => {
        const c = draw(p, k);
        return trouble(p, c) + boxes.filter((b) => meet(b, { ...c.middle, ...faces(p) })).length * 900 + Math.abs(k) * 100;
      };
      const costs = [0.12, -0.12, 0.28, -0.28, 0.45, -0.45, 0.65, -0.65].map((k) => [k, cost(k)]);
      bends.set(p.key, costs.reduce((a, b) => (b[1] < a[1] ? b : a))[0]);
    }
  };
  for (const id of order) {
    placed.add(id);
    settle(id);
  }
  const tangled = () => pairs.some((p) => trouble(p, draw(p)) >= 1500);
  // Try again until nothing is in the way of anything
  bend();
  for (let round = 0; round < 4 && tangled(); round++) {
    order.forEach(settle);
    bend();
  }

  if (phone && wider < 600 && tangled()) return seatAll(graph, screen, height, own, wider + 200);

  // Spread out to fill the screen, never closer together
  const all = [...isles.values()];
  const box = (list: Box[]) => ({ x0: Math.min(...list.map((i) => i.x - i.w)), x1: Math.max(...list.map((i) => i.x + i.w)), y0: Math.min(...list.map((i) => i.y - i.h)), y1: Math.max(...list.map((i) => i.y + i.h)) });
  const everything = () => box([...all, ...pairs.map((p) => ({ ...draw(p).middle, ...faces(p) }))]);
  let tall = height;
  let wide = width;
  if (all.length) {
    const b = { ...everything(), ...(({ x0, x1 }) => ({ x0, x1 }))(box(all)) };
    const across = own ? 2 * Math.max(seat(own).x - b.x0, b.x1 - seat(own).x) : b.x1 - b.x0;
    const kx = Math.max(1, Math.min(1.5, (width - (phone ? 20 : 80)) / across));
    const ky = Math.max(1, Math.min(1.4, own ? Math.min((height / 2 - top) / Math.max(1, seat(own).y - b.y0), (height / 2 - foot) / Math.max(1, b.y1 - seat(own).y)) : (height - top - foot) / (b.y1 - b.y0)));
    const spread = (x: number, y: number) => {
      for (const i of all) {
        i.x *= x;
        i.y *= y;
      }
    };
    const clear = !tangled();
    spread(kx, ky);
    if (clear && tangled()) spread(1 / kx, 1 / ky);
    const c = everything();
    const land = box(all);
    tall = Math.max(height, c.y1 - c.y0 + top + foot);
    let left = width / 2 - (land.x0 + land.x1) / 2;
    let up = top + (tall - top - foot - (c.y1 - c.y0)) / 2 - c.y0;
    if (own) {
      // Enough water on every side to bring this island to the middle of the screen
      const { x, y } = seat(own);
      const side = 12;
      left = Math.max(width / 2, x - c.x0 + side) - x;
      up = Math.max(height / 2, y - c.y0 + top) - y;
      wide = x + left + Math.max(width / 2, c.x1 - x + side);
      tall = y + up + Math.max(height / 2, c.y1 - y + foot);
    }
    for (const i of all) {
      i.x += left;
      i.y += up;
    }
  }
  const routes: Route[] = pairs.map((p) => {
    const { line, middle } = draw(p);
    return { ...p, line: line(), ...middle };
  });
  return { islands: all, routes, width: wide, height: tall };
}
