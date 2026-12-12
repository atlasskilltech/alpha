"use client";
import { useEffect, useRef, useState } from "react";
import { api, mediaUrl } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * First screen: a glowing ball flies in and bursts into ALPHA (metal, near full width), the curved
 * "RULE THE GAME" subtitle, and ENTER THE ARENA. Background music starts as soon as the browser allows
 * (first click/tap/scroll/key if autoplay is blocked) and stops at once on Enter.
 */
export function Intro({ onEnter }: { onEnter: () => void }) {
  const [phase, setPhase] = useState<"ball" | "burst" | "ready" | "leaving">("ball");
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase("burst"), 1200);
    const t2 = setTimeout(() => setPhase("ready"), 1700);
    document.body.style.overflow = "hidden";
    return () => { clearTimeout(t1); clearTimeout(t2); document.body.style.overflow = ""; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const kick = () => audio.current?.play().catch(() => {});
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    api.musicCurrent().then(({ url }) => {
      if (cancelled || !url) return;
      const a = new Audio(mediaUrl(url));
      a.loop = true;
      a.volume = 0.7;
      audio.current = a;
      a.play().catch(() => events.forEach((e) => window.addEventListener(e, kick, { once: true, passive: true })));
    }).catch(() => {});
    return () => {
      cancelled = true;
      events.forEach((e) => window.removeEventListener(e, kick));
      audio.current?.pause();
    };
  }, []);

  const enter = () => {
    audio.current?.pause();
    if (audio.current) audio.current.currentTime = 0;
    setPhase("leaving");
    setTimeout(onEnter, 650);
  };

  return (
    <div
      className={cn(
        "fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-ink px-3 transition-[opacity,transform] duration-700",
        phase === "leaving" && "pointer-events-none scale-110 opacity-0",
      )}
    >
      {/* backdrop */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute left-1/2 top-1/2 size-[70vmin] -translate-x-1/2 -translate-y-1/2 animate-glow rounded-full bg-blue/40" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(circle_at_center,black_20%,transparent_70%)]" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-blue/20 to-transparent" />
      </div>

      {/* flying ball */}
      {phase === "ball" && (
        <div className="absolute left-1/2 top-1/2 -ml-8 -mt-8 size-16 animate-flyball rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff,#5ad1ff_35%,#2f6bff_70%,#0a1a4a)] shadow-[0_0_60px_20px_rgba(90,209,255,0.6)]" />
      )}
      {phase === "burst" && (
        <div className="absolute left-1/2 top-1/2 -ml-8 -mt-8 size-16 animate-burst rounded-full border-4 border-sky shadow-[0_0_80px_30px_rgba(90,209,255,0.7)]" />
      )}

      <div className={cn("relative flex w-full flex-col items-center transition-all duration-700", phase === "ball" ? "scale-50 opacity-0 blur-xl" : "scale-100 opacity-100 blur-0")}>
        <h1
          className="w-full select-none bg-[linear-gradient(100deg,#6f7f9f_0%,#ffffff_18%,#9fb4d9_32%,#ffffff_46%,#4b5a7a_60%,#e8f0ff_78%,#6f7f9f_100%)] bg-[length:200%_100%] bg-clip-text text-center font-metal text-[24vw] leading-[0.85] tracking-[0.02em] text-transparent drop-shadow-[0_0_40px_rgba(47,107,255,0.55)] motion-safe:animate-chrome sm:text-[22vw]"
        >
          ALPHA
        </h1>
        {/* curved subtitle */}
        <svg viewBox="0 0 600 120" className="-mt-[2vw] w-[min(78vw,640px)]" aria-label="Rule the game">
          <defs>
            <path id="curve" d="M 40 20 Q 300 120 560 20" />
          </defs>
          <text className="fill-sky font-display text-[34px] tracking-[0.45em]">
            <textPath href="#curve" startOffset="50%" textAnchor="middle">RULE THE GAME</textPath>
          </text>
        </svg>
      </div>

      <button
        onClick={enter}
        disabled={phase === "ball"}
        className={cn(
          "group/enter absolute bottom-[10vh] overflow-hidden rounded-full border border-sky/60 bg-blue/20 px-8 py-4 font-display text-xl uppercase tracking-[0.3em] text-white shadow-[0_0_50px_-8px_rgba(47,107,255,0.9)] backdrop-blur transition hover:bg-blue sm:px-12 sm:text-2xl",
          phase === "ready" || phase === "leaving" ? "animate-fade-up" : "opacity-0",
        )}
      >
        <span className="absolute inset-y-0 left-0 w-1/3 -translate-x-[120%] bg-gradient-to-r from-transparent via-white/50 to-transparent motion-safe:animate-shine" />
        <span className="relative">Enter the Arena</span>
      </button>
    </div>
  );
}
