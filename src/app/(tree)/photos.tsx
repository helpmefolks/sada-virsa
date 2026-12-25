"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BackButton } from "@/components/back";
import { useT } from "@/components/language";
import { at as address, swap } from "@/lib/address";
import { type LooseDate, showDate, yearOf } from "@/lib/dates";
import type { T } from "@/lib/language";
import { type Graph, nameOf, type Photo, wholePlace } from "@/lib/world";
import { Chip, type HrefOf } from "./chip";
import { PhotoForm } from "./memory-forms";
import { go, goBack, plain } from "./shell";
import type { Can } from "./tree";

// The open photo is kept in the address, on top of whatever is open beside the tree
function usePhotoHref(key: "photo" | "album" = "photo") {
  const params = useSearchParams();
  return (value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    return `?${next}`;
  };
}

const when = (d: LooseDate | null, t: T) => (d ? showDate(d, t)[0].toUpperCase() + showDate(d, t).slice(1) : null);

export function Shot({ photo }: { photo: Photo }) {
  const t = useT();
  const href = usePhotoHref()(photo.id);
  return (
    <a className="shot" href={href} data-photo={photo.id} onClick={(e) => plain(e) && go(address().path + href)}>
      <img src={photo.small} alt={photo.caption ? "" : t("Photo")} loading="lazy" />
      {(photo.caption || photo.date) && <span>{[photo.caption, photo.date && yearOf(photo.date, t)].filter(Boolean).join(", ")}</span>}
    </a>
  );
}

// The latest first, and those without a date at the end
export const latest = (photos: Photo[]) => [...photos].sort((a, b) => (b.date?.date ?? "").localeCompare(a.date?.date ?? ""));

