// The two logs, made readable: what was saved to the trees, with old and new values, and what happened to the accounts.
// The database writes both itself (drizzle/0005). Whatever was saved in one go is told as one entry.
import type { accessDid } from "@/db/schema";
import { type LooseDate, showDate } from "./dates";
import type { Key, T } from "./language";
import { type Landscape, landscapes } from "./landscapes";
import type { loadAccessLog, loadChanges } from "./load";
import { familyName, type Graph, wholePlace } from "./world";

export const kinds = { person: "Person", family: "Family", marriage: "Marriage", event: "Event", photo: "Photo", story: "Story", place: "Place" } as const satisfies Record<string, Key>;
export const actions = { added: "Added", changed: "Changed", deleted: "Deleted", erased: "Deleted for good" } as const satisfies Record<string, Key>;
export const accessActions = { "sign-in": "Signed in", account: "Account", editing: "Who can edit", download: "Downloaded" } as const satisfies Record<string, Key>;
export type Kind = keyof typeof kinds;
type Action = keyof typeof actions;

// One thing about something: what it was, and what it is now
export type Detail = { label: string; old?: string; now?: string };
type Part = { name: string; details: Detail[] };
export type Entry = Part & { key: string; at: number; action: string; kinds: Kind[]; familyIds: string[]; by?: string; byName?: string; whom?: string; href?: string; also: Part[] };

type Logged = Awaited<ReturnType<typeof loadChanges>>["log"][number];
type Values = Record<string, unknown>;
type Subject = Part & { kind: Kind; id: string; action: Action; own: boolean; who: string[]; familyIds: string[]; href?: string };

const moments: Record<string, [when: Key, where: Key]> = {
  birth: ["Born", "Where they were born"],
  death: ["Lived until", "Where they passed away"],
  marriage: ["When", "Where"],
  home: ["Where they live now", "Where they live now"],
};
const genders: Record<string, Key> = { male: "Man", female: "Woman", other: "Other" };
const lives: Record<string, Key> = { living: "Living", deceased: "No longer with us", unknown: "Not known" };
const together: Record<string, Key> = { current: "Married|status", divorced: "Separated", unknown: "Not known" };

