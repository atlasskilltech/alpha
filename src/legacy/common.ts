/**
 * Shared helpers for every ALPHA page: a TypeScript port of the original static/common.js.
 * The page scripts in src/legacy/* are ports of the original static/*.js files. They run after
 * React has rendered the same markup as the original HTML, so the look and motion are identical.
 */
import qrcode from "qrcode-generator";
import { legacyApi } from "@/lib/api";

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

export function toast(msg: string, type = "ok") {
  let t = document.querySelector<HTMLDivElement & { _h?: ReturnType<typeof setTimeout> }>(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
  t.className = "toast " + type;
  t.textContent = msg;
  const el = t;
  requestAnimationFrame(() => el.classList.add("show"));
  clearTimeout(el._h);
  el._h = setTimeout(() => el.classList.remove("show"), 3400);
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

export function statusPill(ev: EvLike) {
  const cls = ev.reg_status === "open" ? "open" : ev.reg_status === "closed" ? "closed" : "soon";
  return `<span class="pill ${cls}">${esc(ev.status_label || "Coming Soon")}</span>`;
}

export function kindLabel(ev: EvLike) {
  if (ev.kind === "individual") return "Solo";
  if (ev.kind === "pair") return "Pair · 1 CL + 1 ACL";
  if (ev.kind === "team" && ev.team_min === 2 && ev.team_max === 2) return "Doubles · 2 players";
  return ev.team_min === ev.team_max ? `Team · ${ev.team_min} players` : `Team · ${ev.team_min}–${ev.team_max} players`;
}

/** If a CL/ACL is logged in, show their college name instead of "CL / ACL login". */
export async function initRepNav() {
  const els = document.querySelectorAll("[data-rep-nav]");
  if (!els.length) return;
  try {
    const me = await api<{ college: string }>("/api/rep/me");
    els.forEach((el) => { el.textContent = me.college; el.classList.add("rep-on"); });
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
  initRepNav();
  loadCms();
}
