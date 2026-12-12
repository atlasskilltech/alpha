"use client";
import { useEffect, useRef, useState } from "react";
import type { Paragraph } from "@/lib/types";
import { cn } from "@/lib/utils";
import { mediaExists, Paragraphs, Reveal, Scramble } from "./fx";

/** Gallery photos: public/media/photos/legacy-01.webp … Change the count here if you add more. */
const PHOTO_COUNT = 8;
const PHOTOS = Array.from({ length: PHOTO_COUNT }, (_, i) => `/media/photos/legacy-${String(i + 1).padStart(2, "0")}.webp`);
const SPAN = ["sm:col-span-2 sm:row-span-2", "", "", "sm:row-span-2", "", "sm:col-span-2", "", ""];
const LABELS = ["Finals night", "Turf", "Courts", "Crowd", "Podium", "Arena", "Squad", "Trophy"];

function Photo({ src, i }: { src: string; i: number }) {
  const [ok, setOk] = useState(true);
  const img = useRef<HTMLImageElement>(null);
  // An image can fail before React is ready to hear about it, so check once after mount too.
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setOk(false);
  }, []);
  return (
    <figure className={cn("group/ph relative min-h-40 overflow-hidden rounded-2xl border border-line bg-panel", SPAN[i % SPAN.length])}>
      {ok ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={img} src={src} alt={`ALPHA legacy photo ${i + 1}`} loading="lazy" onError={() => setOk(false)} className="size-full object-cover transition duration-700 group-hover/ph:scale-110" />
      ) : (
        <div className={cn("grid size-full min-h-40 place-items-center bg-gradient-to-br", i % 3 === 0 ? "from-blue/50 to-ink" : i % 3 === 1 ? "from-[#0d7fc4]/40 to-ink" : "from-panel-2 to-ink")}>
          <span className="font-metal text-5xl text-white/10 sm:text-6xl">{String(i + 1).padStart(2, "0")}</span>
        </div>
      )}
      <figcaption className="absolute inset-x-0 bottom-0 translate-y-full bg-gradient-to-t from-ink to-transparent p-4 text-sm font-semibold uppercase tracking-widest text-white transition duration-300 group-hover/ph:translate-y-0">
        {LABELS[i % LABELS.length]}
      </figcaption>
    </figure>
  );
}

export function Legacy({ paragraphs }: { paragraphs?: Paragraph[] }) {
  const [videoOk, setVideoOk] = useState(false);
  useEffect(() => { mediaExists("/media/aftermovie.mp4").then(setVideoOk); }, []);
  return (
    <section id="legacy" className="relative scroll-mt-20 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 sm:mb-14">
          <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-sky"><span className="h-px w-8 bg-sky" /> Legacy</p>
          <h2 className="font-display text-5xl uppercase leading-[0.9] text-white sm:text-7xl"><Scramble text="THE STORY SO FAR" /></h2>
          <Paragraphs items={paragraphs} className="mt-4 max-w-2xl text-mute" />
        </div>

        <Reveal>
          {/* Aftermovie: plays with its own sound, only when someone presses play. */}
          <div className="relative mb-6 overflow-hidden rounded-3xl border border-line bg-panel">
            {videoOk ? (
              <video controls preload="none" poster="/media/aftermovie-poster.webp" onError={() => setVideoOk(false)} className="aspect-video w-full bg-ink object-cover">
                <source src="/media/aftermovie.mp4" type="video/mp4" />
              </video>
            ) : (
              <div className="grid aspect-video w-full place-items-center bg-[radial-gradient(ellipse_at_center,#1b3a9a_0%,#04060c_70%)]">
                <div className="text-center">
                  <span className="mx-auto grid size-20 place-items-center rounded-full border border-sky/50 bg-blue/30 text-3xl text-white shadow-[0_0_40px_-4px_rgba(47,107,255,0.9)]">▶</span>
                  <p className="mt-4 font-display text-2xl uppercase tracking-wide text-white">Aftermovie</p>
                  <p className="text-sm text-mute">Coming soon</p>
                </div>
              </div>
            )}
          </div>
        </Reveal>

        <div className="grid auto-rows-[10rem] grid-cols-2 gap-3 sm:auto-rows-[12rem] sm:grid-cols-4 sm:gap-4">
          {PHOTOS.map((p, i) => <Photo key={p} src={p} i={i} />)}
        </div>
      </div>
    </section>
  );
}
