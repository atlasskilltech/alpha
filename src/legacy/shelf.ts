/**
 * Port of static/shelf.js: events as a 3D bookshelf with three shelves (All Events, Indoor, Outdoor).
 * Spines rise into place in 3D, float, follow the pointer, and pull forward when chosen.
 */
import { esc, kindLabel, rulesButton, showRules, statusPill, tagsHtml, Scope } from "./common";
import { sportOf, eventPhoto, eventScene } from "./eventArt";

export interface ShelfEvent {
  slug: string; name: string; group_name: string; kind: string; team_min: number; team_max: number;
  description?: string; reg_status?: string; status_label?: string;
  gender?: string; one_per_college?: number; capacity?: number; rules?: string | null;
}

function indoorArt() {
  return `<svg viewBox="0 0 200 200" aria-hidden="true">
      <g fill="none" stroke="#eaf4ff" stroke-width="5" stroke-linecap="round">
        <ellipse cx="82" cy="88" rx="44" ry="52"/><line x1="82" y1="140" x2="82" y2="176"/><line x1="66" y1="176" x2="98" y2="176"/></g>
      <circle cx="150" cy="142" r="20" fill="none" stroke="#38e1ff" stroke-width="4"/>
      <path d="M140 142 h20 M150 132 v20" stroke="#38e1ff" stroke-width="2"/>
      <path d="M20 40 q30 -20 60 0 M22 60 q28 -18 56 0" fill="none" stroke="rgba(127,216,255,.6)" stroke-width="2"/></svg>`;
}
function outdoorArt() {
  return `<svg viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="92" r="52" fill="none" stroke="#eaf4ff" stroke-width="5"/>
      <polygon points="100,62 117,75 111,96 89,96 83,75" fill="none" stroke="#38e1ff" stroke-width="3"/>
      <path d="M100 62 V40 M117 75 L140 66 M111 96 L128 116 M89 96 L72 116 M83 75 L60 66" stroke="#7fd8ff" stroke-width="2.5" fill="none"/>
      <path d="M30 186 L60 150 H140 L170 186 Z" fill="rgba(47,123,255,.25)" stroke="#2f7bff" stroke-width="3"/></svg>`;
}
function allArt() {
  return `<svg viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="58" fill="none" stroke="#eaf4ff" stroke-width="4" stroke-dasharray="6 8"/>
      <circle cx="78" cy="96" r="30" fill="none" stroke="#38e1ff" stroke-width="4"/>
      <circle cx="132" cy="118" r="20" fill="none" stroke="#2f7bff" stroke-width="4"/>
      <path d="M70 96 h16 M78 88 v16" stroke="#7fd8ff" stroke-width="2.5"/></svg>`;
}

const SHELVES = [
  { key: "__all__", label: "ALL EVENTS", art: allArt },
  { key: "Indoor Sports", label: "INDOOR", art: indoorArt },
  { key: "Outdoor Sports", label: "OUTDOOR", art: outdoorArt },
];

type View = "shelf" | "book" | "list";
type ShelfState = { alphaShelf?: { v: View; g: string } } & Record<string, unknown>;

