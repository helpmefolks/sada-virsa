import { useEffect, useMemo, useRef } from "react";
import { useT } from "@/components/language";
import { lifespan, yearOf } from "@/lib/dates";
import { hills, vignette } from "@/lib/draw-land";
import { knotX, type Layout, layout, W } from "@/lib/layout";
import { type Family, type Graph, nameOf, type Person, shortPlace } from "@/lib/world";
import type { HrefOf } from "./chip";
import { Frame } from "./frame";
import { go, plain } from "./shell";

// Where everyone in a family's tree stands, and one list for each generation, from left to right
export function useGenerations(graph: Graph, familyId: string) {
  return useMemo(() => {
    const tree = layout(graph, familyId, new Set());
    const rows: Person[][] = [];
    for (const [id, spot] of Object.entries(tree.at).sort((a, b) => a[1].x - b[1].x)) {
      const person = graph.person(id); // or a window onto another family, which is left out here
      if (person) (rows[spot.gen] ??= []).push(person);
    }
    return { tree, rows };
  }, [graph, familyId]);
}

const Face = ({ person, hrefOf }: { person: Person; hrefOf: HrefOf }) => {
  const t = useT();
  return (
    <a href={hrefOf(person.id)} onClick={(e) => plain(e) && go(hrefOf(person.id))} aria-label={[nameOf(person), lifespan(person, t)].filter(Boolean).join(", ")}>
      <Frame person={person} />
      <span>{nameOf(person).split(" ")[0]}</span>
    </a>
  );
};

// In pixels. Only the height is fixed, the width follows the window.
const STEP = 158; // from one generation to the next
const TOP = 34; // room above the first
const HEART = 36; // from the top of a face to its middle
const BAR = 108; // and to the line children hang from

// The lines between everyone, in the same shape as in the big tree
function linesOf(tree: Layout, x: (at: number) => number) {
  const down = (gen: number) => TOP + gen * STEP;
  const lines: { key: string; d: string; apart?: boolean }[] = [];
  const ties: { key: string; x: number; y: number }[] = [];
  for (const u of tree.unions) {
    const [a, b] = [tree.at[u.a], u.b ? tree.at[u.b] : null];
    const knot = x(knotX(u, tree.at));
    const y = down(a.gen);
    let from = y + 92;
    if (b) {
      const apart = !u.marriage || u.marriage.status === "divorced";
      const [ax, bx] = [x(a.x), x(b.x)];
      let tie = { x: knot, y: y + HEART + (u.shape === "over" ? 14 : 0) };
      if (u.shape === "far") {
        const [ay, by] = [y + 3, down(b.gen) + 3];
        const high = Math.min(ay, by) - 32;
        lines.push({ key: `${u.key}w`, apart, d: `M${ax} ${ay}C${ax} ${high} ${bx} ${high} ${bx} ${by}` });
        tie = { x: (ax + bx) / 2, y: (ay + by) / 8 + high * 0.75 };
      } else {
        lines.push({ key: `${u.key}w`, apart, d: `M${ax} ${tie.y}H${bx}` });
        from = tie.y;
      }
      if (!apart) ties.push({ key: u.key, ...tie });
    }
    if (!u.kids.length) continue;
    const bar = y + BAR + u.level * 8;
    lines.push({ key: `${u.key}s`, d: `M${knot} ${from}V${bar}` });
    for (const id of u.kids) lines.push({ key: `${u.key}${id}`, d: `M${knot} ${bar}H${x(tree.at[id].x)}V${down(tree.at[id].gen) + 3}` });
  }
  return { lines, ties };
}

// A family photograph: everyone together on the family's own hills, the eldest at the back, with the lines that join them
export function Everyone({ family, tree, rows, hrefOf, children }: { family: Family; tree: Layout; rows: Person[][]; hrefOf: HrefOf; children: React.ReactNode }) {
  const tones = hills(family.landscape, rows.length);
  const xs = rows.flat().map((p) => tree.at[p.id].x);
  const [left, right] = [Math.min(...xs) - W / 2, Math.max(...xs) + W / 2];
  const wide = Math.round((right - left) / W); // in people
  const x = (at: number) => ((at - left) / (right - left)) * 1000;
  const { lines, ties } = linesOf(tree, x);
  // Too wide for the window, it starts at the eldest
  const box = useRef<HTMLDivElement>(null);
  const middle = x(tree.centre) / 1000;
  useEffect(() => {
    // The window around it opens just after this
    const wait = requestAnimationFrame(() => {
      const el = box.current;
      if (el) el.scrollLeft = middle * el.scrollWidth - el.clientWidth / 2;
    });
    return () => cancelAnimationFrame(wait);
  }, [middle]);
  return (
    <header className="everyone">
      <div className="scene-strip" dangerouslySetInnerHTML={{ __html: vignette(family.landscape, 1900, 270, 3) }} />
      <div className="title-on">{children}</div>
      {rows.length > 0 && (
        <div className="hillside">
          {tones.map((tone, i) => <div key={i} className="slope" style={{ background: tone, top: i * STEP + (i ? 6 : 0) }} />)}
          <div ref={box} className="across">
            <div className="stand" style={{ height: TOP + rows.length * STEP - 40, "--wide": wide } as React.CSSProperties}>
              <svg viewBox={`0 0 1000 ${TOP + rows.length * STEP - 40}`} preserveAspectRatio="none" aria-hidden="true">
                {lines.map((l) => <path key={l.key} className={l.apart ? "apart" : undefined} d={l.d} />)}
              </svg>
              {ties.map((m) => <i key={m.key} style={{ left: `${m.x / 10}%`, top: m.y }} />)}
              {rows.map((row, gen) => row.map((p) => (
                <div key={p.id} style={{ left: `${x(tree.at[p.id].x) / 10}%`, top: TOP + gen * STEP }}>
                  <Face person={p} hrefOf={hrefOf} />
                </div>
              )))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

// "4 generations, from Harilal (c. 1912) to Zoya (2016)."
export function Span({ rows }: { rows: Person[][] }) {
  const t = useT();
  const dated = rows.flat().filter((p) => p.birth).sort((a, b) => a.birth!.date.localeCompare(b.birth!.date));
  if (rows.length < 2 || dated.length < 2) return null;
  const say = (p: Person) => `${nameOf(p).split(" ")[0]} (${yearOf(p.birth!, t)})`;
  return t("{n} generations, from {first} to {last}.", { n: rows.length, first: say(dated[0]), last: say(dated.at(-1)!) });
}

// The places they live in now, with who is there
export function Homes({ people, hrefOf }: { people: Person[]; hrefOf: HrefOf }) {
  const t = useT();
  const byPlace = new Map<string, Person[]>();
  for (const p of people) if (p.livesIn) byPlace.set(p.livesIn.id, [...(byPlace.get(p.livesIn.id) ?? []), p]);
  const homes = [...byPlace.values()].sort((a, b) => b.length - a.length);
  if (!homes.length) return null;
  return (
    <>
      <h3>{t("Where they live now")}</h3>
      <ul className="homes">
        {homes.map((list) => (
          <li key={list[0].livesIn!.id}>
            <b>{shortPlace(list[0].livesIn!)}</b>
            <div>{list.map((p) => <Face key={p.id} person={p} hrefOf={hrefOf} />)}</div>
          </li>
        ))}
      </ul>
    </>
  );
}
