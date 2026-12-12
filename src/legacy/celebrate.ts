/* eslint-disable @typescript-eslint/no-explicit-any */
// Registration celebration: full-screen VFX, synthesized sound (mute-able), an animated
// digital pass, and a shareable pass image. Port of the original static/celebrate.js.
import qrcode from "qrcode-generator";
import { esc, toast } from "./common";

export interface CelebrateOpts { name?: string; event?: string; ref?: string; college?: string; qrText?: string }

const COLORS = ["#38e1ff", "#2f7bff", "#ffffff", "#7fd8ff", "#ffd25a"];
let actx: AudioContext | null = null;
const isMutedLS = () => typeof localStorage !== "undefined" && localStorage.getItem("alpha_sound") === "off";
let muted: boolean | null = null;
const getMuted = () => (muted === null ? (muted = isMutedLS()) : muted);

// ---------- sound (Web Audio, generated on the fly)
function audio(force?: boolean) {
  if (getMuted() && !force) return null;
  try {
    actx = actx || new (window.AudioContext || (window as any).webkitAudioContext)();
    if (actx!.state === "suspended") actx!.resume();
    return actx;
  } catch { return null; }
}
function tone(a: AudioContext, f: number, t: number, d: number, type: OscillatorType, vol: number, toF?: number) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (toF) o.frequency.exponentialRampToValueAtTime(toF, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + 0.05);
}
function whoosh(a: AudioContext, t: number, d: number, vol: number) {
  const len = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, len, a.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; bp.type = "bandpass"; bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(3500, t + d);
  g.gain.value = vol; src.connect(bp).connect(g).connect(a.destination); src.start(t);
}
const THEMES: Record<string, (a: AudioContext, t: number) => void> = {
  neon: (a, t) => {
    whoosh(a, t, 0.7, 0.3); tone(a, 130, t + 0.35, 0.9, "sine", 0.5, 38);
    [659.25, 783.99, 987.77, 1318.51, 1567.98].forEach((f, i) => tone(a, f, t + 0.55 + i * 0.075, 0.6, "triangle", 0.09));
    tone(a, 2400, t + 1.35, 0.3, "sine", 0.04); whoosh(a, t + 1.5, 0.45, 0.1);
  },
  cinematic: (a, t) => {
    whoosh(a, t, 1.2, 0.35); [55, 82.4, 110].forEach((f) => tone(a, f, t + 0.2, 2.2, "sawtooth", 0.035));
    tone(a, 60, t + 0.9, 1.4, "sine", 0.6, 30);
    [130.8, 164.8, 196, 261.6].forEach((f, i) => tone(a, f, t + 1.1 + i * 0.12, 2.0, "triangle", 0.06));
    whoosh(a, t + 2.6, 0.6, 0.15);
  },
  crystal: (a, t) => {
    [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => { tone(a, f, t + i * 0.11, 1.2, "sine", 0.1); tone(a, f * 2, t + i * 0.11, 0.6, "sine", 0.03); });
  },
  synth: (a, t) => {
    tone(a, 55, t, 0.5, "sawtooth", 0.3, 40);
    [220, 277.2, 329.6, 440, 554.4, 659.3, 880].forEach((f, i) => tone(a, f, t + 0.12 + i * 0.07, 0.4, "square", 0.04));
    whoosh(a, t, 0.5, 0.15);
  },
  arcade: (a, t) => {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => tone(a, f, t + i * 0.09, 0.12, "square", 0.05));
    tone(a, 1567.98, t + 0.9, 0.5, "square", 0.05);
  },
};
export const themeName = () => { const n = localStorage.getItem("alpha_sound_theme"); return n && THEMES[n] ? n : "neon"; };
function playSuccess() { const a = audio(); if (!a) return; THEMES[themeName()](a, a.currentTime + 0.02); }
export function previewSound(name: string) { const a = audio(true); if (a && THEMES[name]) THEMES[name](a, a.currentTime + 0.05); }
export function setTheme(name: string) { if (THEMES[name]) localStorage.setItem("alpha_sound_theme", name); }
function playTick() { const a = audio(); if (a) tone(a, 1800, a.currentTime, 0.08, "square", 0.03); }

