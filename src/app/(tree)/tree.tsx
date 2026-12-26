"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BackButton } from "@/components/back";
import { useT } from "@/components/language";
import { birthdaySoon, lifespan, shortLife, yearOf } from "@/lib/dates";
import { landscape, sky } from "@/lib/draw-land";
import { type Landscape, landscapes } from "@/lib/landscapes";
import { listOf, type T } from "@/lib/language";
import { BAR, FEET, knotX, type Layout, layout, MID, type Spot, type Union } from "@/lib/layout";
import { familyName, type Graph, nameOf, type Person, type Place, placeBetween, shortPlace } from "@/lib/world";
import { Bloom, Frame, Rings } from "./frame";
import { type Camera, createCamera, useSlide, viewOf } from "./motion";
import { FirstPerson, Panel, type Target } from "./panel";
import { Icon } from "./icons";
import { Pin } from "./pin";
import { Print } from "./print";
import { AlbumView, PhotoView } from "./photos";
import { go, plain } from "./shell";
import { hideBirthday, tapped, useHidden, useLight, useTapped, useToday } from "./today";

// Ids of the families, people and marriages this account may change
type Account = { id: string; label: string; off: boolean };
export type Can = {
  families: string[];
  edit: string[];
  addTo: string[];
  owners: Record<string, string[]>; // the names everyone sees, by family
  care: { admin: boolean; owners: Record<string, Account[]>; accounts: Account[] }; // for managing owners, only of families they can edit
};
type Props = { familyId: string; graph: Graph; you: string | null; can: Can; back: () => void };

type Point = { x: number; y: number; r: number };
type Move = { point: Point; held: string | null; view: string | null; gone: (Spot & { person: Person; family: string })[] };
type State = {
  graph: Graph;
  familyId: string;
  folded: Set<string>;
  also: string[]; // other families opened in this tree
  tree: Layout;
  before: Record<string, Spot>; // where everyone was before the last change
  hub: Spot | null; // where new people come out from
  move: Move | null; // the last move from another family
};

const nothing = new Set<string>();
const nobody: string[] = [];
const words = <K extends string>(gender: string | null, male: K, female: K, other: K) =>
  gender === "male" ? male : gender === "female" ? female : other;
const shift = (x: number, y: number) => ({ transform: `translate(${x}px, ${y}px)` });
// On their own family's tree the surname goes without saying
const shorten = (name: string, surname = "") => (surname && name.endsWith(` ${surname}`) ? name.slice(0, -surname.length - 1) : name);
const order = { en: ["", "1st", "2nd", "3rd"], pa: ["", "ਪਹਿਲਾ", "ਦੂਜਾ", "ਤੀਜਾ"], hi: ["", "पहला", "दूसरा", "तीसरा"] };
const nth = (n: number, { lang }: T) => order[lang][n] ?? `${n}${{ en: "th", pa: "ਵਾਂ", hi: "वाँ" }[lang]}`;

