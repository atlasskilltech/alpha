"use client";
/**
 * /arena-designs: five design options for the home page's "Pick your arena" section (All / Indoor / Outdoor).
 * A preview page only (not in the menu, not indexed): the chosen design is later moved into the home page.
 * Counts and event names come from /api/events, like the real section.
 */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import { initCommon } from "../common";
import { useLegacy } from "../useLegacy";
import { SiteFooter, SiteHeader } from "./SiteChrome";
import { media } from "@/lib/media";
import "./ArenaDesignsPage.css";

type Ev = { slug: string; name: string; group_name: string };
type Key = "__all__" | "Indoor Sports" | "Outdoor Sports";
type Group = { key: Key; label: string; short: string; tag: string; photos: string[]; count: number; names: string[] };

const INDOOR = ["valorant", "table-tennis", "bgmi", "f1-simulator", "fifa", "pool", "vr-arcade"];
const OUTDOOR = ["football", "cricket", "spikeball", "pickleball", "1v1"];
const BASE: Omit<Group, "count" | "names">[] = [
  { key: "__all__", label: "All Events", short: "ALL", tag: "Every arena, one pass", photos: ["valorant", "football", "pool", "cricket", "f1-simulator", "spikeball"] },
  { key: "Indoor Sports", label: "Indoor", short: "IN", tag: "Consoles, sims & tables", photos: INDOOR },
  { key: "Outdoor Sports", label: "Outdoor", short: "OUT", tag: "Turf, courts & nets", photos: OUTDOOR },
];

/** A photo from S3, falling back to the site's own copy. */
function Photo({ name, className, style }: { name: string; className?: string; style?: CSSProperties }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={className} style={style} alt="" loading="lazy" decoding="async" src={media(`events/${name}.webp`)}
      onError={(e) => { const i = e.currentTarget; if (!i.dataset.fb) { i.dataset.fb = "1"; i.src = `/static/media/events/${name}.webp`; } }} />
  );
}

/** A number that counts up once it is on screen. */
function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      io.disconnect();
      if (reduce) { setN(to); return; }
      const t0 = performance.now();
      const step = (t: number) => { const p = Math.min(1, (t - t0) / 1100); setN(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to]);
  return <span ref={ref}>{String(n).padStart(2, "0")}</span>;
}

/** What a design shows once a group is chosen (on the home page this opens the event list). */
function Picked({ g }: { g: Group | null }) {
  if (!g) return <p className="ad-picked muted">Click an arena to try it.</p>;
  return (
    <div className="ad-picked on" key={g.key}>
      <span className="ad-picked-l">Opens <b>{g.label}</b> · {g.count} events</span>
      <div className="ad-chips">{g.names.map((n, i) => <span key={n} style={{ "--i": i } as CSSProperties}>{n}</span>)}</div>
    </div>
  );
}

/* ---------------- 1. Neon accordion ---------------- */
function Accordion({ groups, onPick }: { groups: Group[]; onPick: (g: Group) => void }) {
  const [act, setAct] = useState(1);
  return (
    <div className="ad1">
      {groups.map((g, i) => (
        <button key={g.key} type="button" className={`ad1-panel${i === act ? " on" : ""}`}
          onMouseEnter={() => setAct(i)} onFocus={() => setAct(i)} onClick={() => onPick(g)}>
          <span className="ad1-border" aria-hidden="true" />
          <span className="ad1-media" aria-hidden="true">
            {g.photos.slice(0, 4).map((p, k) => <Photo key={p} name={p} style={{ "--k": k } as CSSProperties} />)}
          </span>
          <span className="ad1-vert">{g.label}</span>
          <span className="ad1-body">
            <span className="ad1-num"><CountUp to={g.count} /><small>events</small></span>
            <span className="ad1-title">{g.label}</span>
            <span className="ad1-tag">{g.tag}</span>
            <span className="ad1-go">Enter arena <i>→</i></span>
          </span>
        </button>
      ))}
    </div>
  );
}

