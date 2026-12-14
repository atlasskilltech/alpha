/**
 * Intro music uploaded in the admin portal (Music).
 *
 * With AWS keys (AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY) the tracks are stored on S3 in
 * s3://<AWS_S3_BUCKET or atlas-web-cdn>/alpha/music/ and played from their public S3 address.
 * Without them they are stored on the server in data/music/ and served by /api/music/file/<name>.
 * The list of tracks is kept in the settings table ("music_tracks").
 */
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getSetting, setSetting } from "./db";

export const MUSIC_EXT = [".mp3", ".ogg", ".wav", ".m4a"];
const TYPES: Record<string, string> = { ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".m4a": "audio/mp4" };
const BUCKET = () => process.env.AWS_S3_BUCKET || "atlas-web-cdn";
const REGION = () => process.env.AWS_S3_REGION || process.env.AWS_REGION || "ap-south-1";
const PREFIX = () => (process.env.AWS_S3_PREFIX || "alpha").replace(/^\/+|\/+$/g, "");
const LOCAL_DIR = () => join(process.cwd(), "data", "music");
const s3Enabled = () => Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);
let client: S3Client | null = null;
const s3 = () => (client ||= new S3Client({ region: REGION() }));

interface Track { name: string; where: "s3" | "local" }

export const extOf = (name: string) => (name.match(/\.[^.]+$/)?.[0] || "").toLowerCase();
export const contentType = (name: string) => TYPES[extOf(name)] || "application/octet-stream";

/** Like werkzeug's secure_filename: letters, digits, "_", "-" and "." only. */
export function secureFilename(name: string) {
  return name.normalize("NFKD").replace(/[^\x00-\x7f]/g, "").split(/[\\/]/).pop()!
    .trim().replace(/\s+/g, "_").replace(/[^A-Za-z0-9_.-]/g, "").replace(/^[._]+|[._]+$/g, "");
}

async function list(): Promise<Track[]> {
  try { return JSON.parse((await getSetting("music_tracks")) || "[]"); } catch { return []; }
}
const save = (t: Track[]) => setSetting("music_tracks", JSON.stringify(t));

export function trackUrl(t: Track) {
  return t.where === "s3"
    ? `https://${BUCKET()}.s3.${REGION()}.amazonaws.com/${PREFIX()}/music/${encodeURIComponent(t.name)}`
    : `/api/music/file/${encodeURIComponent(t.name)}`;
}

export async function tracks() {
  const active = await getSetting("music_track");
  return (await list()).sort((a, b) => a.name.localeCompare(b.name))
    .map((t) => ({ name: t.name, url: trackUrl(t), active: t.name === active }));
}

export async function findTrack(name: string) {
  return (await list()).find((t) => t.name === name) || null;
}

export async function storeTrack(name: string, data: Buffer) {
  let where: Track["where"] = "local";
  if (s3Enabled()) {
    try {
      await s3().send(new PutObjectCommand({ Bucket: BUCKET(), Key: `${PREFIX()}/music/${name}`, Body: data,
        ContentType: contentType(name), CacheControl: "public, max-age=86400" }));
      where = "s3";
    } catch (e) {
      console.error("[alpha] S3 upload failed, keeping the track on the server instead:", (e as Error).message);
    }
  }
  if (where === "local") {
    mkdirSync(LOCAL_DIR(), { recursive: true });
    writeFileSync(join(LOCAL_DIR(), name), data);
  }
  await save([...(await list()).filter((t) => t.name !== name), { name, where }]);
}

export async function removeTrack(name: string) {
  const t = await findTrack(name);
  if (t?.where === "s3") {
    try { await s3().send(new DeleteObjectCommand({ Bucket: BUCKET(), Key: `${PREFIX()}/music/${name}` })); }
    catch (e) { console.error("[alpha] could not delete the track from S3:", (e as Error).message); }
  } else if (t) {
    const p = join(LOCAL_DIR(), name);
    if (existsSync(p)) unlinkSync(p);
  }
  await save((await list()).filter((x) => x.name !== name));
}

/** A track stored on the server (no S3), for /api/music/file/<name>. */
export function readLocal(name: string): Buffer | null {
  const p = join(LOCAL_DIR(), name);
  return name === secureFilename(name) && existsSync(p) ? readFileSync(p) : null;
}
