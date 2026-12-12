/**
 * Address of a media file (videos, poster, gallery photos).
 * With NEXT_PUBLIC_MEDIA_BASE set (e.g. https://atlas-web-cdn.s3.ap-south-1.amazonaws.com/alpha) the files
 * load from S3 (`<base>/media/...`, uploaded with `npm run upload:media`); without it, from this site.
 */
const BASE = (process.env.NEXT_PUBLIC_MEDIA_BASE || "").replace(/\/+$/, "");

export const media = (path: string) => (BASE ? `${BASE}/media/${path}` : `/static/media/${path}`);
