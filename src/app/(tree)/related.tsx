"use client";

import { useEffect, useMemo, useState } from "react";
import { useT } from "@/components/language";
import { Picker } from "@/components/picker";
import { peopleItems } from "@/lib/find";
import { connection, relation, spouseWord } from "@/lib/kin";
import type { T } from "@/lib/language";
import { type Graph, nameOf, type Person } from "@/lib/world";
import { Chip, type HrefOf } from "./chip";

type Props = { person: Person; graph: Graph; you: string | null; hrefOf: HrefOf; trace: (ids: string[] | null) => void };

// How two people are related: the word for it, everyone between them, and the same way lit up in the tree
export function Related({ person, graph, you, hrefOf, trace }: Props) {
  const t = useT();
  const [other, setOther] = useState(you && you !== person.id ? you : "");
  const items = useMemo(() => peopleItems(graph, t, graph.people.filter((p) => p.id !== person.id)), [graph, person, t]);
  const way = useMemo(() => (other ? connection(graph, other, person.id) : null), [graph, other, person]);
  useEffect(() => {
    trace(way);
    return () => trace(null);
  }, [way, trace]);

  const first = (id: string) => nameOf(graph.person(id)!).split(" ")[0];
  const say = (from: string, to: string) => relation(graph, from, to, t, from === you ? undefined : first(from));
  const both = way ? [[person.id, say(other, person.id)], [other, say(person.id, other)]].filter(([, word]) => word) : [];
  return (
    <>
      <Picker label={t("Choose the other person")} items={items} start={other} pick={setOther} />
      {way && (
        <>
          <dl className="ties" aria-live="polite">
            {both.map(([id, word]) => (
              <div key={id}>
                <dt>{id === you ? t("You") : nameOf(graph.person(id)!)}</dt>
                <dd>{word}</dd>
              </div>
            ))}
            {!both.length && <div><dd>{t("Joined through the families below")}</dd></div>}
          </dl>
          <ol className="way-between">
            {way.map((id, i) => <li key={id}><Chip person={graph.person(id)!} note={i ? step(graph, way[i - 1], id, t) : id === you && t("You")} hrefOf={hrefOf} /></li>)}
          </ol>
        </>
      )}
      {other && !way && <p>{t("Nothing joins these two yet. Adding more relatives may show how.")}</p>}
    </>
  );
}

// What the next person in the line is to the one before
function step(graph: Graph, from: string, to: string, t: T) {
  const { gender } = graph.person(to)!;
  const word = <K extends string>(m: K, f: K, n: K) => (gender === "male" ? m : gender === "female" ? f : n);
  if (graph.parents(from).some((p) => p.id === to)) return t(word("Father", "Mother", "Parent"));
  if (graph.children(from).some((p) => p.id === to)) return t(word("Son", "Daughter", "Child"));
  return t(spouseWord(gender));
}