/** Sets up the shelf and returns the function home.ts calls with the event list (window.renderShelf in the original). */
export function initShelf(scope: Scope) {
  let EVENTS: ShelfEvent[] = [], view: View = "shelf", group = "__all__";
  let alive = true;
  scope.add(() => { alive = false; });
  const box = () => document.getElementById("eventsBox");
  const listFor = (g: string) => EVENTS.filter((e) => e.slug !== "cl-meet" && (g === "__all__" || e.group_name === g));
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
    if (!st || !box()) return; // leaving the events section: the browser handles it
    view = st.v; group = st.g || group; render();
  });

  function tape(e: ShelfEvent, i: number, showGroup: boolean) {
    const open = e.reg_status === "open";
    const sport = sportOf(e), photo = eventPhoto(sport);
    return `<article class="card tape spot${photo ? " has-photo" : ""}${sport ? " sport-" + sport : ""}" style="--d:${i * 70}ms">
      ${photo}
      <div class="tape-top"><span>${String(i + 1).padStart(2, "0")}${showGroup ? " · " + esc(e.group_name) : ""}</span><span>${esc(kindLabel(e))}</span></div>
      <h3 class="tape-name">${esc(e.name)}</h3>
      ${eventScene(sport)}
      ${tagsHtml(e)}
      ${e.description ? `<p class="tape-desc">${esc(e.description)}</p>` : ""}
      <div class="tape-foot">${statusPill(e)}<span class="tape-actions">${rulesButton(e)}${open ? '<a class="btn btn-primary btn-sm" href="/rep">Register</a>' : ""}</span></div>
    </article>`;
  }

  // smooth pointer tilt: one transform per animation frame, eased, stops when settled
  function tilt(stage: HTMLElement | null, el: HTMLElement | null, maxX: number, maxY: number) {
    if (!stage || !el) return;
    let tx = 0, ty = 0, cx = 0, cy = 0, run = false;
    const step = () => {
      if (!alive) return;
      cx += (tx - cx) * 0.12; cy += (ty - cy) * 0.12;
      el.style.transform = `rotateX(${cy.toFixed(2)}deg) rotateY(${cx.toFixed(2)}deg)`;
      if (Math.abs(tx - cx) > 0.02 || Math.abs(ty - cy) > 0.02) requestAnimationFrame(step); else run = false;
    };
    const kick = () => { if (!run) { run = true; requestAnimationFrame(step); } };
    stage.addEventListener("pointermove", (e) => {
      const r = stage.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * maxX;
      ty = -((e.clientY - r.top) / r.height - 0.5) * maxY;
      kick();
    }, { passive: true });
    stage.addEventListener("pointerleave", () => { tx = 0; ty = 0; kick(); });
  }

  function renderShelf() {
    const spines = SHELVES.map((s, i) => `
      <div class="spine-wrap" style="--i:${i}">
        <div class="spine-body">
          <button class="spine" type="button" data-open-group="${s.key}">
            <span class="spine-title">${s.label}</span>
            <span class="spine-sub">${listFor(s.key).length} events</span>
          </button>
        </div>
      </div>`).join("");
    box()!.innerHTML = `<div class="shelf-stage" id="shelfStage">
        <div class="shelf-row" id="shelfRow">${spines}</div>
        <div class="shelf-plank"></div>
      </div>
      `;
    tilt(document.getElementById("shelfStage"), document.getElementById("shelfRow"), 14, 10);
  }

  function renderBook() {
    const s = shelfOf(group);
    box()!.innerHTML = `<div class="book-stage" id="bookStage">
      <div class="book" id="book">
        <div class="cover">
          <div class="cover-art">${s.art()}</div>
          <div class="cover-title">${s.label}</div>
          <div class="cover-meta">${listFor(group).length} events</div>
          <button class="btn btn-primary take-field" type="button" data-open-list><span>Take the field</span></button>
        </div>
        <div class="pages"></div>
      </div>
    </div>
    <button class="btn btn-ghost btn-sm back" type="button" data-back>← Back to shelves</button>`;
    tilt(document.getElementById("bookStage"), document.getElementById("book"), 16, 12);
  }

  function renderList() {
    const items = listFor(group), s = shelfOf(group);
    box()!.innerHTML = `<div class="tape-page">
      <div class="tape-head">
        <button class="btn btn-ghost btn-sm" type="button" data-back>← Shelves</button>
        <h3>${s.label}</h3>
        <span class="pill">${items.length} events</span>
      </div>
      <div class="tape-grid">${items.map((e, i) => tape(e, i, group === "__all__")).join("") || '<div class="muted">No events here yet.</div>'}</div>
    </div>`;
    // the sport scenes are SMIL animations, which CSS cannot stop: pause them for reduced motion
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
      box()!.querySelectorAll<SVGSVGElement>(".tape-scene svg").forEach((svg) => svg.pauseAnimations());
  }

  function render() {
    const bx = box();
    if (!bx) return;
    if (view === "shelf") renderShelf(); else if (view === "book") renderBook(); else renderList();
    bx.classList.remove("fade"); void bx.offsetWidth; bx.classList.add("fade");
    window.scrollTo({ top: bx.getBoundingClientRect().top + scrollY - 120, behavior: "smooth" });
  }

  const b = box();
  if (b) scope.on(b, "click", (e: MouseEvent) => {
    const t = e.target as Element;
    const pick = t.closest<HTMLElement>("[data-open-group]");
    const take = t.closest("[data-open-list]");
    const back = t.closest("[data-back]");
    const rules = t.closest<HTMLElement>("[data-rules]");
    if (rules) { const ev = EVENTS.find((x) => x.slug === rules.dataset.rules); if (ev) showRules(ev); return; }
    if (pick) {
      group = pick.dataset.openGroup!;
      const wrap = pick.closest(".spine-wrap"), row = document.getElementById("shelfRow");
      if (row) row.classList.add("picking");
      if (wrap) wrap.classList.add("pulled");
      scope.timeout(() => commit("book", "push"), 260);
    }
    if (take) {
      const book = document.getElementById("book");
      if (book) book.classList.add("open");
      scope.timeout(() => commit("list", "push"), 200);
    }
    if (back) {
      if (hs().alphaShelf) history.back(); // popstate draws the previous view
      else commit(view === "list" ? "book" : "shelf", "none");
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