export function listChanges({ log, families, people, marriages, links, events, places, photos, inPhotos, stories, sources }: Awaited<ReturnType<typeof loadChanges>>, graph: Graph, t: T): Entry[] {
  const by = <R extends { id: string }>(rows: R[]) => new Map(rows.map((r) => [r.id, r]));
  const [familyOf, personOf, marriageOf, linkOf, eventOf, placeOf, photoOf, storyOf, sourceOf] = [by(families), by(people), by(marriages), by(links), by(events), by(places), by(photos), by(stories), by(sources)];
  // Someone deleted for good has only the name kept on that line
  const erased = new Map(log.flatMap((l) => (l.did === "erased" && l.table === "person" ? [[l.recordId, String(l.before?.current_name || l.before?.birth_name)]] : [])));
  const text = (value: unknown) => (value === null || value === undefined || value === "" ? undefined : String(value));
  const name = (id: unknown) => {
    const p = personOf.get(String(id));
    return p ? p.currentName || p.birthName : (erased.get(String(id)) ?? t("Not known"));
  };
  const family = (id: unknown) => (familyOf.has(String(id)) ? familyName(familyOf.get(String(id))!, t) : undefined);
  const place = (id: unknown) => (placeOf.has(String(id)) ? wholePlace(placeOf.get(String(id))!) : undefined);
  const photo = (id: unknown) => (id ? photoOf.get(String(id))?.caption || t("Photo") : undefined);
  const word = (words: Record<string, Key>) => (value: unknown) => (words[String(value)] ? t(words[String(value)]) : undefined);
  const day = (date: unknown, precision: unknown) => (date ? showDate({ date: String(date), precision: (precision ?? "exact") as LooseDate["precision"] }, t) : undefined);

  const homeOf = (id: string) => (graph.person(id) ? graph.familyOf(id) : null) ?? personOf.get(id)?.familyId;
  const homes = (ids: string[]) => [...new Set(ids.flatMap((id) => homeOf(id) ?? []))];
  const pageOf = (id: string) => (graph.person(id) ? `/family/${graph.familyOf(id)}?person=${id}` : undefined);

  // What is told about each kind of row, as [words, what to show for a row]
  type Told = [label: Key, show: (row: Values) => string | undefined];
  const when: Told = ["When", (r) => day(r.start_date ?? r.date, r.date_precision)];
  const where: Told = ["Where", (r) => place(r.place_id)];
  const fields: Record<string, Told[]> = {
    person: [
      ["Name at birth", (r) => text(r.birth_name)],
      ["Name now", (r) => text(r.current_name)],
      ["Nickname", (r) => text(r.nickname)],
      ["They are", (r) => [word(genders)(r.gender), word(lives)(r.life_status)].filter(Boolean).join(", ") || undefined],
      ["Family they were born into", (r) => family(r.home_family_id)],
      ["Order among brothers and sisters", (r) => text(r.birth_order)],
      ["About them", (r) => text(r.bio)],
      ["Drawn face", (r) => (r.avatar === null ? undefined : t("Face {n}", { n: String(r.avatar) }))],
      ["Their photo", (r) => photo(r.profile_photo_id)],
      ["Their young photo", (r) => photo(r.young_photo_id)],
    ],
    family: [
      ["Family name", (r) => text(r.surname)],
      ["Where they come from", (r) => place(r.ancestral_place_id)],
      ["A line about them", (r) => text(r.origin)],
      ["Landscape", (r) => t(landscapes[r.landscape as Landscape].label)],
    ],
    marriage: [["They are", (r) => word(together)(r.status)]],
    event: [["What happened?", (r) => text(r.title)], when, ["Until", (r) => text(r.end_date)?.slice(0, 4)], where, ["About it", (r) => text(r.description)]],
    place: [["Village or city", (r) => text(r.name)], ["District", (r) => text(r.district)], ["State", (r) => text(r.state)], ["Country", (r) => text(r.country)]],
    media: [["Caption", (r) => text(r.caption)], when, where, ["Family", (r) => family(r.family_id)], ["Event", (r) => (r.event_id ? (eventOf.get(String(r.event_id))?.title ?? undefined) : undefined)]],
    story: [["Title", (r) => text(r.title)], ["The story", (r) => text(r.text)], ["Family", (r) => family(r.family_id)]],
    source: [["Source", (r) => text(r.description)]],
  };
  // The columns behind what can look the same in words, such as two photos without a caption
  const unseen: Partial<Record<Key, string>> = { "Their photo": "profile_photo_id", "Their young photo": "young_photo_id" };

  const differences = (l: Logged): Detail[] => {
    // A deleted row was the old value, and there is none now
    const [old, now] = l.did === "deleted" ? [l.before, null] : [l.before, l.after];
    const event = l.table === "event" ? moments[String((now ?? old)?.type)] : undefined;
    const told: Told[] = event ? [[event[0], when[1]], [event[1], where[1]]] : (fields[l.table] ?? []);
    return told.flatMap(([key, show]) => {
      const [a, b] = [old && show(old), now && show(now)].map((x) => x || undefined);
      const column = unseen[key];
      if (a === b && !(column && old && now && old[column] !== now[column])) return [];
      return [{ label: t(key), old: a, now: b }];
    });
  };

  // What a line is about: a birth is told with the person, and who is in a photo with the photo
  const about = (l: Logged): Omit<Subject, "details" | "action"> | null => {
    const row = l.after ?? l.before;
    const person = (id: string, own = false) => (personOf.has(id) || erased.has(id) ? { kind: "person" as const, id, own, name: name(id), who: [id], familyIds: homes([id]), href: pageOf(id) } : null);
    const couple = (id: string, own = false) => {
      const m = marriageOf.get(id);
      if (!m) return null;
      const who = [m.a, m.b].filter((x) => x !== null);
      const home = who.find((x) => graph.person(x));
      return { kind: "marriage" as const, id, own, name: [m.a, m.b].map(name).join(" + "), who, familyIds: homes(who), href: home && !m.deleted ? `/family/${graph.familyOf(home)}?marriage=${id}` : undefined };
    };
    const picture = (id: string, own = false) => {
      const p = photoOf.get(id);
      const who = inPhotos.filter((x) => x.mediaId === id).map((x) => x.personId);
      return p ? { kind: "photo" as const, id, own, name: p.caption || who.map(name).join(", ") || t("Photo"), who, familyIds: [p.familyId], href: p.deleted ? undefined : `/family/${p.familyId}?photo=${id}` } : null;
    };
    const tale = (id: string, own = false) => {
      const s = storyOf.get(id);
      return s ? { kind: "story" as const, id, own, name: s.title, who: [], familyIds: [s.familyId], href: s.deleted ? undefined : `/family/${s.familyId}?about&full` } : null;
    };
    const id = l.recordId;
    switch (l.table) {
      case "person": return person(id, true);
      case "marriage": return couple(id, true);
      case "media": return picture(id, true);
      case "story": return tale(id, true);
      case "media_person": return picture(id);
      case "story_person": return tale(id);
      case "source": return tale(String(row?.record_id ?? sourceOf.get(id)?.storyId));
      case "parent_child": return person(String(linkOf.get(id)?.b));
      case "family": {
        const f = familyOf.get(id);
        return f ? { kind: "family", id, own: true, name: familyName(f, t), who: [], familyIds: [id], href: f.deleted ? undefined : `/family/${id}?about` } : null;
      }
      case "place": {
        const p = placeOf.get(id);
        return p ? { kind: "place", id, own: true, name: p.name, who: [], familyIds: [] } : null;
      }
      case "event": {
        const e = eventOf.get(id);
        if (!e) return null;
        if (e.type in moments) return e.personId ? person(e.personId) : couple(e.marriageId!);
        const who = e.personId ? [e.personId] : [];
        return { kind: "event", id, own: true, name: [who.length ? name(who[0]) : family(e.familyId), e.title ?? e.type].filter(Boolean).join(": "), who, familyIds: e.familyId ? [e.familyId] : homes(who), href: who.length ? pageOf(who[0]) : `/family/${e.familyId}?about` };
      }
    }
    return null;
  };

  // Everything one person saved in one go
  const saves = new Map<string, Logged[]>();
  for (const l of log) {
    const key = `${l.savedAt.getTime()} ${l.byId}`;
    saves.set(key, [...(saves.get(key) ?? []), l]);
  }
  const entries = [...saves].flatMap(([save, lines]) => {
    const subjects = new Map<string, Subject>();
    for (const l of lines) {
      const it = about(l);
      if (!it) continue;
      const key = `${it.kind} ${it.id}`;
      const kept = subjects.get(key) ?? { ...it, action: "changed", own: false, details: [] };
      subjects.set(key, kept);
      // A new photo is filled in right after it is added, and that is still adding it
      if (it.own) Object.assign(kept, { own: true, action: kept.action === "added" && l.did === "changed" ? "added" : l.did });
      const row = l.after ?? l.before;
      if (l.table === "media_person" || l.table === "story_person") {
        const who = name(row?.person_id);
        kept.details.push({ label: t(l.table === "media_person" ? "Who is in it?" : "Who is it about?"), ...(l.did === "deleted" ? { old: who } : { now: who }) });
      } else if (l.table === "parent_child") {
        const parent = name(linkOf.get(l.recordId)?.a);
        kept.details.push({ label: t("Parent"), ...(l.did === "deleted" ? { old: parent } : { now: parent }) });
      } else if (l.table === "event" && !it.own && !l.before && !l.after) {
        // From before the log began: which date it was is known, but not its value
        kept.details.push({ label: t(moments[eventOf.get(l.recordId)!.type][0]) });
      } else kept.details.push(...differences(l));
    }
    const all = [...subjects.values()]
      // Only touched, with nothing to tell. Before the log began there never is, so those stay.
      .filter((s) => s.details.length || s.action !== "changed" || lines.every((l) => !l.before && !l.after));
    for (const s of all) if (s.action === "deleted" || s.action === "erased") s.details = [];

    // A marriage, a new place or a new parent saved together with someone is told with them
    const heads = all.filter((s) => s.own && s.kind !== "marriage" && s.kind !== "place");
    const list = heads.length ? heads : all.slice(0, 1);
    const also = new Map<Subject, Subject[]>(list.map((h) => [h, []]));
    for (const s of all) {
      if (list.includes(s)) continue;
      const near = list.find((h) => h.who.some((id) => s.who.includes(id))) ?? (s.kind === "place" || !heads.length ? list[0] : undefined);
      if (near) also.get(near)!.push(s);
      else also.set(s, []);
    }
    const at = Math.max(...lines.map((l) => l.at.getTime()));
    return [...also].map(([head, rest]): Entry => ({
      key: `${save} ${head.kind} ${head.id}`,
      at,
      action: head.action,
      kinds: [...new Set([head, ...rest].map((s) => s.kind))],
      name: head.name,
      details: head.details,
      familyIds: [...new Set([head, ...rest].flatMap((s) => s.familyIds))],
      by: lines[0].byId ?? undefined,
      byName: lines[0].byName ?? undefined,
      href: head.href,
      also: rest.map(({ name, details }) => ({ name, details })),
    }));
  });
  return entries.sort((a, b) => b.at - a.at);
}

