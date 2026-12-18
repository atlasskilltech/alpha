/**
 * "Pick your arena": a 3D carousel of three arenas (All Events, Indoor, Outdoor; design 02 on /arena-designs).
 * The front card opens that arena's event cards straight away; a side card turns to the front.
 */
import { esc, cardRulesButton, cardTagsHtml, showCardRules, statusPill, Scope } from "./common";
import { eventCards, type EventCard } from "@/lib/eventFamilies";
import { sportOf, eventPhoto, eventScene } from "./eventArt";
import { media } from "@/lib/media";

export interface ShelfEvent {
  slug: string; name: string; group_name: string; kind: string; team_min: number; team_max: number;
  description?: string; reg_status?: string; status_label?: string; reg_open?: boolean;
  gender?: string; one_per_college?: number; capacity?: number; rules?: string | null;
}

const SHELVES = [
  { key: "__all__", label: "ALL EVENTS", title: "All Events", tag: "Every arena, one pass", photo: "f1-simulator" },
  { key: "Indoor Sports", label: "INDOOR", title: "Indoor", tag: "Consoles, sims & tables", photo: "valorant" },
  { key: "Outdoor Sports", label: "OUTDOOR", title: "Outdoor", tag: "Turf, courts & nets", photo: "arena-outdoor" },
];

type View = "shelf" | "book" | "list"; // "book" (the old cover card) only in old history entries
type ShelfState = { alphaShelf?: { v: View; g: string } } & Record<string, unknown>;

