/**
 * Port of static/countdown.js: each digit sits on a 3D blue cube. When the value changes, the cube
 * turns to the next face, which already shows the new digit. Uses the server clock.
 */
import { api, Scope } from "./common";

interface CD { enabled?: boolean; target_ms?: number; start_ms?: number; now_ms: number; label: string }

export function initCountdown(scope: Scope) {
  const wrap = document.getElementById("countdown");
  if (!wrap) return;
  const cube = (k: string) => wrap.querySelector<HTMLElement>(`.cube[data-u="${k}"]`);
  const fill = wrap.querySelector<HTMLElement>(".cd-fill")!, label = wrap.querySelector<HTMLElement>(".cd-label")!, live = wrap.querySelector<HTMLElement>(".cd-live")!;
  let S: CD | null = null, offset = 0;
  const now = () => Date.now() + offset;

  async function sync() {
    try {
      const s = await api<CD>("/api/countdown");
      S = s; offset = s.now_ms - Date.now(); render();
    } catch { /* keep the last values */ }
  }
  function setCube(c: HTMLElement | null, value: string) {
    if (!c || c.dataset.v === value) return;
    const faces = c.querySelectorAll(".face");
    if (c.dataset.step === undefined) { // first value: every face shows it
      c.dataset.step = "0"; c.dataset.v = value;
      faces.forEach((f) => { f.textContent = value; });
      return;
    }
    const next = (Number(c.dataset.step) + 1) % 4; // the face that will come to the front
    faces[next].textContent = value;
    c.dataset.step = String(next); c.dataset.v = value;
    c.style.transform = `rotateX(${-next * 90}deg)`;
  }
  function render() {
    if (!S || !S.enabled || !S.target_ms) { wrap!.hidden = true; return; }
    wrap!.hidden = false;
    if (label.textContent !== S.label) label.textContent = S.label;
    const left = S.target_ms - now();
    if (left <= 0) {
      wrap!.classList.add("is-live"); live.hidden = false;
      ["d", "h", "m", "s"].forEach((k) => setCube(cube(k), "00"));
      fill.style.transform = "scaleX(1)";
      return;
    }
    wrap!.classList.remove("is-live"); live.hidden = true;
    const d = Math.floor(left / 86400000), h = Math.floor(left % 86400000 / 3600000);
    const m = Math.floor(left % 3600000 / 60000), s = Math.floor(left % 60000 / 1000);
    setCube(cube("d"), String(d).padStart(2, "0")); setCube(cube("h"), String(h).padStart(2, "0"));
    setCube(cube("m"), String(m).padStart(2, "0")); setCube(cube("s"), String(s).padStart(2, "0"));
    const start = S.start_ms || (S.target_ms - 7 * 86400000);
    const span = Math.max(1, S.target_ms - start);
    fill.style.transform = `scaleX(${Math.min(1, Math.max(0, 1 - left / span)).toFixed(4)})`;
  }
  sync();
  scope.interval(render, 250);
  scope.interval(sync, 60000);
}
