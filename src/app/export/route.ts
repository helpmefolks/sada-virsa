// Everything in one ZIP file, for the admin only
import { requireAdmin } from "@/lib/access";
import { readPhoto } from "@/lib/files";
import { loadEverything } from "@/lib/load";
import { Zip } from "@/lib/zip";

type Row = Record<string, unknown>;

// Text that a spreadsheet would run as a formula gets a ' in front
function cell(value: unknown) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value !== "string") return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

// The mark at the start tells Excel that the text is UTF-8
const csv = (columns: string[], rows: Row[]) =>
  Buffer.from("\ufeff" + [columns, ...rows.map((r) => columns.map((c) => r[c]))].map((line) => line.map(cell).join(",") + "\r\n").join(""));

const AT_ONCE = 6;

async function* pieces({ tables, photoKeys }: Awaited<ReturnType<typeof loadEverything>>) {
  const zip = new Zip();
  for (const [name, { columns, rows }] of Object.entries(tables)) yield zip.file(`${name}.csv`, csv(columns, rows));

  const missing: string[] = [];
  const coming: Promise<Uint8Array | null>[] = [];
  for (let i = 0; i < photoKeys.length; i++) {
    while (coming.length < AT_ONCE && i + coming.length < photoKeys.length) coming.push(readPhoto(photoKeys[i + coming.length]));
    const photo = await coming.shift()!;
    if (photo && zip.fits(photo.length)) yield zip.file(photoKeys[i], photo);
    else missing.push(photoKeys[i]);
  }

  const note = [
    `Family Tree, saved on ${new Date().toISOString().slice(0, 10)}`,
    "",
    ...Object.entries(tables).map(([name, { rows }]) => `${name}.csv: ${rows.length}`),
    `photos: ${photoKeys.length - missing.length} of ${photoKeys.length}`,
    "",
    "The id columns connect the files to each other.",
    "Text that starts with = + - or @ has a ' in front, so a spreadsheet does not run it as a formula.",
    ...(missing.length ? ["", "These photos could not be saved. Download again to retry:", ...missing] : []),
  ];
  yield zip.file("read-me.txt", Buffer.from("\ufeff" + note.join("\r\n") + "\r\n"));
  yield zip.end();
}

export async function GET() {
  await requireAdmin();
  const parts = pieces(await loadEverything());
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
      "Content-Disposition": `attachment; filename="family-tree-${new Date().toISOString().slice(0, 10)}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
