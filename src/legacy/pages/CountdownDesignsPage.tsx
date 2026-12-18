"use client";
/**
 * /countdown-designs: five design options for the home page's "Fest starts in" countdown.
 * A preview page only (not in the menu, not indexed): the chosen design is later moved into the home page.
 * Every design runs on the real countdown (/api/countdown, server clock); if the countdown is off in the
 * admin, a sample date 57 days ahead is used so the designs still move.
 */
import { useEffect, useState, type CSSProperties } from "react";
import { initCommon } from "../common";
import { useLegacy } from "../useLegacy";
import { SiteFooter, SiteHeader } from "./SiteChrome";
import "./CountdownDesignsPage.css";

interface CD { enabled?: boolean; target_ms?: number; start_ms?: number; now_ms: number; label: string }
interface Clock { target: number; start: number; offset: number; label: string; sample: boolean }
interface T { d: number; h: number; m: number; s: number; left: number; progress: number; spanDays: number; label: string; date: string; live: boolean }

const pad = (n: number) => String(n).padStart(2, "0");
const UNITS = [["d", "Days"], ["h", "Hours"], ["m", "Minutes"], ["s", "Seconds"]] as const;

function useCountdown(): T | null {
  const [clock, setClock] = useState<Clock | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    let off = false;
    const sample = (): Clock => ({ target: Date.now() + (57 * 86400 + 11 * 3600 + 47 * 60 + 46) * 1000, start: Date.now() - 30 * 86400000, offset: 0, label: "Fest starts in", sample: true });
    fetch("/api/countdown").then((r) => r.json()).then((s: CD) => {
      if (off) return;
      if (s && s.enabled && s.target_ms) {
        setClock({ target: s.target_ms, start: s.start_ms || s.target_ms - 7 * 86400000, offset: s.now_ms - Date.now(), label: s.label || "Fest starts in", sample: false });
      } else setClock(sample());
    }).catch(() => { if (!off) setClock(sample()); });
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => { off = true; clearInterval(id); };
  }, []);
  if (!clock || !now) return null; // the first tick comes within 250 ms
  const left = Math.max(0, clock.target - (now + clock.offset));
  const span = Math.max(1, clock.target - clock.start);
  return {
    d: Math.floor(left / 86400000), h: Math.floor(left % 86400000 / 3600000),
    m: Math.floor(left % 3600000 / 60000), s: Math.floor(left % 60000 / 1000),
    left, spanDays: Math.max(1, Math.ceil(span / 86400000)), progress: Math.min(1, Math.max(0, 1 - left / span)), label: clock.label, live: left <= 0,
    date: new Date(clock.target).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" }),
  };
}

