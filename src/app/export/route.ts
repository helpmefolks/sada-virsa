// One ZIP file to keep. For the admin everything, enough to build the site again. For everyone else the families they can see.
// With ?website, for anyone: the families they can see, as a website that opens from its folder without a server.
import { requireRights, requireUser } from "@/lib/access";
import { noteAccess } from "@/lib/access-log";
import { readPhoto, smallKey } from "@/lib/files";
import { keepsake } from "@/lib/keepsake";
import { loadEverything } from "@/lib/load";
import { getT } from "@/lib/server-language";
import { Zip } from "@/lib/zip";
import { dataFile, packed, page, withFiles } from "@/saved/site";

// Text that a spreadsheet would run as a formula gets a ' in front
function cell(value: unknown) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value !== "string") return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

// The mark at the start tells Excel that the text is UTF-8
const csv = (lines: unknown[][]) => Buffer.from("\ufeff" + lines.map((line) => line.map(cell).join(",") + "\r\n").join(""));

const AT_ONCE = 6;
const today = () => new Date().toISOString().slice(0, 10);

type Contents = {
  first: [name: string, data: Buffer][];
  photos: { key: string; as: string }[]; // the file in storage, and its name in the ZIP
  note: (missing: string[]) => string[];
};

async function* pieces({ first, photos, note }: Contents) {
  const zip = new Zip();
  for (const [name, data] of first) yield zip.file(name, data);
  const missing: string[] = [];
  const coming: Promise<Uint8Array | null>[] = [];
  for (let i = 0; i < photos.length; i++) {
    while (coming.length < AT_ONCE && i + coming.length < photos.length) coming.push(readPhoto(photos[i + coming.length].key));
    const photo = await coming.shift()!;
    if (photo && zip.fits(photo.length)) yield zip.file(photos[i].as, photo);
    else missing.push(photos[i].as);
  }
  yield zip.file("read-me.txt", Buffer.from("\ufeff" + note(missing).join("\r\n") + "\r\n"));
  yield zip.end();
}

async function everything(): Promise<Contents> {
  const { tables, photoKeys, rebuild } = await loadEverything();
  // Each photo and the small copy the pages show
  const files = photoKeys.flatMap((key) => [key, smallKey(key)]);
  return {
    first: [
      ...Object.entries(tables).map(([name, { columns, rows }]): [string, Buffer] => [`${name}.csv`, csv([columns, ...rows.map((r: Record<string, unknown>) => columns.map((c) => r[c]))])]),
      ["rebuild.sql", Buffer.from(rebuild)],
    ],
    photos: files.map((key) => ({ key, as: key })),
    note: (missing) => [
      `Family Tree, saved on ${today()}`,
      "",
      ...Object.entries(tables).map(([name, { rows }]) => `${name}.csv: ${rows.length}`),
      `photos: ${photoKeys.length}, each with a small copy`,
      `photo files saved: ${files.length - missing.length} of ${files.length}`,
      "",
      "The .csv files are for reading, in Excel or anything like it.",
      "The id columns connect the files to each other.",
      "Text that starts with = + - or @ has a ' in front, so a spreadsheet does not run it as a formula.",
      "",
      "To build the site again from this download:",
      "1. Get the website's code, and make an empty Postgres database and an empty S3 storage bucket.",
      "2. Put their addresses and keys, and ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD, in .env.local.",
      "3. npm run db:migrate makes the tables.",
      "4. Run rebuild.sql on that database, such as: psql \"the database address\" -f rebuild.sql",
      "5. Upload the photos folder to the bucket, with the same name, so a file is still photos/....jpg",
      "6. npm run create-admin gives the admin the password from .env.local.",
      "Passwords are never in this download. The admin gives everyone else a new one on the Accounts page.",
      "Keep this file somewhere private: it has everything about the families.",
      ...(missing.length ? ["", "These photo files could not be saved. Download again to retry:", ...missing] : []),
    ],
  };
}

async function theirs(): Promise<Contents> {
  const [{ view, fileKeys }, t] = await Promise.all([requireRights(), getT()]);
  const { tables, photos } = keepsake(view, fileKeys, t);
  return {
    first: tables.map(([name, lines]) => [`${name}.csv`, csv(lines)]),
    photos,
    note: (missing) => [
      `${t("Family Tree")}, ${today()}`,
      "",
      t("The photos are in a folder for each family. The other files are lists that open in Excel or Google Sheets."),
      t("This has your relatives’ details, so share it only with family."),
      ...(missing.length ? ["", t("These photos could not be saved. Download again to get them:"), ...missing] : []),
    ],
  };
}

async function website(): Promise<Contents> {
  const [{ user, view, seen, linked, fileKeys }, t, tree] = await Promise.all([requireRights(), getT(), packed()]);
  const { world, files } = withFiles(view, fileKeys);
  const you = seen.person(linked.get(user.id) ?? "")?.id ?? null;
  return {
    first: [
      ["index.html", page(t)],
      ["site/data.js", dataFile({ world, you, saved: { by: user.name, on: { date: today(), precision: "exact" } }, lang: t.lang })],
      ...tree,
    ],
    photos: files.flatMap(({ key, large, small }) => [{ key, as: large }, { key: smallKey(key), as: small }]),
    note: (missing) => [
      `${t("Family Tree")}, ${today()}`,
      "",
      t("First unpack the whole ZIP file into a folder. Then open index.html from that folder."),
      t("It opens best on a computer. Phones often can’t open it."),
      t("It has no password, so share it only with family."),
      ...(missing.length ? ["", t("These photos could not be saved. Download again to get them:"), ...missing] : []),
    ],
  };
}

export async function GET(request: Request) {
  const user = await requireUser();
  const asWebsite = new URL(request.url).searchParams.has("website");
  const parts = pieces(await (asWebsite ? website() : user.role === "admin" ? everything() : theirs()));
  await noteAccess({ by: user.id, did: "downloaded", about: asWebsite ? "website" : user.role === "admin" ? "everything" : undefined });
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await parts.next();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    async cancel() {
      await parts.return();
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="family-tree-${asWebsite ? "website-" : ""}${today()}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
