"use client";
/**
 * /orbit-designs: six design options for the "ALPHA + event names" orbit in the How it works section of the home page.
 * A preview page only (not in the menu, not indexed). Names come from /api/events, like the real section.
 * Unlike today's ring, no design ever shows a name mirrored (back-to-front).
 */
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { initCommon } from "../common";
import { useLegacy } from "../useLegacy";
import { SiteFooter, SiteHeader } from "./SiteChrome";
import "./OrbitDesignsPage.css";

const FALLBACK = ["Cue Chaos", "F1 Overdrive", "Battleground Domination", "5v5 Frenzy", "Last Whistle", "Spin and Smash",
  "Beyond the Boundary", "ATLAS Champions League", "Rally Royale", "Dink Dynasty", "1v1 Showdown", "Spike Storm"];
const TAU = Math.PI * 2;

/** Runs fn every frame while the box is on screen (t = seconds since start). */
function useFrame(ref: RefObject<HTMLElement | null>, fn: (t: number, w: number, h: number) => void, deps: unknown[]) {
  useEffect(() => {
    const box = ref.current; if (!box) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, on = true, t = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (on) { t += reduce ? 0 : dt; fn(t, box.clientWidth, box.clientHeight); }
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; });
    io.observe(box);
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

const Core = ({ cls = "" }: { cls?: string }) => <div className={`ox-core ${cls}`}><span>ALPHA</span></div>;

/* ---------------- 1. Readable 3D ring ---------------- */
function Ring({ names }: { names: string[] }) {
  const box = useRef<HTMLDivElement>(null), items = useRef<(HTMLSpanElement | null)[]>([]), hover = useRef(false);
  const a = useRef(0);
  useFrame(box, (_t, w, h) => {
    a.current += hover.current ? 0 : .0035;
    const R = Math.min(w * (w < 700 ? .3 : .44), 470), n = names.length;
    items.current.forEach((el, i) => {
      if (!el) return;
      const th = a.current + i * TAU / n, z = Math.cos(th), k = (z + 1) / 2;
      const x = Math.sin(th) * R, y = -z * Math.max(R * .2, h * .2) + h * .04;
      el.style.transform = `translate(-50%,-50%) translate3d(${x}px, ${y}px, 0) scale(${.62 + .38 * k})`;
      el.style.opacity = String(.25 + .75 * k);
      el.style.zIndex = z > 0 ? "3" : "1";
      el.style.filter = `blur(${(1 - k) * 1.4}px)`;
    });
  }, [names]);
  return (
    <div ref={box} className="ox1" onMouseEnter={() => (hover.current = true)} onMouseLeave={() => (hover.current = false)}>
      <div className="ox1-floor" />
      <Core />
      {names.map((n, i) => <span key={n} ref={(e) => { items.current[i] = e; }} className="ox-tag">{n}</span>)}
    </div>
  );
}

/* ---------------- 2. Atom orbits ---------------- */
function Atom({ names }: { names: string[] }) {
  const box = useRef<HTMLDivElement>(null), items = useRef<(HTMLSpanElement | null)[]>([]);
  const TILT = [0, 25, -25];
  const [dims, setDims] = useState({ rx: 380, ry: 95 });
  useFrame(box, (t, w) => {
    const rx = Math.min(w * .4, 380), ry = rx * .25;
    if (Math.abs(rx - dims.rx) > 4) setDims({ rx, ry });
    const per = [0, 0, 0], cnt = [0, 0, 0];
    names.forEach((_, i) => cnt[i % 3]++);
    items.current.forEach((el, i) => {
      if (!el) return;
      const o = i % 3, j = per[o]++, sp = [.22, -.17, .14][o];
      const th = t * sp + j * TAU / cnt[o] + o;
      const ex = Math.cos(th) * rx, ey = Math.sin(th) * ry, r = TILT[o] * Math.PI / 180;
      const x = ex * Math.cos(r) - ey * Math.sin(r), y = ex * Math.sin(r) + ey * Math.cos(r);
      const z = Math.sin(th), k = (z + 1) / 2;
      el.style.transform = `translate(-50%,-50%) translate3d(${x}px, ${y}px, 0) scale(${.7 + .3 * k})`;
      el.style.opacity = String(.35 + .65 * k);
      el.style.zIndex = z > 0 ? "3" : "1";
    });
  }, [names, dims.rx]);
  return (
    <div ref={box} className="ox2">
      <svg className="ox2-orbits" viewBox="-500 -500 1000 1000" aria-hidden="true">
        {TILT.map((d, i) => <ellipse key={d} cx="0" cy="0" rx={dims.rx} ry={dims.ry} transform={`rotate(${d})`} className={`o${i}`} />)}
      </svg>
      <Core cls="ox2-core" />
      {names.map((n, i) => <span key={n} ref={(e) => { items.current[i] = e; }} className={`ox-tag ox2-t${i % 3}`}>{n}</span>)}
    </div>
  );
}

/* ---------------- 3. Word globe ---------------- */
function Globe({ names }: { names: string[] }) {
  const box = useRef<HTMLDivElement>(null), items = useRef<(HTMLSpanElement | null)[]>([]);
  const rot = useRef({ x: -.25, y: 0, vx: 0, vy: .004 }), mouse = useRef<{ x: number; y: number } | null>(null);
  useFrame(box, (_t, w, h) => {
    const r = rot.current, R = Math.min(w, h) * .4, n = names.length;
    if (mouse.current) { r.vy += (mouse.current.x * .012 - r.vy) * .05; r.vx += (-mouse.current.y * .008 - r.vx) * .05; }
    else { r.vy += (.004 - r.vy) * .02; r.vx += (0 - r.vx) * .05; }
    r.y += r.vy; r.x = Math.max(-.9, Math.min(.9, r.x + r.vx));
    const cx = Math.cos(r.x), sx = Math.sin(r.x), cy = Math.cos(r.y), sy = Math.sin(r.y);
    items.current.forEach((el, i) => {
      if (!el) return;
      const p = Math.acos(1 - 2 * (i + .5) / n), q = Math.PI * (1 + Math.sqrt(5)) * i;
      let x = Math.sin(p) * Math.cos(q), y = Math.cos(p), z = Math.sin(p) * Math.sin(q);
      [x, z] = [x * cy - z * sy, x * sy + z * cy];
      [y, z] = [y * cx - z * sx, y * sx + z * cx];
      const k = (z + 1) / 2;
      el.style.transform = `translate(-50%,-50%) translate3d(${x * R * 1.35}px, ${y * R}px, 0) scale(${.55 + .5 * k})`;
      el.style.opacity = String(.15 + .85 * k);
      el.style.zIndex = String(Math.round(k * 10));
    });
  }, [names]);
  return (
    <div ref={box} className="ox3"
      onMouseMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); mouse.current = { x: (e.clientX - b.left) / b.width - .5, y: (e.clientY - b.top) / b.height - .5 }; }}
      onMouseLeave={() => (mouse.current = null)}>
      <div className="ox3-sphere" />
      <Core cls="ox3-core" />
      {names.map((n, i) => <span key={n} ref={(e) => { items.current[i] = e; }} className="ox-tag ox3-tag">{n}</span>)}
    </div>
  );
}

