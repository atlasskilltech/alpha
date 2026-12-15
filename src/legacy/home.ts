/** Port of static/home.js: event names strip + orbit, registration status, gallery, lightbox, hero video. */
import { api, esc, statusPill, Scope } from "./common";
import type { ShelfEvent } from "./shelf";
import { media } from "@/lib/media";

// Scrolling strip and orbit always show the current event names (no hard-coded list)
function paintNames(list: ShelfEvent[]) {
  const names = list.filter((e) => e.slug !== "cl-meet").map((e) => e.name);
  const row = names.map((n) => `<span>${esc(n)}</span>`).join("");
  const m = document.getElementById("marquee");
  if (m) m.innerHTML = row + row;
  const o = document.getElementById("orbit");
  if (o) {
    const n = names.length || 1;
    o.style.setProperty("--n", String(n));
    o.style.setProperty("--r", Math.max(260, n * 28) + "px");
    o.style.setProperty("--r-m", Math.max(200, n * 17) + "px");
    o.innerHTML = names.map((nm, i) => `<span style="--i:${i}">${esc(nm)}</span>`).join("");
  }
}

export function initHome(scope: Scope, renderShelf: (list: ShelfEvent[]) => void) {
  let alive = true;
  scope.add(() => { alive = false; });

  async function loadEvents() {
    try {
      const all = await api<ShelfEvent[]>("/api/events");
      if (!alive) return;
      paintNames(all);
      renderShelf(all);
      const anyOpen = all.some((e) => e.reg_status === "open");
      document.getElementById("regDot")!.className = anyOpen ? "dot" : "dot soon";
      document.getElementById("regText")!.textContent = anyOpen ? "Registration is open" : "Coming soon";
      const cl = all.find((e) => e.slug === "cl-meet");
      if (cl) document.getElementById("clmBtnWrap")!.innerHTML = cl.reg_status === "open"
        ? '<a href="/rep" class="btn btn-primary">Register via CL / ACL</a>'
        : statusPill(cl);
    } catch {
      const eb = document.getElementById("eventsBox");
      if (eb && alive) eb.innerHTML = `<div class="card" style="padding:30px">Could not load events. Please refresh.</div>`;
    }
  }

  // Gallery: legacy photos with varied tile sizes
  const PHOTOS = Array.from({ length: 12 }, (_, i) => media(`photos/legacy-${String(i + 1).padStart(2, "0")}.webp`));
  const SIZES = ["w2", "", "", "", "", "h2", "", "", "w2", "", "", ""];
  const gallery = document.getElementById("gallery");
  if (gallery) {
    gallery.innerHTML = PHOTOS.map((src, i) =>
      `<figure class="shot ${SIZES[i] || ""}" data-src="${src}"><img src="${src}" loading="lazy" decoding="async" alt="ALPHA legacy moment ${i + 1}"></figure>`).join("");
    scope.on(gallery, "click", (e: MouseEvent) => {
      const f = (e.target as Element).closest<HTMLElement>(".shot"); if (!f) return;
      const lb = document.createElement("div"); lb.className = "lightbox";
      lb.innerHTML = `<img src="${f.dataset.src}" alt="">`;
      lb.onclick = () => lb.remove();
      document.body.appendChild(lb);
    });
    scope.add(() => document.querySelectorAll(".lightbox").forEach((l) => l.remove()));
  }

  // Hero videos (the background and the one inside the ALPHA letters): they start at 18s and always loop
  // back to 18s, and pause when off-screen to avoid wasting battery and CPU
  const HERO_START = 18;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const heroVideos = [document.getElementById("heroVideo"), document.querySelector(".ht-video")]
    .filter((x): x is HTMLVideoElement => x instanceof HTMLVideoElement);
  for (const v of heroVideos) {
    v.muted = true;
    const toStart = () => { if (v.duration > HERO_START) v.currentTime = HERO_START; };
    if (v.readyState >= 1) { if (v.currentTime < HERO_START - 0.5) toStart(); }
    else scope.on(v, "loadedmetadata", () => { if (v.currentTime < HERO_START - 0.5) toStart(); }, { once: true });
    scope.on(v, "timeupdate", () => { if (v.duration && v.currentTime >= v.duration - 0.3) toStart(); });
    scope.on(v, "ended", () => { toStart(); if (!reduce) v.play().catch(() => {}); });
    if (reduce) { v.pause(); continue; }
    const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.15 });
    io.observe(v);
    scope.add(() => io.disconnect());
    scope.on(document, "visibilitychange", () => (document.hidden ? v.pause() : v.play().catch(() => {})));
  }

  loadEvents();
}