// ---------- share card (1080x1350 PNG, built on a canvas)
function loadImg(src: string) { return new Promise<HTMLImageElement | null>((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
async function shareCanvas(o: CelebrateOpts) {
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1350;
  const x = c.getContext("2d")!;
  const bg = x.createLinearGradient(0, 0, 0, 1350); bg.addColorStop(0, "#071a3f"); bg.addColorStop(1, "#03050a");
  x.fillStyle = bg; x.fillRect(0, 0, 1080, 1350);
  const glow = x.createRadialGradient(540, 420, 40, 540, 420, 620); glow.addColorStop(0, "rgba(56,225,255,.45)"); glow.addColorStop(1, "transparent");
  x.fillStyle = glow; x.fillRect(0, 0, 1080, 1350);
  x.textAlign = "center"; x.fillStyle = "#fff"; x.shadowColor = "#38e1ff"; x.shadowBlur = 40;
  x.font = "bold 190px Anton, Impact, Arial Narrow, sans-serif"; x.fillText("ALPHA", 540, 240);
  x.shadowBlur = 0; x.fillStyle = "#38e1ff"; x.font = "bold 40px Arial, sans-serif"; x.fillText("RULE THE GAME", 540, 300);
  x.fillStyle = "#fff"; x.font = "bold 92px Anton, Impact, Arial Narrow, sans-serif"; x.fillText("I'M REGISTERED", 540, 480);
  x.fillStyle = "#38e1ff"; x.font = "bold 56px Arial, sans-serif"; x.fillText(String(o.event || "").toUpperCase(), 540, 570);
  x.fillStyle = "rgba(255,255,255,.12)"; x.fillRect(110, 640, 860, 430);
  x.strokeStyle = "rgba(56,225,255,.5)"; x.lineWidth = 3; x.strokeRect(110, 640, 860, 430);
  if (o.qrText) {
    const q = qrcode(0, "M"); q.addData(o.qrText); q.make();
    const qi = await loadImg(q.createDataURL(8, 4));
    if (qi) { x.fillStyle = "#fff"; x.fillRect(640, 700, 330, 330); x.drawImage(qi, 655, 715, 300, 300); }
  }
  x.textAlign = "left"; x.fillStyle = "#fff"; x.font = "bold 58px Arial, sans-serif";
  wrapText(x, String(o.name || ""), 150, 800, 460, 66);
  x.fillStyle = "#38e1ff"; x.font = "bold 46px monospace"; x.fillText(o.ref || "", 150, 960);
  x.fillStyle = "#9aa7c0"; x.font = "34px Arial, sans-serif"; wrapText(x, o.college || "", 150, 1025, 460, 44);
  x.textAlign = "center"; x.fillStyle = "#9aa7c0"; x.font = "30px Arial, sans-serif";
  x.fillText("Show this QR at the gate on event day", 540, 1200);
  x.fillStyle = "#fff"; x.font = "bold 40px Anton, Impact, sans-serif"; x.fillText("ALPHA SPORTS FEST", 540, 1280);
  return c;
}
function wrapText(x: CanvasRenderingContext2D, text: string, px: number, py: number, maxW: number, lh: number) {
  const words = text.split(" "); let line = "", y = py;
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (x.measureText(test).width > maxW && line) { x.fillText(line, px, y); line = w; y += lh; }
    else line = test;
  }
  if (line) x.fillText(line, px, y);
}
export async function sharePass(o: CelebrateOpts) {
  const c = await shareCanvas(o);
  c.toBlob(async (blob) => {
    if (!blob) return;
    const file = new File([blob], `ALPHA-${o.ref || "pass"}.png`, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: "ALPHA Sports Fest", text: `I'm registered for ${o.event} at ALPHA Sports Fest!` }); return; }
      catch { /* user cancelled or not supported: fall through to download */ }
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `ALPHA-${o.ref || "pass"}-pass.png`;
    document.body.appendChild(a); a.click(); a.remove();
    toast("Pass image saved. Share it with your friends!");
  }, "image/png");
}