export function Tree({ familyId, graph, you, can, back }: Props) {
  const t = useT();
  const params = useSearchParams();
  const family = graph.family(familyId)!;
  const [opened, setOpened] = useState<{ at: string; ids: string[]; near?: string }>({ at: familyId, ids: nobody });
  const also = opened.at === familyId ? opened.ids : nobody;
  const whole = useMemo(() => layout(graph, familyId, nothing, undefined, also), [graph, familyId, also]);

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
  const album = !target ? [] : target.kind === "person" ? graph.albumOf(target.person.id) : target.kind === "marriage" ? graph.photosOf(target.marriage.a, target.marriage.b) : graph.familyPhotos(target.family.id);
  const targetId = person?.id ?? marriage?.id ?? (target ? "family" : null);

  const full = params.has("full");
  const [line, trace] = useState<string[] | null>(null); // a line of people between two who are related
  const [printing, setPrinting] = useState(false);

  const hrefOf = (id: string) => `/family/${whole.at[id] ? familyId : (graph.familyOf(id) ?? familyId)}?person=${id}`;
  const close = () => go(`/family/${familyId}`);

  // Folding keeps the couple still. Moving to another family keeps someone who is in both trees still.
  // Any other change keeps the open person, or the first person, still.
  const stage = useRef<HTMLElement>(null);
  const camera = useRef<Camera>(null);
  const clicked = useRef<Point>(null);
  const [state, setState] = useState<State>(() => ({ graph, familyId, folded: nothing, also, tree: whole, before: whole.at, hub: null, move: null }));
  let { tree, move } = state;
  const rebuild = (folded: Set<string>, still?: string) => {
    const old = state.tree.at;
    const id = [still, person?.id, marriage?.a, ...Object.keys(old)].find((k) => k && old[k] && graph.person(k));
    tree = layout(graph, familyId, folded, id ? { id, ...old[id] } : undefined, also);
    setState({ graph, familyId, folded, also, tree, before: old, hub: id ? old[id] : null, move });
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
    setState({ graph, familyId, folded: nothing, also, tree, before: id ? old : {}, hub: id ? old[id] : null, move });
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
  } else if (state.graph !== graph || state.also !== also) rebuild(state.folded, state.also !== also ? opened.near : undefined);

  function fold(u: Union) {
    const folded = new Set(state.folded);
    if (!folded.delete(u.key)) folded.add(u.key);
    rebuild(folded, u.a);
  }

  // Another family grows inside this tree, or goes again
  function openHere(id: string, near?: string) {
    setOpened({ at: familyId, ids: [...also, id], near });
    if (target) close();
  }
  const canOpen = (id: string) => id !== familyId && !also.includes(id);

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
  const last = useRef(also);
  useEffect(() => {
    const added = also.find((id) => !last.current.includes(id));
    const same = last.current === also;
    last.current = also;
    if (same || opened.at !== familyId) return;
    const l = latest.current.at;
    const theirs = added ? Object.keys(l).filter((id) => graph.person(id)?.homeFamilyId === added) : Object.keys(l);
    // First the person whose marriage joins the two
    const near = opened.near ?? "";
    const joins = theirs.find((id) => id === near) ?? theirs.find((id) => graph.partners(id).includes(near)) ?? near;
    camera.current!.around([joins, ...theirs, near].flatMap((id) => l[id] ?? []));
  }, [also]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useRef(false);
  useEffect(() => {
    if (!targetId) return void (shown.current = false);
    const l = latest.current;
    const pair = [person?.id, marriage?.a, marriage?.b].flatMap((id) => (id && l.at[id] ? [l.at[id]] : []));
    if (pair.length) camera.current!.show(pair.reduce((s, p) => s + p.x, 0) / pair.length, pair[0].y + 55, shown.current ? 300 : 380);
    shown.current = true;
  }, [targetId, familyId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !targetId || photo || full) return;
      if ((e.target as Element).closest?.("select")) return; // closes only the open list
      close();
      stage.current!.querySelector<HTMLElement>(`[data-id="${targetId}"]`)?.focus({ preventScroll: true });
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  // The people a panel is about stay bright
  const lit = useMemo(() => {
    // Both parents of each child on the way, so the lines between them light up too
    if (line) return new Set(line.flatMap((id, i) => [id, ...[line[i - 1], line[i + 1]].flatMap((next) => (graph.parents(id).some((p) => p.id === next) ? graph.parents(id).map((p) => p.id) : []))]));
    if (person) return new Set([person.id, ...[...graph.parents(person.id), ...graph.children(person.id)].map((p) => p.id), ...graph.partners(person.id)]);
    if (marriage) {
      const kids = graph.children(marriage.a).filter((c) => graph.parents(c.id).some((p) => p.id === marriage.b));
      return new Set([marriage.a, marriage.b, ...kids.map((p) => p.id)]);
    }
    return null;
  }, [graph, person, marriage, line]);

  // The next land opens from the window that was clicked
  function note(e: React.MouseEvent) {
    const link = (e.target as Element).closest("a");
    const q = (link?.querySelector("img, .frame") ?? link)?.getBoundingClientRect();
    clicked.current = q ? { x: q.left + q.width / 2, y: q.top + q.height / 2, r: q.width / 2 } : null;
  }

  // One small tip, until someone has been opened for the first time on this device
  const knows = useTapped();
  useEffect(() => {
    if (person) tapped();
  }, [person]);

  const light = useLight();
  const empty = !Object.keys(tree.at).length;
  const style = { "--deep": landscapes[family.landscape].deep } as React.CSSProperties;
  return (
    <div className="tree" style={{ ...style, background: sky(family.landscape) }} onClickCapture={note}>
      <main ref={stage} className={`stage${lit ? " reading" : ""}`} onClick={(e) => target && !(e.target as Element).closest("a, button") && close()}>
        <Ground {...{ tree, graph, familyId, move }} name={family.landscape} />
        <div className={`glow ${light}`} />
        <Drawing {...{ tree, graph, you, lit, fold, hrefOf, move, also, openHere, canOpen }} openId={targetId} familyId={familyId} before={state.before} hub={state.hub} />
        <div className="cover" />
      </main>
      <BackButton back={back} />
      <div key={familyId} className="title">
        <h1>
          {familyName(family, t)}
          {(family.origin || family.from) && <small>{family.origin || t("From {place}", { place: [family.from!.name, family.from!.state].filter(Boolean).join(", ") })}</small>}
        </h1>
        <a href={`/family/${familyId}?about`} data-id="family" className="pill" onClick={(e) => plain(e) && go(`/family/${familyId}?about`)}>
          <Icon name="info" />
          {t("About this family")}
        </a>
      </div>
      {!empty && !target && !knows && (
        <p className="first-tip">
          <Icon name="hand" />
          {t("Press a picture to know about that person")}
          <button type="button" aria-label={t("Close")} onClick={tapped}>×</button>
        </p>
      )}
      {!empty && (
        <div className="zoom">
          <button className="pill" aria-label={t("Print the tree")} data-tip={t("Print the tree")} onClick={() => setPrinting(true)}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 1h10v5H5zM2 7h16v8h-3v-3H5v3H2zM6.500 13.500h7V19h-7z" /></svg>
          </button>
          <button className="pill" aria-label={t("Zoom in")} onClick={() => camera.current!.zoomBy(1.3)}>+</button>
          <button className="pill" aria-label={t("Zoom out")} onClick={() => camera.current!.zoomBy(1 / 1.3)}>−</button>
        </div>
      )}
      {also.length > 0 && (
        <ul className="also" aria-label={t("Families opened in this tree")}>
          {also.map((id) => (
            <li key={id} className="pill">
              <img src={`/land/${graph.family(id)?.landscape}-small.svg`} alt="" />
              {familyName(graph.family(id)!, t)}
              <button aria-label={t("Close the {surname} family", { surname: graph.family(id)!.surname })} onClick={() => setOpened({ at: familyId, ids: also.length > 1 ? also.filter((k) => k !== id) : nobody, near: opened.near })}>×</button>
            </li>
          ))}
        </ul>
      )}
      {printing && <Print family={family} graph={graph} also={also} folded={state.folded} close={() => setPrinting(false)} />}
      {empty && !target && <FirstPerson family={family} allowed={can.families.includes(familyId)} />}
      {target && (
        <Panel key={familyId + targetId + full} {...{ target, graph, familyId, you, can, hrefOf, close, full }} trace={trace} openHere={openHere} canOpen={canOpen} print={empty ? undefined : () => { close(); setPrinting(true); }} unfold={(id) => rebuild(new Set([...state.folded].filter((k) => !k.includes(id))), id)} />
      )}
      {target && full && params.has("album") && (
        <AlbumView
          photos={album}
          title={target.kind === "person" ? nameOf(target.person) : target.kind === "marriage" ? listOf([target.marriage.a, target.marriage.b].map((id) => nameOf(graph.person(id)!)), t) : familyName(target.family, t)}
        />
      )}
      {photo && <PhotoView {...{ photo, photos: album, graph, can, hrefOf }} />}
    </div>
  );
}

// Family events are written on the hill of the generation that was grown up at the time, one on each
export function withHistory(tree: Layout, graph: Graph, familyId: string, t: T) {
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
    if (!row) continue;
    row.line = `${yearOf(e.date, t)}: ${e.title}`;
  }
  return rows;
}

type Layer = { html: string; name: Landscape; view?: string | null; from?: Point };

// The land under the tree. A changed land fades in over the old one, and another family's land opens out of its window.
function Ground({ tree, graph, familyId, name, move }: { tree: Layout; graph: Graph; familyId: string; name: Landscape; move: Move | null }) {
  const t = useT();
  const html = useMemo(() => landscape(name, tree.centre, withHistory(tree, graph, familyId, t), tree.x0, tree.x1), [tree, graph, familyId, name, t]);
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
      data-left={l.view ? "" : undefined}
      style={{ background: sky(l.name), "--x": `${l.from?.x}px`, "--y": `${l.from?.y}px`, "--r": `${l.from?.r}px` } as React.CSSProperties}
    >
      {/* A box is what moves: browsers paint a drawing again when it is moved by itself */}
      <div className="lay" ref={(lay) => void (lay && (lay.style.transform = l.view ?? viewOf(lay.closest(".stage"))))}>
        <svg width="10" height="10" aria-hidden="true" dangerouslySetInnerHTML={{ __html: l.html }} />
      </div>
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
  also: string[];
  openHere: (id: string, near?: string) => void;
  canOpen: (id: string) => boolean;
  hrefOf: (id: string) => string;
  paper?: { photos: boolean; large: boolean }; // for printing, with the large photos if they are needed: nothing that will soon be out of date, such as an age
};

export function Drawing({ tree, graph, familyId, you, openId, lit, fold, hrefOf, before, hub, move, also, openHere, canOpen, paper }: DrawingProps) {
  const t = useT();
  const now = useToday();
  const today = paper ? "" : now;
  const hidden = useHidden(today);
  const slid = useSlide(tree.at, hub, move ? 450 : 300);
  const at: Record<string, Spot> = useMemo(() => Object.fromEntries(Object.keys(tree.at).map((id) => [id, slid[id] ?? tree.at[id]])), [tree, slid]);
  // The first time, the tree grows from the oldest down
  const [arriving, setArriving] = useState(!paper);
  useEffect(() => {
    const timer = setTimeout(() => setArriving(false), 1900);
    return () => clearTimeout(timer);
  }, []);
  const later = (y: number) => {
    const rows = tree.hills.map((h) => h.y - FEET);
    return { "--d": `${Math.round(rows.filter((r) => r < y).length * Math.min(170, 680 / rows.length))}ms` } as React.CSSProperties;
  };
  // Resting on someone brings out the lines to their nearest, and a little of their faces
  const [rest, setRest] = useState<string | null>(null);
  // Only after a moment, so people passing under the mouse while the tree moves don't count
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const restOn = (id: string | null) => {
    clearTimeout(wait.current);
    if (id) wait.current = setTimeout(() => setRest(id), 120);
    else setRest(null);
  };
  useEffect(() => () => clearTimeout(wait.current), []);
  const near = useMemo(() => new Set(rest ? [rest, ...[...graph.parents(rest), ...graph.children(rest)].map((p) => p.id), ...graph.partners(rest)] : []), [graph, rest]);
  const warm = (...ids: (string | null)[]) => (rest && ids.includes(rest) ? " warm" : "");
  const wires: React.ReactElement<{ d: string }>[] = [];
  const marks: React.ReactNode[] = [];
  const on = (...ids: (string | null)[]) => (!lit || ids.every((id) => !id || lit.has(id)) ? " lit" : "");

  // The lines of a family opened here are in its own colour
  const tint = (id: string | null) => {
    const home = id && graph.person(id)?.homeFamilyId;
    return (home && also.includes(home) ? { "--deep": landscapes[graph.family(home)!.landscape].deep } : {}) as React.CSSProperties;
  };
  const window = (d: Layout["doors"][0], near: string) => ({ graph, familyId: d.familyId, here: canOpen(d.familyId) ? () => openHere(d.familyId, near) : undefined });

  // Whoever married a son or daughter shown here stands beside them, with no line of their own to say who they are
  const children = new Set(tree.unions.flatMap((u) => u.kids));
  const inLaws = new Map<string, string>(); // and the son or daughter they married
  for (const u of tree.unions)
    if (u.b && u.marriage && u.marriage.status !== "divorced" && u.shape !== "far")
      for (const [id, child] of [[u.a, u.b], [u.b, u.a]])
        if (children.has(child) && !children.has(id) && /^(fe)?male$/.test(graph.person(id)!.gender ?? "")) inLaws.set(id, child);
  for (const [id, child] of inLaws)
    marks.push(
      <div key={`${id}l`} className={`spot kid in-law${on(id, child)}`} style={{ ...tint(child), ...shift(at[id].x, at[id].y - 11) }}>
        <span>{t(graph.person(id)!.gender === "male" ? "Son-in-law" : "Daughter-in-law")}</span>
      </div>,
    );

  for (const u of tree.unions) {
    const { key } = u;
    const color = tint(u.kids[0] ?? (u.b && u.a && !also.includes(graph.person(u.a)?.homeFamilyId ?? "") ? null : u.a));
    const a = at[u.a];
    const b = u.b ? at[u.b] : null;
    const pair = on(u.a, u.b);
    const x = knotX(u, at);
    const bar = a.y + BAR + u.level * 19;
    let from = a.y + 182; // where the line down to the children starts

    if (b) {
      let tag = { x, y: a.y + MID };
      const [l, r] = [Math.min(a.x, b.x) + 46, Math.max(a.x, b.x) - 46];
      if (u.shape === "far") {
        // Each stands with their own parents, so the line goes over the heads of those between
        const s = Math.sign(b.x - a.x) || 1;
        const [ax, bx, ay, by] = [a.x + 26 * s, b.x - 26 * s, a.y + 6, b.y + 6];
        const high = Math.min(a.y, b.y) - 74;
        wires.push(<path key={`${key}w`} className={`${u.marriage ? "wed" : "apart"}${pair}${warm(u.a, u.b)}`} style={later(a.y)} d={`M${ax} ${ay}C${ax} ${high} ${bx} ${high} ${bx} ${by}`} />);
        tag = { x: (ax + bx) / 2, y: (ay + by) / 8 + high * 0.75 };
      } else {
        if (u.shape === "over") tag.y += 24; // passes behind whoever stands between them
        from = tag.y + (u.marriage ? 12 : 0);
        const line = (y: number) => `M${l} ${y}H${r}`;
        wires.push(
          <path key={`${key}w`} className={`${u.marriage?.status === "divorced" || !u.marriage ? "apart" : "wed"}${pair}${warm(u.a, u.b)}`} style={later(a.y)} d={u.marriage ? line(tag.y - 3) + line(tag.y + 3) : line(tag.y)} />,
        );
      }
      if (u.marriage) {
        const { id, date, status } = u.marriage;
        const href = `/family/${familyId}?marriage=${id}`;
        const names = [u.a, u.b!].map((p) => nameOf(graph.person(p)!));
        marks.push(
          <div key={`${key}t`} className={`spot wed-tag${pair}`} style={shift(tag.x, tag.y)}>
            <a href={href} data-id={id} onClick={(e) => plain(e) && go(href)} aria-label={[t("Marriage of {names}", { names }), date && yearOf(date, t), status === "divorced" && t("separated")].filter(Boolean).join(", ")}>
              <Bloom plain={status === "divorced"} />
              <Rings apart={status === "divorced"} />
              <span>
                {u.nth > 0 && <>{nth(u.nth, t)}<br /></>}
                {date && yearOf(date, t)}
              </span>
            </a>
          </div>,
        );
      }
    }

    const doors = tree.doors.filter((d) => d.at === key && d.place !== "up");
    const down = doors.find((d) => d.place === "down");
    if (down) {
      const y = a.y + (b && u.shape !== "far" ? 246 : 252);
      wires.push(<path key={`${key}d`} className={`thread${pair}`} d={`M${x} ${from}V${y - 34}`} />);
      marks.push(<Door key={down.key} down {...window(down, u.a)} x={x} y={y} lit={pair} note={kids(down.count, t)} />);
    }
    const beside = u.folded ? [] : doors.filter((d) => d.place === "child");
    if (!u.count && !beside.length) continue;

    wires.push(<path key={`${key}s`} className={`line${pair}${warm(u.a, u.b, ...u.kids)}`} pathLength={1} style={{ ...color, ...later(a.y + 1) }} d={`M${x} ${from}V${bar}`} />);
    const drop = (id: string, cls: string) => {
      const c = at[id];
      const turn = Math.min(30, Math.abs(c.x - x) / 2);
      const across = c.x === x ? "" : `H${c.x - Math.sign(c.x - x) * turn}Q${c.x} ${bar} ${c.x} ${bar + turn}`;
      wires.push(<path key={`${key}${id}`} className={cls} pathLength={cls.startsWith("line") ? 1 : undefined} style={{ ...tint(id), ...later(a.y + 1) }} d={`M${x} ${bar}${across}V${c.y + 2}`} />);
    };
    for (const id of u.kids) {
      const bright = on(u.a, u.b, id);
      drop(id, `line${bright}${warm(u.a, u.b, id)}`);
      // A bead where the line reaches them
      wires.push(<path key={`${key}${id}b`} className={`bead${bright}`} style={{ ...tint(id), ...later(at[id].y) }} d={`M${at[id].x} ${at[id].y - 5}h0`} />);
      marks.push(
        <div key={`${id}r`} className={`spot kid${bright}`} style={{ ...tint(id), ...shift(at[id].x, at[id].y - 50) }}>
          <span>{t(words(graph.person(id)!.gender, "Son", "Daughter", "Child"))}</span>
        </div>,
      );
    }
    for (const d of beside) {
      drop(d.key, `thread${pair}`);
      marks.push(<Door key={d.key} {...window(d, u.a)} x={at[d.key].x} y={at[d.key].y + 24} lit={pair} note={kids(d.count, t)} />);
    }
    if (u.count)
      marks.push(
        <div key={`${key}k`} className={`spot knot${pair}`} style={{ ...color, ...shift(x, bar) }}>
          <button className={u.folded ? "shut" : undefined} aria-expanded={!u.folded} aria-label={t(u.folded ? "Show {children}" : "Fold away {children}", { children: kids(u.count, t) })} onClick={() => fold(u)}>
            {u.folded && kids(u.count, t)}
          </button>
        </div>,
      );
  }

  for (const d of tree.doors)
    if (d.place === "up" && at[d.at]) {
      const { x, y } = at[d.at];
      const named = inLaws.has(d.at); // the word stands where the short line would be
      if (!named) wires.push(<path key={d.key} className={`thread${on(d.at)}`} d={`M${x} ${y - 20}V${y}`} />);
      marks.push(<Door key={d.key} {...window(d, d.at)} x={x} y={y - (named ? 52 : 44)} lit={on(d.at)} note={t("Birth family")} up />);
    }

  // The first story about each person
  const tales = useMemo(() => new Map(graph.people.flatMap((p) => graph.storiesOf(p.id).slice(0, 1).map((s) => [p.id, s.id] as const))), [graph]);
  // Oldest first, then left to right, so the keyboard moves through the tree in reading order
  const people = Object.keys(tree.at)
    .flatMap((id) => graph.person(id) ?? [])
    .sort((p, q) => tree.at[p.id].y - tree.at[q.id].y || tree.at[p.id].x - tree.at[q.id].x);
  return (
    <div className={arriving ? "world arriving" : "world"}>
      <svg key={`${familyId}w`} className={move ? "wires late" : "wires"} width="10" height="10" aria-hidden="true">
        {!lit && <path className="trail" d={wires.map((w) => w.props.d).join("")} />}
        {wires}
      </svg>
      {people.map((p) => {
        const name = shorten(nameOf(p), graph.family(familyId)!.surname);
        const hint = hintOf(p, name, graph, hidden.has(p.id) ? "" : today, t);
        const face = !paper ? p : { ...p, photo: !paper.photos ? null : (paper.large && graph.photo(p.photoId)?.large) || p.photo };
        return (
          <div key={p.id} className={`spot node${on(p.id)}${p.id === openId ? " open" : ""}${before[p.id] ? "" : " fresh"}${near.has(p.id) ? " warm" : ""}`} style={{ ...shift(at[p.id].x, at[p.id].y), ...later(tree.at[p.id].y) }}>
            <div
              className="who"
              onPointerEnter={(e) => e.pointerType === "mouse" && !e.buttons && restOn(p.id)}
              onPointerLeave={() => restOn(null)}
              onFocus={(e) => e.target.matches(":focus-visible") && setRest(p.id)}
              onBlur={() => setRest(null)}
            >
              <a href={hrefOf(p.id)} data-id={p.id} aria-label={[nameOf(p), lifespan(p, t), hint.text].filter(Boolean).join(", ")} onClick={(e) => plain(e) && go(hrefOf(p.id))}>
                <Frame person={face} />
                <b>{name}</b>
                <i>{shortLife(p, today, t)}</i>
                {hint.kind !== "cake" && <Hint {...hint} />}
              </a>
              {hint.kind === "cake" && (
                <Hint {...hint}>
                  <button aria-label={t("Hide {name}’s birthday", { name: nameOf(p) })} onClick={() => {
                    hideBirthday(p.id, today);
                    document.querySelector<HTMLElement>(`.stage [data-id="${p.id}"]`)?.focus({ preventScroll: true });
                  }}>
                    <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2L8 8M8 2L2 8" /></svg>
                  </button>
                </Hint>
              )}
            </div>
            {p.id === you && <span className="you">{t("You")}</span>}
            {tales.has(p.id) && (
              <a className="book" href={`${hrefOf(p.id)}&full&story=${tales.get(p.id)}`} aria-label={t("Read a story about {name}", { name: nameOf(p) })} data-tip={t("Read a story")} onClick={(e) => plain(e) && go(`${hrefOf(p.id)}&full&story=${tales.get(p.id)}`)}>
                <svg viewBox="0 0 18 14" aria-hidden="true"><path d="M9 3C7 1 4 1 1 1.5V12C4 11.5 7 11.5 9 13C11 11.5 14 11.5 17 12V1.5C14 1 11 1 9 3ZV13" /></svg>
              </a>
            )}
          </div>
        );
      })}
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

type HintProps = { kind?: "cake" | "at" | "now"; text?: string; abroad?: boolean };

// The one most useful thing to know at a glance: a birthday soon, where they are or were last, what they did, or what they are called at home
function hintOf(p: Person, name: string, graph: Graph, today: string, t: T): HintProps {
  const room = name.length > 11 ? 12 : 26; // a long name leaves room for one line
  const birthday = birthdaySoon(p, today, t);
  if (birthday) return { kind: "cake", text: birthday };
  const at = (place: Place, words?: "Now in {place}" | "Born in {place}"): HintProps => {
    const short = shortPlace(place);
    return { kind: words ? "now" : "at", text: words ? t(words, { place: short }) : short, abroad: short !== place.name };
  };
  if (p.livesIn) return at(p.livesIn, "Now in {place}");
  const been = placeBetween(p, graph);
  if (been) return at(p.deathPlace ?? been);
  if (p.birthPlace) return at(p.birthPlace, "Born in {place}");
  if (p.deathPlace) return at(p.deathPlace);
  const event = graph.eventsOf(p.id).find((e) => e.title.length <= room);
  if (event) return { text: event.title };
  return p.nickname ? { text: `“${p.nickname}”` } : {};
}

function Hint({ kind, text, abroad, children }: HintProps & { children?: React.ReactNode }) {
  if (!text) return null;
  return (
    <span className={["hint", kind, abroad && "abroad"].filter(Boolean).join(" ")}>
      {kind === "at" && <Pin />}
      {kind === "cake" && <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C9.5 2 9.5 4 8 4S6.5 2 8 0ZM7.3 5H8.7V7H13Q15 7 15 9V15H1V9Q1 7 3 7H7.3Z" /></svg>}
      <span>{text}</span>
      {children}
    </span>
  );
}

const kids = (n: number, t: T) => t(n === 1 ? "1 child" : "{n} children", { n });

// A small round window onto another family's land
function Door({ graph, familyId, here, x, y, down, up, lit, note }: { graph: Graph; familyId: string; here?: () => void; x: number; y: number; down?: boolean; up?: boolean; lit: string; note: string }) {
  const t = useT();
  const family = graph.family(familyId)!;
  return (
    <div className={`spot way${down ? " down" : ""}${lit}`} style={shift(x, y)}>
      <a href={`/family/${familyId}`} onClick={(e) => plain(e) && go(`/family/${familyId}`)} aria-label={`${familyName(family, t)}. ${note}`}>
        <img src={`/land/${family.landscape}-small.svg`} alt="" />
        <span>
          <b>{familyName(family, t)}</b>
          {!up && <i>{note}</i>}
        </span>
      </a>
      {here && <button className="here" aria-label={t("Open the {surname} family in this tree", { surname: family.surname })} data-tip={t("Open in this tree")} onClick={here}>+</button>}
    </div>
  );
}
