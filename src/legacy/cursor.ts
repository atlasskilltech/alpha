// Port of static/cursor.js. Custom cursor (laptops): a dot, a ring that lags behind, and sparks on one canvas.
import type { Scope } from "./common";

export function initCursor(scope: Scope) {
  if (matchMedia("(pointer: coarse)").matches) return;
  document.body.classList.add("has-cursor");
  const dot = document.createElement("div"); dot.className = "cur-dot";
  const ring = document.createElement("div"); ring.className = "cur-ring";
  const fx = document.createElement("canvas"); fx.className = "cur-canvas"; fx.setAttribute("aria-hidden", "true");
  document.body.append(fx, ring, dot);
  scope.add(() => { dot.remove(); ring.remove(); fx.remove(); document.body.classList.remove("has-cursor"); });
  const g = fx.getContext("2d")!;
  const DPR = Math.min(devicePixelRatio || 1, 2);
  const size = () => { fx.width = innerWidth * DPR; fx.height = innerHeight * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0); };
  size(); scope.on(window, "resize", size);

  let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, last = 0;
  const sparks: { x: number; y: number; dx: number; dy: number; life: number }[] = [];
  const MAX = 90;
  function emit(px: number, py: number, n: number, power: number) {
    for (let i = 0; i < n && sparks.length < MAX; i++) {
      const a = Math.random() * 6.283, d = (18 + Math.random() * 40) * power;
      sparks.push({ x: px, y: py, dx: Math.cos(a) * d, dy: Math.sin(a) * d, life: 1 });
    }
  }
  scope.on(window, "pointermove", (e: PointerEvent) => {
    x = e.clientX; y = e.clientY;
    dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    const now = performance.now();
    if (now - last > 60) { last = now; emit(x, y, 1, 0.4); }
    dot.style.opacity = "1"; ring.style.opacity = "1";
  }, { passive: true });
  scope.on(document, "pointerleave", () => { dot.style.opacity = "0"; ring.style.opacity = "0"; });
  scope.on(document, "pointerover", (e: PointerEvent) => {
    const hot = (e.target as Element).closest?.("a, button, .spine, .tape, .book, .card.spot, .ev");
    ring.classList.toggle("hot", !!hot);
  });
  scope.on(document, "pointerdown", (e: PointerEvent) => emit(e.clientX, e.clientY, 10, 1));
  scope.raf(() => {
    rx += (x - rx) * 0.2; ry += (y - ry) * 0.2;
    ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= 0.04; s.x += s.dx * 0.04; s.y += s.dy * 0.04;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      g.globalAlpha = s.life; g.fillStyle = "#7fd8ff";
      g.beginPath(); g.arc(s.x, s.y, 2.5, 0, 6.283); g.fill();
    }
    g.globalAlpha = 1;
  });
}
