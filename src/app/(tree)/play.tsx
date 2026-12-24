"use client";

import { useEffect, useRef } from "react";
import { useT } from "@/components/language";
import { listOf } from "@/lib/language";
import type { Scene } from "@/lib/tale";
import { type Graph, nameOf } from "@/lib/world";

export type Playing = { at: number; on: boolean };
type Props = { scenes: Scene[]; graph: Graph; playing: Playing; set: (p: Playing | null) => void };

// The year, what happened in it, and the buttons, while the tree grows behind
export function Play({ scenes, graph, playing: { at, on }, set }: Props) {
  const t = useT();
  const button = useRef<HTMLButtonElement>(null);
  const last = scenes.length - 1;
  const { year, born, wed, events } = scenes[at];
  useEffect(() => button.current!.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (!on) return;
    // About a minute for a big family, and time to read when there is something to read
    const pace = Math.max(750, Math.min(1700, 50000 / scenes.length)) + (events.length ? 1600 : wed.length ? 500 : 0);
    const timer = setTimeout(() => set(at < last ? { at: at + 1, on: true } : { at, on: false }), pace);
    return () => clearTimeout(timer);
  }, [at, on, last, scenes, events, wed, set]);

  const first = (id: string) => nameOf(graph.person(id)!).split(" ")[0];
  const said = [
    ...events.map((e) => e.title),
    ...wed.map((m) => t("{names} marry", { names: [m.a, m.b].map(first) })),
    ...(born.length ? [t(born.length === 1 ? "{names} is born" : "{names} are born", { names: born.map(first) })] : []),
  ].slice(0, 3);
  return (
    <section className="play" aria-label={t("Play our story")}>
      <div className="said">
        <b>{year}</b>
        <p>{said.map((s) => <span key={s}>{s}</span>)}</p>
      </div>
      <div className="controls">
        <button ref={button} className="round" aria-label={t(on ? "Pause" : "Play")} onClick={() => set(on ? { at, on: false } : { at: at === last ? 0 : at, on: true })}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d={on ? "M5 3h3.500v14H5zM11.500 3H15v14h-3.500z" : "M5 2.500L17 10 5 17.500z"} /></svg>
        </button>
        <input type="range" min="0" max={last} value={at} onChange={(e) => set({ at: Number(e.target.value), on: false })} aria-label={t("Year")} aria-valuetext={String(year)} />
        <button className="link" onClick={() => set(null)}>{t("Close")}</button>
      </div>
    </section>
  );
}
