import { useEffect, useRef, useState } from "react";
import type { Layout, Spot } from "@/lib/layout";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// Runs step from 0 to 1, at once if the person prefers less motion. Returns a way to stop it.
export function tween(ms: number, step: (k: number) => void) {
  if (calm() || document.hidden) {
    step(1);
    return () => {};
  }
  let frame = 0;
  const start = performance.now();
  const next = (t: number) => {
    const k = clamp((t - start) / ms, 0, 1);
    step(ease(k));
    if (k < 1) frame = requestAnimationFrame(next);
  };
  frame = requestAnimationFrame(next);
  return () => cancelAnimationFrame(frame);
}

// Slides people to their new places when the tree changes. New ones come out from the hub.
export function useSlide(to: Record<string, Spot>, hub: { x: number; y: number } | null, ms: number) {
  const [at, setAt] = useState(to);
  const shown = useRef(to);
  useEffect(() => {
    const from = shown.current;
    if (from === to) return;
    const start = (id: string, b: Spot) => from[id] ?? (hub ? { x: mix(hub.x, b.x, 0.4), y: mix(hub.y, b.y, 0.4) } : b);
    return tween(ms, (k) => {
      const between = ([id, b]: [string, Spot]) => [id, { ...b, x: mix(start(id, b).x, b.x, k), y: mix(start(id, b).y, b.y, k) }];
      shown.current = k === 1 ? to : Object.fromEntries(Object.entries(to).map(between));
      setAt(shown.current);
    });
  }, [to]); // eslint-disable-line react-hooks/exhaustive-deps
  return at;
}

// Lets a mouse pull a scrolling box around. Fingers can already do that.
export function dragging(box: HTMLElement) {
  const off = new AbortController();
  const on = { signal: off.signal };
  let from: { x: number; y: number; left: number; top: number } | null = null;
  let moved = false;
  box.addEventListener("pointerdown", (e) => {
    moved = false;
    const r = box.getBoundingClientRect();
    const onBar = e.clientX - r.left > box.clientWidth || e.clientY - r.top > box.clientHeight;
    if (e.pointerType === "mouse" && e.button === 0 && !onBar) from = { x: e.clientX, y: e.clientY, left: box.scrollLeft, top: box.scrollTop };
  }, on);
  addEventListener("pointermove", (e) => {
    if (!from) return;
    const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
    if (!moved && Math.hypot(dx, dy) < 7) return;
    moved = true;
    box.toggleAttribute("data-drag", true);
    box.scrollTo(from.left - dx, from.top - dy);
  }, on);
  const stop = () => {
    from = null;
    box.toggleAttribute("data-drag", false);
  };
  addEventListener("pointerup", stop, on);
  addEventListener("pointercancel", stop, on);
  // The end of a drag is not a click
  box.addEventListener("click", (e) => {
    if (!moved) return;
    e.stopPropagation();
    e.preventDefault();
    moved = false;
  }, { ...on, capture: true });
  box.addEventListener("dragstart", (e) => e.preventDefault(), on);
  return () => off.abort();
}

type View = { x: number; y: number; s: number };
export const isPhone = () => innerWidth <= 760;

// Set on the few things that move, because the browser restyles everything inside whatever holds a shared value
export const viewOf = (stage: Element | null) => stage?.querySelector<HTMLElement>(".world")?.style.transform ?? "";

