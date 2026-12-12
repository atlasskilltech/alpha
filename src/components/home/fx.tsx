"use client";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*";

/** Heading text that scrambles into place when it scrolls into view. */
export function Scramble({ text, className }: { text: string; className?: string }) {
  const [out, setOut] = useState(text);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current!;
    let raf = 0, done = false;
    const run = () => {
      const start = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - start) / 900);
        const n = Math.floor(p * text.length);
        setOut(text.split("").map((ch, i) => (i < n || ch === " " ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join(""));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !done) { done = true; run(); } }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [text]);
  return <span ref={ref} className={className} aria-label={text}>{out}</span>;
}

/** Fades children up when they enter the viewport. */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setShown(true), { threshold: 0.12 });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ animationDelay: `${delay}ms` }} className={cn(shown ? "animate-fade-up" : "opacity-0", className)}>
      {children}
    </div>
  );
}

/** Card with a light spotlight that follows the cursor. */
export function Spotlight({ className, children, ...p }: ComponentProps<"div">) {
  return (
    <div
      {...p}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--x", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--y", `${e.clientY - r.top}px`);
        p.onPointerMove?.(e);
      }}
      className={cn(
        "group/spot relative overflow-hidden rounded-2xl border border-line bg-panel/70",
        "before:pointer-events-none before:absolute before:inset-0 before:opacity-0 before:transition-opacity before:duration-300 hover:before:opacity-100",
        "before:bg-[radial-gradient(420px_circle_at_var(--x,50%)_var(--y,50%),rgba(90,209,255,0.16),transparent_45%)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Paragraphs({ items, className }: { items?: { id: number; body: string }[]; className?: string }) {
  if (!items?.length) return null;
  return (
    <div className={cn("space-y-3", className)}>
      {items.map((p) => (
        <p key={p.id} className="whitespace-pre-line">{p.body}</p>
      ))}
    </div>
  );
}

/** True when a file in /public exists (used for optional media such as the hero video). */
export async function mediaExists(url: string) {
  try {
    const r = await fetch(url, { method: "HEAD" });
    return r.ok;
  } catch {
    return false;
  }
}
