// How people are related. Worked out, never stored.
import { climb, spouseOfKin, yourKin, yourSpouse } from "./kin-words";
import type { T } from "./language";
import { type Graph, nameOf } from "./world";

type Line = Record<string, { steps: number; via: string | null }>;

function ancestors(graph: Graph, id: string, steps = 0, via: string | null = null, out: Line = {}) {
  if (!out[id] || out[id].steps > steps) {
    out[id] = { steps, via };
    for (const p of graph.parents(id)) ancestors(graph, p.id, steps + 1, via ?? p.id, out);
  }
  return out;
}

export function spouseWord(gender: string | null | undefined) {
  return gender === "male" ? "Husband" : gender === "female" ? "Wife" : "Partner";
}

// The nearest ancestor two people share. Either can be the ancestor themselves.
function sharedBy(graph: Graph, you: string, id: string): string | undefined {
  const mine = ancestors(graph, you);
  const theirs = ancestors(graph, id);
  return Object.keys(mine)
    .filter((k) => k in theirs)
    .sort((p, q) => mine[p].steps + theirs[p].steps - mine[q].steps - theirs[q].steps)[0];
}

function kin(graph: Graph, you: string, id: string): string {
  const mine = ancestors(graph, you);
  const theirs = ancestors(graph, id);
  const shared = sharedBy(graph, you, id);
  if (!shared) return "";
  const up = mine[shared].steps;
  const down = theirs[shared].steps;
  const gender = graph.person(id)?.gender;
  const word = (m: string, f: string, n: string) => (gender === "male" ? m : gender === "female" ? f : n);
  const great = (n: number) => "great-".repeat(Math.max(0, n));
  if (!down) return up === 1 ? word("father", "mother", "parent") : great(up - 2) + word("grandfather", "grandmother", "grandparent");
  if (!up) return down === 1 ? word("son", "daughter", "child") : great(down - 2) + word("grandson", "granddaughter", "grandchild");
  if (up === 1 && down === 1) return word("brother", "sister", "sibling");
  if (down === 1) return great(up - 2) + word("uncle", "aunt", "relative");
  if (up === 1) return great(down - 2) + word("nephew", "niece", "relative");
  if (up === down) return up === 2 ? "cousin" : up === 3 ? "second cousin" : "distant cousin";
  if (up === 3 && down === 2) return `${kin(graph, you, mine[shared].via!)}’s cousin`;
  return "distant cousin";
}

// Everyone from one person to another, both included: through the ancestor they share, else the shortest way through marriages
export function connection(graph: Graph, from: string, to: string): string[] | null {
  const shared = sharedBy(graph, from, to);
  if (shared) return [...climb(graph, from, shared), ...climb(graph, to, shared).reverse().slice(1)].map((p) => p.id);
  const before = new Map<string, string | null>([[from, null]]);
  for (const at of before.keys()) {
    if (at === to) break;
    for (const next of [...graph.parents(at), ...graph.children(at)].map((p) => p.id).concat(graph.partners(at))) if (!before.has(next)) before.set(next, at);
  }
  if (!before.has(to)) return null;
  const way: string[] = [];
  for (let at: string | null = to; at; at = before.get(at)!) way.unshift(at);
  return way;
}

// "Your uncle", or "Asha’s uncle" with the name of someone else
export function relation(graph: Graph, you: string | null, id: string, t: T, whose?: string) {
  if (!you) return "";
  if (you === id) return t("This is you");
  if (t.lang !== "en") {
    const shared = sharedBy(graph, you, id);
    if (shared) return yourKin(graph, you, id, shared, t.lang, whose);
    for (const m of graph.marriages(id)) {
      const spouse = graph.partner(m, id);
      if (spouse.id === you) return yourSpouse(graph.person(id), t.lang, whose);
      const through = sharedBy(graph, you, spouse.id);
      if (through) return spouseOfKin(graph, you, spouse.id, nameOf(spouse).split(" ")[0], graph.person(id), through, t.lang, whose);
    }
    return "";
  }
  const direct = kin(graph, you, id);
  if (direct) return `${whose ? `${whose}’s` : "Your"} ${direct}`;
  for (const m of graph.marriages(id)) {
    const spouse = graph.partner(m, id);
    if (spouse.id === you) return `${whose ? `${whose}’s` : "Your"} ${spouseWord(graph.person(id)?.gender).toLowerCase()}`;
    const through = kin(graph, you, spouse.id);
    if (through) return `${spouseWord(graph.person(id)?.gender)} of ${whose ? `${whose}’s` : "your"} ${through} ${nameOf(spouse).split(" ")[0]}`;
  }
  return "";
}
