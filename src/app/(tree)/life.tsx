"use client";

import { useT } from "@/components/language";
import { type LooseDate, showDate, yearOf } from "@/lib/dates";
import { type Graph, type Happening, nameOf, type Person, type Photo, type Place, shortPlace } from "@/lib/world";
import type { T } from "@/lib/language";
import { Frame, Rings } from "./frame";
import { Shot } from "./photos";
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
  face?: Person; // stands on the line instead of a dot
  age?: string;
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

// The photos of an event stand beside it, and so do others from the same year. All of them are in the album too.
function withPhotos(items: Item[], photos: Photo[]) {
  for (const photo of photos) {
    if (photo.eventId) {
      items.find((i) => i.event === photo.eventId)?.photos.push(photo);
      continue;
    }
    const year = photo.date?.date.slice(0, 4);
    if (year) items.find((i) => i.date?.date.slice(0, 4) === year && i.kind !== "death" && i.kind !== "child" && (!i.with || photo.people.includes(i.with)))?.photos.push(photo);
  }
  return items.sort(inOrder);
}

// How old someone was, in words that say no more than the dates do
function aged(birth: LooseDate | null, at: LooseDate | null, t: T) {
  if (!birth || !at || birth.precision === "approximate" || at.precision === "approximate") return "";
  const part = (d: LooseDate) => d.date.slice(0, d.precision === "exact" ? 10 : d.precision === "month" ? 7 : 4).slice(5);
  const [b, a] = [part(birth), part(at)];
  const n = Math.min(b.length, a.length);
  const sure = n > 0 && (b.slice(0, n) !== a.slice(0, n) || (birth.precision === "exact" && at.precision === "exact"));
  const years = Number(at.date.slice(0, 4)) - Number(birth.date.slice(0, 4)) - (sure && a < b ? 1 : 0);
  return years > 0 ? t(sure ? "age {age}" : "about {age} years old", { age: years }) : "";
}

type LifeProps = { person: Person; graph: Graph; hrefOf: (id: string) => string; wedding: (id: string) => string };

// Everything known about a life, in order, and the places it went through
export function lifeOf({ person, graph, hrefOf, wedding }: LifeProps, t: T) {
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
    if (child.birth) items.push({ key: child.id, kind: "child", date: child.birth, place: child.birthPlace, title: t(child.gender === "male" ? "Son {name} born" : child.gender === "female" ? "Daughter {name} born" : "Child {name} born", { name: nameOf(child) }), href: hrefOf(child.id), face: child, photos: [] });
  withPhotos(items, graph.albumOf(person.id));
  for (const i of items) i.age = i.kind === "birth" ? "" : aged(person.birth, i.date, t);
  return { items, spans, places: places.length > 1 ? places : [], color: colorOf(person), more: items.some((i) => !["birth", "death"].includes(i.kind)) };
}

export const historyOf = (familyId: string, graph: Graph) => withPhotos(graph.eventsOf(familyId).map(happening), graph.familyPhotos(familyId));

export function Journey({ places }: { places: Item[] }) {
  const t = useT();
  return (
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
  );
}

export function Thread({ items, color, spans = [], edit, addPhotos }: { items: Item[]; color: string; spans?: Span[]; edit?: (id: string) => void; addPhotos?: (id: string) => void }) {
  const t = useT();
  return (
    <ol className="life" style={{ "--c": color } as React.CSSProperties}>
      {items.map((i) => {
        const span = i.date && spans.find((s) => i.date!.date >= s.from && i.date!.date < s.to && i.kind !== "birth");
        const when = [i.date && capital(i.until ? t("{from} to {to}", { from: showDate(i.date, t), to: i.until }) : showDate(i.date, t)), i.place && shortPlace(i.place), i.age].filter(Boolean).join(", ");
        return (
          <li key={i.key} className={i.kind} style={span ? ({ "--t": span.color } as React.CSSProperties) : undefined}>
            {span && <span className="twin" />}
            {i.kind === "wed" ? <Rings apart={i.apart} /> : i.face ? <Frame person={i.face} /> : <span className="dot" />}
            {(when || !i.title) && <time>{when}</time>}
            {i.title && <b>{i.href ? <a href={i.href} onClick={(e) => plain(e) && go(i.href!)}>{i.title}</a> : i.title}</b>}
            {i.text && <p>{i.text}</p>}
            {i.photos.length > 0 && <div className="shots">{i.photos.map((p) => <Shot key={p.id} photo={p} />)}</div>}
            {i.event && edit && (
              <div className="deeds">
                <button className="link little" aria-label={t("Edit “{title}”", { title: i.title ?? "" })} onClick={() => edit(i.event!)}>{t("Edit")}</button>
                {addPhotos && <button className="link little" aria-label={t("Add photos to “{title}”", { title: i.title ?? "" })} onClick={() => addPhotos(i.event!)}>{t("Add photos")}</button>}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
