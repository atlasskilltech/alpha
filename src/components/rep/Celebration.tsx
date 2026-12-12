"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QrImage } from "@/components/ticket/QrImage";
import { sharePass } from "@/components/ticket/passActions";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { isMuted, playCelebration, setMuted } from "@/lib/sound";
import { cn } from "@/lib/utils";

export interface CelebrationPass {
  token: string;
  ref: string;
  event: string;
  name: string;
  college: string;
  team_name?: string;
}

/** Full-screen registration celebration, then the digital entry pass. */
export function Celebration({ pass, onClose }: { pass: CelebrationPass; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<"burst" | "pass">("burst");
  const [typed, setTyped] = useState("");
  const [muted, setM] = useState(() => isMuted());
  const [reduce] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const toast = useToast();
  const display = pass.team_name || pass.name;

  useEffect(() => {
    const r = reduce;
    playCelebration();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const toPass = setTimeout(() => setStage("pass"), r ? 900 : 3300);
    let i = 0;
    const typer = setInterval(() => {
      i++;
      setTyped(display.slice(0, i));
      if (i >= display.length) clearInterval(typer);
    }, r ? 1 : 55);
    return () => {
      clearTimeout(toPass);
      clearInterval(typer);
      document.body.style.overflow = prev;
    };
  }, [display, reduce]);

  // Particle burst on one canvas.
  useEffect(() => {
    if (reduce) return;
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const dpr = Math.min(devicePixelRatio, 2);
    c.width = innerWidth * dpr;
    c.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cx = innerWidth / 2, cy = innerHeight / 2;
    const n = innerWidth < 640 ? 90 : 170;
    const colors = ["#5ad1ff", "#2f6bff", "#ffffff", "#22e57a", "#ffc93c"];
    const ps = Array.from({ length: n }, () => {
      const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 11;
      return { x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, size: 1.5 + Math.random() * 3, c: colors[(Math.random() * colors.length) | 0] };
    });
    let raf = 0;
    const start = performance.now() + 450;
    const loop = (t: number) => {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      if (t > start) {
        for (const p of ps) {
          if (p.life <= 0) continue;
          p.x += p.vx; p.y += p.vy; p.vx *= 0.965; p.vy = p.vy * 0.965 + 0.12; p.life -= 0.012;
          ctx.globalAlpha = Math.max(p.life, 0);
          ctx.fillStyle = p.c;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (ps.some((p) => p.life > 0)) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [reduce]);

  const toggleMute = () => { setMuted(!muted); setM(!muted); };

  const share = async () => {
    const r = await sharePass({ qr_text: "ALPHA:" + pass.token, event: pass.event, ref: pass.ref, name: pass.name, college: pass.college, team_name: pass.team_name });
    if (r === "downloaded") toast("Pass image downloaded.", "success");
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[160] overflow-y-auto bg-ink/95 backdrop-blur-md print:hidden" role="dialog" aria-modal="true" aria-label="Registration complete">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
        <div className="absolute left-1/2 top-1/2 size-[40rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue/30 motion-safe:animate-glow" />
        {!reduce && (
          <>
            {[18, 34, 52, 68, 82].map((top, i) => (
              <span key={top} className="absolute left-0 h-0.5 w-[60vw] animate-streak bg-gradient-to-r from-transparent via-sky to-transparent" style={{ top: `${top}%`, animationDelay: `${i * 70}ms` }} />
            ))}
            <span className="absolute left-1/2 top-1/2 size-24 animate-shock rounded-full border-4 border-sky [animation-delay:450ms]" />
            <span className="absolute left-1/2 top-1/2 size-24 animate-shock rounded-full border-2 border-white/70 [animation-delay:600ms]" />
            {Array.from({ length: 22 }, (_, i) => (
              <span
                key={i}
                className="absolute bottom-0 size-1.5 animate-ember rounded-full bg-amber shadow-[0_0_10px_2px_rgba(255,201,60,0.8)]"
                style={{ left: `${(i * 37) % 100}%`, animationDelay: `${0.6 + ((i * 0.23) % 2.4)}s`, animationDuration: `${3 + (i % 4) * 0.6}s` }}
              />
            ))}
          </>
        )}
        <canvas ref={canvas} className="absolute inset-0 size-full" />
      </div>

      <button
        onClick={toggleMute}
        aria-label={muted ? "Turn sound on" : "Mute sound"}
        className="fixed right-4 top-4 z-10 grid size-11 place-items-center rounded-full border border-white/15 bg-white/10 text-lg text-white hover:bg-white/20 sm:right-6 sm:top-6"
      >
        {muted ? "🔇" : "🔊"}
      </button>

      <div className="relative flex min-h-full flex-col items-center justify-center px-4 py-16 text-center">
        {stage === "burst" ? (
          <div className={cn("flex flex-col items-center", reduce && "animate-fade-in")}>
            <div className="grid size-24 animate-pop place-items-center rounded-full bg-gradient-to-br from-volt to-sky shadow-[0_0_60px_10px_rgba(34,229,122,0.45)] [animation-delay:500ms] sm:size-32">
              <svg viewBox="0 0 24 24" className="size-12 text-ink sm:size-16" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </div>
            <h2 className="mt-8 animate-rise bg-gradient-to-b from-white via-white to-sky bg-clip-text font-display text-[17vw] uppercase leading-none tracking-wide text-transparent [animation-delay:800ms] sm:text-9xl">
              Registered
            </h2>
            <p className="mt-5 min-h-8 font-mono text-xl text-sky sm:text-2xl">
              {typed}
              <span className="ml-0.5 inline-block w-2 animate-pulse-dot bg-sky">&nbsp;</span>
            </p>
            <p className="mt-2 text-sm uppercase tracking-[0.3em] text-mute">{pass.event}</p>
          </div>
        ) : (
          <div className="w-full max-w-sm animate-fade-up">
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.3em] text-volt">Registration complete</p>
            <div className="relative overflow-hidden rounded-3xl border border-sky/30 bg-gradient-to-b from-panel-2 to-ink-2 p-5 text-left shadow-[0_30px_80px_-20px_rgba(47,107,255,0.7)] sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-metal text-2xl tracking-[0.15em] text-white">ALPHA</span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-sky">Entry pass</span>
              </div>
              <p className="font-display text-3xl uppercase leading-tight text-white">{pass.event}</p>
              <p className="mt-1 truncate text-sm text-white/80">{display}</p>
              <p className="truncate text-xs text-mute">{pass.college}</p>
              <QrImage text={"ALPHA:" + pass.token} className="mx-auto mt-5 w-full max-w-[15rem]" />
              <p className="mt-4 text-center font-mono text-xl font-bold tracking-wider text-sky">{pass.ref}</p>
              <div className="absolute -left-3 top-[54%] size-6 rounded-full bg-ink" />
              <div className="absolute -right-3 top-[54%] size-6 rounded-full bg-ink" />
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Link href={`/ticket/${pass.token}`} className="col-span-2 inline-flex h-12 items-center justify-center rounded-full bg-gradient-to-r from-blue to-blue-2 font-semibold text-white shadow-[0_8px_30px_-6px_rgba(47,107,255,0.7)]">
                View ticket
              </Link>
              <Button variant="ghost" onClick={share}>Share my pass</Button>
              <Button variant="ghost" onClick={onClose}>Close</Button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
