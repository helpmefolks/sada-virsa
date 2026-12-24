"use client";

import { useState } from "react";
import { useT } from "@/components/language";
import type { Key, Values } from "@/lib/language";
import { type Graph, nameOf, type Person } from "@/lib/world";

// What a question opens: a form, and the box in it to start at
export type Ask = { mode: "edit" | "add" | "face" | "young" | "story"; field?: string } | { wedding: string };

function questions(person: Person, graph: Graph) {
  const here = person.lifeStatus === "living";
  const list: [Key, Ask, Values?][] = [];
  const undated = graph.marriages(person.id).find((m) => !m.date);
  if (!person.birthPlace) list.push(["Do you know where {name} was born?", { mode: "edit", field: "birth-place" }]);
  if (!person.birth) list.push(["Do you know which year {name} was born?", { mode: "edit", field: "birth-year" }]);
  if (here && !person.livesIn) list.push(["Where does {name} live now?", { mode: "edit", field: "home-place" }]);
  if (!person.photo) list.push(["Do you have a photo of {name}?", { mode: "face" }]);
  if (!person.nickname) list.push([here ? "What does everyone call {name} at home?" : "What did everyone call {name} at home?", { mode: "edit", field: "nickname" }]);
  if (!graph.storiesOf(person.id).length) list.push(["Is there a story about {name} the family loves to tell?", { mode: "story" }]);
  if (undated) list.push(["Which year did {name} and {other} marry?", { wedding: undated.id }, { other: nameOf(graph.partner(undated, person.id)).split(" ")[0] }]);
  if (person.photo && !person.youngId) list.push(["Do you have a photo of {name} when young?", { mode: "young" }]);
  if (!person.bio) list.push(["What should the family always remember about {name}?", { mode: "edit", field: "bio" }]);
  if (person.homeFamilyId && !graph.parents(person.id).length) list.push(["Do you know who the parents of {name} were?", { mode: "add" }]);
  return list;
}

// One gentle question at a time about what is still missing. Only for people who can add the answer.
export function Question({ person, graph, open }: { person: Person; graph: Graph; open: (ask: Ask) => void }) {
  const t = useT();
  const [at, setAt] = useState(0);
  const list = questions(person, graph);
  if (!list.length) return null;
  const [key, ask, values] = list[at % list.length];
  return (
    <section className="question">
      <p aria-live="polite">{t(key, { name: nameOf(person).split(" ")[0], ...values })}</p>
      <div>
        <button className="button light" onClick={() => open(ask)}>{t("Yes, add it")}</button>
        {list.length > 1 && <button className="link" onClick={() => setAt(at + 1)}>{t("Another question")}</button>}
      </div>
    </section>
  );
}
