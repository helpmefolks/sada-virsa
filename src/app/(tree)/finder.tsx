"use client";

import { useMemo, useRef, useState } from "react";
import { useT } from "@/components/language";
import { Picker } from "@/components/picker";
import { familyItem, type Item, peopleItems } from "@/lib/find";
import type { Graph } from "@/lib/world";
import { go } from "./shell";

// The search button, and the window it opens
export function Finder({ graph, hrefOf = (id) => `/family/${graph.familyOf(id)}?person=${id}` }: { graph: Graph; hrefOf?: (id: string) => string }) {
  const t = useT();
  const box = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const items: Item[] = useMemo(
    () => [...graph.families.map((f) => familyItem(f, t)), ...peopleItems(graph, t, graph.people.filter((p) => graph.familyOf(p.id)))],
    [graph, t],
  );
  return (
    <>
      <button
        type="button"
        className="pill find"
        onClick={() => {
          setOpen(true);
          box.current!.showModal();
        }}
      >
        <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z" /></svg>
        <span>{t("Search")}</span>
      </button>
      <dialog
        ref={box}
        className="finder"
        aria-label={t("Search families and people")}
        onClose={() => setOpen(false)}
        onKeyDown={(e) => e.stopPropagation()} // Escape closes only this, not the panel behind it
        onClick={(e) => e.target === box.current && box.current.close()}
      >
        {open && (
          <>
            <Picker
              open
              hideLabel
              label={t("Search families and people")}
              hint={t("Search a family or a person")}
              items={items}
              pick={(id) => {
                box.current!.close();
                go(graph.family(id) ? `/family/${id}` : hrefOf(id));
              }}
            />
            <button type="button" className="link" onClick={() => box.current!.close()}>{t("Close")}</button>
          </>
        )}
      </dialog>
    </>
  );
}