/** Sets up the shelf and returns the function home.ts calls with the event list (window.renderShelf in the original). */
export function initShelf(scope: Scope) {
  let EVENTS: ShelfEvent[] = [], view: View = "shelf", group = "__all__";
  const box = () => document.getElementById("eventsBox");
  const listFor = (g: string) => eventCards(EVENTS.filter((e) => e.slug !== "cl-meet" && (g === "__all__" || e.group_name === g)));
  const shelfOf = (g: string) => SHELVES.find((s) => s.key === g) || SHELVES[0];
  // Next.js keeps its own data in history.state, so the shelf adds its key next to it.
  const hs = (): ShelfState => (history.state && typeof history.state === "object" ? history.state : {});

  // every view change is a history entry, so the browser Back button steps back through the shelves
  function commit(v: View, mode: "push" | "none") {
    view = v;
    if (mode === "push") history.pushState({ ...hs(), alphaShelf: { v, g: group } }, "", location.href);
    render();
  }
  scope.on(window, "popstate", (e: PopStateEvent) => {
    const st = e.state && (e.state as ShelfState).alphaShelf;
    if (!box()) return;
    // an entry without the shelf key is the page as first opened (e.g. /#events, where Next.js rewrites the
    // state after the shelf set it): that is the carousel
    const v: View = st ? st.v : "shelf";
    if (v === view && (!st || st.g === group)) return;
    view = v; group = (st && st.g) || group; render();
  });

  // one card per event; an event with categories (e.g. Spin and Smash) lists them and the form asks which one
  function tape(c: EventCard<ShelfEvent>, i: number) {
    const open = c.reg_status === "open";
    const sport = sportOf(c.cats[0].ev), photo = eventPhoto(sport);
    return `<article class="card tape spot${photo ? " has-photo" : ""}${sport ? " sport-" + sport : ""}" style="--d:${i * 70}ms">
      ${photo}
      <h3 class="tape-name">${esc(c.name)}</h3>
      ${c.sport ? `<p class="tape-sport">${esc(c.sport)}</p>` : ""}
      ${eventScene(sport)}
      ${cardTagsHtml(c)}
      <div class="tape-foot">${statusPill(c)}<span class="tape-actions">${cardRulesButton(c)}${open ? `<a class="btn btn-primary btn-sm" href="/rep/register?e=${encodeURIComponent(c.key)}">Register</a>` : ""}</span></div>
    </article>`;
  }

  // carousel: which arena is in front, and the auto-turn (stops once the visitor touches it)
  let front = 0, autoTurn = 0;
  const stopTurn = () => { if (autoTurn) { clearInterval(autoTurn); autoTurn = 0; } };
  scope.add(stopTurn);
  function placeCards() {
    const n = SHELVES.length;
    document.querySelectorAll<HTMLElement>("#arenaRing .ar-card").forEach((c, i) => {
      let off = (((i - front) % n) + n) % n; if (off > n / 2) off -= n; // -1 left, 0 front, 1 right
      c.style.setProperty("--off", String(off)); c.style.zIndex = String(10 - Math.abs(off));
      c.classList.toggle("on", off === 0); c.dataset.off = String(off);
      c.setAttribute("aria-label", off === 0 ? `Open ${SHELVES[i].title}: ${listFor(SHELVES[i].key).length} events` : `Show ${SHELVES[i].title}`);
    });
    document.querySelectorAll<HTMLElement>("#arenaRing .ar-dots i").forEach((d, i) => d.classList.toggle("on", i === front));
  }
  const turn = (d: number) => { front = (front + d + SHELVES.length) % SHELVES.length; placeCards(); };

  function renderShelf() {
    stopTurn();
    const photo = (f: string) => `<img class="ar-img" src="${media(`events/${f}.webp`)}" alt="" loading="lazy" decoding="async"
      onerror="this.onerror=null;this.src='/static/media/events/${f}.webp'">`;
    box()!.innerHTML = `<div class="arena-ring" id="arenaRing">
        <div class="ar-floor" aria-hidden="true"></div>
        <div class="ar-stage">${SHELVES.map((s) => `
          <button class="ar-card" type="button" data-arena="${s.key}">
            ${photo(s.photo)}<span class="ar-shade" aria-hidden="true"></span>
            <span class="ar-count">${String(listFor(s.key).length).padStart(2, "0")}<small>events</small></span>
            <span class="ar-title">${s.title}</span>
            <span class="ar-tag">${s.tag}</span>
            <span class="ar-go" aria-hidden="true">Explore <i>→</i></span>
          </button>`).join("")}
        </div>
        <div class="ar-ctrl">
          <button type="button" class="btn btn-ghost btn-sm" data-turn="-1" aria-label="Previous arena">←</button>
          <span class="ar-dots" aria-hidden="true">${SHELVES.map(() => "<i></i>").join("")}</span>
          <button type="button" class="btn btn-ghost btn-sm" data-turn="1" aria-label="Next arena">→</button>
        </div>
      </div>`;
    placeCards();
    const ring = document.getElementById("arenaRing")!;
    ring.addEventListener("pointerenter", stopTurn);
    ring.addEventListener("focusin", stopTurn);
    // phones: swipe left / right turns the carousel
    let x0 = 0, y0 = 0;
    ring.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; stopTurn(); }, { passive: true });
    ring.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) turn(dx < 0 ? 1 : -1);
    }, { passive: true });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) autoTurn = window.setInterval(() => turn(1), 3200);
  }

  function renderList() {
    const items = listFor(group), s = shelfOf(group);
    box()!.innerHTML = `<div class="tape-page">
      <div class="tape-head">
        <button class="btn btn-ghost btn-sm" type="button" data-back>← Shelves</button>
        <h3>${s.label}</h3>
        <span class="pill">${items.length} events</span>
      </div>
      <div class="tape-grid">${items.map((e, i) => tape(e, i)).join("") || '<div class="muted">No events here yet.</div>'}</div>
    </div>`;
    // the sport scenes are SMIL animations, which CSS cannot stop: pause them for reduced motion
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
      box()!.querySelectorAll<SVGSVGElement>(".tape-scene svg").forEach((svg) => svg.pauseAnimations());
  }

  function render() {
    const bx = box();
    if (!bx) return;
    if (view === "shelf") renderShelf(); else renderList(); // an old "book" history entry shows the list
    bx.classList.remove("fade"); void bx.offsetWidth; bx.classList.add("fade");
    if (view === "shelf") stopTurn(); // coming back: keep the arena that was picked in front, no auto-turn
    window.scrollTo({ top: bx.getBoundingClientRect().top + scrollY - 120, behavior: "smooth" });
  }

  const b = box();
  if (b) scope.on(b, "click", (e: MouseEvent) => {
    const t = e.target as Element;
    const back = t.closest("[data-back]");
    const rules = t.closest<HTMLElement>("[data-rules]");
    if (rules) { const c = listFor("__all__").find((x) => x.key === rules.dataset.rules); if (c) showCardRules(c); return; }
    const arena = t.closest<HTMLElement>("[data-arena]"), turnBtn = t.closest<HTMLElement>("[data-turn]");
    if (turnBtn) { stopTurn(); turn(Number(turnBtn.dataset.turn)); return; }
    if (arena) {
      stopTurn();
      const off = Number(arena.dataset.off || 0);
      if (off !== 0) { turn(off); return; }
      group = arena.dataset.arena!;
      commit("list", "push"); // straight to the event cards
      return;
    }
    if (back) {
      if (hs().alphaShelf) history.back(); // popstate draws the previous view
      else commit("shelf", "none");
    }
  });

  return function renderShelfWith(list: ShelfEvent[]) {
    EVENTS = list || [];
    if (!box()) return;
    const st = hs().alphaShelf;
    if (!st) history.replaceState({ ...hs(), alphaShelf: { v: view, g: group } }, "", location.href);
    else if (view === "shelf" && st.v !== "shelf") { view = st.v; group = st.g || group; }
    if (view === "shelf") renderShelf(); else render();
  };
}
