"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Countdown as CD } from "@/lib/types";
import { cn } from "@/lib/utils";

/** One blue 3D cube. When the number changes the cube turns to show the next one. */
function Cube({ value, label }: { value: string; label: string }) {
  const [shown, setShown] = useState(value);
  const [next, setNext] = useState(value);
  const [turning, setTurning] = useState(false);
  useEffect(() => {
    if (value === shown) return;
    setNext(value);
    setTurning(true);
    const t = setTimeout(() => { setShown(value); setTurning(false); }, 620);
    return () => clearTimeout(t);
  }, [value, shown]);

  const face = "absolute inset-0 grid place-items-center rounded-xl border border-sky/40 bg-gradient-to-br from-blue-2 via-blue to-[#1638a8] font-display text-4xl text-white shadow-[inset_0_0_24px_rgba(255,255,255,0.18)] [backface-visibility:hidden] sm:text-6xl";
  return (
    <div className="flex flex-col items-center gap-2 sm:gap-3">
      <div className="size-[4.25rem] [perspective:600px] sm:size-28">
        <div className="relative size-full motion-safe:animate-cube [transform-style:preserve-3d]">
          <div
            className={cn("relative size-full [transform-style:preserve-3d]", turning && "transition-transform duration-[600ms] ease-[cubic-bezier(0.6,0,0.2,1.3)]")}
            style={{ transform: `translateZ(calc(var(--d) * -1)) rotateX(${turning ? 90 : 0}deg)`, ["--d" as string]: "clamp(2.125rem, 7vw, 3.5rem)" }}
          >
            <div className={face} style={{ transform: "translateZ(var(--d))" }}>{shown}</div>
            <div className={face} style={{ transform: "rotateX(-90deg) translateZ(var(--d))" }}>{next}</div>
            <div className={cn(face, "brightness-75")} style={{ transform: "rotateX(90deg) translateZ(var(--d))" }} />
          </div>
        </div>
      </div>
      <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-mute sm:text-xs">{label}</span>
    </div>
  );
}

/** Live countdown bar under the hero. Uses the server clock so every visitor sees the same time. */
export function Countdown() {
  const [cd, setCd] = useState<CD | null>(null);
  const offset = useRef(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const load = () => api.countdown().then((c) => { offset.current = c.now_ms - Date.now(); setCd(c); }).catch(() => {});
    load();
    const poll = setInterval(load, 60_000);
    const tick = setInterval(() => setNow(Date.now() + offset.current), 1000);
    setNow(Date.now());
    return () => { clearInterval(poll); clearInterval(tick); };
  }, []);

  if (!cd?.enabled || !cd.target_ms) return null;
  const left = Math.max(0, cd.target_ms - now);
  const on = left <= 0;
  const s = Math.floor(left / 1000);
  const parts = [
    { v: Math.floor(s / 86400), l: "Days" },
    { v: Math.floor((s % 86400) / 3600), l: "Hours" },
    { v: Math.floor((s % 3600) / 60), l: "Mins" },
    { v: s % 60, l: "Secs" },
  ];
  const total = cd.start_ms ? cd.target_ms - cd.start_ms : 0;
  const pct = total > 0 ? Math.min(100, Math.max(0, ((now - cd.start_ms!) / total) * 100)) : 0;

  return (
    <section aria-label="Countdown" className="relative z-10 mx-auto -mt-16 max-w-5xl px-4 sm:-mt-24 sm:px-6">
      <div className="overflow-hidden rounded-3xl border border-sky/20 bg-ink-2/85 p-5 shadow-[0_30px_80px_-30px_rgba(47,107,255,0.6)] backdrop-blur-xl sm:p-8">
        <div className="flex flex-col items-center gap-6 lg:flex-row lg:justify-between">
          <div className="text-center lg:text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sky">Countdown</p>
            <p className="mt-1 font-display text-3xl uppercase tracking-wide text-white sm:text-4xl">{on ? "It's on!" : cd.label}</p>
          </div>
          {on ? (
            <p className="animate-pop bg-gradient-to-r from-volt to-sky bg-clip-text font-display text-6xl uppercase text-transparent sm:text-8xl">It&apos;s on!</p>
          ) : (
            <div className="flex items-start gap-3 sm:gap-5">
              {parts.map((p) => <Cube key={p.l} value={String(p.v).padStart(2, "0")} label={p.l} />)}
            </div>
          )}
        </div>
        <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-white/5">
          <div className="relative h-full rounded-full bg-gradient-to-r from-blue via-sky to-volt transition-[width] duration-1000" style={{ width: `${on ? 100 : pct}%` }}>
            <span className="absolute -right-1 top-1/2 size-3 -translate-y-1/2 rounded-full bg-white shadow-[0_0_14px_4px_rgba(90,209,255,0.8)]" />
          </div>
        </div>
      </div>
    </section>
  );
}