type Did = (typeof accessDid)[number];
const said: Record<Did, [action: keyof typeof accessActions, words: Key]> = {
  "signed-in": ["sign-in", "{by} signed in"],
  created: ["account", "Account made for {whom}"],
  "turned-off": ["account", "Account of {whom} turned off"],
  "turned-on": ["account", "Account of {whom} turned on"],
  deleted: ["account", "Account of {whom} deleted"],
  "password-changed": ["account", "{whom} changed their own password"],
  "password-reset": ["account", "New password given to {whom}"],
  linked: ["account", "{whom} is {about} in the tree"],
  unlinked: ["account", "{whom} is no longer {about} in the tree"],
  "owner-added": ["editing", "{whom} can now edit {about}"],
  "owner-removed": ["editing", "{whom} can no longer edit {about}"],
  downloaded: ["download", "{by} downloaded their families"],
};

export const listAccess = (log: Awaited<ReturnType<typeof loadAccessLog>>, t: T): Entry[] =>
  log.map((l) => {
    const [action, words] = said[l.did];
    const about = action === "editing" ? familyName({ surname: l.about ?? "" }, t) : (l.about ?? "");
    const sentence: Key = l.did !== "downloaded" || !l.about ? words : l.about === "website" ? "{by} saved their families as a website" : "{by} downloaded everything";
    // Said already in the sentence
    const self = !l.whomId || l.whomId === l.byId;
    return { key: l.id, at: l.at.getTime(), action, kinds: [], name: t(sentence, { by: l.byName ?? "", whom: l.whomName ?? "", about }), details: [], familyIds: [], by: l.byId ?? undefined, byName: self ? undefined : (l.byName ?? undefined), whom: l.whomId ?? undefined, also: [] };
  });
