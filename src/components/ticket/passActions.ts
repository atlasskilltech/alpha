"use client";
import { labelledQrBlob, shareImageBlob, type PassInfo } from "@/lib/qr";
import { download } from "@/lib/utils";

export async function downloadQr(p: PassInfo) {
  download(`ALPHA-${p.ref}-QR.png`, await labelledQrBlob(p));
}

/** Phone: opens the share sheet. Laptop: downloads the 1080×1350 image. */
export async function sharePass(p: PassInfo): Promise<"shared" | "downloaded" | "cancelled"> {
  const blob = await shareImageBlob(p);
  const file = new File([blob], `ALPHA-${p.ref}-pass.png`, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: "My ALPHA entry pass", text: `${p.event} · ${p.ref}` });
      return "shared";
    } catch {
      return "cancelled";
    }
  }
  download(file.name, blob);
  return "downloaded";
}
