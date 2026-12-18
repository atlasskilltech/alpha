/**
 * Home countdown, "race track" design: a big day count, bars for hours, minutes and seconds, and a track
 * from the countdown start to the fest with a runner that moves along it. Uses the server clock.
 */
import { api, Scope } from "./common";

interface CD { enabled?: boolean; target_ms?: number; start_ms?: number; now_ms: number; label: string }

const pad = (n: number) => String(n).padStart(2, "0");

export function initCountdown(scope: Scope) {
  const wrap = document.getElementById("countdown");
  if (!wrap) return;
  const q = <T extends HTMLElement>(sel: string) => wrap.querySelector<T>(sel);
  const num = (k: string) => q(`[data-u="${k}"]`), bar = (k: string) => q(`[data-bar="${k}"]`);
  const label = q(".cd-label")!, live = q(".cd-live")!, date = q(".cd5-date")!, pct = q(".cd5-pct")!;
  const fill = q(".cd5-fill")!, runner = q(".cd5-runner")!;
  let S: CD | null = null, offset = 0;
  const now = () => Date.now() + offset;
  const set = (el: HTMLElement | null, v: string) => { if (el && el.textContent !== v) el.textContent = v; };

  async function sync() {
    try {
      const s = await api<CD>("/api/countdown");
      S = s; offset = s.now_ms - Date.now(); render();
    } catch { /* keep the last values */ }
  }
  function render() {
    if (!S || !S.enabled || !S.target_ms) { wrap!.hidden = true; return; }
    wrap!.hidden = false;
    set(label, S.label);
    set(date, `${S.label.replace(/\s+in$/i, "")} · ${new Date(S.target_ms).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" })}`);
    const left = Math.max(0, S.target_ms - now());
    const d = Math.floor(left / 86400000), h = Math.floor(left % 86400000 / 3600000);
    const m = Math.floor(left % 3600000 / 60000), s = Math.floor(left % 60000 / 1000);
    set(num("d"), pad(d)); set(num("h"), pad(h)); set(num("m"), pad(m)); set(num("s"), pad(s));
    bar("h")!.style.transform = `scaleX(${h / 24})`;
    bar("m")!.style.transform = `scaleX(${m / 60})`;
    bar("s")!.style.transform = `scaleX(${s / 60})`;
    const start = S.start_ms || (S.target_ms - 7 * 86400000);
    const p = left ? Math.min(1, Math.max(0, 1 - left / Math.max(1, S.target_ms - start))) : 1;
    fill.style.width = runner.style.left = `${(p * 100).toFixed(2)}%`;
    set(pct, left ? `${Math.floor(p * 100)}% of the way there` : "Finish line!");
    wrap!.classList.toggle("is-live", !left); live.hidden = !!left;
  }
  sync();
  scope.interval(render, 250);
  scope.interval(sync, 60000);
}