// Dragging, scrolling, pinching and gliding around the tree. The view is written straight to the page, not through React.
// Zooming out past the whole tree calls out.
export function createCamera(stage: HTMLElement, tree: () => Layout, out: () => void) {
  let now: View = { x: 0, y: 0, s: 1 };
  let stop = () => {};
  let words = ""; // how much larger the names are
  let rest = 0;
  let sharp = 1; // the zoom everything was last painted at
  const moving = () => stage.querySelectorAll<HTMLElement>(":scope > .world, :scope > .land:not([data-left]) > .lay");
  const pads = () => (isPhone() ? { l: 10, r: 10, t: 158, b: 92 } : { l: 26, r: 26, t: 88, b: 26 });
  // The size of the names and how much is said under them. Everyone is drawn again with it, so it waits until the view rests.
  const fit = () => {
    const k = (Math.round(clamp(0.86 / now.s, 1, 1.25) * 20) / 20).toString();
    if (k !== words) stage.style.setProperty("--k", (words = k));
    stage.toggleAttribute("data-far", now.s < 0.42);
    stage.toggleAttribute("data-near", now.s >= 0.58);
  };
  // The browser keeps the land and the people as ready pictures (will-change in tree.css), so moving never paints them again.
  // After zooming they are painted once more at the new size, by letting go of the pictures for a moment.
  const sharpen = () => {
    sharp = now.s;
    fit();
    stage.toggleAttribute("data-paint", true);
    requestAnimationFrame(() => requestAnimationFrame(() => stage.toggleAttribute("data-paint", false)));
  };
  const set = (v: View) => {
    now = v;
    const view = `translate(${v.x}px, ${v.y}px) scale(${v.s})`;
    for (const el of moving()) el.style.transform = view;
    if (!words) fit();
    clearTimeout(rest);
    stage.toggleAttribute("data-moving", true);
    rest = window.setTimeout(() => {
      stage.toggleAttribute("data-moving", false);
      if (now.s !== sharp) sharpen();
    }, 150);
  };
  // How far the tree may go: to its last people and no further, so there is never a screen of empty land.
  // A tree smaller than the screen stays wholly on it, clear of the title.
  const reach = (s: number) => {
    const l = tree();
    const [side, top, foot] = isPhone() ? [24, 220, 160] : [60, 150, 40];
    const between = (a: number, b: number) => [Math.min(a, b), Math.max(a, b)];
    return [between(side - l.x0 * s, innerWidth - side - l.x1 * s), between(top - l.y0 * s, innerHeight - foot - l.y1 * s)];
  };
  // Someone shown beside a panel can stand further out. From there it only comes back, without a jump.
  const held = ({ x, y, s }: View, strict = false) => {
    const [was, may] = [reach(now.s), reach(s)];
    const keep = (to: number, from: number, i: number) => {
      const [low, high] = strict ? [0, 0] : [Math.max(0, was[i][0] - from), Math.max(0, from - was[i][1])];
      return clamp(to, may[i][0] - low, may[i][1] + high);
    };
    return { x: keep(x, now.x, 0), y: keep(y, now.y, 1), s };
  };
  const whole = () => {
    const l = tree();
    const p = pads();
    return Math.min(1.08, (innerWidth - p.l - p.r) / (l.x1 - l.x0), (innerHeight - p.t - p.b) / (l.y1 - l.y0));
  };
  const zoomed = (v: View, px: number, py: number, to: number) => {
    const least = Math.min(whole() * 0.72, 0.5);
    if (to < least && v.s <= least * 1.02) {
      out();
      return v;
    }
    const s = clamp(to, least, 1.7);
    const k = s / v.s;
    return { x: px - (px - v.x) * k, y: py - (py - v.y) * k, s };
  };
  const look = (x: number, y: number, sx: number, sy: number, s: number) => ({ x: sx - x * s, y: sy - y * s, s });
  const glide = (to: View, ms = 380) => {
    stop();
    const from = now;
    stop = tween(ms, (k) => set({ x: mix(from.x, to.x, k), y: mix(from.y, to.y, k), s: mix(from.s, to.s, k) }));
  };

  // The whole tree if it stays readable, otherwise the oldest couple at the top
  const start = (): View => {
    const l = tree();
    const p = pads();
    const fit = whole();
    const least = isPhone() ? 0.6 : 0.5;
    if (fit >= least) {
      // Start lower if the oldest people would stand under the family's name
      const left = innerWidth / 2 + (Math.min(...l.hills[0].busy.map(([x]) => x)) - (l.x0 + l.x1) / 2) * fit;
      if (!isPhone() && left < 560) p.t = 170;
      const middle = p.t + (innerHeight - p.t - p.b) / 2;
      const room = (innerHeight - p.t - p.b) / (l.y1 - l.y0);
      return look((l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2, innerWidth / 2, middle, Math.max(least, Math.min(fit, room)));
    }
    const s = clamp((innerHeight - p.t - p.b) / (l.y1 - l.y0), least, isPhone() ? 0.66 : 0.8);
    return look(l.centre, l.y0, innerWidth / 2, p.t, s);
  };
  const home = () => {
    stop();
    set(start());
  };
  // The same view, moved only as far as needed to keep one spot in sight
  const settle = (x: number, y: number) => {
    const v = start();
    const side = isPhone() ? 100 : 170;
    const [px, py] = [x * v.s + v.x, y * v.s + v.y];
    glide({ ...v, x: v.x + clamp(px, side, innerWidth - side) - px, y: v.y + clamp(py, 130, innerHeight - 170) - py }, 500);
  };
  // Into the part of the screen the panel leaves free
  const show = (x: number, y: number, ms?: number) => {
    const phone = isPhone();
    const panel = phone ? 0 : Math.min(460, innerWidth * 0.4);
    glide(look(x, y, (innerWidth - panel) / 2, innerHeight * (phone ? 0.2 : 0.46), phone ? 0.6 : clamp(now.s, 0.78, 1)), ms);
  };
  // Close enough to see all of these spots. If they would be too small to read, the first one goes in the middle
  const around = (spots: { x: number; y: number }[]) => {
    if (!spots.length) return;
    const p = pads();
    const [xs, ys] = [spots.map((q) => q.x), spots.map((q) => q.y)];
    const [x0, x1, y0, y1] = [Math.min(...xs) - 90, Math.max(...xs) + 90, Math.min(...ys) - 80, Math.max(...ys) + 170];
    const fit = Math.min((innerWidth - p.l - p.r) / (x1 - x0), (innerHeight - p.t - p.b) / (y1 - y0));
    const s = clamp(fit, isPhone() ? 0.42 : 0.5, clamp(now.s, 0.6, 0.95));
    const [x, y] = fit < s ? [spots[0].x, spots[0].y] : [(x0 + x1) / 2, (y0 + y1) / 2];
    glide(held(look(x, y, innerWidth / 2, p.t + (innerHeight - p.t - p.b) / 2, s)), 480);
  };
  const zoomBy = (k: number) => glide(held(zoomed(now, innerWidth / 2, innerHeight / 2, now.s * k)), 250);

  const off = new AbortController();
  const on = { signal: off.signal };
  const fingers = new Map<number, { x: number; y: number }>();
  let last = { x: 0, y: 0, d: 0 };
  let first = last;
  let moved = false;
  const middle = () => {
    const [a, b] = [...fingers.values()];
    return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, d: 0 };
  };
  stage.addEventListener("pointerdown", (e) => {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 1) moved = false;
    first = last = middle();
  }, on);
  addEventListener("pointermove", (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const m = middle();
    if (!moved && fingers.size === 1 && Math.hypot(m.x - first.x, m.y - first.y) < 7) return;
    if (!moved) stop();
    moved = true;
    stage.toggleAttribute("data-drag", true);
    const v = { ...now, x: now.x + m.x - last.x, y: now.y + m.y - last.y };
    set(held(m.d && last.d ? zoomed(v, m.x, m.y, (v.s * m.d) / last.d) : v));
    last = m;
  }, on);
  const up = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId)) return;
    stage.toggleAttribute("data-drag", false);
    if (fingers.size) first = last = middle();
  };
  addEventListener("pointerup", up, on);
  addEventListener("pointercancel", up, on);
  // The end of a drag is not a click
  stage.addEventListener("click", (e) => {
    if (!moved) return;
    e.stopPropagation();
    e.preventDefault();
    moved = false;
  }, { ...on, capture: true });
  stage.addEventListener("dragstart", (e) => e.preventDefault(), on);
  stage.addEventListener("wheel", (e) => {
    e.preventDefault();
    stop();
    if (e.ctrlKey) return set(held(zoomed(now, e.clientX, e.clientY, now.s * Math.exp(-e.deltaY * 0.008))));
    // A tree that fits from top to bottom can only go sideways
    const l = tree();
    const side = !e.deltaX && (e.shiftKey || (l.y1 - l.y0) * now.s <= innerHeight - 150);
    set(held({ ...now, x: now.x - (side ? e.deltaY : e.deltaX), y: now.y - (side ? 0 : e.deltaY) }));
  }, { ...on, passive: false });
  // Bring whatever the keyboard reaches into view
  stage.addEventListener("focusin", (e) => {
    stage.scrollTo(0, 0);
    const el = e.target as HTMLElement;
    if (!el.matches(":focus-visible")) return;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    if (x < 50 || x > innerWidth - 50 || y < 40 || y > innerHeight - 60)
      glide({ ...now, x: now.x + innerWidth / 2 - x, y: now.y + innerHeight / 2 - y }, 300);
  }, on);
  addEventListener("resize", () => set(held(now, true)), on);

  return { home, settle, show, around, zoomBy, view: () => now, end: () => { stop(); clearTimeout(rest); off.abort(); } };
}
export type Camera = ReturnType<typeof createCamera>;
