// Port of static/fx.js. Particle field, cursor glow, 3D tilt, magnetic buttons, scroll reveal,
// hero parallax and scroll progress. Respects reduced-motion and touch devices.
import type { Scope } from "./common";

export const REVEAL_SEL = ".ev, .card.step, .stat, .shot, .clm, .legacy-stats .stat, .section-head, h2, .lead, .eyebrow, .clm-roles .role";

/** Adds the scroll-reveal to elements (also used for content that arrives later, e.g. the gallery). */
export function reveal(scope: Scope, els: Element[]) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  els.forEach((el, i) => { el.classList.add("reveal"); (el as HTMLElement).style.setProperty("--d", (i % 6) * 70 + "ms"); });
  if (reduce || !("IntersectionObserver" in window)) { els.forEach((el) => el.classList.add("in")); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
  }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  els.forEach((el) => io.observe(el));
  scope.add(() => io.disconnect());
}

export function initFx(scope: Scope) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(pointer: fine)").matches;
  const small = innerWidth < 768;

  const bar = document.createElement("div");
  bar.className = "progress";
  document.body.appendChild(bar);
  scope.add(() => bar.remove());

  reveal(scope, [...document.querySelectorAll(REVEAL_SEL)]);
  if (reduce) return;

  const title = document.querySelector<HTMLElement>(".hero-title");
  const hero = document.querySelector(".hero");
  let ticking = false;
  const onScroll = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
    if (title && scrollY < innerHeight * 1.2) {
      title.style.transform = `translate3d(0, ${scrollY * 0.22}px, 0) scale(${1 - scrollY / 4000})`;
      title.style.opacity = String(Math.max(0, 1 - scrollY / 700));
    }
    ticking = false;
  };
  // the particle field rests while the page scrolls, so scrolling gets the whole frame
  let scrolling = false, scrollEnd = 0;
  scope.on(window, "scroll", () => {
    scrolling = true; clearTimeout(scrollEnd); scrollEnd = window.setTimeout(() => { scrolling = false; }, 140);
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  scope.add(() => clearTimeout(scrollEnd));
  onScroll();

  const cv = document.querySelector<HTMLCanvasElement>(".fx-canvas");
  if (cv) {
    const ctx = cv.getContext("2d")!;
    let W = 0, H = 0;
    const N = small ? 28 : 60;
    const resize = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
    resize(); scope.on(window, "resize", resize);
    const pts = Array.from({ length: N }, () => ({ x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25, r: Math.random() * 1.6 + 0.4 }));
    let lastDraw = 0;
    scope.raf((now) => {
      if (document.hidden || scrolling) return;
      if (now - lastDraw < 30) return; // about 30 frames a second is plenty for slow drifting dots
      const k = lastDraw ? Math.min(3, (now - lastDraw) / 16.7) : 1; // same drifting speed as at 60 frames a second
      lastDraw = now;
      ctx.clearRect(0, 0, W, H);
      for (const p of pts) {
        p.x += p.vx * k; p.y += p.vy * k;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283);
        ctx.fillStyle = "rgba(120,210,255,.75)"; ctx.fill();
      }
      if (!small) for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j], dx = a.x - b.x, dy = a.y - b.y, d = dx * dx + dy * dy;
        if (d < 14000) {
          ctx.strokeStyle = `rgba(47,123,255,${(1 - d / 14000) * 0.22})`;
          ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    });
  }

  if (!fine) return;

  const glow = document.querySelector<HTMLElement>(".cursor-glow");
  let gx = 0, gy = 0, tx = 0, ty = 0;
  if (glow) {
    scope.on(window, "pointermove", (e: PointerEvent) => { tx = e.clientX; ty = e.clientY; glow.classList.add("on"); }, { passive: true });
    scope.raf(() => { gx += (tx - gx) * 0.18; gy += (ty - gy) * 0.18; glow.style.transform = `translate3d(${gx}px, ${gy}px, 0) translate(-50%,-50%)`; });
  }

  const tiltSel = ".ev, .card.step, .shot, .stat, .tilt-box";
  scope.on(document, "pointermove", (e: PointerEvent) => {
    const el = (e.target as Element).closest?.(tiltSel) as HTMLElement | null;
    if (el) {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty("--mx", x * 100 + "%"); el.style.setProperty("--my", y * 100 + "%");
      el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 9}deg) rotateY(${(x - 0.5) * 11}deg) translateZ(6px)`;
    }
    if (title && hero && hero.contains(e.target as Node)) {
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      title.style.setProperty("--rx", -y * 10 + "deg"); title.style.setProperty("--ry", x * 14 + "deg");
    }
  }, { passive: true });
  scope.on(document, "pointerout", (e: PointerEvent) => {
    const el = (e.target as Element).closest?.(tiltSel) as HTMLElement | null;
    if (el && !el.contains(e.relatedTarget as Node)) el.style.transform = "";
  });

  scope.on(document, "pointermove", (e: PointerEvent) => {
    const b = (e.target as Element).closest?.(".magnet, .btn-primary") as HTMLElement | null;
    document.querySelectorAll<HTMLElement>(".magnet.pulled").forEach((m) => { if (m !== b) { m.classList.remove("pulled"); m.style.transform = ""; } });
    if (!b) return;
    const r = b.getBoundingClientRect();
    b.classList.add("pulled");
    b.style.transform = `translate(${((e.clientX - r.left) / r.width - 0.5) * 10}px, ${((e.clientY - r.top) / r.height - 0.5) * 6}px)`;
  }, { passive: true });
}
