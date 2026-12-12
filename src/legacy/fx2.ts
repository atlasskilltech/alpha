// Port of static/fx2.js. Text scramble on headings, spotlight inside cards, orbit paused off-screen.
import type { Scope } from "./common";

const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#/";
export function scramble(el: HTMLElement & { dataset: DOMStringMap }) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (el.dataset.done || reduce) return;
  el.dataset.done = "1";
  const final = el.textContent || "";
  let frame = 0;
  const total = 18;
  const id = setInterval(() => {
    frame++;
    el.textContent = final.split("").map((c, i) => (c === " " || i < (frame / total) * final.length ? c : chars[Math.floor(Math.random() * chars.length)])).join("");
    if (frame >= total) { clearInterval(id); el.textContent = final; }
  }, 38);
}

export function initFx2(scope: Scope) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(pointer: fine)").matches;

  const heads = document.querySelectorAll<HTMLElement>("section h2");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { scramble(e.target as HTMLElement); io.unobserve(e.target); }
    }), { threshold: 0.6 });
    heads.forEach((h) => io.observe(h));
    scope.add(() => io.disconnect());
  }

  if (fine && !reduce) {
    document.querySelectorAll(".card").forEach((c) => c.classList.add("spot"));
    scope.on(document, "pointermove", (e: PointerEvent) => {
      const el = (e.target as Element).closest?.(".card.spot") as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--sx", e.clientX - r.left + "px");
      el.style.setProperty("--sy", e.clientY - r.top + "px");
    }, { passive: true });
  }

  const orbit = document.querySelector<HTMLElement>(".orbit");
  if (orbit && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(([en]) => { orbit.style.animationPlayState = en.isIntersecting ? "running" : "paused"; });
    io.observe(orbit);
    scope.add(() => io.disconnect());
  }
}