/* ---------------- 4. Radar sweep ---------------- */
function Radar({ names }: { names: string[] }) {
  const box = useRef<HTMLDivElement>(null), beam = useRef<HTMLDivElement>(null), items = useRef<(HTMLSpanElement | null)[]>([]);
  useFrame(box, (t, w, h) => {
    const sweep = (t * 1.1) % TAU, R = Math.min(w * .46, h * .46 * 1.9, 460), n = names.length;
    if (beam.current) beam.current.style.transform = `translate(-50%,-50%) scaleY(.5) rotate(${sweep}rad)`;
    items.current.forEach((el, i) => {
      if (!el) return;
      const ang = i * TAU / n + (i % 2) * .25, rad = R * (.55 + (i % 3) * .18);
      const x = Math.cos(ang - Math.PI / 2) * rad, y = Math.sin(ang - Math.PI / 2) * rad * .5;
      const d = ((sweep - ang) % TAU + TAU) % TAU, glow = d < 1.6 ? 1 - d / 1.6 : 0;
      el.style.transform = `translate(-50%,-50%) translate3d(${x}px, ${y}px, 0) scale(${.9 + glow * .15})`;
      el.style.opacity = String(.28 + .72 * glow);
      el.style.setProperty("--g", glow.toFixed(3));
    });
  }, [names]);
  return (
    <div ref={box} className="ox4">
      <div className="ox4-disc">
        <i /><i /><i /><i />
        <div ref={beam} className="ox4-beam" />
      </div>
      <Core cls="ox4-core" />
      {names.map((n, i) => <span key={n} ref={(e) => { items.current[i] = e; }} className="ox-tag ox4-tag"><b />{n}</span>)}
    </div>
  );
}

