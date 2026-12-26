"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { BackButton } from "@/components/back";
import { Choices } from "@/components/fields";
import { Speak, useT } from "@/components/language";
import { useSay } from "@/components/notices";
import { ground, landscape, sky } from "@/lib/draw-land";
import { canFetch } from "@/lib/address";
import { landscapes } from "@/lib/landscapes";
import { type Lang, languages, translator } from "@/lib/language";
import { knotX, type Layout, layout, ROW, spread, type Union } from "@/lib/layout";
import { type Family, familyName, type Graph, shortPlace } from "@/lib/world";
import { jpeg } from "./jpeg";
import { Drawing, withHistory } from "./tree";
import "./print.css";

const MM = 96 / 25.4;
const papers = { A4: [210, 297], A3: [297, 420], album: [304.8, 457.2] } as const; // an album page is 12 by 18 inches
const K = 1.15; // the words a little larger beside the portraits
const PAD = 10 * MM;
const MOST = 3.5; // how far a small family is enlarged on one sheet. On a poster 2, or it would take too many.
const never = () => {};
const no = () => false;

const watch = (changed: () => void) => {
  addEventListener("resize", changed);
  return () => removeEventListener("resize", changed);
};
const screenSize = () => `${innerWidth} ${innerHeight}`;

// How far a drawing reaches: portraits, “Daughter” beside a line, windows onto other families with their names, and lines that go over people's heads
function reach({ at, doors, unions, y1 }: Layout) {
  const people = Object.values(at);
  const windows = doors.flatMap((d) => {
    const u = unions.find((u) => u.key === d.at);
    return d.place === "down" ? (u ? [knotX(u, at)] : []) : (at[d.place === "up" ? d.at : d.key]?.x ?? []);
  });
  const tops = [
    ...people.map(({ x, y }) => ({ x: x - 67, y: y - 10 })),
    ...doors.flatMap((d) => (d.place === "up" && at[d.at] ? [{ x: at[d.at].x - 30, y: at[d.at].y - 76 }] : [])),
    ...unions.flatMap((u) => (u.shape === "far" && u.b ? [{ x: Math.min(at[u.a].x, at[u.b].x), y: Math.min(at[u.a].y, at[u.b].y) - 84 }] : [])),
  ];
  const x0 = Math.min(...people.map((p) => p.x - 74));
  const x1 = Math.max(...people.map((p) => p.x + 74), ...unions.flatMap((u) => u.kids.map((id) => at[id].x + 92)), ...windows.map((x) => x + 150));
  const y0 = Math.min(...tops.map((p) => p.y));
  return { tops, x0, y0, middle: (x0 + x1) / 2, wide: x1 - x0, tall: y1 - y0 };
}

// Makes the tree as large as the paper allows, then shares out the room that is left between people and generations
function fill(plain: Layout, [w, h]: number[], across: number, border: number, title: string, line: string) {
  // One sheet is painted to its edges. Sheets to join have a white border to trim or overlap.
  const [inW, inH] = [w - border * 2, h - border * 2];
  const width = across * inW;
  const size = Math.max(24, Math.min(width * 0.045, 150));
  const top = PAD + size * (line ? 1.75 : 1.3);
  const named = PAD + Math.max(title.length * 0.55, line.length * 0.19) * size;
  const first = reach(plain);
  const fit = Math.min(across > 1 ? 2 : MOST, (width - PAD * 2) / first.wide);
  const down = across > 1 ? Math.max(1, Math.ceil((first.tall * fit + top + PAD) / inH - 0.04)) : 1;
  const height = down * inH;
  // The family's name only needs room from those who would stand under it
  const place = (r: typeof first, s: number) => {
    const left = width / 2 - r.middle * s;
    const free = height - PAD * 2 - r.tall * s;
    const need = Math.max(0, ...r.tops.filter((p) => p.x * s + left < named).map((p) => top - PAD - (p.y - r.y0) * s));
    return { left, free, need, fits: need <= free + 0.01 };
  };
  let s = Math.min(fit, (height - PAD * 2) / first.tall);
  while (!place(first, s).fits) s *= 0.99;

  const between = plain.x1 - plain.x0 - 148; // from the first person to the last
  let apart = between ? Math.max(1, Math.min(1.4, 1 + ((width - PAD * 2) / s - first.wide) / between)) : 1;
  while (apart > 1 && !place(reach(spread(plain, apart, ROW)), s).fits) apart = Math.max(1, apart - 0.05);
  const { free, need } = place(reach(spread(plain, apart, ROW)), s);
  const rows = (plain.y1 - 168) / ROW;
  const tree = spread(plain, apart, rows ? Math.floor(ROW * Math.max(1, Math.min(1.6, 1 + (free - need) / (rows * ROW * s)))) : ROW);
  const last = reach(tree);
  const at = place(last, s);
  const view = `translate(${at.left}px, ${PAD + Math.max(at.need, at.free / 2) - last.y0 * s}px) scale(${s})`;
  return { tree, w, h, inW, inH, width, height, down, size, s, view };
}

type Props = { family: Family; graph: Graph; also: string[]; folded: Set<string>; close: () => void };

