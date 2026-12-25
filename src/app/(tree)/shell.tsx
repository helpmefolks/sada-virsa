"use client";

import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { at, show } from "@/lib/address";
import { landscapeDefs } from "@/lib/draw-land";
import { connect, type World } from "@/lib/world";
import { layout } from "@/lib/layout";
import { Dock, type Saved } from "./dock";
import { FrameDefs } from "./frame";
import { Help } from "./help";
import { Peek } from "./peek";
import { Sea } from "./sea";
import { type Can, Tree } from "./tree";

// saved: who saved this as a website, and when. Only in a saved one.
type Props = { world: World; you: string | null; can: Can; admin: boolean; saved?: Saved; children?: React.ReactNode };

// How many windows were opened from one another, so Back can return through them. Closing starts again.
let deep = 0;
export function go(href: string) {
  const { path, query } = at();
  if (href === path + query) return;
  deep = query && href.includes("?") ? deep + 1 : 0;
  show(href);
}
if (typeof window !== "undefined") addEventListener("popstate", () => (deep = at().query ? Math.max(0, deep - 1) : 0));

// Back to the window this one was opened from, or closes it
export const goBack = (close: () => void) => (deep ? window.history.back() : close());

// True for an ordinary click, which is handled here. Opening in a new tab is left to the browser.
export function plain(e: React.MouseEvent) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  e.preventDefault();
  return true;
}

// Shows the sea at the home address and a tree at a family's address. While one opens into the other, both are on screen.
export function Shell({ world, you, can, admin, saved, children }: Props) {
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
  // Where the guide was opened from, so it can go back there
  const before = useRef("/");
  useEffect(() => {
    if (path !== "/help") before.current = path;
  }, [path]);
  const back = () => go(trail.current.length > 1 ? `/family/${trail.current.at(-2)}` : "/");
  const own = you && graph.familyOf(you);
  // Someone in the tree that is open is shown there, and anyone else in their own family's
  const hrefOf = (id: string) => `/family/${here && graph.family(here) && layout(graph, here, new Set()).at[id] ? here : graph.familyOf(id)}?person=${id}`;
  const dock = <Dock {...{ graph, admin, own, path, hrefOf, saved }} />;
  if (path === "/help") return <>{dock}<Help saved={!!saved} admin={admin} owner={can.edit.length > 0 || can.families.length > 0} leave={() => go(before.current)} /></>;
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
        <Sea graph={graph} admin={admin} own={own} familyId={treeId} phase={here !== null ? "leaving" : treeId ? "arriving" : "still"} done={() => setNow({ here })} />
      )}
      {dock}
      <Peek />
      {children}
    </>
  );
}
