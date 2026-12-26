"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { BackButton } from "@/components/back";
import { Choices } from "@/components/fields";
import { Speak, useT } from "@/components/language";
import { ground, landscape, sky } from "@/lib/draw-land";
import { landscapes } from "@/lib/landscapes";
import { type Lang, languages, translator } from "@/lib/language";
import { layout, type Union } from "@/lib/layout";
import { type Family, familyName, type Graph, shortPlace } from "@/lib/world";
import { Drawing, withHistory } from "./tree";
import "./print.css";

const MM = 96 / 25.4;
const papers = { A4: [210, 297], A3: [297, 420] } as const;
const K = 1.15; // the words a little larger beside the portraits
const never = () => {};
const no = () => false;

const watch = (changed: () => void) => {
  addEventListener("resize", changed);
  return () => removeEventListener("resize", changed);
};
const screenSize = () => `${innerWidth} ${innerHeight}`;

type Props = { family: Family; graph: Graph; also: string[]; folded: Set<string>; close: () => void };

// A preview of the tree on paper. The browser's own print window saves it as a PDF, where everything drawn stays sharp.
export function Print({ family, graph, also, folded: start, close }: Props) {
  const t = useT();
  const [lang, setLang] = useState<Lang>(t.lang === "pa" ? "pa" : "en");
  const say = translator(lang); // the words on the paper
  const [paper, setPaper] = useState<keyof typeof papers>("A4");
  const [turned, setTurned] = useState("sideways");
  const [across, setAcross] = useState(1);
  const [folded, setFolded] = useState(start);
  const [show, setShow] = useState({ years: true, places: true, photos: true, land: true });
  const [busy, setBusy] = useState(false);
  const [screenW, screenH] = useSyncExternalStore(watch, screenSize, () => "1280 800").split(" ").map(Number);
  const box = useRef<HTMLDivElement>(null);

  const tree = useMemo(() => layout(graph, family.id, folded, undefined, also), [graph, family, folded, also]);
  // Its own names for the lines the history is written along, apart from those of the tree behind
  const land = useMemo(() => landscape(family.landscape, tree.centre, withHistory(tree, graph, family.id, say), tree.x0, tree.x1).replaceAll("hill-", "paper-hill-"), [tree, graph, family, say]);
  const { at, x0, x1, y1 } = tree;
  // How high the drawing reaches: portraits, windows above them, and lines that go over people's heads
  const tops = [
    ...Object.values(at).map(({ x, y }) => ({ x: x - 67, y: y - 10 })),
    ...tree.doors.flatMap((d) => (d.place === "up" && at[d.at] ? [{ x: at[d.at].x - 30, y: at[d.at].y - 76 }] : [])),
    ...tree.unions.flatMap((u) => (u.shape === "far" && u.b ? [{ x: Math.min(at[u.a].x, at[u.b].x), y: Math.min(at[u.a].y, at[u.b].y) - 84 }] : [])),
  ];
  const y0 = Math.min(...tops.map((p) => p.y));
  const [wide, tall] = [x1 - x0 + 90, y1 - y0]; // names of joined families stand out to the right

  // One sheet is painted to its edges. Sheets to join have a white border to trim or overlap.
  const [w, h] = (turned === "sideways" ? [...papers[paper]].reverse() : [...papers[paper]]).map((mm) => mm * MM);
  const poster = across > 1;
  const border = poster ? 7 * MM : 0;
  const pad = 10 * MM;
  const [inW, inH] = [w - border * 2, h - border * 2];
  const width = across * inW;
  const size = Math.max(24, Math.min(width * 0.045, 150));
  const top = pad + size * (family.origin || family.from ? 1.75 : 1.3);
  const fit = (width - pad * 2) / wide;
  const down = poster ? Math.max(1, Math.ceil((tall * Math.min(fit, 2) + top + pad) / inH - 0.04)) : 1;
  const height = down * inH;
  // As large as the page allows, in its middle. The family's name only needs room from those who would stand under it.
  const line = family.origin || (family.from && say("From {place}", { place: [family.from.name, family.from.state, shortPlace(family.from).slice(family.from.name.length + 2)].filter(Boolean).join(", ") }));
  const named = pad + Math.max(familyName(family, say).length * 0.55, (line || "").length * 0.19) * size;
  const placed = (s: number) => {
    const left = (width - (x1 - x0) * s) / 2 - x0 * s;
    const free = height - pad * 2 - tall * s;
    const need = Math.max(0, ...tops.filter((p) => p.x * s + left < named).map((p) => top - pad - (p.y - y0) * s));
    return { left, free, need };
  };
  let s = Math.min(2, fit, (height - pad * 2) / tall);
  while (placed(s).need > placed(s).free + 0.01) s *= 0.99;
  const { left, free, need } = placed(s);
  const view = `translate(${left}px, ${pad + Math.max(need, free / 2) - y0 * s}px) scale(${s})`;
  const points = 17.5 * K * s * 0.75;
  // Portraits this big on paper need the large photos to be sharp. In a big tree the small ones are, and keep the PDF light.
  const large = s > 0.7;
  const sheets = Array.from({ length: across * down }, (_, i) => ({ col: i % across, row: Math.floor(i / across) }));

  const gap = 14;
  const phone = screenW <= 760;
  const [roomW, roomH] = phone ? [screenW - 32, screenH * 0.5] : [screenW - 380 - 70, screenH - 70];
  const [allW, allH] = [across * w + (across - 1) * gap, down * h + (down - 1) * gap];
  const zoom = Math.min(roomW / allW, roomH / allH);

  // The page behind waits, and comes back as it was
  useEffect(() => {
    const me = box.current!;
    const back = document.activeElement as HTMLElement | null;
    const others = [...document.body.children].filter((el) => el !== me && !(el as HTMLElement).inert) as HTMLElement[];
    others.forEach((el) => (el.inert = true));
    me.querySelector("h2")!.focus();
    return () => {
      others.forEach((el) => (el.inert = false));
      back?.focus({ preventScroll: true });
    };
  }, []);

  function fold(u: Union) {
    const next = new Set(folded);
    if (!next.delete(u.key)) next.add(u.key);
    setFolded(next);
  }

  async function print() {
    setBusy(true);
    const photos = new Set([...box.current!.querySelectorAll("image")].map((i) => i.getAttribute("href")!));
    await Promise.all([...photos].map((src) => {
      const img = new Image();
      return new Promise((done) => {
        img.onload = img.onerror = done;
        img.src = src;
      });
    }));
    setBusy(false);
    // The name the PDF is saved under
    const title = document.title;
    document.title = `${familyName(family, say)}, ${say("Family Tree")}`;
    addEventListener("afterprint", () => (document.title = title), { once: true });
    window.print();
  }

  const tick = (key: keyof typeof show, label: string) => (
    <label className="tick">
      <input type="checkbox" checked={show[key]} onChange={(e) => setShow({ ...show, [key]: e.target.checked })} />
      {label}
    </label>
  );
  return createPortal(
    <div
      ref={box}
      className="printer"
      role="dialog"
      aria-modal="true"
      aria-label={t("Print the tree")}
      style={{ "--deep": landscapes[family.landscape].deep } as React.CSSProperties}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") close();
      }}
    >
      <style>{`@page { size: ${paper} ${turned === "sideways" ? "landscape" : "portrait"}; margin: 0; }${show.land && !poster ? ` @media print { html { background: ${ground(family.landscape, tree.hills.length)} !important; } }` : ""}`}</style>
      <aside>
        <BackButton back={close} />
        <h2 tabIndex={-1}>{t("Print the tree")}</h2>
        <Choices legend={t("Language")} name="lang" value={lang} change={(v) => setLang(v as Lang)} options={(["en", "pa"] as const).map((l) => ({ value: l, label: languages[l].name }))} />
        <Choices legend={t("Paper")} name="paper" value={paper} change={(v) => setPaper(v as keyof typeof papers)} options={[{ value: "A4", label: "A4" }, { value: "A3", label: "A3" }]} />
        <Choices legend={t("Direction")} name="turned" value={turned} change={setTurned} options={[{ value: "sideways", label: t("Sideways") }, { value: "upright", label: t("Upright") }]} />
        <div>
          <Choices legend={t("Sheets side by side")} name="across" value={String(across)} change={(v) => setAcross(Number(v))} options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))} />
          <small>{poster ? t("{n} sheets in all. Trim the white borders and join them into a poster.", { n: sheets.length }) : t("Everything on one sheet")}</small>
          {points < 5 && <small className="tiny" role="status">{t("The names will be very small. Choose A3 or more sheets, or fold a few branches.")}</small>}
        </div>
        <fieldset className="shown">
          <legend>{t("Show")}</legend>
          {tick("years", t("Years"))}
          {tick("places", t("Places"))}
          {tick("photos", t("Photos"))}
          {tick("land", t("Landscape"))}
        </fieldset>
        <small>{t("Press a round button on the tree to fold a branch away, or to open it again.")}</small>
        <div className="go">
          <button className="button" onClick={print} disabled={busy} aria-busy={busy}>{t("Print or save as PDF")}</button>
          <button className="link" onClick={close}>{t("Close")}</button>
        </div>
        <small>{t("For a PDF, choose “Save as PDF” as the printer in the next window.")}</small>
      </aside>
      <div className="desk">
        <div className="room" style={{ width: allW * zoom, height: allH * zoom }}>
          <div
            className={["sheets", !show.years && "no-years", !show.places && "no-places", !show.land && "no-land"].filter(Boolean).join(" ")}
            style={{ width: allW, gridTemplateColumns: `repeat(${across}, ${w}px)`, gap, transform: `scale(${zoom})` }}
            // Only folding works here
            onClickCapture={(e) => (e.target as Element).closest("a") && (e.preventDefault(), e.stopPropagation())}
          >
            {sheets.map(({ col, row }) => (
              <div key={`${row} ${col}`} className="paper" style={{ width: w, height: h, "--h": `${h}px` } as React.CSSProperties} inert={poster && phone}>
                <div className="window" style={{ inset: border }}>
                  <div className="whole" lang={lang} data-near="" style={{ left: -col * inW, top: -row * inH, width, height, "--view": view, "--k": K } as React.CSSProperties}>
                    {show.land && (
                      <div className="land" style={{ background: sky(family.landscape) }}>
                        <svg width="10" height="10" aria-hidden="true" dangerouslySetInnerHTML={{ __html: land }} />
                      </div>
                    )}
                    <Speak lang={lang}><Drawing {...{ tree, graph, fold, also }} familyId={family.id} you={null} openId={null} lit={null} before={tree.at} hub={null} move={null} hrefOf={() => "#"} openHere={never} canOpen={no} paper={{ photos: show.photos, large }} /></Speak>
                    <div className="heading" style={{ left: pad, top: pad, fontSize: size, maxWidth: width - pad * 2 }}>
                      {familyName(family, say)}
                      {line && <small>{line}</small>}
                    </div>
                  </div>
                </div>
                {poster && <span className="which">{say("Row {row}, sheet {n}", { row: row + 1, n: col + 1 })}</span>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