// A preview of the tree on paper. The browser's own print window saves it as a PDF, where everything drawn stays sharp.
export function Print({ family, graph, also, folded: start, close }: Props) {
  const t = useT();
  const [lang, setLang] = useState<Lang>(t.lang === "pa" ? "pa" : "en");
  const say = translator(lang); // the words on the paper
  const [paper, setPaper] = useState<keyof typeof papers>("A4");
  const [chosen, setChosen] = useState<"sideways" | "upright" | null>(null);
  const [across, setAcross] = useState(1);
  const [folded, setFolded] = useState(start);
  const [show, setShow] = useState({ years: true, places: true, photos: true, land: true });
  const [busy, setBusy] = useState<"photo" | "print" | null>(null);
  const tell = useSay();
  const [screenW, screenH] = useSyncExternalStore(watch, screenSize, () => "1280 800").split(" ").map(Number);
  const box = useRef<HTMLDivElement>(null);

  const plain = useMemo(() => layout(graph, family.id, folded, undefined, also), [graph, family, folded, also]);
  const poster = across > 1;
  const border = poster ? 7 * MM : 0;
  const line = family.origin || (family.from && say("From {place}", { place: [family.from.name, family.from.state, shortPlace(family.from).slice(family.from.name.length + 2)].filter(Boolean).join(", ") }));
  const title = familyName(family, say);
  const best = useMemo(() => {
    const [sideways, upright] = [true, false].map((wide) => {
      const [short, long] = papers[paper].map((mm) => mm * MM);
      return fill(plain, wide ? [long, short] : [short, long], across, border, title, line || "");
    });
    return { sideways, upright, turned: upright.s > sideways.s ? "upright" : "sideways" } as const;
  }, [plain, paper, across, border, title, line]);
  const usual = paper === "album" ? "sideways" : best.turned; // whichever shows the family larger. Albums are wide.
  const turned = chosen ?? usual;
  const { tree, w, h, inW, inH, width, height, down, size, s, view } = best[turned];
  // Its own names for the lines the history is written along, apart from those of the tree behind
  const land = useMemo(() => landscape(family.landscape, tree.centre, withHistory(tree, graph, family.id, say), tree.x0, tree.x1).replaceAll("hill-", "paper-hill-"), [tree, graph, family, say]);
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

  async function photo() {
    setBusy("photo");
    try {
      const { file, missing } = await jpeg(box.current!.querySelector(".paper")!, w, h, s);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = `${title}, ${{ A4: "A4", A3: "A3", album: turned === "sideways" ? "18 x 12 inch" : "12 x 18 inch" }[paper]}.jpg`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      tell(missing ? t("Saved, but some photos could not be added. Please try once more.") : t("Saved"));
    } catch (e) {
      console.error(e);
      tell(t("The photo could not be made here. Please try on a computer, in Chrome or Edge."));
    }
    setBusy(null);
  }

  async function print() {
    setBusy("print");
    const photos = new Set([...box.current!.querySelectorAll("image")].map((i) => i.getAttribute("href")!));
    await Promise.all([...photos].map((src) => {
      const img = new Image();
      return new Promise((done) => {
        img.onload = img.onerror = done;
        img.src = src;
      });
    }));
    setBusy(null);
    // The name the PDF is saved under
    const before = document.title;
    document.title = `${title}, ${say("Family Tree")}`;
    addEventListener("afterprint", () => (document.title = before), { once: true });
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
      <style>{`@page { size: ${w / MM}mm ${h / MM}mm; margin: 0; }${show.land && !poster ? ` @media print { html { background: ${ground(family.landscape, tree.hills.length)} !important; } }` : ""}`}</style>
      <aside>
        <BackButton back={close} />
        <h2 tabIndex={-1}>{t("Print the tree")}</h2>
        <Choices legend={t("Language")} name="lang" value={lang} change={(v) => setLang(v as Lang)} options={(["en", "pa"] as const).map((l) => ({ value: l, label: languages[l].name }))} />
        <Choices legend={t("Paper")} name="paper" value={paper} change={(v) => setPaper(v as keyof typeof papers)} options={[{ value: "A4", label: "A4" }, { value: "A3", label: "A3" }, { value: "album", label: t("Photo album, 12 × 18 inch") }]} />
        <Choices key={usual} legend={t("Direction")} name="turned" value={turned} change={(v) => setChosen(v as "sideways" | "upright")} options={[{ value: "sideways", label: t("Sideways") }, { value: "upright", label: t("Upright") }]} />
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
          {canFetch && !poster && <button className="button" onClick={photo} disabled={!!busy} aria-busy={busy === "photo"}>{t("Save as a photo (JPG)")}</button>}
          <button className="button" onClick={print} disabled={!!busy} aria-busy={busy === "print"}>{t("Print or save as PDF")}</button>
          <button className="link" onClick={close}>{t("Close")}</button>
        </div>
        {canFetch && !poster && <small>{t("For a photo lab, save as a photo.")}</small>}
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
                    <div className="heading" style={{ left: PAD, top: PAD, fontSize: size, maxWidth: width - PAD * 2 }}>
                      {title}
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
