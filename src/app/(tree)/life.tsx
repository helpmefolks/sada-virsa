"use client";

import { useT } from "@/components/language";
import { type LooseDate, showDate, yearOf } from "@/lib/dates";
import { type Graph, type Happening, nameOf, type Person, type Photo, type Place, shortPlace } from "@/lib/world";
import { Rings } from "./frame";
import { Gallery, Shot } from "./photos";
import { go, plain } from "./shell";

type Item = {
  key: string;
  kind: "birth" | "death" | "wed" | "child" | "other" | "photo";
  date: LooseDate | null;
  until?: string | null;
  place?: Place | null;
  title?: string;
  href?: string;
  text?: string | null;
  with?: string; // the husband or wife
  apart?: boolean;
  event?: string; // an event that can be edited
  photos: Photo[];
};
// The years of a marriage, drawn as a second line beside the first
type Span = { from: string; to: string; color: string };

const colors = { male: "#3d86c9", female: "#e0558c", other: "#8089a0" };
const colorOf = (p: Person) => colors[p.gender ?? "other"];
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const happening = (e: Happening): Item => ({ key: e.id, kind: "other", date: e.date, until: e.until, place: e.place, title: e.title, text: e.text, event: e.id, photos: [] });

// Birth first and death last, everything else by date, and anything undated after what is known
const rank = (i: Item) => (i.kind === "birth" ? 0 : i.kind === "death" ? 2 : 1);
const inOrder = (a: Item, b: Item) => rank(a) - rank(b) || (a.date?.date ?? "9999").localeCompare(b.date?.date ?? "9999");

// Photos go with something from the same year, or stand on their own
function weave(items: Item[], photos: Photo[]) {
  for (const photo of photos) {
    if (!photo.date) continue;
    const year = photo.date.date.slice(0, 4);
    const at = items.find((i) => i.date?.date.slice(0, 4) === year && i.kind !== "death" && i.kind !== "child" && (!i.with || photo.people.includes(i.with)));
    if (at) at.photos.push(photo);
    else items.push({ key: photo.id, kind: "photo", date: photo.date, place: photo.place, photos: [photo] });
  }
  return items.sort(inOrder);
}

export function PersonLife({ person, graph, hrefOf, wedding, edit }: { person: Person; graph: Graph; hrefOf: (id: string) => string; wedding: (id: string) => string; edit?: (id: string) => void }) {
  const t = useT();
  const items = graph.eventsOf(person.id).map(happening);
  if (person.birth || person.birthPlace) items.push({ key: "birth", kind: "birth", date: person.birth, place: person.birthPlace, title: t("Born"), photos: [] });
  if (person.death || person.deathPlace) items.push({ key: "death", kind: "death", date: person.death, place: person.deathPlace, title: t("Remembered with love"), photos: [] });
  const spans: Span[] = [];
  for (const m of graph.marriages(person.id)) {
    if (!m.date && !m.place) continue;
    const partner = graph.partner(m, person.id);
    items.push({ key: m.id, kind: "wed", date: m.date, place: m.place, title: t("Married {name}", { name: nameOf(partner) }), href: wedding(m.id), with: partner.id, apart: m.status === "divorced", photos: [] });
    if (m.date && m.status !== "divorced") spans.push({ from: m.date.date, to: partner.death?.date ?? "9999", color: colorOf(partner) });
  }
  // Places lived come before the children are added, and weddings are often somewhere else
  const lived = items.filter((i) => i.place && i.date && i.kind !== "wed").sort(inOrder);
  const places = lived.filter((i, n) => i.place!.id !== lived[n - 1]?.place!.id);
  for (const child of graph.children(person.id))
    if (child.birth) items.push({ key: child.id, kind: "child", date: child.birth, place: child.birthPlace, title: t(child.gender === "male" ? "Son {name} born" : child.gender === "female" ? "Daughter {name} born" : "Child {name} born", { name: nameOf(child) }), href: hrefOf(child.id), photos: [] });
  const photos = graph.photosOf(person.id);
  weave(items, photos);
  const more = items.some((i) => i.photos.length || !["birth", "death"].includes(i.kind));
  return (
    <>
      {places.length > 1 && (
        <>
          <h3>{t("Places")}</h3>
          <ol className="journey">
            {places.map((i) => (
              <li key={i.key}>
                <svg className="pin" viewBox="0 0 24 32" aria-hidden="true"><path d="M12 31C7 23 1.5 18 1.5 11.5a10.5 10.5 0 0 1 21 0C22.5 18 17 23 12 31Z" /><circle cx="12" cy="11.5" r="4" /></svg>
                <svg className="path" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 14C22 -4 34 0 50 10S80 22 100 10" /></svg>
                <b>{shortPlace(i.place!)}</b>
                <span>{yearOf(i.date!, t)}</span>
                {i.title && i.kind !== "death" && <span>{i.title}</span>}
              </li>
            ))}
          </ol>
        </>
      )}
      {more && <h3>{t("Life")}</h3>}
      {more && <Thread items={items} color={colorOf(person)} spans={spans} edit={edit} />}
      <Gallery title={t(more ? "More photos" : "Photos")} photos={photos.filter((p) => !p.date)} />
    </>
  );
}

export function FamilyHistory({ familyId, graph, edit }: { familyId: string; graph: Graph; edit?: (id: string) => void }) {
  const t = useT();
  const photos = graph.familyPhotos(familyId);
  const items = weave(graph.eventsOf(familyId).map(happening), photos);
  return (
    <>
      {items.length > 0 && <h3>{t("Family history")}</h3>}
      {items.length > 0 && <Thread items={items} color="var(--deep)" edit={edit} />}
      <Gallery title={t(items.length ? "More photos" : "Photos")} photos={photos.filter((p) => !p.date)} />
    </>
  );
}

function Thread({ items, color, spans = [], edit }: { items: Item[]; color: string; spans?: Span[]; edit?: (id: string) => void }) {
  const t = useT();
  return (
    <ol className="life" style={{ "--c": color } as React.CSSProperties}>
      {items.map((i) => {
        const span = i.date && spans.find((s) => i.date!.date >= s.from && i.date!.date < s.to && i.kind !== "birth");
        const when = [i.date && capital(i.until ? t("{from} to {to}", { from: showDate(i.date, t), to: i.until }) : showDate(i.date, t)), i.place?.name].filter(Boolean).join(", ");
        return (
          <li key={i.key} className={i.kind} style={span ? ({ "--t": span.color } as React.CSSProperties) : undefined}>
            {span && <span className="twin" />}
            {i.kind === "wed" ? <Rings apart={i.apart} /> : <span className="dot" />}
            {(when || !i.title) && <time>{when}</time>}
            {i.title && <b>{i.href ? <a href={i.href} onClick={(e) => plain(e) && go(i.href!)}>{i.title}</a> : i.title}</b>}
            {i.text && <p>{i.text}</p>}
            {i.event && edit && <button className="link little" aria-label={t("Edit “{title}”", { title: i.title ?? "" })} onClick={() => edit(i.event!)}>{t("Edit")}</button>}
            {i.photos.map((p) => <Shot key={p.id} photo={p} />)}
          </li>
        );
      })}
    </ol>
  );
}
