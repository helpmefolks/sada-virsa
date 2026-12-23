"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { lifespan, shortLife, yearOf } from "@/lib/dates";
import { landscape, sky } from "@/lib/draw-land";
import { type Landscape, landscapes } from "@/lib/landscapes";
import { BAR, FEET, knotX, type Layout, layout, MID, type Spot, type Union } from "@/lib/layout";
import { type Graph, nameOf, type Person } from "@/lib/world";
import { Finder } from "./finder";
import { Frame, Rings } from "./frame";
import { type Camera, createCamera, useSlide } from "./motion";
import { FirstPerson, Panel, type Target } from "./panel";
import { PhotoView } from "./photos";
import { go, plain } from "./shell";

// Ids of the families, people and marriages this account may change
type Account = { id: string; label: string; off: boolean };
export type Can = {
  families: string[];
  edit: string[];
  addTo: string[];
  owners: Record<string, string[]>; // the names everyone sees, by family
  care: { admin: boolean; owners: Record<string, Account[]>; accounts: Account[] }; // for managing owners, only of families they can edit
};
type Props = { familyId: string; graph: Graph; you: string | null; can: Can };

type Point = { x: number; y: number; r: number };
type Move = { point: Point; held: string | null; view: string | null; gone: (Spot & { person: Person; family: string })[] };
type State = {
  graph: Graph;
  familyId: string;
  folded: Set<string>;
  tree: Layout;
  before: Record<string, Spot>; // where everyone was before the last change
  hub: Spot | null; // where new people come out from
  move: Move | null; // the last move from another family
};

const nothing = new Set<string>();
const words = (gender: string | null, male: string, female: string, other: string) =>
  gender === "male" ? male : gender === "female" ? female : other;
const shift = (x: number, y: number) => ({ transform: `translate(${x}px, ${y}px)` });
// On their own family's tree the surname goes without saying
const shorten = (name: string, surname = "") => (surname && name.endsWith(` ${surname}`) ? name.slice(0, -surname.length - 1) : name);
const nth = (n: number) => `${n}${["", "st", "nd", "rd"][n] ?? "th"}`;

