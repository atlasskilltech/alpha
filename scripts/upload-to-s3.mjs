#!/usr/bin/env node
/**
 * Uploads the site's media (hero videos, poster, gallery photos, intro music) to S3, into one folder:
 *
 *   public/static/media/hero-desktop.mp4  ->  s3://$AWS_S3_BUCKET/alpha/media/hero-desktop.mp4
 *
 * The website loads them straight from S3 (src/lib/media.ts).
 * Fonts stay on the site itself: fonts from another domain need CORS on the bucket.
 *
 * Needs: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY (env or .env file). Bucket and region default to
 *        atlas-web-cdn / ap-south-1; AWS_S3_BUCKET, AWS_S3_REGION and AWS_S3_PREFIX change them.
 * Run:   npm run upload:media              (uploads new and changed files only)
 *        npm run upload:media -- --dry-run (shows what would be uploaded)
 *        --auto: used by `npm run build`. Skips quietly when no AWS keys are set and never fails the build;
 *                the website then keeps serving its own copies.
 */
import { S3Client, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "public", "static", "media");
const PREFIX = (process.env.AWS_S3_PREFIX || "alpha").replace(/^\/+|\/+$/g, "");
const DRY = process.argv.includes("--dry-run");
const AUTO = process.argv.includes("--auto");

// read .env / .env.local if present (values already in the environment win)
for (const f of [".env", ".env.local"]) {
  const p = join(ROOT, f);
  if (!existsSync(p)) continue;
  for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

const BUCKET = process.env.AWS_S3_BUCKET || "atlas-web-cdn";
const REGION = process.env.AWS_S3_REGION || process.env.AWS_REGION || "ap-south-1";
const missing = ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"].filter((k) => !process.env[k]);
if (missing.length) {
  console[AUTO ? "log" : "error"](`[media] S3 upload skipped: ${missing.join(", ")} not set (env or .env).`);
  process.exit(AUTO ? 0 : 1);
}

const TYPES = {
  ".mp4": "video/mp4", ".webm": "video/webm", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff",
  ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".wav": "audio/wav",
};

// Long browser cache (1 year): a replaced file should get a new name, or visitors may keep the old one for a while.
// Files uploaded earlier with a shorter cache are uploaded again once to get this header.
const CACHE = "public, max-age=31536000";

const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : n.startsWith(".") ? [] : [p];
});

const s3 = new S3Client({ region: REGION });
const files = walk(SRC);
let uploaded = 0, skipped = 0;

try {
  for (const file of files) {
    const key = `${PREFIX}/media/${relative(SRC, file).split(sep).join("/")}`;
    const body = readFileSync(file);
    const md5 = createHash("md5").update(body).digest("hex");
    let same = false;
    try {
      const head = await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
      same = head.ETag === `"${md5}"` && head.CacheControl === CACHE;
    } catch (e) {
      // 404: not uploaded yet. 403: same, when the key may not list the bucket (S3 hides missing files then).
      if (![403, 404].includes(e.$metadata?.httpStatusCode)) throw e;
    }
    if (same) { skipped++; console.log(`same      ${key}`); continue; }
    console.log(`${DRY ? "would put" : "upload   "} ${key}  (${(body.length / 1024).toFixed(0)} KB)`);
    if (!DRY) {
      await s3.send(new PutObjectCommand({
        Bucket: BUCKET, Key: key, Body: body,
        ContentType: TYPES[extname(file).toLowerCase()] || "application/octet-stream",
        CacheControl: CACHE,
      }));
    }
    uploaded++;
  }

} catch (e) {
  console.error(`[media] S3 upload failed: ${e.Code || e.name}: ${e.message}`);
  if (AUTO) { console.error("[media] The website keeps serving its own copies of the missing files."); process.exit(0); }
  process.exit(1);
}

console.log(`\n${DRY ? "Would upload" : "Uploaded"} ${uploaded}, unchanged ${skipped}.`);
console.log(`Files are at https://${BUCKET}.s3.${REGION}.amazonaws.com/${PREFIX}/media/`);
