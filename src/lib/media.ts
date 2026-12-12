/**
 * Address of a media file (videos, poster, gallery photos).
 * By default it is /media/<file>, which serves the file from S3 (src/app/media/[...path]/route.ts).
 * NEXT_PUBLIC_MEDIA_BASE (e.g. a public CDN address for the bucket's alpha folder) makes the browser load
 * `<base>/media/<file>` directly instead.
 */
const BASE = (process.env.NEXT_PUBLIC_MEDIA_BASE || "").replace(/\/+$/, "");

export const media = (path: string) => (BASE ? `${BASE}/media/${path}` : `/media/${path}`);