// A row of the latest photos, and a + that opens all of them. One left over is shown rather than counted.
const FEW = 5;
export function Album({ photos }: { photos: Photo[] }) {
  const t = useT();
  const href = usePhotoHref("album")("all");
  if (!photos.length) return null;
  const more = photos.length > FEW + 1 ? photos.length - FEW : 0;
  return (
    <div className="album">
      {latest(photos).slice(0, more ? FEW : undefined).map((p) => <Shot key={p.id} photo={p} />)}
      {more > 0 && (
        <a className="rest" href={href} aria-label={t("See all {n} photos", { n: photos.length })} onClick={(e) => plain(e) && go(address().path + href)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3V21M3 12H21" /></svg>
          {t("{n} more", { n: more })}
        </a>
      )}
    </div>
  );
}

// The separate window with every photo, on top of the page it was opened from
export function AlbumView({ photos, title }: { photos: Photo[]; title: string }) {
  const t = useT();
  const box = useRef<HTMLDialogElement>(null);
  const back = usePhotoHref("album")(null);
  const close = () => go(address().path + back);
  useEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    return () => {
      dialog.close();
      document.querySelector<HTMLElement>(".rest")?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={box}
      className="all-photos"
      aria-label={t("See all {n} photos", { n: photos.length })}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div>
        <div className="bar">
          <BackButton back={() => goBack(close)} />
          <button className="pill shut" onClick={close}>{t("Close")}</button>
        </div>
        <h2>{title}</h2>
        <p>{t("{n} photos", { n: photos.length })}</p>
        <div className="album">{latest(photos).map((p) => <Shot key={p.id} photo={p} />)}</div>
      </div>
    </dialog>
  );
}

// photos: those it can be leafed through with, from the page it was opened on
export function PhotoView({ photo, photos, graph, can, hrefOf }: { photo: Photo; photos: Photo[]; graph: Graph; can: Can; hrefOf: HrefOf }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const hrefTo = usePhotoHref();
  const back = hrefTo(null);
  const close = () => go(address().path + (back === "?" ? "" : back));
  const all = latest(photos);
  const at = all.findIndex((p) => p.id === photo.id);
  const many = at >= 0 && all.length > 1;
  // Takes the place of this photo in the address, so going back closes the photo rather than walking through them all
  const turn = (step: number) => swap(address().path + hrefTo(all[(at + step + all.length) % all.length].id));
  // On a phone the photo follows the finger, and far enough sideways turns to the next one
  const finger = useRef<{ x: number; y: number } | null>(null);
  const slide = (e: React.TouchEvent, by: number) => {
    const img = e.currentTarget.querySelector<HTMLElement>(".sight > img");
    if (img) img.style.translate = by ? `${by}px` : "";
  };
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => {
      const { clientX: x, clientY: y } = e.touches[0];
      // Not with two fingers, nor while zoomed in, when moving sideways looks around the photo
      finger.current = many && !editing && e.touches.length === 1 && (visualViewport?.scale ?? 1) < 1.05 ? { x, y } : null;
      if (!finger.current) slide(e, 0);
    },
    onTouchMove: (e: React.TouchEvent) => {
      if (!finger.current) return;
      const [dx, dy] = [e.touches[0].clientX - finger.current.x, e.touches[0].clientY - finger.current.y];
      slide(e, Math.abs(dx) > Math.abs(dy) ? dx : 0);
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const from = finger.current;
      finger.current = null;
      slide(e, 0);
      if (!from) return;
      const [dx, dy] = [e.changedTouches[0].clientX - from.x, e.changedTouches[0].clientY - from.y];
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1);
    },
    onTouchCancel: (e: React.TouchEvent) => {
      finger.current = null;
      slide(e, 0);
    },
  };
  const shown = useRef(photo.id);
  useEffect(() => {
    shown.current = photo.id;
  }, [photo.id]);
  useEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    return () => {
      dialog.close();
      [...document.querySelectorAll<HTMLElement>(`[data-photo="${shown.current}"]`)].at(-1)?.focus({ preventScroll: true });
    };
  }, []);

  const people = photo.people.map((id) => graph.person(id)!);
  const names = people.map(nameOf);
  const mayEdit = can.families.includes(photo.familyId);
  return (
    <dialog
      ref={box}
      className="view"
      aria-label={photo.caption ?? t("Photo")}
      onCancel={(e) => {
        e.preventDefault();
        if (editing) setEditing(false);
        else close();
      }}
      onClick={(e) => e.target === e.currentTarget && !editing && close()}
      {...swipe}
      onKeyDown={(e) => {
        if (many && !editing && (e.key === "ArrowLeft" || e.key === "ArrowRight")) turn(e.key === "ArrowLeft" ? -1 : 1);
      }}
    >
      {/* The photo itself, soft and dim, fills the room around it */}
      <div className="haze" style={{ backgroundImage: `url("${photo.small}")` }} />
      <div className="bar">
        <BackButton back={() => (editing ? setEditing(false) : goBack(close))} />
        <button className="pill shut" onClick={close}>{t("Close")}</button>
      </div>
      {editing ? (
        <div className="sheet">
          <h2>{t("Edit photo")}</h2>
          <PhotoForm photo={photo} graph={graph} can={can} done={() => setEditing(false)} removed={close} />
          <button className="link" onClick={() => setEditing(false)}>{t("Cancel")}</button>
        </div>
      ) : (
        <figure>
          <div className="sight">
            {/* The small copy shows until the large one is here */}
            <img key={photo.id} src={photo.large} style={{ background: `url("${photo.small}") center / contain no-repeat` }} alt={photo.caption ?? (names.length ? t("Photo of {names}", { names }) : t("Photo"))} />
            {many && (
              <>
                <button className="pill turn" aria-label={t("Previous photo")} onClick={() => turn(-1)}><Arrow /></button>
                <button className="pill turn next" aria-label={t("Next photo")} onClick={() => turn(1)}><Arrow /></button>
              </>
            )}
          </div>
          {(mayEdit || photo.caption || photo.date || photo.place || people.length > 0) && (
            <figcaption>
              {photo.caption && <b>{photo.caption}</b>}
              {(photo.date || photo.place) && <p>{[when(photo.date, t), photo.place && wholePlace(photo.place)].filter(Boolean).join(", ")}</p>}
              {people.length > 0 && (
                <>
                  <h3>{t("In this photo")}</h3>
                  <div className="chips">{people.map((p) => <Chip key={p.id} person={p} hrefOf={hrefOf} />)}</div>
                </>
              )}
              {mayEdit && <button className="link" onClick={() => setEditing(true)}>{t("Edit photo")}</button>}
            </figcaption>
          )}
        </figure>
      )}
    </dialog>
  );
}

const Arrow = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4L7 12L15 20" /></svg>;
