// The files of a website saved to a folder: the packed tree (pack.ts), and the families it shows.
// Made only from what requireRights says this person may see.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Saved } from "@/app/(tree)/dock";
import type { Lang, T } from "@/lib/language";
import { translator } from "@/lib/language";
import type { World } from "@/lib/world";

export type SavedSite = { world: World; you: string | null; saved: Saved; lang: Lang };

const OUT = join(process.cwd(), ".saved-site");
export const packed = async (): Promise<[string, Buffer][]> => {
  const files = (await readdir(OUT, { recursive: true, withFileTypes: true })).filter((f) => f.isFile());
  return Promise.all(files.map(async (f): Promise<[string, Buffer]> => {
    const path = join(f.parentPath, f.name);
    return [`site/${path.slice(OUT.length + 1).replaceAll("\\", "/")}`, await readFile(path)];
  }));
};

// Photos get plain names, and the links that stop working after a day become files in the folder
export function withFiles(view: World, fileKeys: Map<string, string>) {
  const photos = view.photos.map((p, i) => ({ ...p, large: `photos/${i + 1}.jpg`, small: `photos/${i + 1}-small.jpg`, key: fileKeys.get(p.id) }));
  const smallOf = new Map(photos.map((p) => [p.id, p.small]));
  const world: World = {
    ...view,
    photos: photos.map(({ key, ...p }) => p),
    people: view.people.map((p) => ({ ...p, photo: smallOf.get(p.photoId ?? "") ?? null })),
  };
  return { world, files: photos.flatMap(({ key, large, small }) => (key ? [{ key, large, small }] : [])) };
}

export const dataFile = (site: SavedSite) => Buffer.from(`window.savedSite = ${JSON.stringify(site)};\n`);

// Until the tree starts, the page says what to do. Opened inside the ZIP, that is all there is.
export const page = (t: T) =>
  Buffer.from(`<!DOCTYPE html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>${t("Family Tree")}</title>
<link rel="stylesheet" href="site/tree.css">
</head>
<body>
<div id="tree"><div style="max-width: 34em; margin: 12vh auto; padding: 0 20px; font: 19px/1.5 Georgia, serif">${(["en", "pa", "hi"] as const).map((l) => `<p lang="${l}">${translator(l)("First unpack the whole ZIP file into a folder. Then open index.html from that folder.")}</p>`).join("")}</div></div>
<script src="site/data.js"></script>
<script src="site/tree.js"></script>
</body>
</html>
`);
