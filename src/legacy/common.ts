/**
 * Shared helpers for every ALPHA page: a TypeScript port of the original static/common.js.
 * The page scripts in src/legacy/* are ports of the original static/*.js files. They run after
 * React has rendered the same markup as the original HTML, so the look and motion are identical.
 */
import qrcode from "qrcode-generator";
import { legacyApi } from "@/lib/api";
import { genderTag } from "@/lib/eventRules";
import { cardRules, type EventCard } from "@/lib/eventFamilies";
import { initCursor } from "./cursor";

export const api = legacyApi;
export type Cleanup = () => void;

/** Collects listeners/timers so a page script can be undone when React leaves the page. */
export class Scope {
  private fns: Cleanup[] = [];
  add(fn: Cleanup) { this.fns.push(fn); }
  on<K extends keyof WindowEventMap>(t: Window, type: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions | boolean): void;
  on<K extends keyof DocumentEventMap>(t: Document, type: K, fn: (e: DocumentEventMap[K]) => void, opts?: AddEventListenerOptions | boolean): void;
  on(t: EventTarget, type: string, fn: (e: any) => void, opts?: AddEventListenerOptions | boolean): void; // eslint-disable-line @typescript-eslint/no-explicit-any
  on(t: EventTarget, type: string, fn: (e: any) => void, opts?: AddEventListenerOptions | boolean) { // eslint-disable-line @typescript-eslint/no-explicit-any
    t.addEventListener(type, fn, opts);
    this.fns.push(() => t.removeEventListener(type, fn, opts));
  }
  raf(fn: FrameRequestCallback) {
    let id = 0, alive = true;
    const loop: FrameRequestCallback = (t) => { if (!alive) return; fn(t); id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    this.fns.push(() => { alive = false; cancelAnimationFrame(id); });
  }
  timeout(fn: () => void, ms: number) { const id = setTimeout(fn, ms); this.fns.push(() => clearTimeout(id)); return id; }
  interval(fn: () => void, ms: number) { const id = setInterval(fn, ms); this.fns.push(() => clearInterval(id)); return id; }
  dispose() { this.fns.splice(0).reverse().forEach((f) => { try { f(); } catch { /* ignore */ } }); }
}

export function toast(msg: string, type = "ok", ms = 3400) {
  let t = document.querySelector<HTMLDivElement & { _h?: ReturnType<typeof setTimeout> }>(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
  t.className = "toast " + type;
  t.textContent = msg;
  const el = t;
  requestAnimationFrame(() => el.classList.add("show"));
  clearTimeout(el._h);
  el._h = setTimeout(() => el.classList.remove("show"), ms);
}

export function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function qrSvg(text: string) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}

/** Nav: background on scroll, burger menu. */
export function initNav(scope: Scope) {
  const nav = document.querySelector(".nav");
  const burger = document.querySelector<HTMLButtonElement>(".burger");
  const links = document.querySelector(".links");
  const onScroll = () => nav && nav.classList.toggle("scrolled", window.scrollY > 30);
  scope.on(window, "scroll", onScroll, { passive: true });
  onScroll();
  if (burger && links) {
    scope.on(burger, "click", () => {
      const open = links.classList.toggle("open");
      burger.textContent = open ? "✕" : "☰";
    });
    links.querySelectorAll("a").forEach((a) => scope.on(a, "click", () => {
      links.classList.remove("open");
      burger.textContent = "☰";
    }));
  }
}

export interface EvLike { reg_status?: string; status_label?: string; kind: string; team_min: number; team_max: number }

export function statusPill(ev: { reg_status?: string; status_label?: string }) {
  const cls = ev.reg_status === "open" ? "open" : ev.reg_status === "closed" ? "closed" : "soon";
  return `<span class="pill ${cls}">${esc(ev.status_label || "Coming Soon")}</span>`;
}

export function kindLabel(ev: EvLike) {
  if (ev.kind === "individual") return "Solo";
  if (ev.kind === "pair") return "Pair · 1 CL + 1 ACL";
  if (ev.kind === "team" && ev.team_min === 2 && ev.team_max === 2) return "Doubles · 2 players";
  return ev.team_min === ev.team_max ? `Team · ${ev.team_min} players` : `Team · ${ev.team_min}–${ev.team_max} players`;
}

export interface EvRules extends EvLike {
  name?: string; gender?: string; one_per_college?: number | boolean; capacity?: number; rules?: string | null; registered?: number;
}

/** The settings an organiser set for an event, as short tags: "Girls", "1 per college", "Max 12 teams". */
export function eventTags(ev: EvRules): string[] {
  const out: string[] = [];
  const g = genderTag(ev);
  if (g) out.push(g);
  if (ev.one_per_college) out.push(`1 ${ev.kind === "team" ? "team" : "entry"} per college`);
  if (ev.capacity) out.push(`Max ${ev.capacity} ${ev.kind === "team" ? (ev.team_max === 2 ? "pairs" : "teams") : "players"}`);
  return out;
}
export const tagsHtml = (ev: EvRules, cls = "ev-tags") => {
  const t = eventTags(ev);
  return t.length ? `<div class="${cls}">${t.map((x) => `<span>${esc(x)}</span>`).join("")}</div>` : "";
};
export const rulesButton = (ev: EvRules & { slug?: string }, cls = "btn btn-ghost btn-sm") =>
  ev.rules ? `<button type="button" class="${cls}" data-rules="${esc(ev.slug || "")}">Rules</button>` : "";

/** Rules text to HTML: lines starting with -, * or • become a list, a line ending in ":" a heading. */
export function rulesHtml(text: string) {
  const out: string[] = [];
  let list = false;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const item = line.match(/^[-*•]\s*(.*)$/);
    if (item) { if (!list) { out.push("<ul>"); list = true; } out.push(`<li>${esc(item[1])}</li>`); continue; }
    if (list) { out.push("</ul>"); list = false; }
    if (!line) continue;
    out.push(line.endsWith(":") ? `<h4>${esc(line.slice(0, -1))}</h4>` : `<p>${esc(line)}</p>`);
  }
  if (list) out.push("</ul>");
  return out.join("");
}

