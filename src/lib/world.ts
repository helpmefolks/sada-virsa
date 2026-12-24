// Every family, person, marriage and parent link, and simple ways to walk between them.
// Safe to use in the browser: it holds nothing about accounts.
import type { LooseDate } from "./dates";
import type { Landscape } from "./landscapes";
import type { T } from "./language";

// The name is the village, town or city. A new place needs a state too.
export const placeParts = ["district", "state", "country"] as const;
export type Place = { id: string; name: string } & Record<(typeof placeParts)[number], string | null>;
// origin: a line about them. from: the place they come from.
export type Family = { id: string; surname: string; origin: string | null; from: Place | null; landscape: Landscape };
export type Person = {
  id: string;
  homeFamilyId: string | null;
  birthName: string;
  currentName: string | null;
  nickname: string | null;
  gender: "male" | "female" | "other" | null;
  lifeStatus: "living" | "deceased" | "unknown";
  birthOrder: number | null;
  avatar: number | null; // the drawn face chosen for them
  bio: string | null;
  birth: LooseDate | null;
  birthPlace: Place | null;
  death: LooseDate | null;
  deathPlace: Place | null;
  livesIn: Place | null; // only for the living
  photo: string | null; // a link to their profile photo
  photoId: string | null;
  youngId: string | null; // a photo from when they were young
};
export type Marriage = { id: string; a: string; b: string; status: "current" | "divorced" | "unknown"; date: LooseDate | null; place: Place | null };
// Something that happened to a person or a family. Births, deaths and weddings are kept with the people themselves.
export type Happening = { id: string; personId: string | null; familyId: string | null; title: string; text: string | null; date: LooseDate | null; until: string | null; place: Place | null };
export type Photo = { id: string; familyId: string; eventId: string | null; caption: string | null; date: LooseDate | null; place: Place | null; people: string[]; large: string; small: string };
export type Story = { id: string; familyId: string; title: string; text: string; source: string | null; author: string; people: string[] };
export type World = {
  families: Family[];
  people: Person[];
  marriages: Marriage[];
  links: { parentId: string; childId: string }[];
  events: Happening[];
  photos: Photo[];
  stories: Story[];
  places: Place[]; // every place in use
};

// "Kasur, Punjab, Pakistan", without saying the same thing twice
export const placeRest = (p: Place) => {
  const said = new Set([p.name.toLowerCase()]);
  return placeParts.flatMap((k) => (p[k] && !said.has(p[k].toLowerCase()) && said.add(p[k].toLowerCase()) ? [p[k]] : [])).join(", ");
};
// "Delhi", or "Lahore, Pakistan" when it is outside India
export const shortPlace = (p: Place) => (p.country && !/^(india|bharat)$/i.test(p.country.trim()) && p.country.toLowerCase() !== p.name.toLowerCase() ? `${p.name}, ${p.country}` : p.name);
export const wholePlace = (p: Place) => [p.name, placeRest(p)].filter(Boolean).join(", ");

// "Kumar’s Family", wherever a family is named on its own
export const familyName = ({ surname }: Pick<Family, "surname">, t: T) => t(/s$/i.test(surname) ? "{surname}’ Family" : "{surname}’s Family", { surname });

export const nameOf = (p: Person) => p.currentName || p.birthName;

// Brothers first, then sisters, the eldest first in each
const bySibling = (a: Person, b: Person) =>
  Number(a.gender !== "male") - Number(b.gender !== "male") ||
  (a.birthOrder && b.birthOrder ? a.birthOrder - b.birthOrder : (a.birth?.date ?? "9999").localeCompare(b.birth?.date ?? "9999"));

export function connect(world: World) {
  const people = new Map(world.people.map((p) => [p.id, p]));
  const families = new Map(world.families.map((f) => [f.id, f]));
  const parentIds = new Map<string, string[]>();
  const childIds = new Map<string, string[]>();
  const marriageLists = new Map<string, Marriage[]>();
  const add = <T>(map: Map<string, T[]>, key: string, value: T) => map.set(key, [...(map.get(key) ?? []), value]);
  for (const l of world.links) {
    add(parentIds, l.childId, l.parentId);
    add(childIds, l.parentId, l.childId);
  }
  for (const m of world.marriages) {
    add(marriageLists, m.a, m);
    add(marriageLists, m.b, m);
  }
  const about = new Map<string, Happening[]>();
  for (const e of world.events) for (const id of [e.personId, e.familyId]) if (id) add(about, id, e);
  const find = (ids: string[] = []) => ids.flatMap((id) => people.get(id) ?? []);

  const graph = {
    families: world.families,
    people: world.people,
    allMarriages: world.marriages,
    person: (id: string) => people.get(id),
    family: (id: string | null) => (id ? families.get(id) : undefined),
    // Father first
    parents: (id: string) => find(parentIds.get(id)).sort((a, b) => Number(a.gender === "female") - Number(b.gender === "female")),
    children: (id: string) => find(childIds.get(id)).sort(bySibling),
    marriages: (id: string) => marriageLists.get(id) ?? [],
    partner: (m: Marriage, id: string) => people.get(m.a === id ? m.b : m.a)!,
    // Husbands and wives in order, then anyone they had children with
    partners(id: string) {
      const married = graph.marriages(id).map((m) => graph.partner(m, id).id);
      const others = graph.children(id).flatMap((c) => parentIds.get(c.id)!.filter((p) => p !== id));
      return [...new Set([...married, ...others])];
    },
    // The family whose tree shows this person: their own, or the closest relative's
    familyOf(id: string) {
      const seen = new Set([id]);
      for (const at of seen) {
        const home = people.get(at)?.homeFamilyId;
        if (home) return home;
        for (const next of [...graph.partners(at), ...(childIds.get(at) ?? []), ...(parentIds.get(at) ?? [])]) seen.add(next);
      }
      return null;
    },
    // Children of this person who have no other parent recorded
    withOneParent: (id: string, except?: string) =>
      graph.children(id).filter((c) => parentIds.get(c.id)!.length === 1 && c.id !== except),

    places: world.places,
    photo: (id: string | null) => world.photos.find((p) => p.id === id),
    // Of a person or a family
    eventsOf: (id: string) => about.get(id) ?? [],
    event: (id: string) => world.events.find((e) => e.id === id),
    photosAt: (eventId: string) => world.photos.filter((p) => p.eventId === eventId),
    // With all of these people in them
    photosOf: (...ids: string[]) => world.photos.filter((p) => ids.every((id) => p.people.includes(id))),
    storiesOf: (...ids: string[]) => world.stories.filter((s) => ids.every((id) => s.people.includes(id))),
    // Photos they are in, and those of what happened to them
    albumOf: (id: string) => world.photos.filter((p) => p.people.includes(id) || graph.eventsOf(id).some((e) => e.id === p.eventId)),
    familyPhotos: (id: string) => world.photos.filter((p) => p.familyId === id),
    familyStories: (id: string) => world.stories.filter((s) => s.familyId === id),
  };
  return graph;
}
export type Graph = ReturnType<typeof connect>;

