"use client";
/**
 * /cursor-designs: six design options for the site's custom mouse cursor (laptops / desktops).
 * A preview page only (not in the menu, not indexed). Each design runs only inside its own box:
 * move the mouse in, hover the sample button and card, and click.
 */
import { useEffect, useRef } from "react";
import { initCommon } from "../common";
import { useLegacy } from "../useLegacy";
import { SiteFooter, SiteHeader } from "./SiteChrome";
import "./CursorDesignsPage.css";

/** What every design gets each frame: the pointer inside the box, and the hovered button/link/card if any. */
interface P { x: number; y: number; inside: boolean; hot: HTMLElement | null; w: number; h: number }
type Design = (layer: HTMLElement, p: P, on: { click: (fn: (x: number, y: number) => void) => void }) => (dt: number) => void;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const el = (parent: HTMLElement, cls: string, html = "") => {
  const d = document.createElement("div"); d.className = cls; d.innerHTML = html; parent.append(d); return d;
};
function canvas(layer: HTMLElement) {
  const c = document.createElement("canvas"); c.className = "cux-canvas"; layer.append(c);
  const g = c.getContext("2d")!;
  const DPR = Math.min(devicePixelRatio || 1, 2);
  const fit = () => { c.width = layer.clientWidth * DPR; c.height = layer.clientHeight * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0); };
  fit();
  return { g, fit };
}

/* 1. Neon comet: a bright head with a glowing tail that follows the path of the mouse. */
const comet: Design = (layer, p) => {
  const { g, fit } = canvas(layer);
  const pts: { x: number; y: number; life: number }[] = [];
  let lw = 0;
  return () => {
    if (layer.clientWidth !== lw) { lw = layer.clientWidth; fit(); }
    g.clearRect(0, 0, p.w, p.h);
    if (p.inside) pts.push({ x: p.x, y: p.y, life: 1 });
    for (const q of pts) q.life -= 0.045;
    while (pts.length && pts[0].life <= 0) pts.shift();
    g.lineCap = "round"; g.lineJoin = "round";
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], t = b.life;
      g.strokeStyle = `rgba(${Math.round(lerp(47, 56, t))},${Math.round(lerp(123, 225, t))},255,${t * .9})`;
      g.lineWidth = 1 + t * 9; g.shadowColor = "#38e1ff"; g.shadowBlur = 16 * t;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    }
    if (p.inside) {
      const r = p.hot ? 11 : 6;
      g.shadowBlur = 24; g.shadowColor = "#38e1ff"; g.fillStyle = "#fff";
      g.beginPath(); g.arc(p.x, p.y, r, 0, 6.283); g.fill();
      if (p.hot) { g.lineWidth = 2; g.strokeStyle = "rgba(56,225,255,.8)"; g.beginPath(); g.arc(p.x, p.y, r + 8, 0, 6.283); g.stroke(); }
    }
    g.shadowBlur = 0;
  };
};

/* 2. Target lock: a gaming crosshair; on a button or card the brackets jump out and lock onto it. */
const target: Design = (layer, p) => {
  const box = el(layer, "cu2", '<i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i>');
  const dot = el(layer, "cu2-dot");
  const tag = el(box, "cu2-tag", "LOCKED");
  let x = p.x, y = p.y, w = 36, h = 36;
  return () => {
    let tx = p.x, ty = p.y, tw = 36, th = 36;
    if (p.hot) {
      const r = p.hot.getBoundingClientRect(), z = layer.getBoundingClientRect();
      tw = r.width + 16; th = r.height + 16; tx = r.left - z.left + r.width / 2; ty = r.top - z.top + r.height / 2;
    }
    const k = p.hot ? .25 : .35;
    x = lerp(x, tx, k); y = lerp(y, ty, k); w = lerp(w, tw, .22); h = lerp(h, th, .22);
    box.style.transform = `translate3d(${x - w / 2}px, ${y - h / 2}px, 0)`;
    box.style.width = `${w}px`; box.style.height = `${h}px`;
    box.classList.toggle("on", !!p.hot);
    tag.style.opacity = p.hot ? "1" : "0";
    dot.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
    box.style.opacity = dot.style.opacity = p.inside ? "1" : "0";
  };
};