/* ---------------- 2. 3D ring carousel ---------------- */
function Ring({ groups, onPick }: { groups: Group[]; onPick: (g: Group) => void }) {
  const [turn, setTurn] = useState(0);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setTurn((x) => x + 1), 3200);
    return () => clearInterval(t);
  }, [auto]);
  const n = groups.length, front = ((turn % n) + n) % n;
  const go = (d: number) => { setAuto(false); setTurn((x) => x + d); };
  return (
    <div className="ad2" onMouseEnter={() => setAuto(false)}>
      <div className="ad2-floor" aria-hidden="true" />
      <div className="ad2-stage">
        {groups.map((g, i) => {
          let off = ((i - front) % n + n) % n; if (off > n / 2) off -= n; // -1 left, 0 front, 1 right
          return (
            <button key={g.key} type="button" className={`ad2-card${off === 0 ? " on" : ""}`}
              style={{ "--off": off, zIndex: 10 - Math.abs(off) } as CSSProperties}
              onClick={() => { if (off === 0) onPick(g); else { setAuto(false); setTurn(turn + off); } }}>
              <Photo name={g.photos[0]} className="ad2-img" />
              <span className="ad2-shade" aria-hidden="true" />
              <span className="ad2-count">{String(g.count).padStart(2, "0")}<small>events</small></span>
              <span className="ad2-title">{g.label}</span>
              <span className="ad2-tag">{g.tag}</span>
            </button>
          );
        })}
      </div>
      <div className="ad2-ctrl">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(-1)} aria-label="Previous">←</button>
        <span className="ad2-dots">{groups.map((g, i) => <i key={g.key} className={i === front ? "on" : ""} />)}</span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(1)} aria-label="Next">→</button>
      </div>
    </div>
  );
}

/* ---------------- 3. Holographic tilt cards ---------------- */
function HoloCard({ g, i, onPick }: { g: Group; i: number; onPick: (g: Group) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const move = (e: RPointerEvent) => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--rx", `${(0.5 - y) * 18}deg`); el.style.setProperty("--ry", `${(x - 0.5) * 22}deg`);
    el.style.setProperty("--mx", `${x * 100}%`); el.style.setProperty("--my", `${y * 100}%`);
  };
  const leave = () => { const el = ref.current; if (!el) return; el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); };
  return (
    <div className="ad3-wrap" style={{ "--i": i } as CSSProperties}>
      <button ref={ref} type="button" className="ad3-card" onPointerMove={move} onPointerLeave={leave} onClick={() => onPick(g)}>
        <Photo name={g.photos[1] || g.photos[0]} className="ad3-img" />
        <span className="ad3-shade" aria-hidden="true" />
        <span className="ad3-holo" aria-hidden="true" />
        <span className="ad3-glare" aria-hidden="true" />
        <span className="ad3-top"><span>ARENA · 0{i + 1}</span><span>{g.short}</span></span>
        <span className="ad3-num"><CountUp to={g.count} /></span>
        <span className="ad3-title">{g.label}</span>
        <span className="ad3-tag">{g.tag}</span>
      </button>
    </div>
  );
}

/* ---------------- 4. Split arena ---------------- */
function Split({ groups, onPick }: { groups: Group[]; onPick: (g: Group) => void }) {
  const [side, setSide] = useState<"l" | "r" | "">("");
  const [all, indoor, outdoor] = groups;
  const half = (g: Group, s: "l" | "r") => (
    <button type="button" className={`ad4-half ad4-${s}`} onMouseEnter={() => setSide(s)} onFocus={() => setSide(s)} onClick={() => onPick(g)}>
      <Photo name={g.photos[0]} className="ad4-img" />
      <span className="ad4-shade" aria-hidden="true" />
      <span className="ad4-feed" aria-hidden="true"><span>{[...g.names, ...g.names].map((n, k) => <b key={k}>{n}</b>)}</span></span>
      <span className="ad4-txt">
        <span className="ad4-count">{g.count} events</span>
        <span className="ad4-title">{g.label}</span>
        <span className="ad4-tag">{g.tag}</span>
      </span>
    </button>
  );
  return (
    <div className={`ad4${side ? " is-" + side : ""}`} onMouseLeave={() => setSide("")}>
      {half(indoor, "l")}
      {half(outdoor, "r")}
      <button type="button" className="ad4-all" onClick={() => onPick(all)} onMouseEnter={() => setSide("")}>
        <span className="ad4-ring" aria-hidden="true" />
        <span className="ad4-ring b" aria-hidden="true" />
        <b>ALL</b><small>{all.count} events</small>
      </button>
    </div>
  );
}