// Their photo, if it is nothing more than their portrait: nobody else is in it or uses it, and nobody wrote anything about it.
// Only such a photo is deleted when a new one takes its place.
export function onlyPortrait(graph: Graph, personId: string, photoId: string | null) {
  const photo = graph.photosOf(personId).find((p) => p.id === photoId);
  const uses = graph.people.flatMap((p) => [p.photoId, p.youngId]).filter((id) => id === photoId).length;
  return photo && photo.people.length === 1 && uses === 1 && !photo.caption && !photo.date && !photo.place && !photo.eventId ? photo : null;
}

// The last place in their life's events, leaving out where they were born, passed away or live now
export function placeBetween(p: Person, graph: Graph) {
  const when = (e: Happening) => (e.until ? `${e.until}-12-31` : (e.date?.date ?? ""));
  return graph.eventsOf(p.id).filter((e) => e.place).sort((a, b) => when(a).localeCompare(when(b))).at(-1)?.place;
}

// What someone may see: their own families, those joined to them by a couple, and those joined to these.
// Whoever married in from further away is still shown beside their husband or wife, but not where they come from.
export function nearby(world: World, own: string[], steps = 2): World {
  const all = connect(world);
  const home = (id: string) => all.person(id)?.homeFamilyId ?? null;
  const joined = new Map<string, Set<string>>();
  // Children too, for parents whose marriage isn't recorded
  for (const [p, q] of [...world.marriages.map((m) => [m.a, m.b]), ...world.links.map((l) => [l.parentId, l.childId])]) {
    const [a, b] = [home(p), home(q)];
    if (!a || !b || a === b) continue;
    joined.set(a, (joined.get(a) ?? new Set()).add(b));
    joined.set(b, (joined.get(b) ?? new Set()).add(a));
  }
  const families = new Set(own);
  for (let i = 0; i < steps; i++) for (const id of [...families]) joined.get(id)?.forEach((f) => families.add(f));

  const inside = world.people.filter((p) => families.has(p.homeFamilyId ?? "")).map((p) => p.id);
  const people = new Set(inside);
  // Those whose birth family isn't known belong with their relatives. The set grows while it is walked.
  for (const id of people) for (const r of [...all.partners(id), ...[...all.parents(id), ...all.children(id)].map((p) => p.id)]) if (!home(r)) people.add(r);
  const guests = new Set(inside.flatMap((id) => [...all.partners(id), ...all.parents(id).map((p) => p.id)]).filter((id) => !people.has(id)));
  const shown = (id: string | null) => !!id && (people.has(id) || guests.has(id));

  const events = world.events.filter((e) => shown(e.personId) || families.has(e.familyId ?? ""));
  return {
    families: world.families.filter((f) => families.has(f.id)),
    people: world.people.filter((p) => shown(p.id)).map((p) => (guests.has(p.id) ? { ...p, homeFamilyId: null } : p)),
    marriages: world.marriages.filter((m) => shown(m.a) && shown(m.b) && !(guests.has(m.a) && guests.has(m.b))),
    links: world.links.filter((l) => shown(l.parentId) && people.has(l.childId)),
    events,
    photos: world.photos
      .filter((p) => families.has(p.familyId))
      .map((p) => ({ ...p, people: p.people.filter(shown), eventId: events.some((e) => e.id === p.eventId) ? p.eventId : null })),
    stories: world.stories.filter((s) => families.has(s.familyId)).map((s) => ({ ...s, people: s.people.filter(shown) })),
    places: world.places, // only names, so nobody adds the same village twice
  };
}

// People a change would leave outside every tree, where nobody could find them again
export function leftOut(before: World, after: World) {
  const [was, now] = [connect(before), connect(after)];
  return after.people.filter((p) => !now.familyOf(p.id) && was.familyOf(p.id));
}