/* ---------------- 5. Halo text rings ---------------- */
function Halo({ names }: { names: string[] }) {
  const half = Math.ceil(names.length / 2);
  const outer = names.slice(0, half).join("  ✦  ") + "  ✦  ", inner = names.slice(half).join("  ✦  ") + "  ✦  ";
  const R1 = 230, R2 = 168;
  const circ = (r: number) => `M 0,${-r} a ${r},${r} 0 1,1 0,${2 * r} a ${r},${r} 0 1,1 0,${-2 * r}`;
  return (
    <div className="ox5">
      <div className="ox5-tilt">
        <svg viewBox="-260 -260 520 520" aria-hidden="true">
          <defs>
            <path id="ox5-p1" d={circ(R1)} /><path id="ox5-p2" d={circ(R2)} />
            <linearGradient id="ox5-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#38e1ff" /><stop offset="1" stopColor="#2f7bff" /></linearGradient>
          </defs>
          <circle r={R1 + 22} className="ox5-line" /><circle r={(R1 + R2) / 2 + 4} className="ox5-line dim" /><circle r={R2 - 22} className="ox5-line" />
          <g className="ox5-spin a"><text className="ox5-txt"><textPath href="#ox5-p1" textLength={TAU * R1 - 2} lengthAdjust="spacing">{outer}</textPath></text></g>
          <g className="ox5-spin b"><text className="ox5-txt sm"><textPath href="#ox5-p2" textLength={TAU * R2 - 2} lengthAdjust="spacing">{inner}</textPath></text></g>
          <g className="ox5-spin c"><circle r={R1 + 22} className="ox5-dash" /></g>
        </svg>
      </div>
      <Core cls="ox5-core" />
    </div>
  );
}

/* ---------------- 6. Constellation ---------------- */
function Constellation({ names }: { names: string[] }) {
  const box = useRef<HTMLDivElement>(null), items = useRef<(HTMLSpanElement | null)[]>([]);
  const lines = useRef<(SVGLineElement | null)[]>([]), links = useRef<(SVGLineElement | null)[]>([]), pulses = useRef<(SVGCircleElement | null)[]>([]);
  const [hot, setHot] = useState(-1);
  const [size, setSize] = useState({ w: 1000, h: 440 });
  useFrame(box, (t, w, h) => {
    if (Math.abs(w - size.w) > 4 || Math.abs(h - size.h) > 4) setSize({ w, h });
    const n = names.length, pts: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const ang = i * TAU / n - Math.PI / 2, jitter = .78 + ((i * 37) % 10) / 40;
      const x = w / 2 + Math.cos(ang) * w * (w < 700 ? .3 : .4) * jitter + Math.sin(t * .6 + i) * 8;
      const y = h / 2 + Math.sin(ang) * h * .38 * jitter + Math.cos(t * .5 + i * 1.7) * 8;
      pts.push([x, y]);
      const el = items.current[i];
      if (el) el.style.transform = `translate(-50%,-50%) translate3d(${x}px, ${y}px, 0)`;
      const l = lines.current[i];
      if (l) { l.setAttribute("x1", String(w / 2)); l.setAttribute("y1", String(h / 2)); l.setAttribute("x2", String(x)); l.setAttribute("y2", String(y)); }
      const p = pulses.current[i];
      if (p) { const f = ((t * .35 + i / n) % 1); p.setAttribute("cx", String(x + (w / 2 - x) * f)); p.setAttribute("cy", String(y + (h / 2 - y) * f)); p.setAttribute("opacity", String(Math.sin(f * Math.PI))); }
    }
    for (let i = 0; i < n; i++) {
      const l = links.current[i], [a, b] = [pts[i], pts[(i + 1) % n]];
      if (l) { l.setAttribute("x1", String(a[0])); l.setAttribute("y1", String(a[1])); l.setAttribute("x2", String(b[0])); l.setAttribute("y2", String(b[1])); }
    }
  }, [names, size.w, size.h]);
  return (
    <div ref={box} className="ox6">
      <svg className="ox6-svg" viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="none" aria-hidden="true">
        {names.map((n, i) => <line key={`k${n}`} ref={(e) => { links.current[i] = e; }} className="ox6-link" />)}
        {names.map((n, i) => <line key={`l${n}`} ref={(e) => { lines.current[i] = e; }} className={`ox6-line${hot === i ? " on" : ""}`} />)}
        {names.map((n, i) => <circle key={`p${n}`} ref={(e) => { pulses.current[i] = e; }} r={hot === i ? 4 : 2.5} className="ox6-pulse" />)}
      </svg>
      <Core cls="ox6-core" />
      {names.map((n, i) => (
        <span key={n} ref={(e) => { items.current[i] = e; }} className={`ox-tag ox6-tag${hot === i ? " on" : ""}`}
          onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(-1)}><b />{n}</span>
      ))}
    </div>
  );
}

