"use client";
import { useEffect, useRef, useState } from "react";
import { LinkButton } from "@/components/ui/Button";
import type { Paragraph } from "@/lib/types";
import { mediaExists, Paragraphs, Scramble } from "./fx";

/** Full-screen hero with the (always muted) highlight video. Desktop and phone get their own file. */
export function Hero({ paragraphs }: { paragraphs?: Paragraph[] }) {
  const video = useRef<HTMLVideoElement>(null);
  const [videoOk, setVideoOk] = useState(true);
  const [src, setSrc] = useState("");

  useEffect(() => {
    const url = window.matchMedia("(max-width: 767px)").matches ? "/media/hero-mobile.mp4" : "/media/hero-desktop.mp4";
    mediaExists(url).then((ok) => (ok ? setSrc(url) : setVideoOk(false)));
  }, []);
  useEffect(() => {
    if (src) video.current?.play().catch(() => {});
  }, [src]);

  return (
    <section className="relative flex min-h-[100svh] items-center overflow-hidden pb-28 pt-28 sm:pb-36">
      {/* fallback backdrop (shows until / unless the video loads) */}
      <div className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_30%_20%,#1b3a9a_0%,transparent_55%),radial-gradient(ellipse_at_80%_70%,#0b5c8c_0%,transparent_50%),#04060c]" aria-hidden />
      <div className="absolute inset-0 -z-20 opacity-40 [background:repeating-linear-gradient(115deg,transparent_0_60px,rgba(90,209,255,0.06)_60px_62px)]" aria-hidden />
      {videoOk && src && (
        <video
          ref={video}
          key={src}
          src={src}
          muted
          autoPlay
          loop
          playsInline
          preload="metadata"
          onError={() => setVideoOk(false)}
          className="absolute inset-0 -z-10 size-full object-cover"
        />
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-ink/70 via-ink/40 to-ink" aria-hidden />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink/80 via-transparent to-transparent" aria-hidden />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="mb-5 inline-flex animate-fade-up items-center gap-3 rounded-full border border-sky/30 bg-ink/40 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.3em] text-sky backdrop-blur">
          <span className="size-1.5 animate-pulse-dot rounded-full bg-volt" /> ALPHA Sports Fest
        </p>
        <h1 className="animate-fade-up font-display text-[17vw] uppercase leading-[0.85] tracking-wide text-white [animation-delay:120ms] sm:text-[12vw] lg:text-[10rem]">
          <Scramble text="RULE" />
          <br />
          <span className="bg-gradient-to-r from-sky via-blue-2 to-white bg-clip-text text-transparent">
            <Scramble text="THE GAME" />
          </span>
        </h1>
        <Paragraphs items={paragraphs} className="mt-6 max-w-xl animate-fade-up text-base text-white/80 [animation-delay:240ms] sm:text-lg" />
        <div className="mt-8 flex animate-fade-up flex-wrap gap-3 [animation-delay:360ms]">
          <LinkButton href="#events" size="lg">Explore Events</LinkButton>
          <LinkButton href="/leaderboard" size="lg" variant="ghost">Live Leaderboard</LinkButton>
        </div>
      </div>

    </section>
  );
}