/* ---------------- 5. Match tickets ---------------- */
function Tickets({ groups, onPick }: { groups: Group[]; onPick: (g: Group) => void }) {
  const [flip, setFlip] = useState<string>("");
  return (
    <div className="ad5">
      {groups.map((g, i) => (
        <div key={g.key} className={`ad5-tk${flip === g.key ? " flip" : ""}`} style={{ "--i": i } as CSSProperties}
          onMouseEnter={() => setFlip(g.key)} onMouseLeave={() => setFlip("")}>
          <div className="ad5-inner">
            <button type="button" className="ad5-face ad5-front" onClick={() => setFlip(flip === g.key ? "" : g.key)}>
              <Photo name={g.photos[2] || g.photos[0]} className="ad5-img" />
              <span className="ad5-shade" aria-hidden="true" />
              <span className="ad5-row"><span>ALPHA · SPORTS FEST</span><span>No. 0{i + 1}</span></span>
              <span className="ad5-title">{g.label}</span>
              <span className="ad5-tag">{g.tag}</span>
              <span className="ad5-perf" aria-hidden="true" />
              <span className="ad5-stub">
                <span><small>Admit</small>{g.count} events</span>
                <span className="ad5-bar" aria-hidden="true" />
              </span>
            </button>
            <div className="ad5-face ad5-back">
              <span className="ad5-row"><span>{g.label}</span><span>{g.count} events</span></span>
              <ul>{g.names.slice(0, 6).map((n) => <li key={n}>{n}</li>)}{g.names.length > 6 && <li className="more">+{g.names.length - 6} more</li>}</ul>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onPick(g)}>Enter arena →</button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

const DESIGNS = [
  { id: "accordion", name: "Neon Accordion", note: "Panels open wide on hover with a photo slideshow and a running neon border.", C: Accordion },
  { id: "ring", name: "3D Arena Carousel", note: "The arenas turn round in 3D, one at a time. Click a side card to bring it to the front, the front card to enter.", C: Ring },
  { id: "holo", name: "Holo Cards", note: "Collectible cards that tilt with the pointer, with a holographic sheen and a count-up number.", C: HoloCards },
  { id: "split", name: "Split Arena", note: "The screen splits into Indoor and Outdoor; the side you point at takes over. ALL sits in the middle.", C: Split },
  { id: "tickets", name: "Match Tickets", note: "Each arena is a match ticket; it flips over to list its events.", C: Tickets },
];
function HoloCards({ groups, onPick }: { groups: Group[]; onPick: (g: Group) => void }) {
  return <div className="ad3">{groups.map((g, i) => <HoloCard key={g.key} g={g} i={i} onPick={onPick} />)}</div>;
}

export default function ArenaDesignsPage() {
  useLegacy((scope) => { initCommon(scope); });
  const [events, setEvents] = useState<Ev[] | null>(null);
  const [picked, setPicked] = useState<Record<string, Group | null>>({});
  useEffect(() => {
    fetch("/api/events").then((r) => r.json()).then((d) => setEvents(Array.isArray(d) ? d : [])).catch(() => setEvents([]));
  }, []);
  const list = (events || []).filter((e) => e.slug !== "cl-meet");
  const groups: Group[] = BASE.map((b) => {
    const mine = list.filter((e) => b.key === "__all__" || e.group_name === b.key);
    return { ...b, count: mine.length, names: mine.map((e) => e.name) };
  });

  return (
    <>
      <SiteHeader page="other" />
      <main className="page ad-page"><div className="wrap">
        <div className="page-head">
          <span className="eyebrow">Design options</span>
          <h1>Pick your arena · 5 designs</h1>
          <p className="lead">Five new looks for the events section on the home page. Each one works with the live events: try
            them, pick one, and it replaces the bookshelf.</p>
        </div>
        <nav className="ad-jump">{DESIGNS.map((d, i) => <a key={d.id} href={`#${d.id}`}><b>0{i + 1}</b> {d.name}</a>)}</nav>

        {DESIGNS.map(({ id, name, note, C }, i) => (
          <section key={id} id={id} className="ad-sec">
            <div className="ad-sec-head">
              <span className="ad-no">0{i + 1}</span>
              <div><h2>{name}</h2><p className="muted">{note}</p></div>
            </div>
            {events === null ? <div className="ad-loading">Loading events…</div>
              : <C groups={groups} onPick={(g: Group) => setPicked((p) => ({ ...p, [id]: g }))} />}
            <Picked g={picked[id] || null} />
          </section>
        ))}
      </div></main>
      <SiteFooter />
    </>
  );
}
