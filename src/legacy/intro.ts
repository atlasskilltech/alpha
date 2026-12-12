/** Port of static/intro.js: a glowing ball flies in, bursts into ALPHA, then "Enter the arena" appears. */
import { api, Scope } from "./common";

export function initIntro(scope: Scope) {
  const intro = document.getElementById("intro");
  if (!intro) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) { intro.style.display = "none"; return; } // the intro shows on every visit to the first page
  document.body.classList.add("intro-on");
  scope.add(() => document.body.classList.remove("intro-on"));

  const cv = intro.querySelector<HTMLCanvasElement>(".i-fx")!, g = cv.getContext("2d")!;
  const DPR = Math.min(devicePixelRatio || 1, 2);
  let W = 0, H = 0;
  const size = () => { W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0); };
  size(); scope.on(window, "resize", size);

  const ball = intro.querySelector<HTMLElement>(".i-ball")!;
  const word = intro.querySelector<HTMLElement>("#iWord")!, arc = intro.querySelector<SVGSVGElement>("#iArc")!;
  const path = intro.querySelector<SVGPathElement>("#iPath")!, arcText = intro.querySelector<SVGTextElement>(".i-arc-text")!;
  // glow sprite drawn once; particles reuse it (much cheaper than per-particle shadows)
  const sprite = document.createElement("canvas"); sprite.width = sprite.height = 64;
  { const x = sprite.getContext("2d")!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(127,216,255,.9)"); gr.addColorStop(1, "rgba(47,123,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); }
  // fit ALPHA to almost the full width and set the curved subtitle under it
  function fit() {
    const cap = 0.72; word.style.fontSize = "100px";
    const w100 = word.getBoundingClientRect().width || 1;
    const sz = Math.min((W * 0.94) / w100 * 100, (H * 0.44) / cap);
    word.style.fontSize = sz + "px";
    const wr = word.getBoundingClientRect(), top = wr.bottom + H * 0.02;
    const rx = W * 0.47, ry = Math.min(H * 0.12, 110), cx = W / 2;
    arc.setAttribute("viewBox", `0 0 ${W} ${H}`); arc.style.top = "0px";
    const y0 = top + H * 0.02, x0 = cx - rx, x1 = cx + rx;
    path.setAttribute("d", `M ${x0} ${y0} A ${rx} ${ry} 0 0 0 ${x1} ${y0}`);
    arcText.style.fontSize = Math.max(12, Math.min(W * 0.03, 34)) + "px";
  }
  fit(); scope.on(window, "resize", fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (alive) fit(); });
  const letters = [...intro.querySelectorAll<HTMLElement>(".i-word span")];
  const enter = intro.querySelector<HTMLButtonElement>(".i-enter")!;
  const COLORS = ["#38e1ff", "#2f7bff", "#ffffff", "#7fd8ff"];
  const stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.4 + 0.3, s: Math.random() * 0.00004 + 0.00001 }));
  type P = { x: number; y: number; vx: number; vy: number; life: number; dec: number; r: number; c: string };
  let parts: P[] = [], rings: { r: number; a: number }[] = [], alive = true, raf = 0, bursted = false, assembled = false, shown = false, done = false;
  const start = performance.now();
  const bx0 = () => -120, by0 = () => H * 0.78, bx1 = () => W / 2, by1 = () => H * 0.36;
  scope.add(() => { alive = false; cancelAnimationFrame(raf); });

  letters.forEach((el) => {
    const a = Math.random() * 6.28, d = 260 + Math.random() * 220;
    el.style.transform = `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) rotate(${(Math.random() - 0.5) * 120}deg) scale(2.2)`;
    el.style.opacity = "0"; el.style.filter = "blur(12px)";
  });

  function burst(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = 3 + Math.random() * 10;
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, dec: 0.008 + Math.random() * 0.014, r: 1 + Math.random() * 2.8, c: COLORS[(Math.random() * COLORS.length) | 0] });
    }
  }

  function frame(now: number) {
    if (!alive) return;
    const t = now - start;
    g.clearRect(0, 0, W, H);
    g.fillStyle = "rgba(200,235,255,.6)";
    stars.forEach((s) => { s.x = (s.x + s.s * 16) % 1; g.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 0.001 + s.y * 10)); g.beginPath(); g.arc(s.x * W, s.y * H, s.r, 0, 6.283); g.fill(); });
    g.globalAlpha = 1;

    if (t < 1300) {
      const p = t / 1300, e = 1 - Math.pow(1 - p, 3);
      const x = bx0() + (bx1() - bx0()) * e, y = by0() + (by1() - by0()) * e;
      ball.style.opacity = "1";
      ball.style.transform = `translate(${x}px, ${y}px) rotate(${p * 720}deg) scale(${0.8 + p * 0.6})`;
      for (let k = 0; k < 3; k++) parts.push({ x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 1.2, vy: (Math.random() - 0.5) * 1.2, life: 1, dec: 0.025, r: 2 + Math.random() * 3, c: COLORS[(Math.random() * 4) | 0] });
    }
    if (t >= 1300 && !bursted) { bursted = true; ball.style.opacity = "0"; burst(bx1(), by1(), 170); rings.push({ r: 10, a: 1 }, { r: 4, a: 0.8 }); }
    if (t >= 1380 && !assembled) {
      assembled = true;
      letters.forEach((el, i) => scope.timeout(() => { el.style.transform = "none"; el.style.opacity = "1"; el.style.filter = "none"; }, i * 110));
    }
    if (t >= 2700 && !shown) { shown = true; intro!.classList.add("ready"); }

    rings.forEach((r) => { r.r += 14; r.a *= 0.93; g.strokeStyle = `rgba(56,225,255,${r.a})`; g.lineWidth = 2; g.beginPath(); g.arc(bx1(), by1(), r.r, 0, 6.283); g.stroke(); });
    rings = rings.filter((r) => r.a > 0.02);
    g.globalCompositeOperation = "lighter";
    parts.forEach((p) => { p.vx *= 0.97; p.vy = p.vy * 0.97 + 0.04; p.x += p.vx; p.y += p.vy; p.life -= p.dec; const d = p.r * 7; g.globalAlpha = Math.max(0, p.life); g.drawImage(sprite, p.x - d / 2, p.y - d / 2, d, d); });
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    parts = parts.filter((p) => p.life > 0);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  // First-page music: plays as soon as the first page opens. No controls, no name shown.
  // Browsers only allow sound after a visitor interacts, so if the browser blocks it,
  // the music starts at the first click, tap, scroll or key press.
  let song: HTMLAudioElement | null = null, entered = false;
  const EVS = ["pointerdown", "keydown", "touchstart", "wheel"];
  let go: (() => void) | null = null;
  const unhook = () => { if (go) { const g2 = go; EVS.forEach((ev) => document.removeEventListener(ev, g2, true)); go = null; } };
  function startMusic() {
    if (entered || song) return;
    api<{ url?: string }>("/api/music/current").then((j) => {
      if (!j.url || entered || song || !alive) return;
      const a = new Audio(j.url);
      a.loop = true; a.volume = 0.7;
      const p = a.play();
      if (p && p.catch) p.catch(() => {
        unhook();
        go = () => { unhook(); if (!entered) startMusic(); };
        EVS.forEach((ev) => document.addEventListener(ev, go!, { capture: true, passive: true }));
      });
      song = a;
      if (entered) stopMusic();
    }).catch(() => {});
  }
  function stopMusic() {
    if (song) { song.pause(); song.removeAttribute("src"); song.load(); song = null; }
  }
  startMusic();
  scope.add(() => { entered = true; unhook(); stopMusic(); });

  function finish() {
    if (done) return; done = true;
    entered = true; stopMusic(); // Enter stops the first-page music at once
    sessionStorage.setItem("alpha_intro", "1");
    intro!.classList.add("leave");
    scope.timeout(() => { alive = false; cancelAnimationFrame(raf); intro!.style.display = "none"; document.body.classList.remove("intro-on"); }, 850);
  }
  scope.on(enter, "click", finish);
}
