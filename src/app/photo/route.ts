// Hands over a photo the page already shows, so “Save as a photo” can copy it. The link itself is the proof that
// this person may see it: the pages only give out links after checking, and storage refuses any that it did not sign.
import { requireUser } from "@/lib/access";
import { openLink } from "@/lib/files";

export async function POST(request: Request) {
  await requireUser();
  const photo = await openLink(await request.text());
  return new Response(photo, { status: photo ? 200 : 404, headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" } });
}
