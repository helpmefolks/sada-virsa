"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { signOut } from "@/app/actions";
import { LanguageSwitch, useT } from "@/components/language";
import { Logo } from "@/components/logo";
import { Maker } from "@/components/maker";
import { yearOf } from "@/lib/dates";
import { chart, FACES, type Island } from "@/lib/chart";
import { island } from "@/lib/draw-land";
import { landscapes } from "@/lib/landscapes";
import { listOf } from "@/lib/language";
import { familyName, type Graph, nameOf, shortPlace } from "@/lib/world";
import { Finder } from "./finder";
import { Frame } from "./frame";
import { Pin } from "./pin";
import { dragging, isPhone, tween } from "./motion";
import { go, plain } from "./shell";
import { useLight } from "./today";

type Props = {
  graph: Graph;
  admin: boolean;
  own: string | null; // the family of the person signed in
  familyId: string | null; // the tree under the sea, while one opens into the other
  phase: "still" | "arriving" | "leaving";
  done: () => void;
};

const watch = (changed: () => void) => {
  addEventListener("resize", changed);
  return () => removeEventListener("resize", changed);
};
// On phones the height changes while scrolling, which should not move the islands
const screenSize = () => `${innerWidth} ${isPhone() ? 700 : innerHeight}`;

export function Sea({ graph, admin, own, familyId, phase, done }: Props) {
  const t = useT();
  const [width, height] = useSyncExternalStore(watch, screenSize, () => "1280 800").split(" ").map(Number);
  const map = useMemo(() => chart(graph, width, height, own), [graph, width, height, own]);
  const water = useMemo(() => drawWater(map), [map]);
  const light = useLight();
  const [near, setNear] = useState<string[] | null>(null);
  const sea = useRef<HTMLDivElement>(null);

  // Start at your own family, or in the middle at the top
  useLayoutEffect(() => {
    const home = map.islands.find((i) => i.family.id === own);
    const box = sea.current!;
    box.scrollTo((home?.x ?? map.width / 2) - box.clientWidth / 2, home ? home.y - box.clientHeight / 2 : 0);
  }, [map, own]);
  useEffect(() => dragging(sea.current!), []);

  // The sea closes in on the island of the tree left behind, or opens from the island chosen
  const hole = useRef(phase === "still" ? 0 : 1);
  useLayoutEffect(() => {
    const box = sea.current!;
    if (phase === "still") return void (box.style.mask = "");
    const isle = box.querySelector<HTMLElement>(`[data-id="${familyId}"]`);
    if (phase === "arriving") isle?.scrollIntoView({ block: "center", inline: "center" });
    const q = isle?.getBoundingClientRect() ?? { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
    const [x, y, full] = [q.left + q.width / 2, q.top + q.height / 2, Math.hypot(innerWidth, innerHeight)];
    const [from, to] = [hole.current, phase === "arriving" ? 0 : 1];
    const draw = (k: number) => {
      hole.current = k;
      box.style.mask = k > 0 ? `radial-gradient(circle at ${x}px ${y}px, transparent ${k * k * full}px, #000 ${k * k * full + 1}px)` : "";
    };
    draw(from);
    return tween(450, (k) => {
      draw(from + (to - from) * k);
      if (k < 1) return;
      if (phase === "arriving") isle?.focus({ preventScroll: true });
      done();
    });
  }, [phase, familyId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pointing at an island brings forward the families it is joined to
  const joined = (id: string) => [id, ...map.routes.flatMap((r) => (r.a === id ? [r.b] : r.b === id ? [r.a] : []))];
  const [first, second] = near ?? [];
  const litIsle = (id: string) => (!near || (second ? near : joined(first)).includes(id) ? " lit" : "");
  const litRoute = (a: string, b: string) => (!near || (second ? near.includes(a) && near.includes(b) : a === first || b === first) ? " lit" : "");
  const point = (ids: string[]) => ({
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && setNear(ids),
    onPointerLeave: () => setNear(null),
    onFocus: (e: React.FocusEvent) => e.target.matches(":focus-visible") && setNear(ids),
    onBlur: () => setNear(null),
  });

  return (
    <div className={`ocean ${light}`} inert={phase === "leaving"}>
      <div ref={sea} className="sea" style={{ overflowX: map.width > width ? "auto" : "hidden" }}>
        <main className={`chart${near ? " pick" : ""}${map.routes.length > 9 ? " busy" : ""}`} style={{ width: map.width, height: map.height }}>
          <svg className="routes" width={map.width} height={map.height} aria-hidden="true">
            <defs>
              <radialGradient id="shallow"><stop offset=".35" stopColor="#fff" stopOpacity=".38" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
              <radialGradient id="deep"><stop stopColor="var(--depth)" stopOpacity=".2" /><stop offset="1" stopColor="var(--depth)" stopOpacity="0" /></radialGradient>
            </defs>
            {water.deeps.map((q, i) => <ellipse key={i} cx={q.x} cy={q.y} rx={q.r} ry={q.r * 0.5} fill="url(#deep)" />)}
            {map.islands.map((i) => <ellipse key={i.family.id} cx={i.x} cy={i.y + i.size * 0.1} rx={i.size * 0.8} ry={i.size * 0.5} fill="url(#shallow)" />)}
            <path className="swell" d={water.swell} />
            <path className="waves" d={water.waves} />
            {water.rose && <path className="rose" transform={`translate(${water.rose.x} ${water.rose.y})`} d={ROSE} />}
            {water.boats.map((b, i) => (
              <g key={i} className="boat" transform={`translate(${b.x} ${b.y}) scale(${i % 2 ? -0.85 : 1} ${i % 2 ? 0.85 : 1})`}>
                <path fill="#fff" d="M-26 0H26L15 13H-15Z" />
                <path fill="#eef3f5" d="M0 -19L13 0H-13Z" />
                <path fill="#d3e0e6" d="M0 -19L13 0H0ZM0 0H26L15 13H0Z" />
                <path className="wake" d="M-34 17q8 -5 17 0t17 0 17 0 17 0" />
              </g>
            ))}
            {map.routes.map((r) => <path key={r.key} className={`route${litRoute(r.a, r.b)}`} d={r.line} />)}
          </svg>
          {map.islands.map((i, n) => (
            <Isle key={i.family.id} isle={i} flip={n % 2 === 1} here={phase === "arriving" && i.family.id === familyId} own={i.family.id === own} lit={litIsle(i.family.id)} point={point([i.family.id])} />
          ))}
          {map.routes.map((r) => (
            <div key={r.key} className={`crossing${litRoute(r.a, r.b)}`} style={{ left: r.x, top: r.y }} {...point([r.a, r.b])}>
              {r.marriages.slice(0, FACES).map((m) => {
                const pair = [graph.person(m.a)!, graph.person(m.b)!].sort((p, q) => Number(p.gender === "female") - Number(q.gender === "female"));
                const href = `/family/${pair[0].homeFamilyId}?marriage=${m.id}`;
                return (
                  <a key={m.id} href={href} onClick={(e) => plain(e) && go(href)} aria-label={[t("Marriage of {names}", { names: pair.map(nameOf) }), m.date && yearOf(m.date, t)].filter(Boolean).join(", ")}>
                    <span className="faces">
                      <Frame person={pair[0]} />
                      <Frame person={pair[1]} />
                    </span>
                    {r.marriages.length === 1 && <b>{listOf(pair.map((p) => nameOf(p).split(" ")[0]), t)}</b>}
                  </a>
                );
              })}
              {r.marriages.length > FACES && (
                <a href={`/family/${r.a}?about`} className="more" onClick={(e) => plain(e) && go(`/family/${r.a}?about`)} aria-label={t("{n} more marriages", { n: r.marriages.length - FACES })}>
                  +{r.marriages.length - FACES}
                </a>
              )}
            </div>
          ))}
          {!map.islands.length && (
            <div className="calm">
              <p>{t(admin ? "Every family you add becomes an island here." : "There are no families to show you yet. Ask the person who runs this site to connect your account to your place in the tree.")}</p>
              {admin && <Link href="/family/new" className="button">{t("Add your first family")}</Link>}
            </div>
          )}
        </main>
      </div>
      <header>
        <h1><Logo /><small>{t("Our families")}</small></h1>
        <div className="corner">
          <Menu admin={admin} />
          <Finder graph={graph} />
          <LanguageSwitch />
        </div>
      </header>
      <Maker t={t} />
    </div>
  );
}

type IsleProps = { isle: Island; flip: boolean; here: boolean; own: boolean; lit: string; point: object };

function Isle({ isle, flip, here, own, lit, point }: IsleProps) {
  const t = useT();
  const { family, people, size, small, x, y } = isle;
  const href = `/family/${family.id}`;
  const count = t(people === 1 ? "1 person" : "{n} people", { n: people });
  return (
    <a
      href={href}
      data-id={family.id}
      className={`isle${small ? " small" : ""}${own ? " own" : ""}${lit}`}
      style={{ left: x, top: y, width: size, "--deep": landscapes[family.landscape].deep, "--fit": `${Math.max(14, Math.min(27, (size * 1.45) / familyName(family, t).length))}px` } as React.CSSProperties}
      aria-label={[`${familyName(family, t)}, ${count}`, family.from && t("They come from {place}.", { place: shortPlace(family.from) }).replace(/[.।]$/, ""), own && t("Your family"), here && t("You are here")].filter(Boolean).join(". ")}
      onClick={(e) => plain(e) && go(href)}
      {...point}
    >
      <span className="land-mass" dangerouslySetInnerHTML={{ __html: island(family.landscape, flip) }} />
      {own && <em>{t("Your family")}</em>}
      <b>{familyName(family, t)}</b>
      <small>
        {count}
        {family.from && (
          <span className="from">
            <Pin />
            <span>{shortPlace(family.from)}</span>
          </span>
        )}
      </small>
    </a>
  );
}

function Menu({ admin }: { admin: boolean }) {
  const t = useT();
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current!.contains(e.target as Node)) box.current!.open = false;
    };
    addEventListener("pointerdown", close);
    addEventListener("keydown", close);
    return () => {
      removeEventListener("pointerdown", close);
      removeEventListener("keydown", close);
    };
  }, []);
  return (
    <details ref={box} className="menu">
      <summary className="pill">{t("Menu")}</summary>
      <nav>
        {admin && <Link href="/family/new">{t("Add a family")}</Link>}
        {admin && <Link href="/accounts">{t("Accounts")}</Link>}
        {admin && <a href="/export" download>{t("Download all data")}</a>}
        <Link href="/password">{t("Change password")}</Link>
        <form action={signOut}>
          <button className="link">{t("Sign out")}</button>
        </form>
      </nav>
    </details>
  );
}