/* 3. Ink blob: a soft circle that inverts what is under it and grows with a word on buttons and cards. */
const blob: Design = (layer, p) => {
  const b = el(layer, "cu3", "<span>Click</span>");
  const dot = el(layer, "cu3-dot");
  let x = p.x, y = p.y, s = 1;
  return () => {
    x = lerp(x, p.x, .16); y = lerp(y, p.y, .16); s = lerp(s, p.hot ? 3.6 : 1, .14);
    b.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`;
    b.classList.toggle("on", !!p.hot);
    const span = b.firstElementChild as HTMLElement;
    const word = p.hot?.dataset.word || "Click";
    if (span.textContent !== word) span.textContent = word;
    dot.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
    b.style.opacity = p.inside ? "1" : "0"; dot.style.opacity = p.inside && !p.hot ? "1" : "0";
  };
};

/* 4. Match ball: a football that rolls as the mouse moves, squashes with speed and bounces on click. */
const ball: Design = (layer, p, on) => {
  const wrap = el(layer, "cu4", `<div class="cu4-ball"><svg viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="#f4f8ff" stroke="#0b1530" stroke-width="1.5"/>
    <path d="M20 12l7 5-2.6 8h-8.8L13 17z" fill="#0b1530"/>
    <path d="M20 12V3M27 17l8-3M24.4 25l5 7M15.6 25l-5 7M13 17l-8-3" stroke="#0b1530" stroke-width="1.5" fill="none"/>
    <circle cx="20" cy="20" r="18" fill="url(#cu4g)"/>
    <defs><radialGradient id="cu4g" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#2f7bff" stop-opacity=".35"/></radialGradient></defs>
  </svg></div>`);
  const ballEl = wrap.firstElementChild as HTMLElement;
  let x = p.x, y = p.y, spin = 0, bounce = 0;
  on.click((cx, cy) => {
    bounce = 1;
    const r = el(layer, "cu4-ripple"); r.style.left = `${cx}px`; r.style.top = `${cy}px`;
    setTimeout(() => r.remove(), 650);
  });
  return () => {
    const nx = lerp(x, p.x, .3), ny = lerp(y, p.y, .3);
    const vx = nx - x, vy = ny - y, v = Math.min(1, Math.hypot(vx, vy) / 40);
    spin += vx * 6; x = nx; y = ny; bounce = Math.max(0, bounce - .06);
    const ang = Math.atan2(vy, vx) * 57.3;
    const sc = (p.hot ? 1.35 : 1) * (1 + Math.sin(bounce * Math.PI) * .35);
    wrap.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${ang}deg) scale(${(1 + v * .3) * sc}, ${(1 - v * .22) * sc}) rotate(${-ang}deg)`;
    ballEl.style.transform = `rotate(${spin}deg)`;
    wrap.classList.toggle("on", !!p.hot);
    wrap.style.opacity = p.inside ? "1" : "0";
  };
};

/* 5. Spark ring: a dot and a trailing ring (like now), but the ring becomes a spinning colour ring on hover
   and every click bursts into colourful sparks. */
const spark: Design = (layer, p, on) => {
  const { g, fit } = canvas(layer);
  const ring = el(layer, "cu5"), dot = el(layer, "cu5-dot");
  const sparks: { x: number; y: number; dx: number; dy: number; life: number; c: string }[] = [];
  const C = ["#38e1ff", "#2f7bff", "#8b6cff", "#2ee5c4", "#ffffff"];
  let x = p.x, y = p.y, lw = 0, tick = 0;
  const burst = (px: number, py: number, n: number, pow: number) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, d = (30 + Math.random() * 70) * pow;
      sparks.push({ x: px, y: py, dx: Math.cos(a) * d, dy: Math.sin(a) * d, life: 1, c: C[i % C.length] });
    }
  };
  on.click((cx, cy) => burst(cx, cy, 26, 1));
  return () => {
    if (layer.clientWidth !== lw) { lw = layer.clientWidth; fit(); }
    x = lerp(x, p.x, .2); y = lerp(y, p.y, .2);
    ring.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    dot.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
    ring.classList.toggle("on", !!p.hot);
    ring.style.opacity = dot.style.opacity = p.inside ? "1" : "0";
    if (p.inside && ++tick % 5 === 0) burst(p.x, p.y, 1, .25);
    g.clearRect(0, 0, p.w, p.h);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= .03; s.x += s.dx * .03; s.y += s.dy * .03; s.dy += .4;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      g.globalAlpha = s.life; g.fillStyle = s.c; g.shadowColor = s.c; g.shadowBlur = 8;
      g.beginPath(); g.arc(s.x, s.y, 2.6 * s.life + .6, 0, 6.283); g.fill();
    }
    g.globalAlpha = 1; g.shadowBlur = 0;
  };
};

