"use client";

import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import { landscapeDefs } from "@/lib/draw-land";
import { connect, type World } from "@/lib/world";
import { shapes } from "./frame";
import { Sea } from "./sea";
import { type Can, Tree } from "./tree";

type Props = { world: World; you: string | null; can: Can; admin: boolean; children: React.ReactNode };

export function go(href: string) {
  if (href !== location.pathname + location.search) window.history.pushState(null, "", href);
}

// True for an ordinary click, which is handled here. Opening in a new tab is left to the browser.
export function plain(e: React.MouseEvent) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  e.preventDefault();
  return true;
}

// Shows the sea at the home address and a tree at a family's address. While one opens into the other, both are on screen.
export function Shell({ world, you, can, admin, children }: Props) {
  const path = usePathname();
  const graph = useMemo(() => connect(world), [world]);
  const here = path === "/" ? null : (path.match(/^\/family\/([^/]+)$/)?.[1] ?? "");
  const [now, setNow] = useState<{ here: string | null; from?: string | null }>({ here });
  let { from } = now;
  if (now.here !== here) {
    from = now.here;
    setNow({ here, from });
  }
  if (here !== null && !graph.family(here)) return children;

  const treeId = here ?? (from && graph.family(from) ? from : null);
  return (
    <>
      <svg width="0" height="0" className="defs" aria-hidden="true">
        <defs dangerouslySetInnerHTML={{ __html: landscapeDefs }} />
        <defs>
          {Object.entries(shapes).map(([kind, d]) => (
            <clipPath key={kind} id={`in-${kind}`}><path d={d} /></clipPath>
          ))}
        </defs>
      </svg>
      {treeId && <Tree familyId={treeId} {...{ graph, you, can }} />}
      {(here === null || from === null) && (
        <Sea graph={graph} admin={admin} familyId={treeId} phase={here !== null ? "leaving" : treeId ? "arriving" : "still"} done={() => setNow({ here })} />
      )}
      {children}
    </>
  );
}
