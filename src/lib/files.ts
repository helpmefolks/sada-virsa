// Private photo storage. The database keeps only the file key, and pages get links that stop working.
import { DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Refused } from "./attempt";

// The address and keys come from the AWS_ environment variables
const s3 = new S3Client({ forcePathStyle: true });
const Bucket = process.env.S3_BUCKET;
export const smallKey = (key: string) => key.replace(/\.jpg$/, "-small.jpg");

const MB = 1024 * 1024;

async function readPicture(form: FormData, name: string, limit: number) {
  const file = form.get(name);
  if (!(file instanceof File) || !file.size) throw new Refused("Choose a photo.");
  if (file.size > limit) throw new Refused("That photo is too large.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new Refused("That file isn’t a photo.");
  return bytes;
}

// Stores the photo and its small copy, both already shrunk by the browser
export async function storePhoto(form: FormData) {
  const [large, small] = await Promise.all([readPicture(form, "large", 3 * MB), readPicture(form, "small", MB / 2)]);
  const key = `photos/${crypto.randomUUID()}.jpg`;
  const put = (Key: string, Body: Uint8Array) =>
    s3.send(new PutObjectCommand({ Bucket, Key, Body, ContentType: "image/jpeg", CacheControl: "private, max-age=86400, immutable" }));
  await Promise.all([put(key, large), put(smallKey(key), small)]);
  return key;
}

// For a photo that could not be saved after all, or one that was deleted or replaced
export async function dropPhoto(key: string) {
  await s3.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: [{ Key: key }, { Key: smallKey(key) }] } }));
}

// Links last between 12 and 24 hours. They stay the same for 12 hours, so browsers can keep the pictures.
const HALF_DAY = 12 * 60 * 60 * 1000;
let links = { since: 0, urls: new Map<string, Promise<string>>() };

function link(Key: string) {
  const since = Math.floor(Date.now() / HALF_DAY) * HALF_DAY;
  if (links.since !== since) links = { since, urls: new Map() };
  const { urls } = links;
  if (!urls.has(Key)) urls.set(Key, getSignedUrl(s3, new GetObjectCommand({ Bucket, Key }), { expiresIn: 86400, signingDate: new Date(since) }));
  return urls.get(Key)!;
}

export async function photoLinks(key: string) {
  const [large, small] = await Promise.all([link(key), link(smallKey(key))]);
  return { large, small };
}

// The photo behind one of our own links, and never anything else
export async function openLink(text: string) {
  const [asked, ours] = [URL.parse(text), new URL(await link("photos/"))];
  if (!asked || asked.origin !== ours.origin || !asked.pathname.startsWith(ours.pathname)) return null;
  const answer = await fetch(asked, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(30_000) }).catch(() => null);
  return answer?.ok ? answer.body : null;
}

// A photo file itself, for the download. Empty if it can't be fetched.
export async function readPhoto(Key: string) {
  try {
    const { Body } = await s3.send(new GetObjectCommand({ Bucket, Key }), { abortSignal: AbortSignal.timeout(30_000) });
    return await Body!.transformToByteArray();
  } catch (e) {
    console.error("Could not read a photo for the download", e instanceof Error ? e.name : e);
    return null;
  }
}
