"use client";

import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { landscapeDefs } from "@/lib/draw-land";
import { connect, type World } from "@/lib/world";
import { FrameDefs } from "./frame";
import { Peek } from "./peek";
import { Sea } from "./sea";
import { type Can, Tree } from "./tree";

type Props = { world: World; you: string | null; can: Can; admin: boolean; children: React.ReactNode };

// How many windows were opened from one another, so Back can return through them. Closing starts again.
let deep = 0;
export function go(href: string) {
  if (href === location.pathname + location.search) return;
  deep = location.search && href.includes("?") ? deep + 1 : 0;
  window.history.pushState(null, "", href);
}
if (typeof window !== "undefined") addEventListener("popstate", () => (deep = location.search ? Math.max(0, deep - 1) : 0));

// Back to the window this one was opened from, or closes it
export const goBack = (close: () => void) => (deep ? window.history.back() : close());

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
  // The trees walked through since the sea. Back returns along them.
  const trail = useRef<string[]>([]);
  useEffect(() => {
    if (!here) trail.current = [];
    else if (trail.current.at(-2) === here) trail.current.pop();
    else if (trail.current.at(-1) !== here) trail.current.push(here);
  }, [here]);
  const back = () => go(trail.current.length > 1 ? `/family/${trail.current.at(-2)}` : "/");
  if (here !== null && !graph.family(here)) return children;

  const treeId = here ?? (from && graph.family(from) ? from : null);
  return (
    <>
      <svg width="0" height="0" className="defs" aria-hidden="true">
        <defs dangerouslySetInnerHTML={{ __html: landscapeDefs }} />
      </svg>
      <FrameDefs />
      {treeId && <Tree familyId={treeId} {...{ graph, you, can, back }} />}
      {(here === null || from === null) && (
        <Sea graph={graph} admin={admin} own={you && graph.familyOf(you)} familyId={treeId} phase={here !== null ? "leaving" : treeId ? "arriving" : "still"} done={() => setNow({ here })} />
      )}
      <Peek />
      {children}
    </>
  );
}
