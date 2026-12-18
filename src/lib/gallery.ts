/**
 * The "Last year's ALPHA" collage on the home page: photos and videos in order, each with a tile size.
 * Managed in the admin portal (Legacy Gallery); until the admin changes it, the 12 original photos are shown.
 */
import { media } from "./media";

/** Tile size in the collage: normal (1×1), wide (2×1), tall (1×2) or big (2×2). */
export type TileSize = "" | "w2" | "h2" | "big";
export const TILE_SIZES: [TileSize, string][] = [["", "Normal"], ["w2", "Wide"], ["h2", "Tall"], ["big", "Big"]];

export interface GalleryItem {
  id: string;
  kind: "image" | "video";
  /** public address of the file */
  url: string;
  size: TileSize;
  /** stored upload (S3 or server); absent for the original photos */
  file?: string;
  where?: "s3" | "local";
}

const ORIGINAL_SIZES: TileSize[] = ["w2", "", "", "", "", "h2", "", "", "w2", "", "", ""];
export const DEFAULT_GALLERY: GalleryItem[] = ORIGINAL_SIZES.map((size, i) => {
  const n = String(i + 1).padStart(2, "0");
  return { id: `legacy-${n}`, kind: "image", url: media(`photos/legacy-${n}.webp`), size };
});

export const GALLERY_IMAGE_EXT = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"];
export const GALLERY_VIDEO_EXT = [".mp4", ".webm", ".mov", ".m4v"];
export const isTileSize = (v: unknown): v is TileSize => TILE_SIZES.some(([k]) => k === v);
