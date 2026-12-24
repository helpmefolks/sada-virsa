"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { useT } from "@/components/language";
import type { Graph, Story } from "@/lib/world";
import { Chip, type HrefOf } from "./chip";
import type { Can } from "./tree";

type Props = { stories: Story[]; graph: Graph; can: Can; hrefOf: HrefOf; edit: (id: string) => void; except?: string };

// The first words of a story, to read before opening it
const opening = (text: string) => (text.length > 170 ? `${text.slice(0, 160).replace(/\s+\S*$/, "")}…` : text);

export function Stories({ stories, graph, can, hrefOf, edit, except }: Props) {
  const t = useT();
  // The mark on the tree opens a story straight away
  const wanted = useSearchParams().get("story");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tale = box.current?.querySelector<HTMLDetailsElement>(`[data-story="${CSS.escape(wanted ?? "")}"]`);
    if (!tale) return;
    tale.open = true;
    tale.scrollIntoView({ block: "center" });
    tale.querySelector("summary")!.focus({ preventScroll: true });
  }, [wanted]);
  if (!stories.length) return null;
  return (
    <>
      <h3>{t(stories.length > 1 ? "Stories" : "A story")}</h3>
      <div ref={box} className="tales">
        {stories.map((s) => (
          <details key={s.id} className="tale" data-story={s.id}>
            <summary>
              <b>{s.title}</b>
              {s.source && <span>{t("Source: {source}", { source: s.source })}</span>}
              <i>{opening(s.text)}</i>
            </summary>
            {/* A large first letter only suits letters that stand alone */}
            <p className={/^\p{Script=Latin}/u.test(s.text) ? "first" : undefined}>{s.text}</p>
            <div className="chips">
              {s.people.filter((id) => id !== except).map((id) => <Chip key={id} person={graph.person(id)!} hrefOf={hrefOf} />)}
            </div>
            <footer>
              <small>{t("Added by {name}", { name: s.author })}</small>
              {can.families.includes(s.familyId) && <button className="link little" onClick={() => edit(s.id)}>{t("Edit story")}</button>}
            </footer>
          </details>
        ))}
      </div>
    </>
  );
}
