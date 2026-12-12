/**
 * Address of a media file (hero videos, poster, gallery photos) on S3: s3://atlas-web-cdn/alpha/media/<file>.
 * The files are uploaded by `npm run build` (scripts/upload-to-s3.mjs) from public/static/media/.
 * NEXT_PUBLIC_MEDIA_BASE changes the address (e.g. a CloudFront domain); it must contain media/<file>.
 */
const S3_BASE = "https://atlas-web-cdn.s3.ap-south-1.amazonaws.com/alpha";
const BASE = (process.env.NEXT_PUBLIC_MEDIA_BASE || S3_BASE).replace(/\/+$/, "");

export const media = (path: string) => `${BASE}/media/${path}`;