const DESIGNS = [
  { id: "ring", name: "Readable 3D Ring", note: "Today's ring, done right: names always face you (never mirrored), shrink and fade at the back, and the ring stops when you point at it.", C: Ring },
  { id: "atom", name: "Atom Orbits", note: "ALPHA is the nucleus. Event names travel on three glowing tilted orbits, like electrons, passing in front and behind.", C: Atom },
  { id: "globe", name: "Word Globe", note: "Names sit on a turning 3D globe around ALPHA. Move the mouse over it to spin the globe your way.", C: Globe },
  { id: "radar", name: "Radar Sweep", note: "A stadium radar: the beam sweeps round and each event lights up as it is found, then fades.", C: Radar },
  { id: "halo", name: "Halo Text Rings", note: "All event names written around two rings that turn in opposite directions, tilted like a stadium seen from the stands.", C: Halo },
  { id: "stars", name: "Constellation", note: "Each event is a star linked to ALPHA; light pulses travel in along the lines. Point at a name to light up its line.", C: Constellation },
];

export default function OrbitDesignsPage() {
  useLegacy((scope) => { initCommon(scope); });
  const [names, setNames] = useState<string[] | null>(null);
  useEffect(() => {
    fetch("/api/events").then((r) => r.json())
      .then((d) => { const l = Array.isArray(d) ? d.filter((e) => e.slug !== "cl-meet").map((e) => String(e.name)) : []; setNames(l.length ? l : FALLBACK); })
      .catch(() => setNames(FALLBACK));
  }, []);
  return (
    <>
      <SiteHeader page="other" />
      <main className="page ox-page"><div className="wrap">
        <div className="page-head">
          <span className="eyebrow">Design options</span>
          <h1>ALPHA orbit · 6 designs</h1>
          <p className="lead">Six new looks for the ring of event names around ALPHA on the home page (above &ldquo;How it works&rdquo;).
            Every design uses the live event names. Pick one and it replaces the current ring.</p>
        </div>
        <nav className="ox-jump">{DESIGNS.map((d, i) => <a key={d.id} href={`#${d.id}`}><b>0{i + 1}</b> {d.name}</a>)}</nav>
        {DESIGNS.map(({ id, name, note, C }, i) => (
          <section key={id} id={id} className="ox-sec">
            <div className="ox-sec-head">
              <span className="ox-no">0{i + 1}</span>
              <div><h2>{name}</h2><p className="muted">{note}</p></div>
            </div>
            <div className="ox-stage" style={{ "--n": names?.length || 12 } as CSSProperties}>
              {names ? <C names={names} /> : <div className="ox-loading">Loading events…</div>}
            </div>
          </section>
        ))}
      </div></main>
      <SiteFooter />
    </>
  );
}