/* ---------------- 1. Split-flap ---------------- */
function Flip({ v }: { v: string }) {
  const [p, setP] = useState({ cur: v, prev: v, n: 0 });
  if (p.cur !== v) setP({ cur: v, prev: p.cur, n: p.n + 1 });
  return (
    <div className="cd1-card">
      <div className="cd1-half top"><span>{p.cur}</span></div>
      <div className="cd1-half bot"><span>{p.n ? p.prev : p.cur}</span></div>
      {p.n > 0 && <div key={`t${p.n}`} className="cd1-half top leaf"><span>{p.prev}</span></div>}
      {p.n > 0 && <div key={`b${p.n}`} className="cd1-half bot leaf"><span>{p.cur}</span></div>}
      <i className="cd1-hinge" aria-hidden="true" />
    </div>
  );
}
function SplitFlap({ t }: { t: T }) {
  return (
    <div className="cd1">
      <div className="cd1-label">{t.label}</div>
      <div className="cd1-row">
        {UNITS.map(([k, name]) => (
          <div key={k} className="cd1-unit">
            <Flip v={pad(t[k])} />
            <small>{name}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- 2. Neon rings ---------------- */
function Rings({ t }: { t: T }) {
  const R = 52, C = 2 * Math.PI * R;
  const totalDays = Math.max(t.d, t.spanDays, 1);
  const frac = { d: t.d / totalDays, h: t.h / 24, m: t.m / 60, s: t.s / 60 };
  return (
    <div className="cd2">
      <div className="cd2-label"><span className="cd2-dot" />{t.label}</div>
      <div className="cd2-row">
        {UNITS.map(([k, name]) => (
          <div key={k} className={`cd2-ring cd2-${k}`}>
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r={R} className="cd2-track" />
              <circle cx="60" cy="60" r={R} className="cd2-arc" style={{ strokeDasharray: C, strokeDashoffset: C * (1 - frac[k]) }} />
            </svg>
            <div className="cd2-val"><b>{pad(t[k])}</b><small>{name}</small></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- 3. Stadium scoreboard ---------------- */
function Scoreboard({ t }: { t: T }) {
  return (
    <div className="cd3">
      <div className="cd3-board">
        <i className="cd3-bolt a" /><i className="cd3-bolt b" /><i className="cd3-bolt c" /><i className="cd3-bolt d" />
        <div className="cd3-top">
          <span>ALPHA · Sports Fest</span>
          <span className="cd3-live"><i />{t.live ? "Live now" : "Kick-off in"}</span>
        </div>
        <div className="cd3-row">
          {UNITS.map(([k, name], i) => (
            <div key={k} className="cd3-unit">
              <div className="cd3-led" data-ghost="88">{pad(t[k])}</div>
              <small>{name}</small>
              {i < 3 && <b className="cd3-colon" aria-hidden="true">:</b>}
            </div>
          ))}
        </div>
        <div className="cd3-ticker"><div className="cd3-tick-track">
          {[0, 1].map((n) => <span key={n}>{t.label} · {t.date} · ATLAS SkillTech University, Mumbai · Register your college now ·&nbsp;</span>)}
        </div></div>
      </div>
    </div>
  );
}

/* ---------------- 4. Glass odometer ---------------- */
function Roll({ v }: { v: string }) {
  return (
    <span className="cd4-digits">
      {v.split("").map((c, i) => (
        <span key={`${v.length}-${i}`} className="cd4-col">
          <span className="cd4-strip" style={{ "--n": Number(c) } as CSSProperties}>
            {Array.from({ length: 10 }, (_, n) => <span key={n}>{n}</span>)}
          </span>
        </span>
      ))}
    </span>
  );
}
function Odometer({ t }: { t: T }) {
  return (
    <div className="cd4">
      <div className="cd4-glass">
        <div className="cd4-label">{t.label}</div>
        <div className="cd4-row">
          {UNITS.map(([k, name], i) => (
            <div key={k} className="cd4-unit">
              <Roll v={pad(t[k])} />
              <small>{name}</small>
              {i < 3 && <b className="cd4-sep" aria-hidden="true" />}
            </div>
          ))}
        </div>
        <div className="cd4-date">{t.date} · ATLAS SkillTech University</div>
      </div>
    </div>
  );
}

/* ---------------- 5. Race track ---------------- */
function RaceTrack({ t }: { t: T }) {
  const pct = (t.progress * 100).toFixed(2);
  return (
    <div className="cd5">
      <div className="cd5-main">
        <div className="cd5-days">
          <span className="cd5-big">{pad(t.d)}</span>
          <span className="cd5-dl">Days<br />to go</span>
        </div>
        <div className="cd5-side">
          {UNITS.slice(1).map(([k, name], i) => {
            const max = [24, 60, 60][i];
            return (
              <div key={k} className="cd5-line">
                <b>{pad(t[k])}</b>
                <div className="cd5-meter"><span>{name}</span><em><i style={{ transform: `scaleX(${t[k] / max})` }} /></em></div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="cd5-track">
        <div className="cd5-ends"><span>Countdown start</span><span>{t.label.replace(/ in$/i, "")} · {t.date}</span></div>
        <div className="cd5-lane">
          <i className="cd5-fill" style={{ width: `${pct}%` }} />
          <i className="cd5-runner" style={{ left: `${pct}%` }} />
          <i className="cd5-flag" />
        </div>
        <div className="cd5-pct">{Math.floor(t.progress * 100)}% of the way there</div>
      </div>
    </div>
  );
}

const DESIGNS = [
  { id: "flap", name: "Split-Flap Board", note: "Airport-style flip cards: each number flips down when it changes. Classic, clear and easy to read from far.", C: SplitFlap },
  { id: "rings", name: "Neon Rings", note: "Each unit is a glowing ring that empties as time runs out. The seconds ring moves all the time.", C: Rings },
  { id: "board", name: "Stadium Scoreboard", note: "An LED stadium board with dotted lights, a live tag and a scrolling ticker with the fest date and venue.", C: Scoreboard },
  { id: "odo", name: "Glass Odometer", note: "Digits roll up and down like a car odometer inside one frosted-glass bar. Clean and premium.", C: Odometer },
  { id: "race", name: "Race Track", note: "A big bold day count with bars for hours, minutes and seconds, and a track that shows how close the fest is.", C: RaceTrack },
];

export default function CountdownDesignsPage() {
  useLegacy((scope) => { initCommon(scope); });
  const t = useCountdown();
  return (
    <>
      <SiteHeader page="other" />
      <main className="page cdx-page"><div className="wrap">
        <div className="page-head">
          <span className="eyebrow">Design options</span>
          <h1>Fest countdown · 5 designs</h1>
          <p className="lead">Five new looks for the &ldquo;Fest starts in&rdquo; timer on the home page. All of them run on the
            live countdown from the admin. Pick one and it replaces the current blue cubes.</p>
          {t && <p className="cdx-note">{t.label} · {t.date}</p>}
        </div>
        <nav className="cdx-jump">{DESIGNS.map((d, i) => <a key={d.id} href={`#${d.id}`}><b>0{i + 1}</b> {d.name}</a>)}</nav>
        {DESIGNS.map(({ id, name, note, C }, i) => (
          <section key={id} id={id} className="cdx-sec">
            <div className="cdx-sec-head">
              <span className="cdx-no">0{i + 1}</span>
              <div><h2>{name}</h2><p className="muted">{note}</p></div>
            </div>
            <div className="cdx-stage">{t ? <C t={t} /> : <div className="cdx-loading">Loading countdown…</div>}</div>
          </section>
        ))}
      </div></main>
      <SiteFooter />
    </>
  );
}