export function Tree({ familyId, graph, you, can }: Props) {
  const params = useSearchParams();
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
  const photo = graph.photo(params.get("photo"));
  const targetId = person?.id ?? marriage?.id ?? (target ? "family" : null);

  const hrefOf = (id: string) => `/family/${whole.at[id] ? familyId : (graph.familyOf(id) ?? familyId)}?person=${id}`;
  const close = () => go(`/family/${familyId}`);

  // Folding keeps the couple still. Moving to another family keeps someone who is in both trees still.
  // Any other change keeps the open person, or the first person, still.
  const stage = useRef<HTMLElement>(null);
  const camera = useRef<Camera>(null);
  const clicked = useRef<Point>(null);
  const [state, setState] = useState<State>(() => ({ graph, familyId, folded: nothing, tree: whole, before: whole.at, hub: null, move: null }));
  let { tree, move } = state;
  const rebuild = (folded: Set<string>, still?: string) => {
    const old = state.tree.at;
    const id = [still, person?.id, marriage?.a, ...Object.keys(old)].find((k) => k && old[k] && graph.person(k));
    tree = layout(graph, familyId, folded, id ? { id, ...old[id] } : undefined);
    setState({ graph, familyId, folded, tree, before: old, hub: id ? old[id] : null, move });
  };
  const leave = () => {
    const old = state.tree.at;
    const view = camera.current!.view();
    const point = clicked.current ?? { x: innerWidth / 2, y: innerHeight / 2, r: 0 };
    const far = (id: string) => Math.hypot(old[id].x * view.s + view.x - point.x, old[id].y * view.s + view.y - point.y);
    const both = Object.keys(whole.at).filter((id) => old[id] && graph.person(id)).sort((a, b) => far(a) - far(b));
    const id = both.find((k) => k === person?.id || k === marriage?.a) ?? both[0];
    tree = id ? layout(graph, familyId, nothing, { id, ...old[id] }) : whole;
    move = {
      point,
      held: id ?? null,
      // With nobody in both, the old land stays where it is and its people go at once
      view: id ? null : `translate(${view.x}px, ${view.y}px) scale(${view.s})`,
      gone: id ? Object.keys(old).filter((k) => !tree.at[k]).flatMap((k) => (graph.person(k) ? [{ person: graph.person(k)!, family: state.familyId, ...old[k] }] : [])) : [],
    };
    setState({ graph, familyId, folded: nothing, tree, before: id ? old : {}, hub: id ? old[id] : null, move });
  };
  const hidden = [person?.id, marriage?.a, marriage?.b].filter((id) => id && whole.at[id] && !tree.at[id]) as string[];
  if (state.familyId !== familyId) leave();
  else if (hidden.length) {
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
  const latest = useRef(tree);
  useLayoutEffect(() => {
    latest.current = tree;
  });
  useLayoutEffect(() => {
    const c = createCamera(stage.current!, () => latest.current, () => go("/"));
    camera.current = c;
    c.home();
    stage.current!.toggleAttribute("data-ready", true);
    return c.end;
  }, []);
  useLayoutEffect(() => {
    if (!move) return;
    clicked.current = null;
    const spot = move.held && latest.current.at[move.held];
    if (!spot) camera.current!.home();
    else if (!targetId) camera.current!.settle(spot.x, spot.y);
    if (!targetId && document.activeElement === document.body) document.querySelector<HTMLElement>(".title a")?.focus({ preventScroll: true });
  }, [move]); // eslint-disable-line react-hooks/exhaustive-deps
  const opened = useRef(false);
  useEffect(() => {
    if (!targetId) return void (opened.current = false);
    const l = latest.current;
    const pair = [person?.id, marriage?.a, marriage?.b].flatMap((id) => (id && l.at[id] ? [l.at[id]] : []));
    if (pair.length) camera.current!.show(pair.reduce((s, p) => s + p.x, 0) / pair.length, pair[0].y + 55, opened.current ? 500 : 700);
    opened.current = true;
  }, [targetId, familyId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !targetId || photo) return;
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

  // The next land opens from the window that was clicked
  function note(e: React.MouseEvent) {
    const link = (e.target as Element).closest("a");
    const q = (link?.querySelector("img, .frame") ?? link)?.getBoundingClientRect();
    clicked.current = q ? { x: q.left + q.width / 2, y: q.top + q.height / 2, r: q.width / 2 } : null;
  }

  const empty = !Object.keys(tree.at).length;
  const style = { "--deep": landscapes[family.landscape].deep } as React.CSSProperties;
  return (
    <div className="tree" style={{ ...style, background: sky(family.landscape) }} onClickCapture={note}>
      <main ref={stage} className={lit ? "stage reading" : "stage"} onClick={(e) => target && !(e.target as Element).closest("a, button") && close()}>
        <Ground {...{ tree, graph, familyId, move }} name={family.landscape} />
        <Drawing {...{ tree, graph, you, lit, fold, hrefOf, move }} openId={targetId} familyId={familyId} before={state.before} hub={state.hub} />
      </main>
      <h1 key={familyId} className="title">
        <a href={`/family/${familyId}?about`} data-id="family" onClick={(e) => plain(e) && go(`/family/${familyId}?about`)}>
          {family.surname}
          {family.origin && <small>{family.origin}</small>}
        </a>
      </h1>
      <div className="corner">
        <a href="/" className="pill" onClick={(e) => plain(e) && go("/")}>All families</a>
        <Finder graph={graph} hrefOf={hrefOf} />
      </div>
      {!empty && (
        <div className="zoom">
          <button className="pill" aria-label="Zoom in" onClick={() => camera.current!.zoomBy(1.3)}>+</button>
          <button className="pill" aria-label="Zoom out" onClick={() => camera.current!.zoomBy(1 / 1.3)}>−</button>
        </div>
      )}
      {empty && !target && <FirstPerson family={family} allowed={can.families.includes(familyId)} />}
      {target && (
        <Panel key={familyId + targetId} {...{ target, graph, familyId, you, can, hrefOf, close }} unfold={(id) => rebuild(new Set([...state.folded].filter((k) => !k.includes(id))), id)} />
      )}
      {photo && <PhotoView key={photo.id} {...{ photo, graph, can, hrefOf }} />}
    </div>
  );
}

// Family events are written on the hill of the generation that was grown up at the time, one on each
function withHistory(tree: Layout, graph: Graph, familyId: string) {
  const rows: (Layout["hills"][0] & { line?: string; prime?: number })[] = tree.hills.map((hill) => {
    const born = Object.keys(tree.at).flatMap((id) => {
      const p = tree.at[id].y === hill.y - FEET ? graph.person(id) : undefined;
      return p?.birth && p.homeFamilyId === familyId ? [Number(p.birth.date.slice(0, 4))] : [];
    });
    return { ...hill, prime: born.length ? born.reduce((a, b) => a + b) / born.length + 32 : undefined };
  });
  for (const e of graph.eventsOf(familyId)) {
    if (!e.date) continue;
    const far = (r: (typeof rows)[0]) => Math.abs(r.prime! - Number(e.date!.date.slice(0, 4)));
    const row = rows.filter((r) => r.prime && !r.line && far(r) < 26).sort((a, b) => far(a) - far(b))[0];
    if (row) row.line = `${yearOf(e.date)}: ${e.title}`;
  }
  return rows;
}

type Layer = { html: string; name: Landscape; view?: string | null; from?: Point };

// The land under the tree. A changed land fades in over the old one, and another family's land opens out of its window.
function Ground({ tree, graph, familyId, name, move }: { tree: Layout; graph: Graph; familyId: string; name: Landscape; move: Move | null }) {
  const html = useMemo(() => landscape(name, tree.centre, withHistory(tree, graph, familyId), tree.x0, tree.x1), [tree, graph, familyId, name]);
  const [state, setState] = useState<{ layers: Layer[]; move: Move | null }>({ layers: [{ html, name }], move });
  const top = state.layers.at(-1)!;
  if (top.html !== html || top.name !== name) {
    const moved = move !== state.move;
    setState({ layers: [{ ...top, view: moved ? move!.view : null }, { html, name, from: moved ? move!.point : undefined }], move });
  }
  return state.layers.map((l) => (
    <div
      key={l.name + l.html}
      className={l.from ? "land opening" : "land"}
      style={{ background: sky(l.name), "--x": `${l.from?.x}px`, "--y": `${l.from?.y}px`, "--r": `${l.from?.r}px` } as React.CSSProperties}
    >
      <svg width="10" height="10" aria-hidden="true" style={l.view ? { transform: l.view } : undefined} dangerouslySetInnerHTML={{ __html: l.html }} />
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
  before: Record<string, Spot>;
  hub: Spot | null;
  move: Move | null;
  hrefOf: (id: string) => string;
};

function Drawing({ tree, graph, familyId, you, openId, lit, fold, hrefOf, before, hub, move }: DrawingProps) {
  const slid = useSlide(tree.at, hub, move ? 900 : 500);
  const at: Record<string, Spot> = useMemo(() => Object.fromEntries(Object.keys(tree.at).map((id) => [id, slid[id] ?? tree.at[id]])), [tree, slid]);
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
          <div key={`${key}t`} className={`spot wed-tag${pair}`} style={shift(tag.x, tag.y)}>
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
        <div key={`${id}r`} className={`spot kid${near}`} style={shift(at[id].x, at[id].y - 62)}>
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
        <div key={`${key}k`} className={`spot knot${pair}`} style={shift(x, bar)}>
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

  // The first story about each person
  const tales = useMemo(() => new Map(graph.people.flatMap((p) => graph.storiesOf(p.id).slice(0, 1).map((s) => [p.id, s.id] as const))), [graph]);
  // Oldest first, then left to right, so the keyboard moves through the tree in reading order
  const people = Object.keys(tree.at)
    .flatMap((id) => graph.person(id) ?? [])
    .sort((p, q) => tree.at[p.id].y - tree.at[q.id].y || tree.at[p.id].x - tree.at[q.id].x);
  return (
    <div className="world">
      <svg key={`${familyId}w`} className={move ? "wires late" : "wires"} width="10" height="10" aria-hidden="true">{wires}</svg>
      {people.map((p) => (
        <div key={p.id} className={`spot node${on(p.id)}${p.id === openId ? " open" : ""}${before[p.id] ? "" : " fresh"}`} style={shift(at[p.id].x, at[p.id].y)}>
          <a href={hrefOf(p.id)} data-id={p.id} aria-label={[nameOf(p), lifespan(p)].filter(Boolean).join(", ")} onClick={(e) => plain(e) && go(hrefOf(p.id))}>
            <Frame person={p} />
            <b>{shorten(nameOf(p), graph.family(familyId)!.surname)}</b>
            <i>{shortLife(p)}</i>
          </a>
          {p.id === you && <span className="you">You</span>}
          {tales.has(p.id) && (
            <a className="book" href={`${hrefOf(p.id)}&story=${tales.get(p.id)}`} aria-label={`Read a story about ${nameOf(p)}`} title="Read a story" onClick={(e) => plain(e) && go(`${hrefOf(p.id)}&story=${tales.get(p.id)}`)}>
              <svg viewBox="0 0 18 14" aria-hidden="true"><path d="M9 3C7 1 4 1 1 1.5V12C4 11.5 7 11.5 9 13C11 11.5 14 11.5 17 12V1.5C14 1 11 1 9 3ZV13" /></svg>
            </a>
          )}
        </div>
      ))}
      <div key={familyId} className={move ? "late" : undefined}>{marks}</div>
      {move?.gone.map(({ person: p, family, x, y }) => (
        <div key={`gone${p.id}`} className="spot node gone-away" style={shift(x, y)} aria-hidden="true">
          <span className="who">
            <Frame person={p} />
            <b>{shorten(nameOf(p), graph.family(family)?.surname)}</b>
          </span>
        </div>
      ))}
    </div>
  );
}

const kids = (n: number) => (n === 1 ? "1 child" : `${n} children`);

// A small round window onto another family's land
function Door({ graph, familyId, x, y, down, lit, note }: { graph: Graph; familyId: string; x: number; y: number; down?: boolean; lit: string; note: string }) {
  const family = graph.family(familyId)!;
  return (
    <div className={`spot way${down ? " down" : ""}${lit}`} style={shift(x, y)}>
      <a href={`/family/${familyId}`} onClick={(e) => plain(e) && go(`/family/${familyId}`)} aria-label={`${family.surname} family. ${note}`}>
        <img src={`/land/${family.landscape}-small.svg`} alt="" />
        <span>
          <b>{family.surname}</b>
          {note !== "Birth family" && <i>{note}</i>}
        </span>
      </a>
    </div>
  );
}
