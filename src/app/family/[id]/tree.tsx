"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { lifespan, shortLife, yearOf } from "@/lib/dates";
import { landscape, landscapeDefs, sky } from "@/lib/draw-land";
import { landscapes } from "@/lib/landscapes";
import { BAR, knotX, type Layout, layout, MID, type Spot, type Union } from "@/lib/layout";
import { connect, type Graph, nameOf, type Person, type World } from "@/lib/world";
import { Frame, Rings } from "./frame";
import { type Camera, createCamera, useSlide } from "./motion";
import { FirstPerson, Panel, type Target } from "./panel";

export type Can = { editFamily: boolean; edit: string[]; addTo: string[] };
type Props = { familyId: string; world: World; you: string | null; can: Can };

const nothing = new Set<string>();
const words = (gender: string | null, male: string, female: string, other: string) =>
  gender === "male" ? male : gender === "female" ? female : other;
const move = (x: number, y: number) => ({ transform: `translate(${x}px, ${y}px)` });
const nth = (n: number) => `${n}${["", "st", "nd", "rd"][n] ?? "th"}`;

export function Tree({ familyId, world, you, can }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const graph = useMemo(() => connect(world), [world]);
  const family = graph.family(familyId)!;
  const whole = useMemo(() => layout(graph, familyId, nothing), [graph, familyId]);

  // What is open is kept in the address, so links and the back button work
  const personId = params.get("person");
  const marriageId = params.get("marriage");
  const marriage = graph.allMarriages.find((m) => m.id === marriageId);
  const person = personId ? graph.person(personId) : undefined;
  const target: Target | null = person
    ? { kind: "person", person }
    : marriage
      ? { kind: "marriage", marriage }
      : params.has("about")
        ? { kind: "family", family }
        : null;
  const targetId = person?.id ?? marriage?.id ?? (target ? "family" : null);

  const hrefOf = (id: string) => `/family/${whole.at[id] ? familyId : (graph.familyOf(id) ?? familyId)}?person=${id}`;
  function go(href: string) {
    if (href.startsWith(`/family/${familyId}`)) window.history.pushState(null, "", href);
    else router.push(href);
  }
  const close = () => go(`/family/${familyId}`);

  // Folding keeps the couple still. Any other change keeps the open person, or the first person, still.
  const [state, setState] = useState(() => ({ graph, folded: nothing, tree: whole }));
  let { tree } = state;
  const rebuild = (folded: Set<string>, still?: string) => {
    const id = [still, person?.id, marriage?.a, ...Object.keys(state.tree.at)].find((k) => k && state.tree.at[k] && graph.person(k));
    tree = layout(graph, familyId, folded, id ? { id, ...state.tree.at[id] } : undefined);
    setState({ graph, folded, tree });
  };
  const hidden = [person?.id, marriage?.a, marriage?.b].filter((id) => id && whole.at[id] && !tree.at[id]) as string[];
  if (hidden.length) {
    const folded = new Set(state.folded);
    const reveal = (id: string) => {
      const parents = graph.parents(id).map((p) => p.id);
      folded.delete(parents.sort().join("+"));
      parents.forEach(reveal);
    };
    hidden.flatMap((id) => [id, ...graph.partners(id)]).forEach(reveal);
    rebuild(folded);
  } else if (state.graph !== graph) rebuild(state.folded);

  function fold(u: Union) {
    const folded = new Set(state.folded);
    if (!folded.delete(u.key)) folded.add(u.key);
    rebuild(folded, u.a);
  }

  // Moving around
  const stage = useRef<HTMLElement>(null);
  const camera = useRef<Camera>(null);
  const latest = useRef(tree);
  useLayoutEffect(() => {
    latest.current = tree;
  });
  useLayoutEffect(() => {
    const c = createCamera(stage.current!, () => latest.current);
    camera.current = c;
    c.home();
    stage.current!.toggleAttribute("data-ready", true);
    return c.end;
  }, []);
  const opened = useRef(false);
  useEffect(() => {
    if (!targetId) return void (opened.current = false);
    const l = latest.current;
    const pair = [person?.id, marriage?.a, marriage?.b].flatMap((id) => (id && l.at[id] ? [l.at[id]] : []));
    if (pair.length) camera.current!.show(pair.reduce((s, p) => s + p.x, 0) / pair.length, pair[0].y + 55, opened.current ? 500 : 700);
    opened.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetId]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !targetId) return;
      close();
      stage.current!.querySelector<HTMLElement>(`[data-id="${targetId}"]`)?.focus({ preventScroll: true });
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  // The people a panel is about stay bright
  const lit = useMemo(() => {
    if (person) return new Set([person.id, ...[...graph.parents(person.id), ...graph.children(person.id)].map((p) => p.id), ...graph.partners(person.id)]);
    if (marriage) {
      const kids = graph.children(marriage.a).filter((c) => graph.parents(c.id).some((p) => p.id === marriage.b));
      return new Set([marriage.a, marriage.b, ...kids.map((p) => p.id)]);
    }
    return null;
  }, [graph, person, marriage]);

  const empty = !Object.keys(tree.at).length;
  const style = { "--deep": landscapes[family.landscape].deep } as React.CSSProperties;
  return (
    <div className="tree" style={{ ...style, background: sky(family.landscape) }}>
      <svg width="0" height="0" className="defs" aria-hidden="true">
        <defs dangerouslySetInnerHTML={{ __html: landscapeDefs }} />
      </svg>
      <main ref={stage} className={lit ? "stage reading" : "stage"} onClick={(e) => target && !(e.target as Element).closest("a, button") && close()}>
        <Ground tree={tree} name={family.landscape} />
        <Drawing {...{ tree, graph, you, lit, fold, go, hrefOf }} openId={targetId} familyId={familyId} />
      </main>
      <h1 className="title">
        <a href={`/family/${familyId}?about`} data-id="family" onClick={(e) => plain(e) && go(`/family/${familyId}?about`)}>
          {family.surname}
          {family.origin && <small>{family.origin}</small>}
        </a>
      </h1>
      <Link href="/" className="pill all">All families</Link>
      {!empty && (
        <div className="zoom">
          <button className="pill" aria-label="Zoom in" onClick={() => camera.current!.zoomBy(1.3)}>+</button>
          <button className="pill" aria-label="Zoom out" onClick={() => camera.current!.zoomBy(1 / 1.3)}>−</button>
        </div>
      )}
      {empty && !target && <FirstPerson family={family} allowed={can.editFamily} />}
      {target && (
        <Panel key={targetId} {...{ target, graph, familyId, you, can, go, hrefOf, close }} unfold={(id) => rebuild(new Set([...state.folded].filter((k) => !k.includes(id))), id)} />
      )}
    </div>
  );
}

