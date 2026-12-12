"use client";
import { useEffect, useRef } from "react";

/**
 * Custom cursor for laptops: a dot, a trailing ring that grows over links/cards, and click sparks
 * drawn on a single canvas. Phones and reduced-motion users keep the normal cursor.
 */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduce) return;
    document.documentElement.classList.add("[&_*]:cursor-none!", "cursor-none!");
    const d = dot.current!, r = ring.current!, c = canvas.current!;
    const ctx = c.getContext("2d")!;
    d.style.opacity = r.style.opacity = "1";
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, hover = false, raf = 0;
    const sparks: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    const resize = () => { c.width = innerWidth * devicePixelRatio; c.height = innerHeight * devicePixelRatio; ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); };
    resize();
    const move = (e: PointerEvent) => {
      mx = e.clientX; my = e.clientY;
      const t = e.target as HTMLElement | null;
      hover = !!t?.closest("a,button,[role=button],[data-cursor=hover],input,select,textarea,label");
    };
    const down = (e: PointerEvent) => {
      for (let i = 0; i < 14; i++) {
        const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.3, s = 2 + Math.random() * 3;
        sparks.push({ x: e.clientX, y: e.clientY, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1 });
      }
    };
    const leave = () => { d.style.opacity = r.style.opacity = "0"; };
    const enter = () => { d.style.opacity = r.style.opacity = "1"; };
    const loop = () => {
      rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
      d.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
      const sc = hover ? 1.9 : 1;
      r.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%) scale(${sc})`;
      r.style.backgroundColor = hover ? "rgba(90,209,255,0.12)" : "transparent";
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.x += p.vx; p.y += p.vy; p.vx *= 0.92; p.vy *= 0.92; p.life -= 0.035;
        if (p.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.strokeStyle = `rgba(90,209,255,${p.life})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 3, p.y - p.vy * 3); ctx.stroke();
      }
      raf = requestAnimationFrame(loop);
    };
    loop();
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerdown", down);
    addEventListener("resize", resize);
    document.addEventListener("mouseleave", leave);
    document.addEventListener("mouseenter", enter);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", move);
      removeEventListener("pointerdown", down);
      removeEventListener("resize", resize);
      document.removeEventListener("mouseleave", leave);
      document.removeEventListener("mouseenter", enter);
      document.documentElement.classList.remove("[&_*]:cursor-none!", "cursor-none!");
    };
  }, []);

  return (
    <>
      <canvas ref={canvas} className="pointer-events-none fixed inset-0 z-[200] size-full print:hidden" aria-hidden />
      <div ref={ring} className="pointer-events-none fixed left-0 top-0 z-[201] print:hidden size-9 rounded-full border border-sky/70 opacity-0 transition-[background-color,scale] duration-200" aria-hidden />
      <div ref={dot} className="pointer-events-none fixed left-0 top-0 z-[202] print:hidden size-2 rounded-full bg-sky opacity-0 shadow-[0_0_12px_2px_rgba(90,209,255,0.9)]" aria-hidden />
    </>
  );
}
