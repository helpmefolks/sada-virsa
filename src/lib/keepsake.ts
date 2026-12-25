// What someone other than the admin may download: the families they see on the site, and nothing more.
// It is made only from what `requireRights` says they may see, never from the database.
import { showDate } from "./dates";
import type { T } from "./language";
import { connect, familyName, nameOf, wholePlace, type World } from "./world";

type Line = (string | null | undefined)[];

// Without what Windows and Macs don't take in the name of a file
const safe = (text: string) => [...text.replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim()].slice(0, 60).join("").replace(/[. ]+$/, "");

export function keepsake(view: World, fileKeys: Map<string, string>, t: T) {
  const graph = connect(view);
  const names = (ids: string[]) => ids.flatMap((id) => graph.person(id) ?? []).map(nameOf).join(", ");
  const family = (id: string | null) => {
    const f = graph.family(id);
    return f && familyName(f, t);
  };
  const date = (d: Parameters<typeof showDate>[0] | null) => d && showDate(d, t);
  const place = (p: Parameters<typeof wholePlace>[0] | null) => p && wholePlace(p);

  // A folder for each family, with a number if two have the same name
  const folders = new Map<string, string>();
  for (const f of view.families) {
    const name = safe(familyName(f, t));
    const taken = new Set([...folders.values()].map((x) => x.toLowerCase()));
    let folder = name;
    for (let n = 2; taken.has(folder.toLowerCase()); n++) folder = `${name} ${n}`;
    folders.set(f.id, folder);
  }
  const count = new Map<string, number>();
  const photos = view.photos.flatMap((p) => {
    const key = fileKeys.get(p.id);
    if (!key) return [];
    const n = (count.get(p.familyId) ?? 0) + 1;
    count.set(p.familyId, n);
    const about = safe([p.caption || names(p.people), p.date?.date.slice(0, 4)].filter(Boolean).join(" "));
    return [{ ...p, key, as: `${safe(t("Photos"))}/${folders.get(p.familyId)}/${[String(n).padStart(3, "0"), about].filter(Boolean).join(" ")}.jpg` }];
  });

  const events: Line[] = [
    ...view.marriages.map((m) => [names([m.a, m.b]), t("Married"), date(m.date), null, place(m.place), null]),
    ...view.events.map((e) => [e.personId ? names([e.personId]) : family(e.familyId), e.title, date(e.date), e.until, place(e.place), e.text]),
  ];
  const tables: [name: string, lines: Line[]][] = [
    [t("Families"), [
      [t("Family name"), t("Where they come from"), t("A line about them")],
      ...view.families.map((f) => [familyName(f, t), place(f.from), f.origin]),
    ]],
    [t("People"), [
      [t("Name"), t("Name at birth"), t("Nickname"), t("Family they were born into"), t("Parents"), t("Married|status"), t("Born"), t("Where they were born"), t("Lived until"), t("Where they passed away"), t("Where they live now"), t("About them")],
      ...view.people.map((p) => [
        nameOf(p), p.birthName, p.nickname, family(p.homeFamilyId), names(graph.parents(p.id).map((x) => x.id)), names(graph.marriages(p.id).map((m) => graph.partner(m, p.id).id)),
        date(p.birth), place(p.birthPlace), date(p.death), place(p.deathPlace), place(p.livesIn), p.bio,
      ]),
    ]],
    [t("Events"), [[t("Who"), t("What happened?"), t("When"), t("Until"), t("Where"), t("About it")], ...events]],
    [t("Stories"), [
      [t("Title"), t("Family name"), t("Who is in it?"), t("Source"), t("Story")],
      ...view.stories.map((s) => [s.title, family(s.familyId), names(s.people), s.source || s.author, s.text]),
    ]],
    [t("Photos"), [
      [t("File"), t("Family name"), t("Who is in it?"), t("Caption"), t("When"), t("Where")],
      ...photos.map((p) => [p.as, family(p.familyId), names(p.people), p.caption, date(p.date), place(p.place)]),
    ]],
  ];
  return { tables, photos: photos.map(({ key, as }) => ({ key, as })) };
}