// ---------- the celebration
export function celebrate(o: CelebrateOpts) {
  if (document.querySelector(".cel")) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = innerWidth < 768;
  const root = document.createElement("div");
  root.className = "cel" + (reduce ? " cel-reduced" : "");
  root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", "Registration confirmed");
  const letters = [..."REGISTERED"].map((ch, i) => `<span style="--i:${i}">${ch}</span>`).join("");
  root.innerHTML = `
    <canvas class="cel-fx" aria-hidden="true"></canvas>
    <div class="cel-flash" aria-hidden="true"></div>
    <div class="cel-tools">
      <button class="cel-btn" data-act="mute" aria-label="Sound on or off" title="Sound on/off">${getMuted() ? "🔇" : "🔊"}</button>
      <button class="cel-btn" data-act="close" aria-label="Close">✕</button>
    </div>
    <div class="cel-stage">
      <div class="cel-orb" aria-hidden="true">
        <svg viewBox="0 0 160 160" class="cel-svg">
          <circle class="ring r1" cx="80" cy="80" r="72"/>
          <circle class="ring r2" cx="80" cy="80" r="58"/>
          <path class="tick" d="M52 84 L73 105 L110 62"/>
        </svg>
      </div>
      <div class="cel-kicker">Registration confirmed</div>
      <h1 class="cel-title">${letters}</h1>
      <div class="cel-name" data-name></div>
      <div class="cel-chips">
        <span class="cel-chip" style="--d:1.9s">${esc(o.event || "")}</span>
        ${o.college ? `<span class="cel-chip" style="--d:2.05s">${esc(o.college)}</span>` : ""}
      </div>
      <div class="cel-pass" style="--d:2.25s">
        <div class="cel-pass-top"><b>ALPHA</b><span>ENTRY PASS</span></div>
        <div class="cel-pass-body">
          <div class="cel-qr" data-qr></div>
          <div class="cel-pass-info">
            <div class="cel-ev">${esc(o.event || "")}</div>
            <div class="cel-ref">${esc(o.ref || "")}</div>
            <div class="cel-pn">${esc(o.name || "")}</div>
          </div>
        </div>
        <div class="cel-sheen" aria-hidden="true"></div>
      </div>
      <div class="cel-actions" style="--d:2.9s">
        <button class="btn btn-primary" data-act="share">Share my pass</button>
        <button class="btn btn-ghost" data-act="close">Continue</button>
      </div>
    </div>`;
  document.body.appendChild(root);
  document.body.style.overflow = "hidden";
  const timers: ReturnType<typeof setTimeout>[] = [];
  const later = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));

  if (o.qrText) {
    const q = qrcode(0, "M"); q.addData(o.qrText); q.make();
    root.querySelector("[data-qr]")!.innerHTML = `<img alt="Entry QR" src="${q.createDataURL(4, 2)}">`;
  }

  const nameEl = root.querySelector<HTMLElement>("[data-name]")!, name = String(o.name || "");
  let k = 0;
  later(1150, () => { const tp = setInterval(() => { nameEl.textContent = name.slice(0, ++k); if (k >= name.length) clearInterval(tp); }, 48); timers.push(tp); });

  const cv = root.querySelector<HTMLCanvasElement>(".cel-fx")!, g = cv.getContext("2d")!;
  const DPR = Math.min(devicePixelRatio || 1, 2);
  const resize = () => { cv.width = innerWidth * DPR; cv.height = innerHeight * DPR; cv.style.width = innerWidth + "px"; cv.style.height = innerHeight + "px"; g.setTransform(DPR, 0, 0, DPR, 0, 0); };
  resize(); addEventListener("resize", resize);
  type P = { x: number; y: number; vx: number; vy: number; r: number; life: number; dec: number; c: string; gr: number };
  let parts: P[] = [], rings: { r: number; a: number }[] = [], streaks: { x: number; y: number; vx: number; len: number; a: number }[] = [], embers: { x: number; y: number; r: number; v: number; c: string }[] = [];
  let alive = true, raf = 0;
  const ox = innerWidth / 2, oy = innerHeight * (small ? 0.26 : 0.3);
  const burst = (n: number) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = 3 + Math.random() * (small ? 7 : 10);
    parts.push({ x: ox, y: oy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 1 + Math.random() * 2.6, life: 1, dec: 0.008 + Math.random() * 0.012, c: COLORS[(Math.random() * COLORS.length) | 0], gr: 0.12 }); } };
  const ring = () => { rings.push({ r: 12, a: 1 }); };
  const streak = () => { streaks.push({ x: -220, y: Math.random() * innerHeight * 0.8, vx: 22 + Math.random() * 20, len: 160 + Math.random() * 260, a: 0.95 }); };
  function frame() {
    if (!alive) return;
    g.clearRect(0, 0, innerWidth, innerHeight);
    rings.forEach((r) => { r.r += small ? 7 : 9; r.a *= 0.955; g.strokeStyle = `rgba(56,225,255,${r.a})`; g.lineWidth = 2.2; g.shadowColor = "#38e1ff"; g.shadowBlur = 16; g.beginPath(); g.arc(ox, oy, r.r, 0, 6.283); g.stroke(); });
    rings = rings.filter((r) => r.a > 0.02);
    streaks.forEach((s) => { s.x += s.vx; s.a *= 0.985; const gr = g.createLinearGradient(s.x - s.len, s.y, s.x, s.y);
      gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(1, `rgba(127,216,255,${s.a})`);
      g.strokeStyle = gr; g.lineWidth = 1.6; g.shadowBlur = 12; g.beginPath(); g.moveTo(s.x - s.len, s.y); g.lineTo(s.x, s.y); g.stroke(); });
    streaks = streaks.filter((s) => s.a > 0.05 && s.x < innerWidth + 300);
    parts.forEach((p) => { p.vx *= 0.985; p.vy = p.vy * 0.985 + p.gr; p.x += p.vx; p.y += p.vy; p.life -= p.dec;
      g.globalAlpha = Math.max(p.life, 0); g.fillStyle = p.c; g.shadowColor = p.c; g.shadowBlur = 12;
      g.beginPath(); g.arc(p.x, p.y, p.r * (0.5 + p.life * 0.5), 0, 6.283); g.fill(); });
    parts = parts.filter((p) => p.life > 0);
    if (Math.random() < (small ? 0.18 : 0.4)) embers.push({ x: Math.random() * innerWidth, y: innerHeight + 10, r: 0.8 + Math.random() * 1.6, v: 0.6 + Math.random() * 1.6, c: COLORS[(Math.random() * COLORS.length) | 0] });
    embers.forEach((e) => { e.y -= e.v; g.globalAlpha = 0.75 * Math.max(0, 1 - e.y / innerHeight); g.fillStyle = e.c; g.shadowColor = e.c; g.shadowBlur = 8; g.beginPath(); g.arc(e.x, e.y, e.r, 0, 6.283); g.fill(); });
    embers = embers.filter((e) => e.y > -10);
    g.globalAlpha = 1; g.shadowBlur = 0;
    raf = requestAnimationFrame(frame);
  }
  if (!reduce) {
    ring(); burst(small ? 90 : 170); for (let i = 0; i < 9; i++) later(i * 70, streak);
    later(380, () => { burst(small ? 60 : 110); ring(); });
    later(700, ring);
    later(1050, () => { burst(small ? 40 : 70); ring(); });
    later(1400, playTick);
    frame();
  }
  playSuccess();

  const close = () => {
    alive = false; cancelAnimationFrame(raf); timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
    removeEventListener("resize", resize); document.removeEventListener("keydown", onKey);
    root.classList.add("out"); setTimeout(() => { root.remove(); document.body.style.overflow = ""; }, 420);
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  root.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-act]"); if (!b) return;
    if (b.dataset.act === "close") close();
    if (b.dataset.act === "share") sharePass(o);
    if (b.dataset.act === "mute") {
      muted = !getMuted(); localStorage.setItem("alpha_sound", muted ? "off" : "on");
      b.textContent = muted ? "🔇" : "🔊";
      if (!muted) { const a = audio(); if (a) tone(a, 880, a.currentTime, 0.12, "sine", 0.06); }
    }
  });
  (root.querySelector(".cel-stage") as HTMLElement | null)?.focus?.();
  return close;
}

export const ALPHA_FX = { celebrate, sharePass, isMuted: () => getMuted(), previewSound, setTheme, themeName, THEMES: Object.keys(THEMES) };