// A star, as on an old map
const ROSE = `${[0, 1, 2, 3].map((i) => {
  const [c, d] = [Math.cos((i * Math.PI) / 2), Math.sin((i * Math.PI) / 2)];
  const at = (x: number, y: number) => `${(x * c - y * d).toFixed(1)} ${(x * d + y * c).toFixed(1)}`;
  return `M${at(0, -46)}L${at(8, -8)}L${at(0, 0)}ZM${at(0, -46)}L${at(-8, -8)}L${at(0, 0)}M${at(24, -24)}L${at(8, -13)}M${at(24, -24)}L${at(13, -8)}`;
}).join("")}M-34 0a34 34 0 1 0 68 0a34 34 0 1 0 -68 0`;

// Ripples, deeper water, and a few paper boats where the sea is empty. The same every time.
function drawWater({ islands, routes, width, height }: ReturnType<typeof chart>) {
  let seed = 5;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ripples = (gap: number, every: number, ripple: string) => {
    let d = "";
    for (let y = 40; y < height; y += gap) for (let x = chance() * 160; x < width; x += every + chance() * every * 1.7) d += `M${x.toFixed(0)} ${(y + chance() * 26).toFixed(0)}${ripple}`;
    return d;
  };
  const waves = ripples(58, 150, "q8 -7 16 0t16 0");
  const swell = ripples(74, 210, "q14 -8 28 0t28 0t28 0");
  const deeps = Array.from({ length: Math.ceil((width * height) / 260000) }, () => ({ x: chance() * width, y: chance() * height, r: 200 + chance() * 240 }));

  const spot = new Map(islands.map((i) => [i.family.id, i]));
  const taken: { x: number; y: number }[] = [];
  const open = (x: number, y: number, room: number) =>
    islands.every((i) => Math.abs(i.x - x) > i.size / 2 + room || Math.abs(i.y - y) > i.size * 0.45 + room) &&
    taken.every((q) => Math.hypot(q.x - x, q.y - y) > 260) &&
    routes.every((r) => {
      const [a, b] = [spot.get(r.a)!, spot.get(r.b)!];
      // Through the couple in the middle, near enough to its curve
      return [[a, r], [r, b]].every(([p, q]) => {
        const k = Math.max(0, Math.min(1, ((x - p.x) * (q.x - p.x) + (y - p.y) * (q.y - p.y)) / ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 || 1)));
        return Math.hypot(p.x + (q.x - p.x) * k - x, p.y + (q.y - p.y) * k - y) > room + 36;
      });
    });
  const find = (room: number) => {
    for (let n = 0; n < 60; n++) {
      const [x, y] = [room + 20 + chance() * (width - room * 2 - 40), 190 + chance() * Math.max(0, height - 300)];
      if (!open(x, y, room)) continue;
      taken.push({ x, y });
      return { x: Math.round(x), y: Math.round(y) };
    }
    return null;
  };
  const rose = width > 760 ? find(62) : null;
  const boats = Array.from({ length: width > 760 ? 3 : 2 }, () => find(34)).flatMap((b) => b ?? []);
  return { waves, swell, deeps, rose, boats };
}
