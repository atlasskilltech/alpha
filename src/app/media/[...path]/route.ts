/**
 * /media/<file>: the website's videos, poster and photos, served from S3.
 *
 * The files are uploaded to s3://atlas-web-cdn/alpha/media/ by `npm run build` (scripts/upload-to-s3.mjs).
 * This route sends the browser to a short-lived signed S3 address for the file, so the bucket can stay
 * private. If S3 is not set up (no AWS keys) or the file is not on S3 yet, it sends the site's own copy.
 */
import { existsSync } from "node:fs";
import { join, normalize, sep } from "node:path";
import { GetObjectCommand, HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const BUCKET = process.env.AWS_S3_BUCKET || "atlas-web-cdn";
const REGION = process.env.AWS_S3_REGION || process.env.AWS_REGION || "ap-south-1";
const PREFIX = (process.env.AWS_S3_PREFIX || "alpha").replace(/^\/+|\/+$/g, "");
const LOCAL = join(process.cwd(), "public", "static", "media");
const SIGN_SECONDS = 60 * 60; // signed address lives 1 hour
const CHECK_MS = 10 * 60 * 1000; // re-check that a file is on S3 every 10 minutes

const hasKeys = () => Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);
let client: S3Client | null = null;
// AWS_S3_ENDPOINT: only for S3-compatible storage or testing; leave unset for AWS.
const ENDPOINT = process.env.AWS_S3_ENDPOINT;
const s3 = () => (client ||= new S3Client({ region: REGION, ...(ENDPOINT ? { endpoint: ENDPOINT, forcePathStyle: true } : {}) }));
const onS3 = new Map<string, { ok: boolean; until: number }>();

async function isOnS3(key: string) {
  const hit = onS3.get(key);
  if (hit && hit.until > Date.now()) return hit.ok;
  let ok = false;
  try {
    await s3().send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
    ok = true;
  } catch { ok = false; }
  onS3.set(key, { ok, until: Date.now() + CHECK_MS });
  return ok;
}

const redirect = (to: string, maxAge: number) =>
  new Response(null, { status: 302, headers: { Location: to, "Cache-Control": `public, max-age=${maxAge}` } });

export async function GET(_req: Request, { params }: RouteContext<"/media/[...path]">) {
  const { path } = await params;
  const rel = normalize(path.join("/"));
  // only the site's own media files (no "..", no other bucket keys)
  if (rel.startsWith("..") || rel.split(sep).some((p) => p.startsWith(".")) || !existsSync(join(LOCAL, rel))) {
    return new Response("Not found", { status: 404 });
  }
  const file = rel.split(sep).join("/");
  const local = `/static/media/${file}`;
  if (!hasKeys()) return redirect(local, 300);

  const key = `${PREFIX}/media/${file}`;
  if (!(await isOnS3(key))) return redirect(local, 300);
  const url = await getSignedUrl(s3(), new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: SIGN_SECONDS });
  return redirect(url, SIGN_SECONDS / 2);
}
