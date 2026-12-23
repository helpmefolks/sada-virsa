// What the search boxes look through. Safe to use in the browser.
import { lifespan } from "./dates";
import type { Landscape } from "./landscapes";
import type { T } from "./language";
import { type Family, familyName, type Graph, nameOf, type Person, type Place, placeRest, wholePlace } from "./world";

export type Item = {
  id: string;
  label: string;
  note?: string;
  words?: string; // other names to find it by
  person?: Person; // shown with their face
  landscape?: Landscape; // shown with its land
  always?: boolean; // stays in the list whatever is typed, such as "Not known"
};

export const personItem = (graph: Graph, p: Person, t: T): Item => {
  const family = graph.family(p.homeFamilyId);
  return {
    id: p.id,
    label: nameOf(p),
    note: [family && familyName(family, t), lifespan(p, t)].filter(Boolean).join(", "),
    words: [p.birthName, p.nickname, family?.surname].filter(Boolean).join(" "),
    person: p,
  };
};
export const peopleItems = (graph: Graph, t: T, people = graph.people) => people.map((p) => personItem(graph, p, t)).sort((a, b) => a.label.localeCompare(b.label));
export const familyItem = (f: Family, t: T): Item => ({ id: f.id, label: familyName(f, t), note: f.from ? t("From {place}", { place: wholePlace(f.from) }) : undefined, landscape: f.landscape });
export const placeItem = (p: Place): Item => ({ id: p.id, label: p.name, note: placeRest(p), words: wholePlace(p) });

// Capitals and Latin accents make no difference
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").toLowerCase();

// Every word typed must be in a name. Names that start with it come first.
export function search(items: Item[], typed: string) {
  const text = plain(typed.trim());
  if (!text) return items;
  const words = text.split(/\s+/);
  const rank = (i: Item) => {
    const all = ` ${plain(`${i.label} ${i.words ?? ""}`)}`;
    if (!words.every((w) => all.includes(w))) return i.always ? 3 : null;
    return plain(i.label).startsWith(text) ? 0 : words.every((w) => all.includes(` ${w}`)) ? 1 : 2;
  };
  return items
    .flatMap((item) => {
      const r = rank(item);
      return r === null ? [] : [{ item, r }];
    })
    .sort((a, b) => a.r - b.r)
    .map((x) => x.item);
}
