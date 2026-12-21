/** Port of static/home.js: event names strip + radar, registration status, gallery, lightbox, hero video. */
import { api, esc, Scope } from "./common";
import type { ShelfEvent } from "./shelf";
import { reveal } from "./fx";
import { setRadarNames } from "./radar";
import { eventCards } from "@/lib/eventFamilies";
import { mediaUrl } from "@/lib/api";
import { DEFAULT_GALLERY, type GalleryItem } from "@/lib/gallery";

// Scrolling strip and radar always show the current event names (no hard-coded list)
function paintNames(list: ShelfEvent[]) {
  const names = list.filter((e) => e.slug !== "cl-meet").map((e) => e.name);
  const row = names.map((n) => `<span>${esc(n)}</span>`).join("");
  const m = document.getElementById("marquee");
  if (m) m.innerHTML = row + row;
  setRadarNames(eventCards(list.filter((e) => e.slug !== "cl-meet")).map((c) => c.name));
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
    } catch {
      const eb = document.getElementById("eventsBox");
      if (eb && alive) eb.innerHTML = `<div class="card" style="padding:30px">Could not load events. Please refresh.</div>`;
    }
  }

  // Gallery: photos and videos set in the admin portal (Legacy Gallery), in its order and tile sizes
  const gallery = document.getElementById("gallery");
  if (gallery) {
    // the built-in legacy photos also have a 640px copy (photos/sm/): phones and small tiles load that one
    const small = (url: string) => {
      const m = url.match(/^(.*\/media\/photos\/)([\w-]+\.webp)$/);
      return m ? ` srcset="${esc(m[1])}sm/${esc(m[2])} 640w, ${esc(url)} 1280w" sizes="(max-width: 768px) 50vw, 25vw" onerror="this.removeAttribute('srcset')"` : "";
    };
    const paint = (list: GalleryItem[]) => {
      const items = list.map((it) => ({ ...it, url: mediaUrl(it.url) }));
      gallery.innerHTML = items.map((it, i) => `<figure class="shot ${it.size || ""}${it.kind === "video" ? " is-video" : ""}" data-src="${esc(it.url)}" data-kind="${it.kind}">${it.kind === "video"
        ? `<video src="${esc(it.url)}" muted loop playsinline autoplay preload="metadata" aria-label="ALPHA legacy video ${i + 1}"></video><span class="shot-play" aria-hidden="true">&#9654;</span>`
        : `<img src="${esc(it.url)}"${small(it.url)} loading="lazy" decoding="async" alt="ALPHA legacy moment ${i + 1}">`}</figure>`).join("");
      reveal(scope, [...gallery.querySelectorAll(".shot")]);
    };
    api<GalleryItem[]>("/api/gallery")
      .then((items) => { if (alive) paint(Array.isArray(items) ? items : DEFAULT_GALLERY); })
      .catch(() => { if (alive) paint(DEFAULT_GALLERY); });
    scope.on(gallery, "click", (e: MouseEvent) => {
      const f = (e.target as Element).closest<HTMLElement>(".shot"); if (!f) return;
      const lb = document.createElement("div"); lb.className = "lightbox";
      lb.innerHTML = f.dataset.kind === "video"
        ? `<video src="${esc(f.dataset.src || "")}" controls autoplay playsinline></video>`
        : `<img src="${esc(f.dataset.src || "")}" alt="">`;
      lb.onclick = (ev) => { if ((ev.target as Element).tagName !== "VIDEO") lb.remove(); };
      document.body.appendChild(lb);
    });
    scope.add(() => document.querySelectorAll(".lightbox").forEach((l) => l.remove()));
  }

  // Hero video (the background, also shown inside the ALPHA letters): they play from HERO_START and always
  // loop back to it, and pause when off-screen to avoid wasting battery and CPU
  const HERO_START = 0;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // (one video only: the ALPHA letters draw its frames, see heroTitle.ts)
  const heroVideos = [document.getElementById("heroVideo")]
    .filter((x): x is HTMLVideoElement => x instanceof HTMLVideoElement);
  // they start once the page has finished loading (plus a moment), so the first screen isn't slowed down by them
  let heroReady = false;
  const visible = new Map<HTMLVideoElement, boolean>();
  const startHero = () => {
    if (heroReady || !alive) return;
    heroReady = true;
    for (const v of heroVideos) { v.preload = "auto"; if (!reduce && visible.get(v) !== false) v.play().catch(() => {}); }
  };
  if (document.readyState === "complete") scope.timeout(startHero, 600);
  else scope.on(window, "load", () => scope.timeout(startHero, 600), { once: true });
  scope.timeout(startHero, 6000); // a very slow page: start anyway
  for (const v of heroVideos) {
    v.muted = true;
    const toStart = () => { if (v.duration > HERO_START) v.currentTime = HERO_START; };
    if (v.readyState >= 1) { if (v.currentTime < HERO_START - 0.5) toStart(); }
    else scope.on(v, "loadedmetadata", () => { if (v.currentTime < HERO_START - 0.5) toStart(); }, { once: true });
    scope.on(v, "timeupdate", () => { if (v.duration && v.currentTime >= v.duration - 0.3) toStart(); });
    scope.on(v, "ended", () => { toStart(); if (!reduce) v.play().catch(() => {}); });
    if (reduce) { v.pause(); continue; }
    const io = new IntersectionObserver(([en]) => {
      visible.set(v, en.isIntersecting);
      if (!heroReady) return;
      if (en.isIntersecting) v.play().catch(() => {}); else v.pause();
    }, { threshold: 0.15 });
    io.observe(v);
    scope.add(() => io.disconnect());
    scope.on(document, "visibilitychange", () => (document.hidden ? v.pause() : heroReady && v.play().catch(() => {})));
  }

  // Aftermovie: keeps playing on loop by itself (muted, so the browser allows it) while it is on screen
  const after = document.querySelector<HTMLVideoElement>(".aftermovie video");
  if (after) {
    after.muted = true; after.loop = true;
    let afterOn = false;
    const playAfter = () => { if (afterOn && !document.hidden) { after.preload = "auto"; after.play().catch(() => {}); } };
    if (reduce) after.pause();
    else {
      const aio = new IntersectionObserver(([en]) => {
        afterOn = en.isIntersecting;
        if (afterOn) playAfter(); else after.pause();
      }, { rootMargin: "200px 0px", threshold: 0.01 });
      aio.observe(after);
      scope.add(() => aio.disconnect());
      scope.on(document, "visibilitychange", () => (document.hidden ? after.pause() : playAfter()));
      scope.on(after, "ended", () => { after.currentTime = 0; playAfter(); });
    }
  }

  loadEvents();
}
