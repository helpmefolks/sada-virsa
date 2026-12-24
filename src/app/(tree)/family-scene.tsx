import { useMemo } from "react";
import { useT } from "@/components/language";
import { lifespan, yearOf } from "@/lib/dates";
import { vignette } from "@/lib/draw-land";
import { layout } from "@/lib/layout";
import { type Family, type Graph, nameOf, type Person, shortPlace } from "@/lib/world";
import type { HrefOf } from "./chip";
import { Frame } from "./frame";
import { go, plain } from "./shell";

// Everyone in a family's tree, one list for each generation, from left to right
export function useGenerations(graph: Graph, familyId: string) {
  return useMemo(() => {
    const rows: Person[][] = [];
    for (const [id, spot] of Object.entries(layout(graph, familyId, new Set()).at).sort((a, b) => a[1].x - b[1].x)) {
      const person = graph.person(id); // or a window onto another family, which is left out here
      if (person) (rows[spot.gen] ??= []).push(person);
    }
    return rows;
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

// The family's own land across the top of its window
export const FamilyScene = ({ family, children }: { family: Family; children: React.ReactNode }) => (
  <header className="homeland">
    <div className="scene-strip" dangerouslySetInnerHTML={{ __html: vignette(family.landscape, 1080, 260, 3) }} />
    <div>{children}</div>
  </header>
);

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