/* 6. Speed arrow: a sharp arrow that leans into the direction of travel and leaves speed lines when fast. */
const arrow: Design = (layer, p) => {
  const { g, fit } = canvas(layer);
  const a = el(layer, "cu6", `<svg viewBox="0 0 28 32" aria-hidden="true"><path d="M2 2l23 12.5-10.5 2.6L9.6 29z" /></svg>`);
  let px = p.x, py = p.y, tilt = 0, lw = 0;
  const lines: { x: number; y: number; dx: number; dy: number; life: number }[] = [];
  return () => {
    if (layer.clientWidth !== lw) { lw = layer.clientWidth; fit(); }
    const vx = p.x - px, vy = p.y - py, sp = Math.hypot(vx, vy);
    tilt = lerp(tilt, Math.max(-28, Math.min(28, vx * 1.4)), .2);
    if (p.inside && sp > 14) for (let i = 0; i < 2; i++) {
      lines.push({ x: p.x - vx * (.6 + Math.random()) + (Math.random() - .5) * 18, y: p.y - vy * (.6 + Math.random()) + (Math.random() - .5) * 18, dx: -vx, dy: -vy, life: 1 });
    }
    px = p.x; py = p.y;
    a.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) rotate(${tilt}deg) scale(${p.hot ? 1.2 : 1})`;
    a.classList.toggle("on", !!p.hot);
    a.style.opacity = p.inside ? "1" : "0";
    g.clearRect(0, 0, p.w, p.h);
    g.lineCap = "round";
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i]; l.life -= .08;
      if (l.life <= 0) { lines.splice(i, 1); continue; }
      const len = Math.min(1, Math.hypot(l.dx, l.dy) / 40);
      g.strokeStyle = `rgba(127,216,255,${l.life * .7})`; g.lineWidth = 2 * l.life;
      g.beginPath(); g.moveTo(l.x, l.y); g.lineTo(l.x + l.dx * len * 1.6, l.y + l.dy * len * 1.6); g.stroke();
    }
  };
};

/** One demo box: tracks the pointer inside it and runs its design every frame. */
function Zone({ design }: { design: Design }) {
  const ref = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const zone = ref.current!, layer = layerRef.current!;
    const p: P = { x: zone.clientWidth / 2, y: zone.clientHeight / 2, inside: false, hot: null, w: zone.clientWidth, h: zone.clientHeight };
    const clicks: ((x: number, y: number) => void)[] = [];
    const frame = design(layer, p, { click: (fn) => clicks.push(fn) });
    const local = (e: PointerEvent) => { const r = zone.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const move = (e: PointerEvent) => {
      [p.x, p.y] = local(e); p.inside = e.pointerType === "mouse" || e.pointerType === "pen";
      p.hot = (e.target as Element).closest<HTMLElement>("a, button, .cux-card");
    };
    const leave = () => { p.inside = false; p.hot = null; };
    const down = (e: PointerEvent) => { const [x, y] = local(e); clicks.forEach((fn) => fn(x, y)); };
    zone.addEventListener("pointermove", move); zone.addEventListener("pointerleave", leave); zone.addEventListener("pointerdown", down);
    let raf = 0, t0 = performance.now();
    const loop = (t: number) => { p.w = zone.clientWidth; p.h = zone.clientHeight; frame(t - t0); t0 = t; raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      zone.removeEventListener("pointermove", move); zone.removeEventListener("pointerleave", leave); zone.removeEventListener("pointerdown", down);
      layer.replaceChildren();
    };
  }, [design]);
  return (
    <div ref={ref} className="cux-zone">
      <div className="cux-demo">
        <span className="cux-hint">Move your mouse here · hover · click</span>
        <div className="cux-row">
          <button type="button" className="btn btn-primary" data-word="Go">Register now</button>
          <a href="#top" className="cux-link" data-word="Open" onClick={(e) => e.preventDefault()}>View rules →</a>
        </div>
        <div className="cux-card" data-word="View"><b>Spin and Smash</b><small>Table Tennis</small></div>
      </div>
      <div ref={layerRef} className="cux-layer" aria-hidden="true" />
    </div>
  );
}

const DESIGNS = [
  { id: "comet", name: "Neon Comet", note: "A bright dot with a glowing blue tail that follows every move. Grows a ring over buttons.", d: comet },
  { id: "target", name: "Target Lock", note: "A gaming crosshair. Over a button or card the brackets jump out and lock onto it with a LOCKED tag.", d: target },
  { id: "blob", name: "Ink Blob", note: "A soft circle that inverts the colours under it. Over a button or card it grows and shows a word (Go, Open, View).", d: blob },
  { id: "ball", name: "Match Ball", note: "A football that rolls as you move, stretches with speed and bounces with a ripple when you click.", d: ball },
  { id: "spark", name: "Spark Ring", note: "Today's dot and ring, upgraded: the ring turns into a spinning colour ring on hover and every click bursts into sparks.", d: spark },
  { id: "arrow", name: "Speed Arrow", note: "A sharp arrow that leans into the direction you move and leaves speed lines when you move fast.", d: arrow },
];

export default function CursorDesignsPage() {
  useLegacy((scope) => { initCommon(scope); });
  return (
    <>
      <SiteHeader page="other" />
      <main className="page cux-page"><div className="wrap">
        <div className="page-head">
          <span className="eyebrow">Design options</span>
          <h1>Mouse cursor · 6 designs</h1>
          <p className="lead">Six looks for the custom cursor on the site. Each box runs its own cursor: move your mouse into
            it, hover the button and the card, and click. Pick one and it replaces the current dot and ring on every page.</p>
          <p className="cux-note">Custom cursors show on laptops and desktops with a mouse. Phones and tablets keep their normal touch.</p>
        </div>
        <nav className="cux-jump">{DESIGNS.map((d, i) => <a key={d.id} href={`#${d.id}`}><b>0{i + 1}</b> {d.name}</a>)}</nav>
        {DESIGNS.map(({ id, name, note, d }, i) => (
          <section key={id} id={id} className="cux-sec">
            <div className="cux-sec-head">
              <span className="cux-no">0{i + 1}</span>
              <div><h2>{name}</h2><p className="muted">{note}</p></div>
            </div>
            <Zone design={d} />
          </section>
        ))}
      </div></main>
      <SiteFooter />
    </>
  );
}