/** Opens an event's rules in a dialog (closes on ✕, the backdrop or Escape). */
export function showRules(ev: EvRules, tagList?: string[]) {
  document.querySelector(".rules-modal")?.remove();
  const m = document.createElement("div");
  m.className = "rules-modal";
  const tags = tagList ?? [kindLabel(ev), ...eventTags(ev)];
  m.innerHTML = `<div class="rules-box" role="dialog" aria-modal="true" aria-label="${esc(ev.name || "")} rules">
    <button type="button" class="rules-x" data-close aria-label="Close">✕</button>
    <div class="eyebrow">Rules</div>
    <h2>${esc(ev.name || "")}</h2>
    <div class="ev-tags">${tags.map((x) => `<span>${esc(x)}</span>`).join("")}</div>
    <div class="rules-body">${rulesHtml(ev.rules || "") || '<p class="muted">The organisers have not added rules yet.</p>'}</div>
  </div>`;
  const prev = document.body.style.overflow;
  const close = () => { m.remove(); document.body.style.overflow = prev; document.removeEventListener("keydown", key); };
  const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
  m.addEventListener("click", (e) => { const t = e.target as Element; if (t === m || t.closest("[data-close]")) close(); });
  document.addEventListener("keydown", key);
  document.body.appendChild(m);
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => m.classList.add("show"));
  m.querySelector<HTMLButtonElement>(".rules-x")?.focus();
}

/** If a CL/ACL is logged in, show their college name instead of "CL / ACL login". */
export async function initRepNav() {
  const els = document.querySelectorAll("[data-rep-nav]");
  if (!els.length) return;
  try {
    const me = await api<{ college: string | null }>("/api/rep/nav");
    if (me.college) els.forEach((el) => { el.textContent = me.college; el.classList.add("rep-on"); });
  } catch { /* not logged in: keep the default label */ }
}

/** Managed paragraphs: each [data-cms] box shows the paragraphs the Super Admin wrote for that section. */
export async function loadCms() {
  const boxes = document.querySelectorAll<HTMLElement>("[data-cms]");
  if (!boxes.length) return;
  try {
    const all = await api<Record<string, { body: string }[]>>("/api/content");
    boxes.forEach((b) => {
      const items = all[b.dataset.cms!] || [];
      b.innerHTML = items.map((i) => `<p class="cms-p">${esc(i.body)}</p>`).join("");
      b.hidden = !items.length;
    });
  } catch { boxes.forEach((b) => { b.hidden = true; }); }
}

/** What common.js did on DOMContentLoaded for every page. */
export function initCommon(scope: Scope) {
  initNav(scope);
  initCursor(scope);
  initPhoneFields(scope);
  initRepNav();
  loadCms();
}

