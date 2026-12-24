"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/language";
import { type LooseDate, showDate, yearOf } from "@/lib/dates";
import type { T } from "@/lib/language";
import { type Graph, nameOf, type Photo, wholePlace } from "@/lib/world";
import { Chip, type HrefOf } from "./chip";
import { PhotoForm } from "./memory-forms";
import { go, plain } from "./shell";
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
    <a className={`shot${photo.date && photo.date.date < "1980" ? " old" : ""}`} href={href} data-photo={photo.id} onClick={(e) => plain(e) && go(location.pathname + href)}>
      <img src={photo.small} alt={photo.caption ? "" : t("Photo")} loading="lazy" />
      {(photo.caption || photo.date) && <span>{[photo.caption, photo.date && yearOf(photo.date, t)].filter(Boolean).join(", ")}</span>}
    </a>
  );
}

// The latest first, and those without a date at the end
export const latest = (photos: Photo[]) => [...photos].sort((a, b) => (b.date?.date ?? "").localeCompare(a.date?.date ?? ""));

// A row of the latest photos, and a + that opens all of them. One left over is shown rather than counted.
const FEW = 4;
export function Album({ photos }: { photos: Photo[] }) {
  const t = useT();
  const href = usePhotoHref("album")("all");
  if (!photos.length) return null;
  const more = photos.length > FEW + 1 ? photos.length - FEW : 0;
  return (
    <div className="album">
      {latest(photos).slice(0, more ? FEW : undefined).map((p) => <Shot key={p.id} photo={p} />)}
      {more > 0 && (
        <a className="rest" href={href} aria-label={t("See all {n} photos", { n: photos.length })} onClick={(e) => plain(e) && go(location.pathname + href)}>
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
  const close = () => go(location.pathname + back);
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
        <button className="pill shut" onClick={close}>{t("Close")}</button>
        <h2>{title}</h2>
        <p>{t("{n} photos", { n: photos.length })}</p>
        <div className="album">{latest(photos).map((p) => <Shot key={p.id} photo={p} />)}</div>
      </div>
    </dialog>
  );
}

export function PhotoView({ photo, graph, can, hrefOf }: { photo: Photo; graph: Graph; can: Can; hrefOf: HrefOf }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const back = usePhotoHref()(null);
  const close = () => go(location.pathname + (back === "?" ? "" : back));
  useEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    return () => {
      dialog.close();
      [...document.querySelectorAll<HTMLElement>(`[data-photo="${photo.id}"]`)].at(-1)?.focus({ preventScroll: true });
    };
  }, [photo.id]);

  const people = photo.people.map((id) => graph.person(id)!);
  const names = people.map(nameOf);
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
    >
      <button className="pill shut" onClick={close}>{t("Close")}</button>
      {editing ? (
        <div className="sheet">
          <h2>{t("Edit photo")}</h2>
          <PhotoForm photo={photo} graph={graph} can={can} done={() => setEditing(false)} removed={close} />
          <button className="link" onClick={() => setEditing(false)}>{t("Cancel")}</button>
        </div>
      ) : (
        <figure>
          <img src={photo.large} alt={photo.caption ?? (names.length ? t("Photo of {names}", { names }) : t("Photo"))} />
          {(photo.caption || photo.date || photo.place) && (
            <figcaption>
              {photo.caption}
              {(photo.date || photo.place) && <p>{[when(photo.date, t), photo.place && wholePlace(photo.place)].filter(Boolean).join(", ")}</p>}
            </figcaption>
          )}
          {people.length > 0 && <div className="chips">{people.map((p) => <Chip key={p.id} person={p} hrefOf={hrefOf} />)}</div>}
          {can.families.includes(photo.familyId) && <button className="link" onClick={() => setEditing(true)}>{t("Edit photo")}</button>}
        </figure>
      )}
    </dialog>
  );
}
