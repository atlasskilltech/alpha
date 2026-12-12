"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { AlphaEvent, Paragraph } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EventCard } from "./EventCard";
import { Paragraphs, Scramble } from "./fx";

type ShelfKey = "all" | "indoor" | "outdoor";
type View = { shelf: ShelfKey | null; step: "shelf" | "cover" | "list" };

const SHELVES: { key: ShelfKey; title: string; sub: string; spine: string; cover: string }[] = [
  { key: "all", title: "All Events", sub: "Every arena", spine: "from-blue-2 via-blue to-[#1236a0]", cover: "from-blue via-[#1a3fb8] to-ink" },
  { key: "indoor", title: "Indoor Sports", sub: "Screens, tables & lasers", spine: "from-[#1fb6ff] via-[#0d7fc4] to-[#073e6b]", cover: "from-[#0d7fc4] via-[#0a3d66] to-ink" },
  { key: "outdoor", title: "Outdoor Sports", sub: "Turf, courts & sun", spine: "from-[#e9f0ff] via-[#9fb4d9] to-[#4b5a7a]", cover: "from-[#3e5a8f] via-[#1c2b4d] to-ink" },
];

const pick = (events: AlphaEvent[], k: ShelfKey) =>
  events.filter((e) => !e.is_clmeet && (k === "all" || e.category.toLowerCase() === k || e.group_name.toLowerCase().startsWith(k)));

/**
 * Events as a 3D bookshelf: All / Indoor / Outdoor spines. Pull one out to see its cover,
 * "Take the field" to see the cassette cards. Each step is a browser-history step, so Back works.
 */
export function Bookshelf({ events, paragraphs }: { events: AlphaEvent[]; paragraphs?: Paragraph[] }) {
  const [view, setView] = useState<View>({ shelf: null, step: "shelf" });
  const [fading, setFading] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const top = useRef<HTMLDivElement>(null);

  const apply = useCallback((v: View) => {
    setFading(true);
    setTimeout(() => { setView(v); setFading(false); }, 220);
  }, []);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const v = (e.state && e.state.alphaShelf) as View | undefined;
      apply(v || { shelf: null, step: "shelf" });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [apply]);

  const go = (v: View) => {
    history.pushState({ ...(history.state || {}), alphaShelf: v }, "", "#events");
    apply(v);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const back = () => history.back();

  const shelf = SHELVES.find((s) => s.key === view.shelf);
  const list = view.shelf ? pick(events, view.shelf) : [];

  return (
    <section id="events" ref={top} className="relative scroll-mt-20 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col gap-4 sm:mb-14 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-sky"><span className="h-px w-8 bg-sky" /> Events</p>
            <h2 className="font-display text-5xl uppercase leading-[0.9] text-white sm:text-7xl"><Scramble text="PICK YOUR ARENA" /></h2>
            <Paragraphs items={paragraphs} className="mt-4 max-w-2xl text-mute" />
          </div>
          {view.step !== "shelf" && (
            <Button variant="ghost" onClick={back} className="self-start md:self-auto">← Back</Button>
          )}
        </div>

        <div className={cn("transition-all duration-200", fading ? "translate-y-2 opacity-0" : "translate-y-0 opacity-100")}>
          {view.step === "shelf" && (
            <div
              className="relative mx-auto max-w-4xl [perspective:1400px]"
              onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setTilt({ x: ((e.clientY - r.top) / r.height - 0.5) * -8, y: ((e.clientX - r.left) / r.width - 0.5) * 14 });
              }}
              onPointerLeave={() => setTilt({ x: 0, y: 0 })}
            >
              <div className="flex items-end justify-center gap-3 transition-transform duration-300 ease-out [transform-style:preserve-3d] sm:gap-6" style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}>
                {SHELVES.map((s, i) => {
                  const n = pick(events, s.key).length;
                  return (
                    <button
                      key={s.key}
                      onClick={() => go({ shelf: s.key, step: "cover" })}
                      style={{ animationDelay: `${i * 140}ms` }}
                      className="group/spine animate-rise [transform-style:preserve-3d]"
                      aria-label={`Open ${s.title}`}
                    >
                      <div className="motion-safe:animate-float" style={{ animationDelay: `${i * 0.7}s` }}>
                        <div
                          className={cn(
                            "relative flex h-72 w-20 flex-col items-center justify-between overflow-hidden rounded-md bg-gradient-to-b py-5 shadow-[12px_20px_40px_-10px_rgba(0,0,0,0.9),inset_-6px_0_10px_rgba(0,0,0,0.35),inset_6px_0_8px_rgba(255,255,255,0.18)] transition-transform duration-500 [transform-style:preserve-3d] group-hover/spine:[transform:translateZ(60px)_translateY(-18px)_rotateY(-14deg)] sm:h-96 sm:w-28",
                            s.spine,
                          )}
                        >
                          <span className="h-1 w-10 rounded bg-white/50 sm:w-14" />
                          <span className={cn("font-display text-2xl uppercase tracking-[0.18em] [writing-mode:vertical-rl] rotate-180 sm:text-4xl", s.key === "outdoor" ? "text-ink" : "text-white")}>
                            {s.title}
                          </span>
                          <span className={cn("font-mono text-xs font-bold", s.key === "outdoor" ? "text-ink/70" : "text-white/80")}>{String(n).padStart(2, "0")}</span>
                          <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -translate-x-[120%] bg-gradient-to-r from-transparent via-white/40 to-transparent group-hover/spine:animate-shine" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              {/* the shelf plank */}
              <div className="relative mx-auto mt-1 h-5 max-w-2xl rounded-sm bg-gradient-to-b from-[#2a3554] to-[#0e1426] shadow-[0_30px_50px_-10px_rgba(47,107,255,0.45)]">
                <span className="absolute inset-x-0 top-0 h-px bg-sky/50" />
              </div>
              <p className="mt-8 text-center text-sm text-mute">Pull a book off the shelf.</p>
            </div>
          )}

          {view.step === "cover" && shelf && (
            <div className="mx-auto max-w-md [perspective:1400px]">
              <div className={cn("relative aspect-[3/4] animate-rise overflow-hidden rounded-r-2xl rounded-l-md bg-gradient-to-br p-8 shadow-[30px_40px_80px_-20px_rgba(0,0,0,0.9),inset_10px_0_14px_rgba(0,0,0,0.4)] sm:p-10", shelf.cover)}>
                <span className="absolute inset-y-0 left-3 w-px bg-white/20" />
                <div className="absolute -right-16 -top-16 size-64 rounded-full bg-sky/20 blur-3xl" />
                <p className="text-xs font-semibold uppercase tracking-[0.35em] text-sky">ALPHA · Volume {SHELVES.indexOf(shelf) + 1}</p>
                <h3 className="mt-6 font-display text-6xl uppercase leading-[0.9] text-white sm:text-7xl">{shelf.title}</h3>
                <p className="mt-4 text-white/70">{shelf.sub}</p>
                <div className="absolute inset-x-8 bottom-8 sm:inset-x-10 sm:bottom-10">
                  <p className="mb-5 font-mono text-sm text-white/70">{list.length} events inside</p>
                  <Button size="lg" className="w-full" onClick={() => go({ shelf: shelf.key, step: "list" })}>Take the field</Button>
                </div>
              </div>
            </div>
          )}

          {view.step === "list" && shelf && (
            <>
              <h3 className="mb-6 font-display text-3xl uppercase tracking-wide text-white sm:text-4xl">{shelf.title}</h3>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((ev, i) => <EventCard key={ev.id} ev={ev} index={i} />)}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