// ---------- phone fields: digits only, exactly 10 (every phone box on the site, including ones added later)
const PHONE_SEL = 'input[type="tel"], input[inputmode="tel"], input[name$="phone"], input[id$="Phone"], input[data-phone]';
/** Keeps only the 10 digits of a phone: drops letters and symbols, a +91 / 91 prefix and a leading 0. */
export function phoneDigits(v: string) {
  let d = v.replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("91") && d.length <= 12) d = d.slice(2);
  else if (d.length > 10 && d.startsWith("0")) d = d.slice(1);
  return d.slice(0, 10);
}
function phoneProblem(el: HTMLInputElement) {
  const n = el.value.length;
  if (!n) return el.required ? "Enter a 10-digit phone number" : "";
  return n === 10 ? "" : `Phone number must be 10 digits (you have ${n})`;
}
function preparePhone(el: HTMLInputElement) {
  if (el.dataset.phoneReady) return;
  el.dataset.phoneReady = "1";
  el.setAttribute("inputmode", "numeric");
  el.setAttribute("autocomplete", "tel-national");
  el.setAttribute("pattern", "[0-9]{10}");
  el.removeAttribute("maxlength");
  if (!el.placeholder) el.placeholder = "10-digit mobile number";
  const clean = phoneDigits(el.value);
  if (clean !== el.value && !el.readOnly) el.value = clean;
}
function initPhoneFields(scope: Scope) {
  const isPhone = (t: EventTarget | null): t is HTMLInputElement => t instanceof HTMLInputElement && t.matches(PHONE_SEL);
  scope.on(document, "focusin", (e: Event) => { if (isPhone(e.target)) preparePhone(e.target); });
  scope.on(document, "beforeinput", (e: InputEvent) => { // block letters and symbols as they are typed
    if (!isPhone(e.target) || e.target.readOnly) return;
    if (e.inputType.startsWith("insert") && e.inputType !== "insertFromPaste" && e.inputType !== "insertReplacementText" && e.data && e.data.length === 1 && /\D/.test(e.data)) e.preventDefault();
  });
  scope.on(document, "input", (e: Event) => {
    if (!isPhone(e.target)) return;
    const el = e.target; preparePhone(el);
    const clean = phoneDigits(el.value);
    if (clean !== el.value) el.value = clean;
    el.classList.remove("phone-bad");
  });
  scope.on(document, "focusout", (e: Event) => {
    if (!isPhone(e.target)) return;
    const bad = e.target.value.length > 0 && e.target.value.length !== 10;
    e.target.classList.toggle("phone-bad", bad);
  });
  // stop any form from sending a phone that is not 10 digits (runs before the form's own submit handler)
  document.addEventListener("submit", onSubmit, true);
  scope.add(() => document.removeEventListener("submit", onSubmit, true));
  function onSubmit(e: Event) {
    const form = e.target as HTMLFormElement;
    for (const el of form.querySelectorAll<HTMLInputElement>(PHONE_SEL)) {
      if (el.disabled || el.readOnly || el.closest("[hidden]")) continue;
      const clean = phoneDigits(el.value); if (clean !== el.value) el.value = clean;
      const msg = phoneProblem(el);
      if (!msg) continue;
      e.preventDefault(); e.stopImmediatePropagation();
      el.classList.add("phone-bad"); el.focus();
      toast(msg, "err");
      return;
    }
  }
}

// ---------- one card per event (categories of the same event share a card; see src/lib/eventFamilies.ts)
type Card = EventCard<EvRules & { slug: string; name: string; group_name: string; description?: string }>;
/** Tags for a card: a single event's own tags, or the categories to choose from. */
export function cardTagsHtml(card: Card) {
  if (card.cats.length === 1) return tagsHtml(card.cats[0].ev);
  return `<div class="ev-tags ev-cats">${card.cats.map((c) => `<span>${esc(c.label)}</span>`).join("")}</div>`;
}
export const cardRulesButton = (card: Card, cls = "btn btn-ghost btn-sm") =>
  card.cats.some((c) => c.ev.rules) ? `<button type="button" class="${cls}" data-rules="${esc(card.key)}">Rules</button>` : "";
/** The rules dialog for a card: every category's rules, each under its own heading. */
export function showCardRules(card: Card) {
  if (card.cats.length === 1) { showRules(card.cats[0].ev); return; }
  showRules({ name: card.name, rules: cardRules(card), kind: "team", team_min: 0, team_max: 0 }, card.cats.map((c) => c.label));
}
