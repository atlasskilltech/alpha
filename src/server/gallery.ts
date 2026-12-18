/**
 * Photos and videos of the home page's "Last year's ALPHA" collage, managed in the admin portal (Legacy Gallery).
 * Like the music: with AWS keys the files go to s3://<AWS_S3_BUCKET or atlas-web-cdn>/alpha/gallery/, otherwise
 * to data/gallery/ on the server (served by /api/gallery/file/<name>). The list is the "gallery_items" setting.
 */
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_GALLERY, GALLERY_IMAGE_EXT, GALLERY_VIDEO_EXT, type GalleryItem, type TileSize } from "@/lib/gallery";
import { getSetting, setSetting } from "./db";
import { extOf, secureFilename } from "./music";

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime", ".m4v": "video/mp4",
};
const BUCKET = () => process.env.AWS_S3_BUCKET || "atlas-web-cdn";
const REGION = () => process.env.AWS_S3_REGION || process.env.AWS_REGION || "ap-south-1";
const PREFIX = () => (process.env.AWS_S3_PREFIX || "alpha").replace(/^\/+|\/+$/g, "");
const LOCAL_DIR = () => join(process.cwd(), "data", "gallery");
const s3Enabled = () => Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);
let client: S3Client | null = null;
const s3 = () => (client ||= new S3Client({ region: REGION() }));

export const galleryType = (name: string) => TYPES[extOf(name)] || "application/octet-stream";
export const galleryKind = (name: string): GalleryItem["kind"] | null =>
  GALLERY_IMAGE_EXT.includes(extOf(name)) ? "image" : GALLERY_VIDEO_EXT.includes(extOf(name)) ? "video" : null;

export async function galleryItems(): Promise<GalleryItem[]> {
  const raw = await getSetting("gallery_items");
  if (!raw) return DEFAULT_GALLERY;
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v : DEFAULT_GALLERY; } catch { return DEFAULT_GALLERY; }
}
export const saveGallery = (items: GalleryItem[]) => setSetting("gallery_items", JSON.stringify(items));

/** Stores an uploaded file and returns the new item (not yet in the list). */
export async function storeGalleryFile(original: string, data: Buffer, size: TileSize = ""): Promise<GalleryItem> {
  const ext = extOf(original), kind = galleryKind(original)!;
  const base = (secureFilename(original.slice(0, -ext.length || undefined)) || "media").slice(0, 40);
  const file = `${base}-${randomBytes(4).toString("hex")}${ext}`;
  let where: "s3" | "local" = "local";
  if (s3Enabled()) {
    try {
      await s3().send(new PutObjectCommand({ Bucket: BUCKET(), Key: `${PREFIX()}/gallery/${file}`, Body: data,
        ContentType: galleryType(file), CacheControl: "public, max-age=31536000, immutable" }));
      where = "s3";
    } catch (e) {
      console.error("[alpha] S3 upload failed, keeping the gallery file on the server instead:", (e as Error).message);
    }
  }
  if (where === "local") {
    mkdirSync(LOCAL_DIR(), { recursive: true });
    writeFileSync(join(LOCAL_DIR(), file), data);
  }
  const url = where === "s3"
    ? `https://${BUCKET()}.s3.${REGION()}.amazonaws.com/${PREFIX()}/gallery/${encodeURIComponent(file)}`
    : `/api/gallery/file/${encodeURIComponent(file)}`;
  return { id: randomBytes(6).toString("hex"), kind, url, size, file, where };
}

/** Deletes an uploaded file (the original photos are left alone). */
export async function removeGalleryFile(it: GalleryItem) {
  if (!it.file) return;
  if (it.where === "s3") {
    try { await s3().send(new DeleteObjectCommand({ Bucket: BUCKET(), Key: `${PREFIX()}/gallery/${it.file}` })); }
    catch (e) { console.error("[alpha] could not delete the gallery file from S3:", (e as Error).message); }
  } else {
    const p = join(LOCAL_DIR(), it.file);
    if (existsSync(p)) unlinkSync(p);
  }
}

export function readGalleryLocal(name: string): Buffer | null {
  const p = join(LOCAL_DIR(), name);
  return name === secureFilename(name) && existsSync(p) ? readFileSync(p) : null;
}