// True for an ordinary click, which is handled here. Opening in a new tab is left to the browser.
export function plain(e: React.MouseEvent) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  e.preventDefault();
  return true;
}

// The land under the tree. A changed land fades in over the old one.
function Ground({ tree, name }: { tree: Layout; name: keyof typeof landscapes }) {
  const html = useMemo(() => landscape(name, tree.centre, tree.hills, tree.x0, tree.x1), [tree, name]);
  const [layers, setLayers] = useState([html]);
  if (layers.at(-1) !== html) setLayers([layers.at(-1)!, html]);
  return layers.map((layer) => (
    <div key={layer} className="land" style={{ background: sky(name) }}>
      <svg width="10" height="10" aria-hidden="true" dangerouslySetInnerHTML={{ __html: layer }} />
    </div>
  ));
}

type DrawingProps = {
  tree: Layout;
  graph: Graph;
  familyId: string;
  you: string | null;
  openId: string | null;
  lit: Set<string> | null;
  fold: (u: Union) => void;
  go: (href: string) => void;
  hrefOf: (id: string) => string;
};

function Drawing({ tree, graph, familyId, you, openId, lit, fold, go, hrefOf }: DrawingProps) {
  const slid = useSlide(tree.at);
  const at: Record<string, Spot> = useMemo(() => Object.fromEntries(Object.keys(tree.at).map((id) => [id, slid[id] ?? tree.at[id]])), [tree, slid]);
  const [first] = useState(() => new Set(Object.keys(tree.at))); // only people added later fade in
  const wires: React.ReactNode[] = [];
  const marks: React.ReactNode[] = [];
  const on = (...ids: (string | null)[]) => (!lit || ids.every((id) => !id || lit.has(id)) ? " lit" : "");

  for (const u of tree.unions) {
    const { key } = u;
    const a = at[u.a];
    const b = u.b ? at[u.b] : null;
    const pair = on(u.a, u.b);
    const x = knotX(u, at);
    const bar = a.y + BAR + u.level * 19;
    let from = a.y + 170; // where the line down to the children starts

    if (b) {
      let tag = { x, y: a.y + MID };
      const [l, r] = [Math.min(a.x, b.x) + 46, Math.max(a.x, b.x) - 46];
      if (u.shape === "far") {
        // Each stands with their own parents, so the line goes over the heads of those between
        const s = Math.sign(b.x - a.x) || 1;
        const [ax, bx, ay, by] = [a.x + 26 * s, b.x - 26 * s, a.y + 6, b.y + 6];
        const high = Math.min(a.y, b.y) - 74;
        wires.push(<path key={`${key}w`} className={`${u.marriage ? "wed" : "apart"}${pair}`} d={`M${ax} ${ay}C${ax} ${high} ${bx} ${high} ${bx} ${by}`} />);
        tag = { x: (ax + bx) / 2, y: (ay + by) / 8 + high * 0.75 };
      } else {
        if (u.shape === "over") tag.y += 24; // passes behind whoever stands between them
        from = tag.y + (u.marriage ? 12 : 0);
        const line = (y: number) => `M${l} ${y}H${r}`;
        wires.push(
          <path key={`${key}w`} className={`${u.marriage?.status === "divorced" || !u.marriage ? "apart" : "wed"}${pair}`} d={u.marriage ? line(tag.y - 3) + line(tag.y + 3) : line(tag.y)} />,
        );
      }
      if (u.marriage) {
        const { id, date, status } = u.marriage;
        const href = `/family/${familyId}?marriage=${id}`;
        const names = [u.a, u.b!].map((p) => nameOf(graph.person(p)!)).join(" and ");
        marks.push(
          <div key={`${key}t`} className={`spot wed-tag${pair}`} style={move(tag.x, tag.y)}>
            <a href={href} data-id={id} onClick={(e) => plain(e) && go(href)} aria-label={`Marriage of ${names}${date ? `, ${yearOf(date)}` : ""}${status === "divorced" ? ", divorced" : ""}`}>
              <Rings apart={status === "divorced"} />
              <span>
                {u.nth > 0 && <>{nth(u.nth)}<br /></>}
                {date && yearOf(date)}
              </span>
            </a>
          </div>,
        );
      }
    }

    const doors = tree.doors.filter((d) => d.at === key && d.place !== "up");
    const down = doors.find((d) => d.place === "down");
    if (down) {
      const y = a.y + (b && u.shape !== "far" ? 214 : 230);
      wires.push(<path key={`${key}d`} className={`thread${pair}`} d={`M${x} ${from}V${y - 34}`} />);
      marks.push(<Door key={down.key} down {...{ graph, x, y }} familyId={down.familyId} lit={pair} note={kids(down.count)} />);
    }
    const beside = u.folded ? [] : doors.filter((d) => d.place === "child");
    if (!u.count && !beside.length) continue;

    wires.push(<path key={`${key}s`} className={pair} d={`M${x} ${from}V${bar}`} />);
    const drop = (id: string, cls: string) => {
      const c = at[id];
      const turn = Math.min(22, Math.abs(c.x - x) / 2);
      const across = c.x === x ? "" : `H${c.x - Math.sign(c.x - x) * turn}Q${c.x} ${bar} ${c.x} ${bar + turn}`;
      wires.push(<path key={`${key}${id}`} className={cls} d={`M${x} ${bar}${across}V${c.y + 2}`} />);
    };
    for (const id of u.kids) {
      const near = on(u.a, u.b, id);
      drop(id, near);
      marks.push(
        <div key={`${id}r`} className={`spot kid${near}`} style={move(at[id].x, at[id].y - 62)}>
          <span>{words(graph.person(id)!.gender, "Son", "Daughter", "Child")}</span>
        </div>,
      );
    }
    for (const d of beside) {
      drop(d.key, `thread${pair}`);
      marks.push(<Door key={d.key} graph={graph} x={at[d.key].x} y={at[d.key].y + 24} familyId={d.familyId} lit={pair} note={kids(d.count)} />);
    }
    if (u.count)
      marks.push(
        <div key={`${key}k`} className={`spot knot${pair}`} style={move(x, bar)}>
          <button className={u.folded ? "shut" : undefined} aria-expanded={!u.folded} aria-label={u.folded ? `Show ${kids(u.count)}` : `Fold away ${kids(u.count)}`} onClick={() => fold(u)}>
            {u.folded && kids(u.count)}
          </button>
        </div>,
      );
  }

  for (const d of tree.doors)
    if (d.place === "up" && at[d.at]) {
      const { x, y } = at[d.at];
      wires.push(<path key={d.key} className={`thread${on(d.at)}`} d={`M${x} ${y - 20}V${y}`} />);
      marks.push(<Door key={d.key} graph={graph} x={x} y={y - 44} familyId={d.familyId} lit={on(d.at)} note="Birth family" />);
    }

  // On their own family's tree the surname goes without saying
  const surname = ` ${graph.family(familyId)!.surname}`;
  const short = (p: Person) => (nameOf(p).endsWith(surname) ? nameOf(p).slice(0, -surname.length) : nameOf(p));
  // Oldest first, then left to right, so the keyboard moves through the tree in reading order
  const people = Object.keys(tree.at)
    .flatMap((id) => graph.person(id) ?? [])
    .sort((p, q) => tree.at[p.id].y - tree.at[q.id].y || tree.at[p.id].x - tree.at[q.id].x);
  return (
    <div className="world">
      <svg className="wires" width="10" height="10" aria-hidden="true">{wires}</svg>
      {people.map((p) => (
        <div key={p.id} className={`spot node${on(p.id)}${p.id === openId ? " open" : ""}${first.has(p.id) ? "" : " fresh"}`} style={move(at[p.id].x, at[p.id].y)}>
          <a href={hrefOf(p.id)} data-id={p.id} aria-label={[nameOf(p), lifespan(p)].filter(Boolean).join(", ")} onClick={(e) => plain(e) && go(hrefOf(p.id))}>
            <Frame person={p} />
            <b>{short(p)}</b>
            <i>{shortLife(p)}</i>
          </a>
          {p.id === you && <span className="you">You</span>}
        </div>
      ))}
      {marks}
    </div>
  );
}

const kids = (n: number) => (n === 1 ? "1 child" : `${n} children`);

// A small round window onto another family's land
function Door({ graph, familyId, x, y, down, lit, note }: { graph: Graph; familyId: string; x: number; y: number; down?: boolean; lit: string; note: string }) {
  const family = graph.family(familyId)!;
  return (
    <div className={`spot way${down ? " down" : ""}${lit}`} style={move(x, y)}>
      <Link href={`/family/${familyId}`} prefetch={false} aria-label={`${family.surname} family. ${note}`}>
        <img src={`/land/${family.landscape}-small.svg`} alt="" />
        <span>
          <b>{family.surname}</b>
          {note !== "Birth family" && <i>{note}</i>}
        </span>
      </Link>
    </div>
  );
}
