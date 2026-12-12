"use client";
import { useEffect, useState } from "react";
import { qrDataUrl } from "@/lib/qr";
import { cn } from "@/lib/utils";

/** QR code with a scan-line reveal. */
export function QrImage({ text, className, reveal = true }: { text: string; className?: string; reveal?: boolean }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    qrDataUrl(text, 600).then((u) => live && setSrc(u));
    return () => { live = false; };
  }, [text]);
  return (
    <div className={cn("relative aspect-square overflow-hidden rounded-2xl bg-white p-3", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="Entry QR code" className={cn("size-full [image-rendering:pixelated]", reveal && "animate-fade-in")} />
      ) : (
        <div className="size-full animate-pulse rounded-xl bg-gray-200" />
      )}
      {reveal && src && (
        <span className="pointer-events-none absolute inset-x-3 top-3 h-[6%] rounded-full bg-gradient-to-b from-transparent via-sky/50 to-transparent mix-blend-multiply motion-safe:animate-scan" />
      )}
    </div>
  );
}
