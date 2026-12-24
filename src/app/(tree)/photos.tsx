"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/language";
import { type LooseDate, showDate } from "@/lib/dates";
import type { T } from "@/lib/language";
import { type Graph, nameOf, type Photo, wholePlace } from "@/lib/world";
import { Chip, type HrefOf } from "./chip";
import { PhotoForm } from "./memory-forms";
import { go, plain } from "./shell";
import type { Can } from "./tree";

// The open photo is kept in the address, on top of whatever is open beside the tree
function usePhotoHref() {
  const params = useSearchParams();
  return (id: string | null) => {
    const next = new URLSearchParams(params);
    if (id) next.set("photo", id);
    else next.delete("photo");
    return `?${next}`;
  };
}

const when = (d: LooseDate | null, t: T) => (d ? showDate(d, t)[0].toUpperCase() + showDate(d, t).slice(1) : null);

export function Shot({ photo }: { photo: Photo }) {
  const t = useT();
  const href = usePhotoHref()(photo.id);
  return (
    <a className="shot" href={href} data-photo={photo.id} onClick={(e) => plain(e) && go(location.pathname + href)}>
      <img src={photo.small} alt={photo.caption ? "" : t("Photo")} loading="lazy" />
      {photo.caption && <span>{photo.caption}</span>}
    </a>
  );
}

export function Gallery({ title, photos }: { title: string; photos: Photo[] }) {
  if (!photos.length) return null;
  return (
    <>
      <h3>{title}</h3>
      <div className="gallery">{photos.map((p) => <Shot key={p.id} photo={p} />)}</div>
    </>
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
      document.querySelector<HTMLElement>(`[data-photo="${photo.id}"]`)?.focus({ preventScroll: true });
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
