/**
 * Every /api endpoint of the original app.py, with the same rules, messages and JSON, on MySQL.
 * src/app/api/[...path]/route.ts sends each request here.
 */
import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { freePrncCode, getSetting, nowIso, one, q, run, setSetting, type Row } from "./db";
import { checkGenders, cleanRules, playerGender } from "@/lib/eventRules";
import { EVENT_CATALOG, catalogEvent } from "@/lib/eventCatalog";
import {
  cfg, emailLater, getChannels, pinCopyTo, later, notifyMap, parseMembers, pushRegistration, pushSheet, queueConfirmation, REG_SQL,
  SHEET_HEADERS, sheetRow,
} from "./notify";
import { sendgridMail, sendgridReady } from "./sendgrid";
import { sponsorConfirmation } from "./sponsorEmail";
import { prncCodeEmail, prncSummaryEmail } from "./prncEmail";
import { pinEmail, sponsorTeamEmail, ticketLinksEmail } from "./siteEmails";
import { checkPassword, hashPassword } from "./password";
import { readSession, sessionCookie, type SessionData } from "./session";
import { pushSheetTabs, scheduleSheetTabs } from "./sheetTabs";
import { galleryItems, galleryKind, galleryType, readGalleryLocal, removeGalleryFile, saveGallery, storeGalleryFile } from "./gallery";
import { isTileSize, type GalleryItem } from "@/lib/gallery";
import { checkAdmin, checkPublic, decodeDoc, getCheck, normDob, readIdFile, rerunCheck, reviewCheck, runIdCheck, aiStatus, testAi, docStatuses, sameName, OLD_CHECK_SQL, recheckOld, aiReady, deleteCheckChain } from "./idcheck";
import { extOf, findTrack, MUSIC_EXT, readLocal, contentType, removeTrack, secureFilename, storeTrack, trackUrl, tracks } from "./music";

// ------------------------------------------------------------------ request context
interface Ctx {
  req: Request;
  url: URL;
  p: Record<string, string>;
  s: SessionData;
  dirty: boolean;
  ip: string;
  who?: Who | null;
  body: () => Promise<Row>;
}
type Handler = (c: Ctx) => Promise<Response>;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

const ROUTES: { method: string; re: RegExp; keys: string[]; fn: Handler }[] = [];
function on(method: string, path: string, fn: Handler) {
  const keys: string[] = [];
  const re = new RegExp("^" + path.replace(/:(\w+)(\*)?/g, (_, k, star) => { keys.push(k); return star ? "(.+)" : "([^/]+)"; }) + "$");
  ROUTES.push({ method, re, keys, fn });
}

// changes that alter the Google Sheet's Dashboard / Scoring / College Records / Colleges tabs
const SHEET_TRIGGER = /^\/api\/(rep|prnc|admin|checkin|scan|sponsors)\b/;
const SHEET_SKIP = /\/(login|logout|forgot|music|gallery|content|countdown|access|sheet|users|password|outbox|resend)/;

export async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const route = ROUTES.find((r) => r.method === req.method && r.re.test(path));
  if (!route) {
    const known = ROUTES.some((r) => r.re.test(path));
    return json({ error: known ? "Method not allowed" : "Not found" }, known ? 405 : 404);
  }
  const m = path.match(route.re)!;
  let parsed: Row | null = null;
  const c: Ctx = {
    req, url, s: {}, dirty: false,
    p: Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])),
    ip: (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "x",
    body: async () => {
      if (parsed) return parsed;
      try { const b = await req.json(); parsed = b && typeof b === "object" ? b : {}; } catch { parsed = {}; }
      return parsed!;
    },
  };
  try {
    c.s = await readSession(req);
    const res = await route.fn(c);
    if (req.method !== "GET" && res.status < 400 && SHEET_TRIGGER.test(path) && !SHEET_SKIP.test(path)) scheduleSheetTabs();
    if (c.dirty) res.headers.append("Set-Cookie", await sessionCookie(c.s, req));
    return res;
  } catch (e) {
    const msg = String((e as Error).message || e);
    console.error(`[alpha] ${req.method} ${path} failed:`, e);
    if (/Database is not configured|ECONNREFUSED|ETIMEDOUT|ER_ACCESS_DENIED|ENOTFOUND|ER_BAD_DB/.test(msg + ((e as { code?: string }).code || ""))) {
      return json({ error: "The database is not reachable right now. Please try again shortly." }, 503);
    }
    return json({ error: "Something went wrong on the server" }, 500);
  }
}

// ------------------------------------------------------------------ helpers (same as app.py)
const STATUS_LABELS: Record<string, string> = { hidden: "Hidden", coming_soon: "Coming Soon", open: "Registration Open", closed: "Registration Closed" };
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".split("").filter((ch) => !"0O1IL".includes(ch)).join("");

const clean = (s: unknown, n = 120) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
/** A phone as its 10 digits (drops spaces, dashes, a +91 / 91 prefix or a leading 0); "" when it is not 10 digits. */
const phone10 = (p: unknown) => {
  let d = String(p ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d.length === 10 ? d : "";
};
/** Cleans a phone for saving: its 10 digits, or the raw text (so a check can reject it with a clear message). */
const cleanPhone = (p: unknown) => phone10(p) || clean(p, 20);
const validPhone = (p: unknown) => /^\d{10}$/.test(String(p ?? ""));
const normName = (s: unknown) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const truthy = (v: unknown) => Boolean(v) && v !== "0" && v !== "false";
const tokenUrlsafe = (n = 18) => randomBytes(n).toString("base64url");
const newPin = () => String(randomInt(1_000_000)).padStart(6, "0");

async function newRef() {
  for (;;) {
    const ref = "ALP-" + Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    if (!(await one("SELECT 1 FROM alpha_registrations WHERE ref=?", [ref]))) return ref;
  }
}

class RegError extends Error { constructor(msg: string, public code = 400) { super(msg); } }

function person(d: Row, label: string, collegeName: string) {
  const name = clean(d?.name), email = clean(d?.email, 160).toLowerCase(), phone = cleanPhone(d?.phone);
  if (!name) throw new RegError(`${label}: name is required`);
  if (!EMAIL_RE.test(email)) throw new RegError(`${label}: a valid email is required`);
  if (!validPhone(phone)) throw new RegError(`${label}: a valid 10-digit phone is required`);
  return { name, email, phone, college: collegeName, dept_year: clean(d?.dept_year, 60), gender: playerGender(d?.gender) as string,
    id_check: clean(d?.id_check, 40) };
}

/**
 * Every participant must have uploaded a Government ID and a University ID that passed the check (or are waiting
 * for the fest office). The check must be for the same name as the one entered.
 */
async function needIdCheck(token: unknown, name: string, label: string) {
  const ck = await getCheck(clean(token, 40));
  if (!ck) throw new RegError(`${label}: upload the Government ID and University ID and verify them first`);
  if (ck.status === "rejected") throw new RegError(`${label}: ID verification was rejected. Re-upload clear photos of both IDs.`);
  if (!sameName(ck.name, name)) throw new RegError(`${label}: the IDs were verified for "${ck.name}". Verify the IDs again for ${name}.`);
}

const eventBySlug = (slug: string) => one("SELECT * FROM alpha_events WHERE slug=?", [slug]);

// ------------------------------------------------------------------ CL / ACL may not take part in events
// Only the people who ARE the registered CL or ACL of a college (alpha_colleges) are refused, as participant,
// captain or player, in every registration flow (CL / ACL portal, PRNC, admin entry); CL Meet is theirs and is not
// affected. A person is that CL / ACL when:
//   - the email is the CL's / ACL's email (their account), or
//   - the phone is the CL's / ACL's phone AND the name is theirs too (a phone alone can be a shared family number), or
//   - the complete Government ID number matches the CL's / ACL's verified ID (masked numbers are never compared).
// Belonging to the same college, being a PRNC, or a student ID printed on a college card never counts. A same name
// at the same college is only shown to the admin as something to check. The college records are read on every
// registration, so a changed CL / ACL takes effect at once.
export const CLACL_MSG = "CLs and ACLs are not eligible to participate in ALPHA events.";
interface ClAcl { label: string; name: string }
interface ClAclIndex { email: Map<string, ClAcl>; phone: Map<string, ClAcl[]>; hash: Map<string, ClAcl>; name: Map<string, ClAcl> }
async function clAclIndex(): Promise<ClAclIndex> {
  const idx: ClAclIndex = { email: new Map(), phone: new Map(), hash: new Map(), name: new Map() };
  const tokens = new Map<string, ClAcl>();
  for (const col of await q("SELECT name, cl_name, cl_email, cl_phone, cl_id_check, acl_name, acl_email, acl_phone, acl_id_check FROM alpha_colleges")) {
    for (const r of ["cl", "acl"]) {
      const email = String(col[`${r}_email`] || "").trim().toLowerCase();
      if (!email) continue; // no CL / ACL registered for this role
      const who: ClAcl = { label: `${r.toUpperCase()} of ${col.name}`, name: String(col[`${r}_name`] || "") };
      idx.email.set(email, who);
      const ph = phone10(col[`${r}_phone`]);
      if (ph) idx.phone.set(ph, [...(idx.phone.get(ph) || []), who]);
      if (who.name) idx.name.set(`${normName(who.name)}|${normName(col.name)}`, who);
      if (col[`${r}_id_check`]) tokens.set(col[`${r}_id_check`], who);
    }
  }
  if (tokens.size) {
    const list = [...tokens.keys()];
    for (const ck of await q(`SELECT token, gov_hash FROM alpha_id_checks WHERE token IN (${list.map(() => "?").join(",")})`, list)) {
      if (ck.gov_hash) idx.hash.set(ck.gov_hash, tokens.get(ck.token)!);
    }
  }
  return idx;
}
type Who4Check = { name?: string; email?: string; phone?: string; id_check?: string; college?: string };
/** The Government ID hash of each person's ID check (only complete numbers are hashed). */
async function hashesOf(people: Who4Check[]) {
  const toks = [...new Set(people.map((x) => x.id_check).filter(Boolean))] as string[];
  const out = new Map<string, string>();
  if (!toks.length) return out;
  for (const r of await q(`SELECT token, gov_hash FROM alpha_id_checks WHERE token IN (${toks.map(() => "?").join(",")})`, toks)) {
    if (r.gov_hash) out.set(r.token, r.gov_hash);
  }
  return out;
}
/** block: this person is a registered CL / ACL. flag: only the name and the college match one (for the admin). */
function clAclMatch(idx: ClAclIndex, x: Who4Check, hashes: Map<string, string>): { block?: string; flag?: string } {
  const em = String(x.email || "").trim().toLowerCase(), ph = phone10(x.phone);
  const e = em ? idx.email.get(em) : undefined;
  if (e) return { block: `email is the ${e.label}'s` };
  const p = ph ? (idx.phone.get(ph) || []).find((w) => x.name && sameName(x.name, w.name)) : undefined;
  if (p) return { block: `name and phone are the ${p.label}'s` };
  const h = hashes.get(x.id_check || "");
  const hw = h ? idx.hash.get(h) : undefined;
  if (hw) return { block: `Government ID is the ${hw.label}'s` };
  const n = x.name && x.college ? idx.name.get(`${normName(x.name)}|${normName(x.college)}`) : undefined;
  if (n) return { flag: `same name and college as the ${n.label}` };
  return {};
}
/** Throws when anyone in the list is a CL / ACL. */
async function refuseClAcl(people: Who4Check[]) {
  const idx = await clAclIndex();
  const hashes = await hashesOf(people);
  for (const x of people) if (clAclMatch(idx, x, hashes).block) throw new RegError(CLACL_MSG, 403);
}
/** Admin flags for entries: CL / ACL found in the entry (blocked kinds) or a same-name-and-college match. */
async function clAclFlags(rows: Row[]) {
  const idx = await clAclIndex();
  const people = (r: Row): Who4Check[] => [{ name: r.name, email: r.email, phone: r.phone, id_check: r.id_check, college: r.college },
    ...parseMembers(r.members).map((m: Row) => ({ name: m.name, email: m.email, phone: m.phone, id_check: m.id_check, college: r.college }))];
  const hashes = await hashesOf(rows.filter((r) => r.kind !== "pair").flatMap(people));
  const out = new Map<number, string>();
  for (const r of rows) {
    if (r.kind === "pair") continue;
    const notes: string[] = [];
    for (const x of people(r)) {
      const m = clAclMatch(idx, x, hashes);
      if (m.block) notes.push(`${x.name || "?"}: ${m.block}`);
      else if (m.flag) notes.push(`${x.name || "?"}: ${m.flag} (check)`);
    }
    if (notes.length) out.set(r.id, notes.join("; "));
  }
  return out;
}

function regPublic(r: Row, notify: Record<number, string> = {}) {
  return {
    id: r.id, ref: r.ref, token: r.token, event_id: r.event_id, event: r.event_name ?? null, event_slug: r.event_slug ?? null,
    kind: r.kind ?? null, name: r.name, email: r.email, phone: r.phone, college: r.college, college_id: r.college_id ?? null,
    registered_by: r.registered_by || "", dept_year: r.dept_year, team_name: r.team_name, members: parseMembers(r.members),
    points: r.points, checked_in_at: r.checked_in_at, created_at: r.created_at, notify: notify[r.id] || "", gender: r.gender || "",
    id_check: r.id_check || "",
  };
}

function ranked<T extends Row>(rows: T[], key = "points"): [number, T][] {
  const out: [number, T][] = [];
  let last: unknown = Symbol("none"), rank = 0;
  rows.forEach((r, i) => { if (r[key] !== last) { rank = i + 1; last = r[key]; } out.push([rank, r]); });
  return out;
}

const byPointsThenName = (a: Row, b: Row) => b.points - a.points || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

async function leaderboardData() {
  const events = await q("SELECT * FROM alpha_events WHERE archived=0 AND reg_status<>'hidden' ORDER BY sort, id");
  const all = await q(REG_SQL + " WHERE r.points IS NOT NULL");
  const boards = events.map((ev) => {
    const rows = all.filter((r) => r.event_id === ev.id).sort(byPointsThenName);
    return { id: ev.id, slug: ev.slug, name: ev.name, status: ev.status, kind: ev.kind,
      rows: ranked(rows).map(([rank, r]) => ({ rank, ref: r.ref, name: r.team_name || r.name, college: r.college, points: r.points })) };
  });
  const totals = new Map<string, { name: string; college: string; points: number; events: number }>();
  for (const r of all) {
    const t = totals.get(r.email) || { name: r.name, college: r.college, points: 0, events: 0 };
    t.points += r.points; t.events += 1; totals.set(r.email, t);
  }
  const overall = ranked([...totals.values()].sort(byPointsThenName))
    .map(([rank, t]) => ({ rank, name: t.name, college: t.college, points: t.points, events: t.events }));
  return { boards, overall };
}

// throttling (per server process, like the original)
const attempts = new Map<string, number[]>();
function throttled(key: string, limit = 8, windowS = 600) {
  const now = Date.now() / 1000;
  const lst = (attempts.get(key) || []).filter((t) => now - t < windowS);
  attempts.set(key, lst);
  return lst.length >= limit;
}
const hit = (key: string) => attempts.set(key, [...(attempts.get(key) || []), Date.now() / 1000]);

// guards
// Organiser access: each admin_users row has a role and a list of tabs it may open.
export const TABS: [string, string][] = [
  ["dash", "Dashboard"], ["regs", "Registrations"], ["score", "Scoring"], ["scan", "Check-in / QR"],
  ["records", "College Records"], ["colleges", "Colleges & CL/ACL"], ["msgs", "Messages"], ["events", "Events & Window"],
  ["countdown", "Countdown"], ["music", "Music"], ["gallery", "Legacy Gallery"], ["sheet", "Google Sheet"], ["content", "Page Text"], ["prnc", "PRNC"], ["sponsors", "Sponsors"],
  ["verify", "Verification"], ["access", "Access"],
];
const ALL_TABS = TABS.map(([k]) => k);
export const DEFAULT_TABS: Record<string, string[]> = {
  super: ALL_TABS,
  dept: ["dash", "regs", "score", "scan", "records", "colleges", "events", "verify"],
  rep: [],
};
const ROLE_LABEL: Record<string, string> = { super: "Super Admin", dept: "Admin", rep: "CL / ACL" };
/** Tabs a person may open: Super Admin always has all; others have their own list, or their role's default. */
function tabsOf(u: Row): string[] {
  if (u.role === "super") return ALL_TABS;
  let list: unknown = null;
  try { list = u.tabs ? JSON.parse(u.tabs) : null; } catch { list = null; }
  const tabs = Array.isArray(list) ? list.map(String) : DEFAULT_TABS[u.role] || [];
  return ALL_TABS.filter((t) => t !== "access" && tabs.includes(t));
}
interface Who { id: number | null; email: string | null; role: "super" | "dept" | "rep"; tabs: string[] }

async function who(c: Ctx): Promise<Who | null> {
  if (c.who !== undefined) return c.who;
  let w: Who | null = null;
  if (c.s.admin && c.s.email) {
    const u = await one("SELECT * FROM alpha_admin_users WHERE email=? AND active=1", [c.s.email]);
    if (u) w = { id: u.id, email: u.email, role: u.role, tabs: tabsOf(u) };
  } else if (c.s.admin && c.s.role === "dept") {
    w = { id: null, email: null, role: "dept", tabs: DEFAULT_TABS.dept }; // shared Admin Department password
  }
  if (!w && c.s.admin) { delete c.s.admin; delete c.s.role; delete c.s.email; c.dirty = true; }
  return (c.who = w);
}
const admin = (fn: Handler): Handler => async (c) => ((await who(c)) ? fn(c) : json({ error: "Admin login required" }, 401));
const tab = (name: string) => (fn: Handler): Handler => async (c) => {
  const w = await who(c);
  if (!w) return json({ error: "Admin login required" }, 401);
  return w.tabs.includes(name) ? fn(c) : json({ error: "You don't have access to this section. Ask the Super Admin." }, 403);
};
const superOnly = (fn: Handler): Handler => async (c) => {
  const w = await who(c);
  if (!w) return json({ error: "Admin login required" }, 401);
  return w.role === "super" ? fn(c) : json({ error: "Super Admin access only" }, 403);
};
const rep = (fn: (c: Ctx, col: Row, r: NonNullable<SessionData["rep"]>) => Promise<Response>): Handler => async (c) => {
  const r = c.s.rep;
  if (!r) return json({ error: "Log in as CL or ACL first" }, 401);
  const col = await one("SELECT * FROM alpha_colleges WHERE id=? AND active=1", [r.college_id]);
  if (!col || !col[r.role === "ACL" ? "acl_email" : "cl_email"]) { // college off, or this CL / ACL was removed
    delete c.s.rep; c.dirty = true;
    return json({ error: "Your college access is disabled. Contact the fest office." }, 401);
  }
  return fn(c, col, r);
};

// ------------------------------------------------------------------ public API
/** The events. Hidden ones are left out except for the admin. */
async function eventsList(withHidden = false) {
  const events = await q(`SELECT * FROM alpha_events WHERE archived=0${withHidden ? "" : " AND reg_status<>'hidden'"} ORDER BY sort, id`);
  const counts = new Map((await q("SELECT event_id, COUNT(*) n FROM alpha_registrations GROUP BY event_id")).map((r) => [r.event_id, r.n]));
  return events.map((e) => ({ ...e, registered: counts.get(e.id) || 0, reg_open: Boolean(e.reg_open),
    status_label: STATUS_LABELS[e.reg_status] || "Coming Soon", is_clmeet: e.slug === "cl-meet" }));
}

on("GET", "/api/events", async () => json(await eventsList()));

on("POST", "/api/register", async () => json({ error: "Registration is done by your college's CL or ACL. Ask them to register you, or log in at /rep if you are a CL/ACL." }, 403));

async function ticket(token: string) {
  const r = await one(REG_SQL + " WHERE r.token=?", [token]);
  if (!r) return null;
  const evRows = await q(REG_SQL + " WHERE r.event_id=? AND r.points IS NOT NULL ORDER BY r.points DESC, r.name", [r.event_id]);
  const evRank = ranked(evRows).find(([, x]) => x.token === token)?.[0] ?? null;
  const totals = new Map<string, number>();
  for (const x of await q(REG_SQL + " WHERE r.points IS NOT NULL")) totals.set(x.email, (totals.get(x.email) || 0) + x.points);
  let overall: number | null = null;
  if (totals.has(r.email)) { const mine = totals.get(r.email)!; overall = 1 + [...totals.values()].filter((v) => v > mine).length; }
  const mine = await q(REG_SQL + " WHERE r.email=? ORDER BY r.created_at", [r.email]);
  const nm = (await notifyMap())[r.id] || "";
  return { ...regPublic(r, { [r.id]: nm }), qr_text: "ALPHA:" + r.token, event_rank: evRank, event_entries: evRows.length,
    overall_rank: overall, all_registrations: mine.map((x) => ({ ref: x.ref, event: x.event_name, token: x.token, points: x.points, checked_in_at: x.checked_in_at })) };
}

on("GET", "/api/ticket/:token", async (c) => {
  const t = await ticket(c.p.token);
  return t ? json(t) : json({ error: "Ticket not found" }, 404);
});

on("POST", "/api/tickets/send-links", async (c) => {
  const email = clean((await c.body()).email, 160).toLowerCase();
  if (!EMAIL_RE.test(email)) return json({ error: "Enter a valid email" }, 400);
  const key = "links:" + c.ip;
  if (throttled(key, 5, 3600)) return json({ error: "Too many requests. Try again later." }, 429);
  hit(key);
  if (!cfg.emailOn) return json({ ok: false, message: "Email is not set up on this site yet. Contact the fest office." }, 503);
  const rows = await q(REG_SQL + " WHERE r.email=? ORDER BY r.created_at", [email]);
  if (rows.length) {
    const m = ticketLinksEmail(rows[0].name, rows.map((r) => ({ event: r.event_name, ref: r.ref, url: `${cfg.publicBase}/ticket/${r.token}` })), cfg.publicBase);
    emailLater(email, m.subject, m.text, m.html);
  }
  return json({ ok: true, message: "If this email is registered, your ticket links have been sent to it." });
});

on("GET", "/api/events/lookup", async (c) => {
  const email = clean(c.url.searchParams.get("email"), 160).toLowerCase();
  if (!EMAIL_RE.test(email)) return json({ error: "Enter a valid email" }, 400);
  const key = "lookup:" + c.ip;
  if (throttled(key, 60, 600)) return json({ error: "Too many requests. Try again shortly." }, 429);
  hit(key);
  let colId: number | null = (await one("SELECT college_id FROM alpha_registrations WHERE email=? AND college_id IS NOT NULL LIMIT 1", [email]))?.college_id ?? null;
  if (colId === null) colId = (await one("SELECT id FROM alpha_colleges WHERE cl_email=? OR acl_email=?", [email, email]))?.id ?? null;
  if (colId === null) {
    // a PRNC: only their own entries (and the teams they play in), never a college's
    const pr = await one("SELECT * FROM alpha_prnc WHERE email=?", [email]);
    if (!pr) return json({ found: false, message: "No events found for this email." });
    const rows = await prncRegs(pr);
    return json({ found: true, college: pr.college_name || "", events: rows.map((x) => ({ event: x.event_name, participant: x.team_name || x.name, ref: x.ref, checked_in: Boolean(x.checked_in_at) })) });
  }
  const col = await one("SELECT * FROM alpha_colleges WHERE id=?", [colId]);
  const rows = await q(REG_SQL + " WHERE r.college_id=? ORDER BY e.sort, r.created_at", [colId]);
  return json({ found: true, college: col?.name, events: rows.map((x) => ({ event: x.event_name, participant: x.team_name || x.name, ref: x.ref, checked_in: Boolean(x.checked_in_at) })) });
});

on("GET", "/api/leaderboard", async (c) => {
  const { boards, overall } = await leaderboardData();
  let me: Row | null = null;
  const ref = clean(c.url.searchParams.get("ref"), 20).toUpperCase();
  if (ref) {
    const r = await one(REG_SQL + " WHERE r.ref=?", [ref]);
    if (r) {
      me = { name: r.name, ref: r.ref, event: r.event_name, points: r.points, event_rank: null };
      for (const b of boards) {
        if (b.id === r.event_id) {
          for (const row of b.rows) if (row.ref === ref) me.event_rank = row.rank;
          me.event_total = b.rows.length;
        }
      }
      me.registrations = (await q(REG_SQL + " WHERE r.email=?", [r.email])).map((x) => ({ event: x.event_name, points: x.points }));
    }
  }
  return json({ events: boards, overall, me });
});

// ------------------------------------------------------------------ CL / ACL
on("POST", "/api/rep/login", async (c) => {
  const d = await c.body();
  const pin = String(d.pin ?? "").replace(/\D/g, "").slice(0, 6);
  const key = c.ip;
  if (throttled(key)) return json({ error: "Too many attempts. Wait 10 minutes and try again." }, 429);
  const email = clean(d.email, 160).toLowerCase();
  const col = email ? await one("SELECT * FROM alpha_colleges WHERE cl_email=? OR acl_email=?", [email, email]) : null;
  const role = col ? (col.cl_email === email ? "CL" : "ACL") : null;
  const stored = col?.college_pin_hash || "";
  if (!col || !col.active || !stored || !(await checkPassword(stored, pin))) {
    hit(key);
    return json({ error: "Email or PIN is wrong. Your PIN is issued by the fest office." }, 401);
  }
  c.s.rep = { college_id: col.id, role: role as "CL" | "ACL" }; c.dirty = true;
  return json({ ok: true, role });
});

async function collegeCodeFor(name: string) {
  const base = name.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) || "FEST";
  let code = base, n = 2;
  while (await one("SELECT 1 FROM alpha_colleges WHERE code=?", [code])) { code = `${base}${n}`; n++; }
  return code;
}

async function ensureCollegePin(cid: number) {
  const col = await one("SELECT college_pin_hash FROM alpha_colleges WHERE id=?", [cid]);
  if (!col || col.college_pin_hash) return;
  const pin = newPin();
  await run("UPDATE alpha_colleges SET college_pin_hash=?, college_pin_plain=?, pin_set_at=? WHERE id=?", [await hashPassword(pin), pin, nowIso(), cid]);
}

on("POST", "/api/rep/signup", async (c) => {
  const d = await c.body();
  const key = "signup:" + c.ip;
  if (throttled(key, 10, 3600)) return json({ error: "Too many sign-ups from this device. Try again later." }, 429);
  const role = String(d.role ?? "").toUpperCase() === "ACL" ? "ACL" : "CL";
  const cname = clean(d.college_name, 120), name = clean(d.name, 120);
  const email = clean(d.email, 160).toLowerCase(), phone = cleanPhone(d.phone);
  if (!cname) return json({ error: "College name is required" }, 400);
  if (!name) return json({ error: "Your name is required" }, 400);
  if (!EMAIL_RE.test(email)) return json({ error: "A valid email is required" }, 400);
  if (!validPhone(phone)) return json({ error: "Phone must be 10 digits" }, 400);
  const idc = clean(d.id_check, 40);
  try { await needIdCheck(idc, name, "Your ID"); } catch (e) { const x = regErr(e); if (x) return x; throw e; }
  if (await one("SELECT 1 FROM alpha_colleges WHERE cl_email=? OR acl_email=?", [email, email])) {
    return json({ error: "This email is already registered as CL/ACL. Contact the fest office." }, 409);
  }
  const r = role.toLowerCase();
  const col = (await q("SELECT * FROM alpha_colleges")).find((x) => normName(x.name) === normName(cname));
  if (col && col[`${r}_email`]) {
    return json({ error: `The ${role} for ${col.name} is already registered. If this is wrong, contact the fest office.` }, 409);
  }
  let collegeId: number;
  if (col) {
    await run(`UPDATE alpha_colleges SET ${r}_name=?, ${r}_email=?, ${r}_phone=?, ${r}_id_check=? WHERE id=?`, [name, email, phone, idc, col.id]);
    collegeId = col.id;
  } else {
    const [cl, acl] = role === "CL" ? [[name, email, phone, idc], ["", "", "", ""]] : [["", "", "", ""], [name, email, phone, idc]];
    collegeId = (await run(`INSERT INTO alpha_colleges (code,name,cl_name,cl_email,cl_phone,cl_id_check,acl_name,acl_email,acl_phone,acl_id_check,college_pin_hash,active,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?, '', 1, ?)`, [await collegeCodeFor(cname), cname, ...cl, ...acl, nowIso()])).id;
  }
  await ensureCollegePin(collegeId);
  const saved = await one("SELECT * FROM alpha_colleges WHERE id=?", [collegeId]);
  if (cfg.emailOn && saved?.college_pin_plain) {
    const m = pinEmail({ name, email, role, college: saved.name, pin: saved.college_pin_plain,
      cl: saved.cl_name || "", acl: saved.acl_name || "" }, cfg.publicBase);
    emailLater(email, m.subject, m.text, m.html, pinCopyTo());
    return json({ ok: true, role, message: `Registered. Your college PIN has been sent to ${email}. Check your inbox (and spam), then log in with it.` }, 201);
  }
  return json({ ok: true, role, message: "Registered. The fest office will send your college PIN by email. Log in with it once you receive it." }, 201);
});

on("POST", "/api/rep/forgot-pin", async () => json({ ok: true, message: "PINs are issued by the fest office. Contact them to get your PIN." }));

on("POST", "/api/rep/logout", async (c) => { delete c.s.rep; c.dirty = true; return json({ ok: true }); });

// For the menu on every page: always 200, so logged-out visitors don't get a 401 error in the browser console.
on("GET", "/api/rep/nav", async (c) => {
  const r = c.s.rep;
  const col = r ? await one("SELECT name FROM alpha_colleges WHERE id=? AND active=1", [r.college_id]) : null;
  return json({ college: col ? col.name : null });
});

on("GET", "/api/rep/me", rep(async (_c, col, r) => json({
  college: col.name, role: r.role,
  cl: { name: col.cl_name, email: col.cl_email, phone: col.cl_phone },
  acl: { name: col.acl_name, email: col.acl_email, phone: col.acl_phone },
})));

on("GET", "/api/rep/registrations", rep(async (_c, col) => {
  const nm = await notifyMap();
  const rows = await q(REG_SQL + " WHERE r.college_id=? ORDER BY r.created_at DESC, r.id DESC", [col.id]);
  return json(rows.map((r) => regPublic(r, nm)));
}));

type Prepared = { p: { name: string; email: string; phone: string; college: string; dept_year: string; gender: string; id_check?: string }; teamName: string; members: Row[] };

/**
 * Checks one registration (event open, room left, the people's details, no double entry) without saving it.
 * exceptId: the registration being edited (it does not count against itself). extra: entries about to be added too.
 */
async function prepareRegistration(ev: Row, college: Row, d: Row, opts: { exceptId?: number; extra?: number; ids?: boolean; prnc?: boolean } = {}): Promise<Prepared> {
  const except = opts.exceptId || 0;
  if (!ev.reg_open) throw new RegError(`Registration for ${ev.name} is not open yet (${STATUS_LABELS[ev.reg_status] || "Coming Soon"})`, 403);
  if (ev.capacity && Number((await one("SELECT COUNT(*) n FROM alpha_registrations WHERE event_id=? AND id<>?", [ev.id, except]))!.n) + (opts.extra || 0) >= ev.capacity) {
    throw new RegError(`${ev.name} is full`, 409);
  }
  const cname = college.name;
  let p: Prepared["p"], teamName = "", members: Row[] = [];
  if (ev.kind === "individual") {
    p = person(d.participant || {}, "Participant", cname);
  } else if (ev.kind === "team") {
    p = person(d.participant || {}, "Captain", cname);
    teamName = clean(d.team_name, 80);
    if (!teamName) throw new RegError("Team name is required");
    for (const m of Array.isArray(d.members) ? d.members : []) {
      const nm = clean(m?.name);
      if (!nm) continue;
      const ph = cleanPhone(m?.phone);
      if (ph && !validPhone(ph)) throw new RegError(`${nm}: phone must be 10 digits`);
      const em = clean(m?.email, 160).toLowerCase();
      if (em && !EMAIL_RE.test(em)) throw new RegError(`${nm}: the email is not valid`);
      if (opts.prnc && !em) throw new RegError(`${nm}: email is required (each player gets their own PRNC Code by email)`);
      if (opts.prnc && !validPhone(ph)) throw new RegError(`${nm}: a valid 10-digit phone is required`);
      members.push({ name: nm, phone: ph, ...(em ? { email: em } : {}), gender: playerGender(m?.gender), id_check: clean(m?.id_check, 40) });
    }
    const total = members.length + 1;
    if (!(ev.team_min <= total && total <= ev.team_max)) {
      throw new RegError(`Squad must have ${ev.team_min}-${ev.team_max} players (you have ${total}, including captain)`);
    }
  } else { // CL Meet: the college's CL + ACL, one registration per college
    if (!(college.cl_email && college.cl_phone && college.acl_email && college.acl_phone)) {
      throw new RegError("Your college needs both a CL and an ACL signed up. Both must sign up with the same college name.");
    }
    if (await one("SELECT 1 FROM alpha_registrations WHERE event_id=? AND college_id=? AND id<>?", [ev.id, college.id, except])) {
      throw new RegError(`${cname} is already registered for ${ev.name}`, 409);
    }
    const cl = { name: college.cl_name, email: college.cl_email, phone: college.cl_phone, id_check: college.cl_id_check || "" };
    const acl = { name: college.acl_name, email: college.acl_email, phone: college.acl_phone, id_check: college.acl_id_check || "" };
    p = { ...cl, college: cname, dept_year: "CL", gender: "" };
    members = [{ ...cl, role: "CL" }, { ...acl, role: "ACL" }];
  }
  if (await one("SELECT 1 FROM alpha_registrations WHERE event_id=? AND email=? AND id<>?", [ev.id, p.email, except])) {
    throw new RegError(`${p.email} is already registered for ${ev.name}`, 409);
  }
  if (ev.kind !== "pair") {
    // the same email may not play twice in one event (players of PRNC teams have emails too)
    const emails = [p.email, ...members.map((m) => String(m.email || ""))].filter(Boolean);
    if (new Set(emails).size !== emails.length) throw new RegError("The same email is entered twice in this entry");
    const memberEmails = new Set(members.map((m) => String(m.email || "")).filter(Boolean));
    if (memberEmails.size) {
      for (const r of await q("SELECT email, members FROM alpha_registrations WHERE event_id=? AND id<>?", [ev.id, except])) {
        const theirs = [r.email, ...parseMembers(r.members).map((m: Row) => m.email)].filter(Boolean).map((x) => String(x).toLowerCase());
        const dup = theirs.find((x) => x === p.email || memberEmails.has(x));
        if (dup) throw new RegError(`${dup} is already registered for ${ev.name}`, 409);
      }
    }
    // set in the admin: one entry per college (contingent entries only), and who may play (boys, girls, mixed)
    if (!opts.prnc && ev.one_per_college && ((opts.extra || 0) > 0
      || await one("SELECT 1 FROM alpha_registrations WHERE event_id=? AND college_id=? AND id<>?", [ev.id, college.id, except]))) {
      throw new RegError(`${ev.name} takes only one ${ev.kind === "team" ? "team" : "entry"} per college, and ${cname} already has one`, 409);
    }
    const tag = catalogEvent(ev.slug)?.exclusive;
    if (tag) await checkExclusive(ev, tag, p, members, except);
    let gs: string[];
    try { gs = checkGenders(ev, [p.gender, ...members.map((m) => m.gender)]); } catch (e) { throw new RegError((e as Error).message); }
    p.gender = gs[0];
    members = members.map((m, i) => (gs[i + 1] ? { ...m, gender: gs[i + 1] }
      : { name: m.name, phone: m.phone, ...(m.email ? { email: m.email } : {}), id_check: m.id_check || "" }));
    // CLs and ACLs may not take part, whoever registers them
    await refuseClAcl([{ ...p }, ...members.map((m) => ({ name: m.name, email: m.email, phone: m.phone, id_check: m.id_check, college: cname }))]);
    if (opts.ids) {
      await needIdCheck(p.id_check, p.name, ev.kind === "team" ? "Captain" : "Participant");
      for (const m of members) await needIdCheck(m.id_check, m.name, m.name);
    }
  }
  return { p, teamName, members };
}

/** A player may enter only one of the events that share a tag (Padel: Men's or Mixed). Matched by email or phone. */
async function checkExclusive(ev: Row, tag: string, p: Prepared["p"], members: Row[], except: number) {
  const others = EVENT_CATALOG.filter((e) => e.exclusive === tag && e.slug !== ev.slug).map((e) => e.slug);
  if (!others.length) return;
  const digits = (v: unknown) => String(v || "").replace(/\D/g, "").slice(-10);
  const phones = new Set([p.phone, ...members.map((m) => m.phone)].map(digits).filter((x) => x.length === 10));
  const regs = await q(`SELECT r.email, r.phone, r.members, e.name ev FROM alpha_registrations r JOIN alpha_events e ON e.id=r.event_id
    WHERE e.slug IN (${others.map(() => "?").join(",")}) AND r.id<>?`, [...others, except]);
  for (const r of regs) {
    let ms: Row[] = [];
    try { ms = JSON.parse(r.members || "[]"); } catch { /* old row */ }
    const theirs = [r.phone, ...ms.map((m) => m.phone)].map(digits);
    if (r.email === p.email || theirs.some((x) => phones.has(x))) {
      throw new RegError(`A player in this entry is already registered for ${r.ev}. A player can play only one of the ${tag === "padel" ? "Padel" : ""} categories.`.replace("  ", " "), 409);
    }
  }
}

async function insertRegistration(ev: Row, college: Row, { p, teamName, members }: Prepared, by: string, prncId: number | null = null) {
  const ref = await newRef(), token = tokenUrlsafe(18);
  const { id } = await run(`INSERT INTO alpha_registrations (ref,token,event_id,college_id,registered_by,name,email,phone,college,dept_year,team_name,members,created_at,gender,id_check,source,prnc_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  [ref, token, ev.id, prncId ? null : college.id, by, p.name, p.email, p.phone, p.college, p.dept_year, teamName, JSON.stringify(members), nowIso(),
    p.gender || "", p.id_check || "", prncId ? "prnc" : "contingent", prncId]);
  return { id, ref, token };
}

/** Shared by the CL/ACL portal and the admin. Returns the new registration's id, ref and token. */
async function createRegistration(ev: Row, college: Row, d: Row, by: string, ids = true) {
  return insertRegistration(ev, college, await prepareRegistration(ev, college, d, { ids }), by);
}

on("POST", "/api/rep/register", rep(async (c, col, r) => {
  const d = await c.body();
  const ev = await eventBySlug(clean(d.event, 60));
  if (!ev) return json({ error: "Event not found" }, 404);
  const by = `${r.role} · ${r.role === "CL" ? col.cl_name : col.acl_name}`;
  let reg;
  try { reg = await createRegistration(ev, col, d, by); } catch (e) {
    if (e instanceof RegError) return json({ error: e.message }, e.code);
    throw e;
  }
  const results = await queueConfirmation(reg.id);
  const auto = results.filter((x) => x.status === "queued").map((x) => x.to);
  const sentTo = auto.length ? "emailed to " + auto.join(", ") : "email is not set up on this server, so nothing was sent";
  await pushRegistration(reg.id);
  return json({ ok: true, ref: reg.ref, token: reg.token, ticket_url: `/ticket/${reg.token}`,
    message: `Registered for ${ev.name}. Confirmation: ${sentTo}.` }, 201);
}));

on("DELETE", "/api/rep/registrations/:id", rep(async (c, col) => {
  const id = Number(c.p.id);
  const r = await one(REG_SQL + " WHERE r.id=? AND r.college_id=?", [id, col.id]);
  if (!r) return json({ error: "Registration not found for your college" }, 404);
  if (!(await one("SELECT reg_open FROM alpha_events WHERE id=?", [r.event_id]))?.reg_open) {
    return json({ error: "Registration is closed, so this entry can't be removed. Ask the fest office." }, 403);
  }
  await run("DELETE FROM alpha_registrations WHERE id=?", [id]);
  await pushSheet({ action: "delete", refs: [r.ref] });
  return json({ ok: true });
}));

on("POST", "/api/rep/registrations/:id/resend", rep(async (c, col) => {
  const id = Number(c.p.id);
  if (!(await one("SELECT 1 FROM alpha_registrations WHERE id=? AND college_id=?", [id, col.id]))) return json({ error: "Not found for your college" }, 404);
  const results = await queueConfirmation(id);
  const message = results.some((x) => x.status === "queued")
    ? "Confirmation email is on its way."
    : "Email is not set up on this server, so nothing was sent. Contact the fest office.";
  return json({ ok: true, results, message });
}));

// ------------------------------------------------------------------ PRNC (Participant Registration Non-Contingent)
// An independent system of individual registrations, separate from the college contingents. Any number of students of
// one college can register on their own on /prnc; each gets their own 4-digit PRNC Code (shown on screen and emailed
// from tech@) and logs in with email + code. A PRNC registers only themselves: as the participant, or as the captain
// of a team whose players each get their own PRNC record and code too. Their entries are kept apart from the college
// (alpha_registrations.source='prnc', prnc_id set, college_id NULL), so CL / ACL never see them and they do not count
// against "one entry per college"; they do count towards an event's capacity.
const prncNorm = (s: unknown) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** How many people an entry brings: 1 for solo, captain + players for a team, CL + ACL for a pair. */
const peopleIn = (kind: string, members: Row[]) => (kind === "team" ? 1 + members.length : kind === "pair" ? members.length || 2 : 1);

const prncInfo = (pr: Row) => ({ name: pr.name, email: pr.email, phone: pr.phone, college: pr.college_name || "", city: pr.city || "", code: pr.code });
/** A PRNC's entries are not a college's: prepareRegistration only reads the name from this. */
const prncCollege = (pr: Row): Row => ({ id: null, name: pr.college_name || "", active: 1 });

/** Emails the PRNC Code (SendGrid, from tech@). Returns false when SendGrid is not set up. */
async function sendPrncCode(pr: Row, reminder: boolean) {
  if (!sendgridReady()) {
    await run("UPDATE alpha_prnc SET code_mail=? WHERE id=?", ["not sent: SENDGRID_API_KEY is not set", pr.id]);
    return false;
  }
  later(async () => {
    let st: string;
    try {
      const m = prncCodeEmail(prncInfo(pr), cfg.publicBase, reminder);
      await sendgridMail({ to: [pr.email], ...m });
      st = `sent ${nowIso()}`;
    } catch (e) {
      st = "failed: " + String((e as Error).message || e).slice(0, 200);
    }
    await run("UPDATE alpha_prnc SET code_mail=? WHERE id=?", [st.slice(0, 255), pr.id]);
  });
  return true;
}

/** Creates a PRNC record with a new unique 4-digit code (retries if two sign-ups pick the same code at once). */
async function createPrnc(o: { name: string; email: string; phone: string; city: string; college: string; id_check: string; added_by?: number | null }) {
  for (let i = 0; ; i++) {
    const code = await freePrncCode().catch(() => { throw new RegError("No PRNC Code is free. Contact the fest office.", 409); });
    try {
      const { id } = await run(`INSERT INTO alpha_prnc (college_id,code,name,email,phone,city,active,created_at,id_check,college_name,added_by)
        VALUES (NULL,?,?,?,?,?,1,?,?,?,?)`, [code, o.name, o.email, o.phone, o.city, nowIso(), o.id_check, o.college, o.added_by ?? null]);
      return (await one("SELECT * FROM alpha_prnc WHERE id=?", [id]))!;
    } catch (e) {
      if ((e as { code?: string }).code !== "ER_DUP_ENTRY") throw e;
      if (await one("SELECT 1 FROM alpha_prnc WHERE email=?", [o.email])) throw new RegError(`${o.email} is already registered as a PRNC.`, 409);
      if (i >= 5) throw e;
    }
  }
}

/**
 * The players of a PRNC team: each gets their own PRNC record (found by email, or created with a new code, which is
 * emailed). Returns the members with their prnc_id. Only called when the entry is saved, never for drafts.
 */
async function prncMembers(pr: Row, members: Row[]) {
  const out: Row[] = [];
  for (const m of members) {
    if (!m.email) { out.push(m); continue; }
    let rec = await one("SELECT * FROM alpha_prnc WHERE email=?", [m.email]);
    if (!rec) {
      rec = await createPrnc({ name: m.name, email: m.email, phone: m.phone || "", city: pr.city || "", college: pr.college_name || "",
        id_check: m.id_check || "", added_by: pr.id });
      await sendPrncCode(rec, false);
    }
    out.push({ ...m, prnc_id: rec.id });
  }
  return out;
}

const prnc = (fn: (c: Ctx, pr: Row, col: Row) => Promise<Response>): Handler => async (c) => {
  const id = c.s.prnc?.id;
  if (!id) return json({ error: "Log in as PRNC first" }, 401);
  const pr = await one("SELECT * FROM alpha_prnc WHERE id=? AND active=1", [id]);
  if (!pr) {
    delete c.s.prnc; c.dirty = true;
    return json({ error: "Your PRNC access is disabled. Contact the fest office." }, 401);
  }
  return fn(c, pr, prncCollege(pr));
};

on("POST", "/api/prnc/signup", async (c) => {
  const d = await c.body();
  const key = "prnc-signup:" + c.ip;
  if (throttled(key, 10, 3600)) return json({ error: "Too many registrations from this device. Try again later." }, 429);
  const cname = clean(d.college_name, 120), city = clean(d.city, 80), name = clean(d.name, 120);
  const email = clean(d.email, 160).toLowerCase(), phone = cleanPhone(d.phone);
  if (!cname) return json({ error: "College name is required" }, 400);
  if (!city) return json({ error: "City is required" }, 400);
  if (!name) return json({ error: "Your full name is required" }, 400);
  if (!EMAIL_RE.test(email)) return json({ error: "A valid email is required" }, 400);
  if (!validPhone(phone)) return json({ error: "Phone must be 10 digits" }, 400);
  const idc = clean(d.id_check, 40);
  try {
    await needIdCheck(idc, name, "Your ID");
    await refuseClAcl([{ name, email, phone, id_check: idc, college: cname }]);
  } catch (e) { const x = regErr(e); if (x) return x; throw e; }
  if (await one("SELECT 1 FROM alpha_prnc WHERE email=?", [email])) {
    return json({ error: "This email is already registered as a PRNC. Log in with your PRNC Code, or use \"Forgot your code?\"." }, 409);
  }
  hit(key);
  // the college is information only; a known college keeps its usual spelling
  const col = (await q("SELECT name FROM alpha_colleges")).find((x) => normName(x.name) === normName(cname));
  let pr: Row;
  try { pr = await createPrnc({ name, email, phone, city, college: col?.name || cname, id_check: idc }); } catch (e) { const x = regErr(e); if (x) return x; throw e; }
  c.s.prnc = { id: pr.id }; c.dirty = true;
  const emailed = await sendPrncCode(pr, false);
  return json({ ok: true, code: pr.code, college: pr.college_name, email, emailed,
    message: emailed ? `Your PRNC Code has also been emailed to ${email}.` : "Save this code now: email is not set up on this server, so it was not emailed." }, 201);
});

on("POST", "/api/prnc/login", async (c) => {
  const d = await c.body();
  const key = "prnc:" + c.ip;
  if (throttled(key)) return json({ error: "Too many attempts. Wait 10 minutes and try again." }, 429);
  const email = clean(d.email, 160).toLowerCase(), code = prncNorm(d.code).slice(0, 30);
  const pr = email ? await one("SELECT * FROM alpha_prnc WHERE email=?", [email]) : null;
  if (!pr || !code || !sameText(prncNorm(pr.code), code)) {
    hit(key);
    return json({ error: "Email or PRNC Code is wrong." }, 401);
  }
  if (!pr.active) return json({ error: "Your PRNC access is disabled. Contact the fest office." }, 403);
  c.s.prnc = { id: pr.id }; c.dirty = true;
  return json({ ok: true });
});

on("POST", "/api/prnc/forgot", async (c) => {
  const email = clean((await c.body()).email, 160).toLowerCase();
  if (!EMAIL_RE.test(email)) return json({ error: "Enter a valid email" }, 400);
  const key = "prnc-forgot:" + c.ip;
  if (throttled(key, 5, 3600)) return json({ error: "Too many requests. Try again later." }, 429);
  hit(key);
  if (!sendgridReady()) return json({ error: "Email is not set up on this site yet. Contact the fest office." }, 503);
  const pr = await one("SELECT * FROM alpha_prnc WHERE email=? AND active=1", [email]);
  if (pr) await sendPrncCode(pr, true);
  return json({ ok: true, message: "If this email is registered as a PRNC, the PRNC Code has been sent to it." });
});

on("POST", "/api/prnc/logout", async (c) => { delete c.s.prnc; c.dirty = true; return json({ ok: true }); });

/** A PRNC's entries: the ones they registered (prnc_id) and the teams they play in (listed with their email or PRNC id). */
async function prncRegs(pr: Row, sql = REG_SQL) {
  const em = String(pr.email || "").toLowerCase();
  return (await q(sql + " WHERE r.source='prnc' ORDER BY e.sort, r.created_at")).filter((r) => r.prnc_id === pr.id
    || parseMembers(r.members).some((m: Row) => m.prnc_id === pr.id || String(m.email || "").toLowerCase() === em));
}

async function prncCounts(pr: Row) {
  const regs = await prncRegs(pr);
  return {
    registrations: regs.length,
    events: new Set(regs.map((r) => r.event_id)).size,
    participants: regs.reduce((n, r) => n + peopleIn(r.kind, parseMembers(r.members)), 0),
    drafts: Number((await one("SELECT COUNT(*) n FROM alpha_prnc_drafts WHERE prnc_id=?", [pr.id]))!.n),
  };
}

on("GET", "/api/prnc/me", prnc(async (_c, pr) => json({
  ...prncInfo(pr), submitted_at: pr.submitted_at || null, counts: await prncCounts(pr),
  notice: "Every PRNC member receives an individual PRNC Code after successful registration. Multiple members from the same college can register independently.",
})));

// drafts: entries filled in but not submitted yet
const DRAFT_SQL = `SELECT d.*, e.name AS event_name, e.slug AS event_slug, e.kind AS kind, e.group_name AS event_group, e.sort AS event_sort
                   FROM alpha_prnc_drafts d JOIN alpha_events e ON e.id = d.event_id`;
const parseData = (s: unknown): Row => { try { return JSON.parse(String(s || "{}")); } catch { return {}; } };
function draftPublic(d: Row) {
  const data = parseData(d.data);
  return { id: d.id, event_id: d.event_id, event: d.event_name, event_slug: d.event_slug, kind: d.kind, group: d.event_group || "",
    participant: data.participant || {}, team_name: data.team_name || "", members: data.members || [],
    people: peopleIn(d.kind, data.members || []), created_at: d.created_at };
}
const toData = (prep: Prepared) => ({
  participant: { name: prep.p.name, email: prep.p.email, phone: prep.p.phone, dept_year: prep.p.dept_year, gender: prep.p.gender, id_check: prep.p.id_check || "" },
  team_name: prep.teamName, members: prep.members,
});
/** A PRNC registers only themselves: the participant (or captain) is always the logged-in PRNC member. */
const asSelf = (pr: Row, d: Row): Row => ({ ...d, participant: { ...(d.participant || {}), name: pr.name, email: pr.email, phone: pr.phone,
  id_check: pr.id_check || d.participant?.id_check || "" } });

/** Checks an entry for the review list: the event takes PRNC entries, the details are valid, no double entry. */
async function prepareDraft(col: Row, pr: Row, d: Row, exceptDraft = 0) {
  const ev = await eventBySlug(clean(d.event, 60));
  if (!ev || ev.archived) throw new RegError("Event not found", 404);
  if (ev.kind === "pair") throw new RegError(`${ev.name} is registered by the CL / ACL, not here.`, 400);
  const others = (await q("SELECT * FROM alpha_prnc_drafts WHERE prnc_id=? AND event_id=? AND id<>?", [pr.id, ev.id, exceptDraft]));
  if (others.length) throw new RegError(`${ev.name} is already in your review list`, 409);
  const prep = await prepareRegistration(ev, col, asSelf(pr, d), { ids: true, prnc: true });
  return { ev, prep };
}

const regErr = (e: unknown) => (e instanceof RegError ? json({ error: e.message }, e.code) : null);

on("GET", "/api/prnc/drafts", prnc(async (_c, pr) => json((await q(DRAFT_SQL + " WHERE d.prnc_id=? ORDER BY e.sort, d.id", [pr.id])).map(draftPublic))));

on("POST", "/api/prnc/drafts", prnc(async (c, pr, col) => {
  if (Number((await one("SELECT COUNT(*) n FROM alpha_prnc_drafts WHERE prnc_id=?", [pr.id]))!.n) >= 100) {
    return json({ error: "Your review list is full. Submit these entries first." }, 400);
  }
  try {
    const { ev, prep } = await prepareDraft(col, pr, await c.body());
    const { id } = await run("INSERT INTO alpha_prnc_drafts (prnc_id,event_id,data,created_at) VALUES (?,?,?,?)",
      [pr.id, ev.id, JSON.stringify(toData(prep)), nowIso()]);
    return json({ ok: true, draft: draftPublic((await one(DRAFT_SQL + " WHERE d.id=?", [id]))!) }, 201);
  } catch (e) { const r = regErr(e); if (r) return r; throw e; }
}));

on("PUT", "/api/prnc/drafts/:id", prnc(async (c, pr, col) => {
  const id = Number(c.p.id);
  if (!(await one("SELECT 1 FROM alpha_prnc_drafts WHERE id=? AND prnc_id=?", [id, pr.id]))) return json({ error: "Entry not found" }, 404);
  try {
    const { ev, prep } = await prepareDraft(col, pr, await c.body(), id);
    await run("UPDATE alpha_prnc_drafts SET event_id=?, data=?, updated_at=? WHERE id=?", [ev.id, JSON.stringify(toData(prep)), nowIso(), id]);
    return json({ ok: true, draft: draftPublic((await one(DRAFT_SQL + " WHERE d.id=?", [id]))!) });
  } catch (e) { const r = regErr(e); if (r) return r; throw e; }
}));

on("DELETE", "/api/prnc/drafts/:id", prnc(async (c, pr) => {
  const { changed } = await run("DELETE FROM alpha_prnc_drafts WHERE id=? AND prnc_id=?", [Number(c.p.id), pr.id]);
  return changed ? json({ ok: true }) : json({ error: "Entry not found" }, 404);
}));

/** Final submit: every entry in the review list is checked again, then saved as a registration and its QR pass emailed. */
on("POST", "/api/prnc/submit", prnc(async (c, pr, col) => {
  if (!truthy((await c.body()).confirm)) return json({ error: "Tick the box to confirm you have checked every entry." }, 400);
  const drafts = await q("SELECT * FROM alpha_prnc_drafts WHERE prnc_id=? ORDER BY id", [pr.id]);
  if (!drafts.length) return json({ error: "Your review list is empty. Add an entry first." }, 400);
  const ready: { draft: Row; ev: Row; prep: Prepared }[] = [];
  const problems: { id: number; event: string; error: string }[] = [];
  const seen = new Set<number>();
  for (const dr of drafts) {
    const ev = await one("SELECT * FROM alpha_events WHERE id=?", [dr.event_id]);
    try {
      if (!ev || ev.archived) throw new RegError("This event no longer exists. Remove this entry.");
      if (seen.has(ev.id)) throw new RegError(`${ev.name} is entered twice`, 409);
      seen.add(ev.id);
      ready.push({ draft: dr, ev, prep: await prepareRegistration(ev, col, asSelf(pr, parseData(dr.data)), { ids: true, prnc: true }) });
    } catch (e) {
      if (!(e instanceof RegError)) throw e;
      problems.push({ id: dr.id, event: ev?.name || "Event", error: e.message });
    }
  }
  if (problems.length) return json({ error: "Some entries need fixing before you can submit.", problems }, 400);
  const by = `PRNC · ${pr.name} · ${pr.code}`;
  const refs: string[] = [];
  for (const { draft, ev, prep } of ready) {
    let reg;
    try { reg = await insertRegistration(ev, col, { ...prep, members: await prncMembers(pr, prep.members) }, by, pr.id); } catch (e) {
      const x = regErr(e); if (x) return x; throw e;
    }
    await run("DELETE FROM alpha_prnc_drafts WHERE id=?", [draft.id]);
    await queueConfirmation(reg.id);
    await pushRegistration(reg.id);
    refs.push(reg.ref);
  }
  await run("UPDATE alpha_prnc SET submitted_at=? WHERE id=?", [nowIso(), pr.id]);
  if (sendgridReady()) {
    later(async () => {
      const rows = (await prncRegs(pr)).map((r) => ({
        event: r.event_name, group: "", ref: r.ref, name: r.name, team: r.team_name || "", people: peopleIn(r.kind, parseMembers(r.members)) }));
      const m = prncSummaryEmail(prncInfo(pr), rows, refs.length, cfg.publicBase);
      await sendgridMail({ to: [pr.email], ...m });
    });
  }
  return json({ ok: true, added: refs.length, refs, counts: await prncCounts(pr),
    message: `${refs.length} entr${refs.length === 1 ? "y" : "ies"} submitted. The QR entry pass is emailed to you; each new team player also gets their own PRNC Code by email.` });
}));

on("GET", "/api/prnc/registrations", prnc(async (_c, pr) => {
  const nm = await notifyMap();
  const rows = await prncRegs(pr, REG_SQL.replace("e.slug AS event_slug", "e.slug AS event_slug, e.reg_open AS reg_open, e.group_name AS event_group"));
  return json(rows.map((r) => ({ ...regPublic(r, nm), group: r.event_group || "", people: peopleIn(r.kind, parseMembers(r.members)),
    mine: r.prnc_id === pr.id, can_change: r.prnc_id === pr.id && Boolean(r.reg_open) && !r.checked_in_at && r.kind !== "pair" })));
}));

/** Change a submitted entry (only the PRNC who registered it). The captain stays the PRNC; new players get a PRNC Code. */
on("PUT", "/api/prnc/registrations/:id", prnc(async (c, pr, col) => {
  const id = Number(c.p.id);
  const r = await one(REG_SQL + " WHERE r.id=? AND r.prnc_id=?", [id, pr.id]);
  if (!r) return json({ error: "Registration not found among your entries" }, 404);
  if (r.checked_in_at) return json({ error: "This participant has already checked in, so the entry can't be changed." }, 403);
  const ev = (await one("SELECT * FROM alpha_events WHERE id=?", [r.event_id]))!;
  if (!ev.reg_open) return json({ error: "Registration is closed, so this entry can't be changed. Ask the fest office." }, 403);
  let prep: Prepared;
  try {
    prep = await prepareRegistration(ev, col, asSelf(pr, await c.body()), { exceptId: id, ids: true, prnc: true });
    prep.members = await prncMembers(pr, prep.members);
  } catch (e) { const x = regErr(e); if (x) return x; throw e; }
  await run(`UPDATE alpha_registrations SET name=?, email=?, phone=?, dept_year=?, team_name=?, members=?, gender=?, id_check=? WHERE id=?`,
    [prep.p.name, prep.p.email, prep.p.phone, prep.p.dept_year, prep.teamName, JSON.stringify(prep.members), prep.p.gender || "", prep.p.id_check || "", id]);
  await pushRegistration(id);
  return json({ ok: true, new_pass: false, message: "Saved." });
}));

on("DELETE", "/api/prnc/registrations/:id", prnc(async (c, pr) => {
  const id = Number(c.p.id);
  const r = await one(REG_SQL + " WHERE r.id=? AND r.prnc_id=?", [id, pr.id]);
  if (!r) return json({ error: "Registration not found among your entries" }, 404);
  if (r.checked_in_at) return json({ error: "This participant has already checked in, so the entry can't be removed." }, 403);
  if (!(await one("SELECT reg_open FROM alpha_events WHERE id=?", [r.event_id]))?.reg_open) {
    return json({ error: "Registration is closed, so this entry can't be removed. Ask the fest office." }, 403);
  }
  await run("DELETE FROM alpha_registrations WHERE id=?", [id]);
  await pushSheet({ action: "delete", refs: [r.ref] });
  return json({ ok: true });
}));

// admin: PRNC members (tab "prnc"; CL / ACL accounts never have this tab); only the Super Admin changes a PRNC's details
on("GET", "/api/admin/prnc", tab("prnc")(async (c) => {
  const regs = await q(REG_SQL + " WHERE r.source='prnc'");
  const prncs = await q("SELECT * FROM alpha_prnc ORDER BY created_at DESC, id DESC");
  const byId = new Map(prncs.map((p) => [p.id, p]));
  const byEmail = new Map(prncs.map((p) => [String(p.email).toLowerCase(), p.id]));
  const stat = new Map<number, { registrations: number; events: Set<number>; captain: number }>();
  const add = (pid: number | undefined, r: Row, own: boolean) => {
    if (!pid) return;
    const s = stat.get(pid) || { registrations: 0, events: new Set<number>(), captain: 0 };
    s.registrations++; s.events.add(r.event_id); if (own) s.captain++;
    stat.set(pid, s);
  };
  for (const r of regs) {
    add(r.prnc_id, r, true);
    for (const m of parseMembers(r.members)) add(m.prnc_id || byEmail.get(String(m.email || "").toLowerCase()), r, false);
  }
  const drafts = new Map((await q("SELECT prnc_id, COUNT(*) n FROM alpha_prnc_drafts GROUP BY prnc_id")).map((x) => [x.prnc_id, Number(x.n)]));
  const rows = prncs.map((pr) => {
    const s = stat.get(pr.id);
    return { id: pr.id, college: pr.college_name || "", city: pr.city, name: pr.name, email: pr.email, phone: pr.phone, code: pr.code,
      active: Boolean(pr.active), code_mail: pr.code_mail || "", submitted_at: pr.submitted_at || "", created_at: pr.created_at,
      added_by: pr.added_by ? byId.get(pr.added_by)?.name || "" : "", registrations: s?.registrations || 0, events: s?.events.size || 0,
      entries_led: s?.captain || 0, drafts: drafts.get(pr.id) || 0 };
  });
  const stats = { members: rows.length, colleges: new Set(rows.map((r) => normName(r.college)).filter(Boolean)).size,
    entries: regs.length, participants: regs.reduce((n, r) => n + peopleIn(r.kind, parseMembers(r.members)), 0),
    unsent: rows.filter((r) => !r.code_mail.startsWith("sent")).length };
  return json({ prnc: rows, stats, sendgrid: sendgridReady(), can_edit: (await who(c))?.role === "super" });
}));

on("PUT", "/api/admin/prnc/:id", superOnly(async (c) => {
  const id = Number(c.p.id);
  const pr = await one("SELECT * FROM alpha_prnc WHERE id=?", [id]);
  if (!pr) return json({ error: "PRNC not found" }, 404);
  const d = await c.body();
  const name = "name" in d ? clean(d.name, 120) : pr.name, city = "city" in d ? clean(d.city, 80) : pr.city;
  const college = "college" in d ? clean(d.college, 120) : pr.college_name;
  const email = "email" in d ? clean(d.email, 160).toLowerCase() : pr.email, phone = "phone" in d ? cleanPhone(d.phone) : pr.phone;
  if (!name) return json({ error: "Name is required" }, 400);
  if (!EMAIL_RE.test(email)) return json({ error: "A valid email is required" }, 400);
  if (!validPhone(phone)) return json({ error: "Phone must be 10 digits" }, 400);
  if (await one("SELECT 1 FROM alpha_prnc WHERE email=? AND id<>?", [email, id])) return json({ error: "Another PRNC already uses this email" }, 409);
  const active = "active" in d ? (truthy(d.active) ? 1 : 0) : pr.active;
  await run("UPDATE alpha_prnc SET name=?, email=?, phone=?, city=?, college_name=?, active=?, updated_at=? WHERE id=?",
    [name, email, phone, city, college, active, nowIso(), id]);
  return json({ ok: true });
}));

on("POST", "/api/admin/prnc/:id/send-code", tab("prnc")(async (c) => {
  const pr = await one("SELECT * FROM alpha_prnc WHERE id=?", [Number(c.p.id)]);
  if (!pr) return json({ error: "PRNC not found" }, 404);
  if (!(await sendPrncCode(pr, true))) return json({ error: "SENDGRID_API_KEY is not set on the server, so no email can be sent." }, 503);
  return json({ ok: true, message: `PRNC Code is being emailed to ${pr.email}.` });
}));

/** Emails the code to every active PRNC whose code was never emailed (e.g. the records made when PRNC was split). */
on("POST", "/api/admin/prnc/send-unsent", tab("prnc")(async () => {
  if (!sendgridReady()) return json({ error: "SENDGRID_API_KEY is not set on the server, so no email can be sent." }, 503);
  const list = (await q("SELECT * FROM alpha_prnc WHERE active=1")).filter((p) => !String(p.code_mail || "").startsWith("sent"));
  for (const pr of list) await sendPrncCode(pr, false);
  return json({ ok: true, message: `PRNC Code is being emailed to ${list.length} member${list.length === 1 ? "" : "s"}.` });
}));

// ------------------------------------------------------------------ ID verification (Government ID + University ID)
// The participant's browser uploads both files with the name typed in the form and gets Approved / Rejected (with
// reasons) or Pending (checked by the fest office). The token it gets back goes with the registration; the server
// refuses a registration without a passing check. See src/server/idcheck.ts.
on("POST", "/api/idcheck", async (c) => {
  const signedIn = Boolean(c.s.rep || c.s.prnc || (await who(c)));
  const key = "idcheck:" + (c.s.rep ? `rep${c.s.rep.college_id}` : c.s.prnc ? `prnc${c.s.prnc.id}` : c.ip);
  if (throttled(key, signedIn ? 300 : 20, 3600)) return json({ error: "Too many ID uploads. Try again in a while." }, 429);
  const d = await c.body();
  const name = clean(d.name, 120);
  if (!name) return json({ error: "Type the participant's full name first, then upload the IDs" }, 400);
  const dob = normDob(d.dob);
  if (!dob) return json({ error: "Enter the date of birth (as printed on the Government ID)" }, 400);
  // a replacement: one document (or both) uploaded again; the other is taken from the earlier attempt
  const prev = d.prev ? await getCheck(clean(d.prev, 40)) : null;
  if (d.prev && !prev) return json({ error: "The earlier upload was not found. Upload both IDs again." }, 400);
  const gov = d.gov ? decodeDoc(d.gov, "Government ID") : undefined, uni = d.uni ? decodeDoc(d.uni, "University ID") : undefined;
  if (typeof gov === "string") return json({ error: gov }, 400);
  if (typeof uni === "string") return json({ error: uni }, 400);
  if (!gov && !uni) return json({ error: "Upload the Government ID and the University ID" }, 400);
  if (!prev && (!gov || !uni)) return json({ error: !gov ? "Upload the Government ID" : "Upload the University ID" }, 400);
  hit(key);
  let college = clean(d.college, 120);
  if (c.s.rep) college = (await one("SELECT name FROM alpha_colleges WHERE id=?", [c.s.rep.college_id]))?.name || college;
  if (c.s.prnc && !college) college = (await one("SELECT college_name FROM alpha_prnc WHERE id=?", [c.s.prnc.id]))?.college_name || college;
  const context = ["CL", "ACL", "PRNC", "Captain", "Participant", "Player"].includes(String(d.role)) ? String(d.role) : "Participant";
  try {
    const email = clean(d.email, 160).toLowerCase();
    return json(await runIdCheck({ name, dob, context, college, ip: c.ip, email: EMAIL_RE.test(email) ? email : "", gov, uni, prev }), 201);
  } catch (e) {
    const m = String((e as Error).message || "");
    if (m.startsWith("Upload")) return json({ error: m }, 400);
    throw e;
  }
});

on("GET", "/api/idcheck/:token", async (c) => {
  const ck = await getCheck(c.p.token);
  return ck ? json(checkPublic(ck)) : json({ error: "ID check not found" }, 404);
});

/** For the forms: is this email / phone a CL or ACL (who may not take part)? Only yes / no. */
on("POST", "/api/eligibility", async (c) => {
  const key = "elig:" + c.ip;
  if (throttled(key, 300, 3600)) return json({ error: "Too many checks" }, 429);
  hit(key);
  const d = await c.body();
  const idx = await clAclIndex();
  const m = clAclMatch(idx, { name: clean(d.name, 120), email: clean(d.email, 160).toLowerCase(), phone: clean(d.phone, 20), id_check: clean(d.id_check, 40) },
    await hashesOf([{ id_check: clean(d.id_check, 40) }]));
  return json(m.block ? { eligible: false, message: CLACL_MSG } : { eligible: true });
});

/** Everyone who takes part (CL, ACL, PRNC, each player) with their ID check, plus uploads not used yet. */
on("GET", "/api/admin/verification", tab("verify")(async () => {
  const checks = new Map((await q("SELECT * FROM alpha_id_checks ORDER BY id DESC")).map((r) => [r.token, r]));
  const prncs = await q("SELECT * FROM alpha_prnc ORDER BY college_name, name");
  const codes = new Map(prncs.map((r) => [r.id, r.code]));
  // a replaced check counts as used too (the history is shown on the newest)
  const used = new Set<string>();
  for (const ck of checks.values()) if (ck.prev_token) used.add(ck.prev_token);
  const rows: Row[] = [];
  const add = async (x: Row) => {
    const ck = x.token ? checks.get(x.token) : null;
    if (ck) used.add(ck.token);
    rows.push({ ...x, prnc_code: x.prnc_id ? codes.get(x.prnc_id) || "" : "", check: ck ? await checkAdmin(ck) : null });
  };
  for (const col of await q("SELECT * FROM alpha_colleges ORDER BY name")) {
    if (col.cl_email) await add({ role: "CL", name: col.cl_name, email: col.cl_email, phone: col.cl_phone, college: col.name, college_id: col.id, token: col.cl_id_check });
    if (col.acl_email) await add({ role: "ACL", name: col.acl_name, email: col.acl_email, phone: col.acl_phone, college: col.name, college_id: col.id, token: col.acl_id_check });
  }
  for (const pr of prncs) {
    await add({ role: "PRNC", name: pr.name, email: pr.email, phone: pr.phone, college: pr.college_name || "", college_id: null, prnc_id: pr.id, token: pr.id_check });
  }
  for (const r of await q(REG_SQL + " WHERE e.kind<>'pair' ORDER BY e.sort, r.created_at")) {
    const base = { event: r.event_name, ref: r.ref, team: r.team_name || "", college: r.college, college_id: r.college_id, source: r.source || "contingent" };
    await add({ ...base, role: r.kind === "team" ? "Captain" : "Participant", name: r.name, email: r.email, phone: r.phone, token: r.id_check, prnc_id: r.prnc_id });
    for (const m of parseMembers(r.members)) {
      await add({ ...base, role: "Player", name: m.name || "", email: m.email || "", phone: m.phone || "", token: m.id_check || "", prnc_id: m.prnc_id });
    }
  }
  for (const ck of checks.values()) {
    if (!used.has(ck.token)) rows.push({ role: ck.context || "", name: ck.name, email: "", phone: "", college: ck.college || "", college_id: null,
      prnc_code: "", unused: true, check: await checkAdmin(ck) });
  }
  return json({ rows, old_checks: (await q(OLD_CHECK_SQL)).length });
}));

// AI for the ID check (OpenAI, key in AI_API_KEY): status and what it has cost so far. The key is never sent back.
on("GET", "/api/admin/ai", tab("verify")(async () => json(await aiStatus())));
on("POST", "/api/admin/ai/test", superOnly(async () => json({ ...(await testAi()), ...(await aiStatus()) })));

/** One check with its earlier attempts and the audit log. */
on("GET", "/api/admin/idcheck/:token", tab("verify")(async (c) => {
  const ck = await getCheck(c.p.token);
  return ck ? json({ check: await checkAdmin(ck, true) }) : json({ error: "ID check not found" }, 404);
}));

/** Review: approve or reject one document or both. Approving what the automatic check rejected needs a reason. */
on("PUT", "/api/admin/idcheck/:token", tab("verify")(async (c) => {
  const d = await c.body();
  const status = String(d.status || d.action);
  const action = status === "approved" || status === "approve" ? "approve" : status === "rejected" || status === "reject" ? "reject" : null;
  if (!action) return json({ error: "Choose Approve or Reject" }, 400);
  const doc = d.doc === "gov" || d.doc === "uni" ? d.doc : "both";
  const w = await who(c);
  const out = await reviewCheck(c.p.token, { action, doc, note: clean(d.note, 500), by: w?.email || "Admin Department" });
  if ("error" in out) return json({ error: out.error }, out.code);
  return json({ ok: true, check: await checkAdmin(out.check!, true) });
}));

/** Run the automatic check again on the stored files (after a Verification Error, or once the AI key is set). */
on("POST", "/api/admin/idcheck/:token/rerun", tab("verify")(async (c) => {
  const w = await who(c);
  try {
    const ck = await rerunCheck(c.p.token, w?.email || "Admin Department");
    if (!ck) return json({ error: "ID check not found" }, 404);
    return json({ ok: true, check: await checkAdmin((await getCheck(c.p.token))!, true) });
  } catch (e) { return json({ error: String((e as Error).message || e) }, 400); }
}));

/**
 * Super Admin: removes a person from the Verification list together with their ID documents (every attempt, files
 * included). CL / ACL: their details are cleared from the college (the college goes too when nobody and nothing is
 * left in it). PRNC: their record. Participants and players are removed by deleting their registration instead.
 */
on("POST", "/api/admin/verification/delete", superOnly(async (c) => {
  const d = await c.body();
  const role = String(d.role || ""), token = clean(d.token, 40);
  const w = await who(c);
  let removed = "";
  if (d.unused && token) {
    await deleteCheckChain(token);
    return json({ ok: true, message: "Upload deleted." });
  }
  if (role === "CL" || role === "ACL") {
    const col = await one("SELECT * FROM alpha_colleges WHERE id=?", [Number(d.college_id)]);
    if (!col) return json({ error: "College not found" }, 404);
    const r = role.toLowerCase();
    if (!col[`${r}_email`]) return json({ error: `${col.name} has no ${role}` }, 404);
    const pair = await one("SELECT r.ref FROM alpha_registrations r JOIN alpha_events e ON e.id=r.event_id WHERE e.kind='pair' AND r.college_id=?", [col.id]);
    if (pair) return json({ error: `${col.name} is registered for CL Meet (${pair.ref}). Delete that registration first.` }, 409);
    const tok = col[`${r}_id_check`] || token;
    await run(`UPDATE alpha_colleges SET ${r}_name='', ${r}_email='', ${r}_phone='', ${r}_pin_hash='', ${r}_id_check='' WHERE id=?`, [col.id]);
    if (tok) await deleteCheckChain(tok);
    const left = (await one("SELECT cl_email, acl_email FROM alpha_colleges WHERE id=?", [col.id]))!;
    const regs = Number((await one("SELECT COUNT(*) n FROM alpha_registrations WHERE college_id=?", [col.id]))!.n);
    if (!left.cl_email && !left.acl_email && !regs) { await run("DELETE FROM alpha_colleges WHERE id=?", [col.id]); removed = ` ${col.name} had nobody left, so it was removed too.`; }
    console.log(`[alpha] ${w?.email || "admin"} deleted the ${role} ${col[`${r}_name`]} of ${col.name} and their ID documents`);
    return json({ ok: true, message: `${role} ${col[`${r}_name`] || ""} and their ID documents deleted.${removed}` });
  }
  if (role === "PRNC") {
    const pr = await one("SELECT * FROM alpha_prnc WHERE id=?", [Number(d.prnc_id)]);
    if (!pr) return json({ error: "PRNC not found" }, 404);
    if ((await prncRegs(pr)).length) return json({ error: `${pr.name} is in registered entries. Delete those registrations first.` }, 409);
    await run("DELETE FROM alpha_prnc_drafts WHERE prnc_id=?", [pr.id]);
    await run("DELETE FROM alpha_prnc WHERE id=?", [pr.id]);
    if (pr.id_check) await deleteCheckChain(pr.id_check);
    console.log(`[alpha] ${w?.email || "admin"} deleted the PRNC ${pr.name} and their ID documents`);
    return json({ ok: true, message: `PRNC ${pr.name} and their ID documents deleted.` });
  }
  return json({ error: "Participants and players are removed by deleting their registration (Registrations tab)." }, 400);
}));

/** Runs every upload that was checked under the old rules (and not reviewed by hand) through the current check. */
on("POST", "/api/admin/idcheck/recheck-old", tab("verify")(async (c) => {
  if (!(await aiReady())) return json({ error: "AI_API_KEY is not set on the server, so nothing can be checked again." }, 503);
  const w = await who(c);
  const n = await recheckOld(w?.email || "Admin Department");
  if (n < 0) return json({ error: "A re-check is already running. Refresh in a few minutes." }, 409);
  return json({ ok: true, count: n, message: n ? `Checking ${n} old upload${n === 1 ? "" : "s"} again in the background. Refresh in a few minutes.` : "No old uploads to check again." });
}));

/**
 * Bulk approve: every check whose University ID is Verified and whose Government ID passed every automatic check
 * (so it waits only for the fest office) becomes Verified. Each one is logged with who approved it.
 */
on("POST", "/api/admin/idcheck/bulk-approve", tab("verify")(async (c) => {
  const w = await who(c);
  const by = w?.email || "Admin Department";
  const d = await c.body();
  const only = Array.isArray(d.tokens) ? new Set(d.tokens.map((t: unknown) => String(t))) : null;
  let n = 0;
  for (const ck of await q("SELECT * FROM alpha_id_checks WHERE status='pending'")) {
    if (only && !only.has(ck.token)) continue;
    const st = docStatuses(ck);
    let det: Row = {};
    try { det = JSON.parse(ck.detail || "{}"); } catch { /* old row */ }
    if (st.uni !== "verified" || st.gov !== "pending" || !det.gov?.ai_passed) continue;
    const out = await reviewCheck(ck.token, { action: "approve", doc: "gov", note: "bulk approval of checks that passed every automatic check", by });
    if (!("error" in out)) n++;
  }
  return json({ ok: true, approved: n, message: `${n} ID check${n === 1 ? "" : "s"} approved.` });
}));

on("GET", "/api/admin/idcheck/:token/:which", tab("verify")(async (c) => {
  const ck = await getCheck(c.p.token);
  const which = c.p.which === "uni" ? "uni" : c.p.which === "gov" ? "gov" : null;
  const f = ck && which ? await readIdFile(ck, which) : null;
  if (!f) return json({ error: "File not found" }, 404);
  return new Response(new Uint8Array(f.data), { headers: { "Content-Type": f.type, "Cache-Control": "private, no-store",
    "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff" } });
}));

// ------------------------------------------------------------------ admin login
// Super Admin signs in with Google (only emails in the admin_users table). The Admin Department uses its password.
const google = {
  get id() { return process.env.GOOGLE_CLIENT_ID || ""; },
  get secret() { return process.env.GOOGLE_CLIENT_SECRET || ""; },
  get redirect() { return process.env.GOOGLE_REDIRECT_URI || ""; },
  get on() { return Boolean(this.id && this.secret && this.redirect); },
};
const STATE_COOKIE = "alpha_oauth_state";

function redirect(to: string, cookies: string[] = []) {
  const res = new Response(null, { status: 302, headers: { Location: to, "Cache-Control": "no-store" } });
  for (const ck of cookies) res.headers.append("Set-Cookie", ck);
  return res;
}
const isHttps = (req: Request) => (req.headers.get("x-forwarded-proto") || new URL(req.url).protocol.replace(":", "")) === "https";
const stateCookie = (req: Request, v: string, maxAge: number) =>
  `${STATE_COOKIE}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isHttps(req) ? "; Secure" : ""}`;
const loginError = (req: Request, msg: string) =>
  redirect("/admin?login_error=" + encodeURIComponent(msg), [stateCookie(req, "", 0)]);

on("GET", "/api/auth/google", async (c) => {
  if (!google.on) return loginError(c.req, "Google sign-in is not set up on the server yet.");
  const state = tokenUrlsafe(24);
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({ client_id: google.id, redirect_uri: google.redirect, response_type: "code",
    scope: "openid email profile", state, prompt: "select_account" }).toString();
  return redirect(url.toString(), [stateCookie(c.req, state, 600)]);
});

const googleCallback: Handler = async (c) => {
  const sp = c.url.searchParams;
  if (sp.get("error")) return loginError(c.req, "Google sign-in was cancelled.");
  const want = (c.req.headers.get("cookie") || "").split(/;\s*/).find((x) => x.startsWith(STATE_COOKIE + "="))?.slice(STATE_COOKIE.length + 1);
  const code = sp.get("code") || "", state = sp.get("state") || "";
  if (!google.on || !code || !want || !sameText(state, want)) return loginError(c.req, "Sign-in expired. Please try again.");

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: google.id, client_secret: google.secret, redirect_uri: google.redirect, grant_type: "authorization_code" }),
  });
  const tok = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tok.id_token) {
    console.error("[alpha] Google token exchange failed:", tokenRes.status, tok.error, tok.error_description);
    return loginError(c.req, "Google sign-in failed. Please try again.");
  }
  // The ID token comes straight from Google over HTTPS in exchange for our secret, so its claims can be read directly.
  let claims: Row = {};
  try { claims = JSON.parse(Buffer.from(String(tok.id_token).split(".")[1], "base64url").toString("utf8")); } catch { /* checked below */ }
  const email = String(claims.email || "").toLowerCase();
  const issOk = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
  if (!issOk || claims.aud !== google.id || !email || claims.email_verified !== true || Number(claims.exp) * 1000 < Date.now()) {
    return loginError(c.req, "Google sign-in failed. Please try again.");
  }
  const user = await one("SELECT * FROM alpha_admin_users WHERE email=? AND active=1", [email]);
  if (!user) return loginError(c.req, `${email} does not have organiser access.`);
  if (!tabsOf(user).length) {
    return loginError(c.req, user.role === "rep"
      ? "CL / ACL log in on the CL / ACL page with email and college PIN."
      : `${email} has no sections allowed yet. Ask the Super Admin.`);
  }
  await run("UPDATE alpha_admin_users SET last_login_at=?, name=? WHERE id=?", [nowIso(), clean(claims.name || user.name || "", 255), user.id]);
  c.s = { admin: true, role: user.role === "super" ? "super" : "dept", email };
  return redirect("/admin", [await sessionCookie(c.s, c.req), stateCookie(c.req, "", 0)]);
};
on("GET", "/api/auth/google/callback", googleCallback);
on("GET", "/api/auth/callback/google", googleCallback);
on("GET", "/auth/google/callback", googleCallback); // GOOGLE_REDIRECT_URI without /api

const sameText = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

on("POST", "/api/admin/login", async (c) => {
  const pw = String((await c.body()).password ?? "");
  const key = "admin:" + c.ip;
  if (throttled(key, 10, 900)) return json({ error: "Too many attempts. Try again in 15 minutes." }, 429);
  const dh = await getSetting("dept_password_hash");
  if (pw && dh && (await checkPassword(dh, pw))) {
    c.s.admin = true; c.s.role = "dept"; delete c.s.email; c.dirty = true;
    return json({ ok: true, role: "dept" });
  }
  hit(key);
  return json({ error: "Wrong password" }, 401);
});

on("POST", "/api/admin/logout", async (c) => { c.s = {}; c.dirty = true; return json({ ok: true }); });

on("GET", "/api/admin/me", async (c) => {
  const w = await who(c);
  return json({ admin: Boolean(w), role: w?.role ?? null, email: w?.email ?? null, tabs: w?.tabs ?? [], google: google.on });
});

// ------------------------------------------------------------------ admin: dashboard & registrations
on("GET", "/api/admin/stats", admin(async () => {
  const n = async (sql: string) => Number((await one(sql))!.n);
  const perEvent = await q(`SELECT e.id, e.name, e.slug, e.description, e.reg_open, e.reg_status, e.status, e.kind, e.capacity, COUNT(r.id) registered,
      SUM(CASE WHEN r.checked_in_at IS NOT NULL THEN 1 ELSE 0 END) checked_in
      FROM alpha_events e LEFT JOIN alpha_registrations r ON r.event_id = e.id AND e.archived=0 WHERE e.archived=0
      GROUP BY e.id ORDER BY e.sort, e.id`);
  return json({
    total_registrations: await n("SELECT COUNT(*) n FROM alpha_registrations"),
    unique_people: await n("SELECT COUNT(DISTINCT email) n FROM alpha_registrations"),
    checked_in: await n("SELECT COUNT(*) n FROM alpha_registrations WHERE checked_in_at IS NOT NULL"),
    colleges: await n("SELECT COUNT(*) n FROM alpha_colleges"),
    events: perEvent,
    sheet_webhook: await getSetting("sheet_webhook"),
    sheet_last_status: await getSetting("sheet_last_status", "Not synced yet"),
    sheet_tabs_status: await getSetting("sheet_tabs_status", "Not updated yet"),
    sheet_link: await getSetting("sheet_link"),
  });
}));

on("GET", "/api/admin/registrations", admin(async (c) => {
  const ev = c.url.searchParams.get("event_id"), col = c.url.searchParams.get("college_id");
  const qs = clean(c.url.searchParams.get("q"), 80).toLowerCase();
  const source = c.url.searchParams.get("source"); // contingent | prnc | (all)
  let sql = REG_SQL + " WHERE 1=1";
  const args: (number | string)[] = [];
  if (ev) { sql += " AND r.event_id=?"; args.push(Number(ev)); }
  if (col) { sql += " AND r.college_id=?"; args.push(Number(col)); }
  if (source === "prnc") sql += " AND r.source='prnc'";
  else if (source === "contingent") sql += " AND (r.source IS NULL OR r.source<>'prnc')";
  sql += " ORDER BY r.created_at DESC, r.id DESC";
  const nm = await notifyMap();
  const codes = new Map((await q("SELECT id, code FROM alpha_prnc")).map((r) => [r.id, r.code]));
  const raw = await q(sql, args);
  const flags = await clAclFlags(raw);
  let rows = raw.map((r) => ({ ...regPublic(r, nm), source: r.source === "prnc" ? "prnc" : "contingent",
    prnc_code: (r.prnc_id && codes.get(r.prnc_id)) || "", clacl: flags.get(r.id) || "" }));
  if (qs) rows = rows.filter((r) => [r.ref, r.name, r.email, r.phone, r.college, r.team_name, r.event].map((v) => String(v ?? "")).join(" ").toLowerCase().includes(qs));
  return json(rows);
}));

on("DELETE", "/api/admin/registrations/:id", tab("regs")(async (c) => {
  const r = await one("SELECT ref FROM alpha_registrations WHERE id=?", [Number(c.p.id)]);
  if (!r) return json({ error: "Not found" }, 404);
  await run("DELETE FROM alpha_registrations WHERE id=?", [Number(c.p.id)]);
  await pushSheet({ action: "delete", refs: [r.ref] });
  return json({ ok: true });
}));

on("POST", "/api/admin/registrations/:id/resend", tab("msgs")(async (c) => {
  if (!(await one("SELECT 1 FROM alpha_registrations WHERE id=?", [Number(c.p.id)]))) return json({ error: "Not found" }, 404);
  return json({ ok: true, results: await queueConfirmation(Number(c.p.id)) });
}));

on("POST", "/api/admin/registrations/clear", tab("regs")(async (c) => {
  const d = await c.body();
  if (d.confirm !== "DELETE") return json({ error: "Type DELETE to confirm" }, 400);
  let refs: string[];
  if (d.event_id) {
    refs = (await q("SELECT ref FROM alpha_registrations WHERE event_id=?", [Number(d.event_id)])).map((r) => r.ref);
    await run("DELETE FROM alpha_registrations WHERE event_id=?", [Number(d.event_id)]);
  } else {
    refs = (await q("SELECT ref FROM alpha_registrations")).map((r) => r.ref);
    await run("DELETE FROM alpha_registrations");
  }
  if (refs.length) await pushSheet({ action: "delete", refs });
  return json({ ok: true, deleted: refs.length });
}));

on("POST", "/api/admin/score", tab("score")(async (c) => {
  const d = await c.body();
  let pts: number | null = null;
  if (d.points !== null && d.points !== undefined && d.points !== "") {
    pts = Number(d.points);
    if (!Number.isFinite(pts)) return json({ error: "Points must be a number" }, 400);
  }
  await run("UPDATE alpha_registrations SET points=? WHERE id=?", [pts, Number(d.registration_id)]);
  await pushRegistration(Number(d.registration_id));
  return json({ ok: true });
}));

const TOKEN_RE = /(?:ALPHA:|\/ticket\/)([A-Za-z0-9_-]+)/;

/** Accepts the QR text (ALPHA:<token>), a ticket link, the raw token, or the ticket code (ALP-XXXXXX). */
async function findRegistrationByCode(raw: unknown) {
  const s = String(raw ?? "").trim();
  const m = s.match(TOKEN_RE);
  if (m) return one(REG_SQL + " WHERE r.token=?", [m[1]]);
  const norm = s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (norm.length === 9 && norm.startsWith("ALP")) {
    const r = await one(REG_SQL + " WHERE r.ref=?", ["ALP-" + norm.slice(3)]);
    if (r) return r;
  }
  return one(REG_SQL + " WHERE r.token=?", [s]);
}

on("POST", "/api/admin/checkin", tab("scan")(async (c) => {
  const r = await findRegistrationByCode((await c.body()).code ?? "");
  if (!r) return json({ status: "invalid", message: "Ticket not found. Check the code (e.g. ALP-SW5M9G) or scan the QR again." }, 404);
  const info: Row = { ...regPublic(r), all_registrations: (await q(REG_SQL + " WHERE r.email=? ORDER BY r.created_at", [r.email]))
    .map((x) => ({ event: x.event_name, ref: x.ref, checked_in_at: x.checked_in_at })) };
  if (r.checked_in_at) return json({ status: "already", message: `Already checked in at ${r.checked_in_at}`, registration: info });
  const ts = nowIso();
  await run("UPDATE alpha_registrations SET checked_in_at=? WHERE id=?", [ts, r.id]);
  await pushRegistration(r.id);
  info.checked_in_at = ts;
  return json({ status: "granted", message: "Entry granted", registration: info });
}));

on("POST", "/api/admin/checkin/undo", tab("scan")(async (c) => {
  await run("UPDATE alpha_registrations SET checked_in_at=NULL WHERE id=?", [Number((await c.body()).registration_id)]);
  return json({ ok: true });
}));

// ------------------------------------------------------------------ admin: colleges
async function collegePublic(c: Row) {
  return { id: c.id, name: c.name, cl_name: c.cl_name, cl_email: c.cl_email, cl_phone: c.cl_phone,
    acl_name: c.acl_name, acl_email: c.acl_email, acl_phone: c.acl_phone, active: Boolean(c.active),
    pin_set: Boolean(c.college_pin_hash), pin_set_at: c.pin_set_at || "",
    registrations: Number((await one("SELECT COUNT(*) n FROM alpha_registrations WHERE college_id=?", [c.id]))!.n) };
}

function collegeFields(d: Row) {
  const out: Record<string, string> = {};
  for (const k of ["name", "cl_name", "acl_name"]) out[k] = clean(d[k], 120);
  for (const k of ["cl_email", "acl_email"]) out[k] = clean(d[k], 160).toLowerCase();
  for (const k of ["cl_phone", "acl_phone"]) out[k] = cleanPhone(d[k]);
  if (out.cl_email && !EMAIL_RE.test(out.cl_email)) throw new RegError("CL email is not valid");
  if (out.acl_email && !EMAIL_RE.test(out.acl_email)) throw new RegError("ACL email is not valid");
  if (out.cl_phone && !validPhone(out.cl_phone)) throw new RegError("CL phone must be 10 digits");
  if (out.acl_phone && !validPhone(out.acl_phone)) throw new RegError("ACL phone must be 10 digits");
  return out;
}

on("GET", "/api/admin/colleges", admin(async (c) => {
  for (const x of await q("SELECT id FROM alpha_colleges WHERE college_pin_hash=''")) await ensureCollegePin(x.id);
  const rows = [];
  for (const x of await q("SELECT * FROM alpha_colleges ORDER BY name")) {
    const item: Row = await collegePublic(x);
    if ((await who(c))?.role === "super") item.pin = x.college_pin_plain || "";
    rows.push(item);
  }
  return json(rows);
}));

on("POST", "/api/admin/colleges", tab("colleges")(async (c) => {
  const d = await c.body();
  if (!d.name) return json({ error: "College name is required" }, 400);
  let f;
  try { f = collegeFields(d); } catch (e) { return json({ error: (e as Error).message }, 400); }
  const { id } = await run(`INSERT INTO alpha_colleges (code,name,cl_name,cl_email,cl_phone,acl_name,acl_email,acl_phone,college_pin_hash,active,created_at)
    VALUES (?,?,?,?,?,?,?,?, '', 1, ?)`, [await collegeCodeFor(f.name), f.name, f.cl_name, f.cl_email, f.cl_phone, f.acl_name, f.acl_email, f.acl_phone, nowIso()]);
  await ensureCollegePin(id);
  return json({ ok: true, id, name: f.name, note: "College added. The Super Admin generates its PIN so the CL and ACL can log in." }, 201);
}));

on("POST", "/api/admin/colleges/:id/register", tab("colleges")(async (c) => {
  const col = await one("SELECT * FROM alpha_colleges WHERE id=? AND active=1", [Number(c.p.id)]);
  if (!col) return json({ error: "College not found or inactive" }, 404);
  const d = await c.body();
  const ev = await eventBySlug(clean(d.event, 60));
  if (!ev) return json({ error: "Event not found" }, 404);
  let reg;
  try { reg = await createRegistration(ev, col, d, `Manual entry by ${(await who(c))?.email || "the Admin Department"}`, false); } catch (e) {
    if (e instanceof RegError) return json({ error: e.message }, e.code);
    throw e;
  }
  await queueConfirmation(reg.id);
  await pushRegistration(reg.id);
  return json({ ok: true, ref: reg.ref, message: `Registered for ${ev.name} under ${col.name}.` }, 201);
}));

on("PUT", "/api/admin/colleges/:id", tab("colleges")(async (c) => {
  const d = await c.body();
  const id = Number(c.p.id);
  let f;
  try { f = collegeFields({ ...((await one("SELECT * FROM alpha_colleges WHERE id=?", [id])) || {}), ...d }); } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
  const sets = Object.keys(f).map((k) => `${k}=?`);
  const args: (string | number)[] = Object.values(f);
  if ("active" in d) { sets.push("active=?"); args.push(truthy(d.active) ? 1 : 0); }
  await run(`UPDATE alpha_colleges SET ${sets.join(", ")} WHERE id=?`, [...args, id]);
  return json({ ok: true });
}));

on("POST", "/api/admin/colleges/:id/reset-pin", superOnly(async (c) => {
  const id = Number(c.p.id);
  const col = await one("SELECT * FROM alpha_colleges WHERE id=?", [id]);
  if (!col) return json({ error: "College not found" }, 404);
  const pin = newPin();
  await run("UPDATE alpha_colleges SET college_pin_hash=?, college_pin_plain=?, pin_set_at=? WHERE id=?", [await hashPassword(pin), pin, nowIso(), id]);
  const emailed: string[] = [];
  if (cfg.emailOn) {
    for (const [em, nm, role] of [[col.cl_email, col.cl_name, "CL"], [col.acl_email, col.acl_name, "ACL"]]) {
      if (!em) continue;
      const m = pinEmail({ name: nm || role, email: em, role, college: col.name, pin, cl: col.cl_name || "", acl: col.acl_name || "" }, cfg.publicBase, true);
      emailLater(em, m.subject, m.text, m.html, emailed.length ? [] : pinCopyTo()); // one copy for the record is enough
      emailed.push(em);
    }
  }
  return json({ ok: true, pin, emailed_to: emailed, note: "Share this PIN now. It is shown only once. Generating a new PIN stops the old one." });
}));

on("DELETE", "/api/admin/colleges/:id", superOnly(async (c) => {
  const id = Number(c.p.id);
  const n = Number((await one("SELECT COUNT(*) n FROM alpha_registrations WHERE college_id=?", [id]))!.n);
  if (n) return json({ error: `This college has ${n} registrations. Delete them first, or deactivate the college.` }, 409);
  await run("DELETE FROM alpha_colleges WHERE id=?", [id]);
  return json({ ok: true });
}));

on("GET", "/api/admin/college-records", tab("records")(async () => {
  const regs = await q(`SELECT r.*, e.name AS event_name, e.kind AS kind, e.group_name AS event_group, e.sort AS event_sort
      FROM alpha_registrations r JOIN alpha_events e ON e.id = r.event_id
      WHERE r.college_id IS NOT NULL ORDER BY e.sort, r.created_at`);
  const people = (r: Row) => {
    const members = parseMembers(r.members);
    if (r.kind === "pair") return members.map((m) => ({ name: m.name || "", role: m.role || "", email: m.email || "", phone: m.phone || "" }));
    return [{ name: r.name, role: r.kind === "team" ? "Captain" : "Player", email: r.email, phone: r.phone },
      ...members.map((m) => ({ name: m.name || "", role: "Player", email: m.email || "", phone: m.phone || "" }))];
  };
  const out = [];
  for (const c of await q("SELECT * FROM alpha_colleges ORDER BY name")) {
    const mine = regs.filter((r) => r.college_id === c.id);
    const events = new Map<number, Row>();
    for (const r of mine) {
      if (!events.has(r.event_id)) events.set(r.event_id, { event: r.event_name, group: r.event_group, kind: r.kind, entries: [] });
      const ppl = people(r);
      events.get(r.event_id)!.entries.push({ ref: r.ref, team_name: r.team_name || "", captain: r.name,
        checked_in: Boolean(r.checked_in_at), people: ppl, count: ppl.length });
    }
    const evList = [...events.values()].map((ev) => ({ ...ev, teams: ev.entries.length,
      participants: ev.entries.reduce((s: number, e: Row) => s + e.count, 0) }));
    out.push({ id: c.id, name: c.name, active: Boolean(c.active),
      cl: { name: c.cl_name, email: c.cl_email, phone: c.cl_phone },
      acl: { name: c.acl_name, email: c.acl_email, phone: c.acl_phone },
      events_count: evList.length, teams_count: mine.length,
      participants_total: evList.reduce((s, e) => s + e.participants, 0), events: evList });
  }
  return json(out);
}));

// ------------------------------------------------------------------ admin: events & registration window
on("GET", "/api/admin/events", admin(async () => json(await eventsList(true))));

// The events come from src/lib/eventCatalog.ts: the admin cannot add or delete them. The admin may edit an event's
// details (name, sport name, category, type, team min / max, cap) and rules, or reset them to the default, and
// set its registration status and match status. CL Meet: only its description.
on("PUT", "/api/admin/events/:id", tab("events")(async (c) => {
  const d = await c.body();
  const ev = await one("SELECT slug FROM alpha_events WHERE id=?", [Number(c.p.id)]);
  if (!ev) return json({ error: "Event not found" }, 404);
  if ("description" in d && ev.slug !== "cl-meet") return json({ error: "Use the sport name field to change an event's sport line." }, 400);
  if ("description" in d) await run("UPDATE alpha_events SET description=? WHERE id=?", [clean(d.description, 600), Number(c.p.id)]);
  // match status on the Scoring tab (upcoming / live / completed)
  if ("status" in d) await run("UPDATE alpha_events SET status=? WHERE id=?", [clean(d.status, 40), Number(c.p.id)]);
  const id = Number(c.p.id), def = catalogEvent(ev.slug);
  // Reset to default: every editable field back to the organisers' sheet (eventCatalog.ts)
  if (truthy(d.reset) && def) {
    const indoor = def.group === "Indoor Sports";
    await run(`UPDATE alpha_events SET name=?, description=?, category=?, group_name=?, kind=?, team_min=?, team_max=?, capacity=?, rules=?,
      details_edited=0, rules_edited=0 WHERE id=?`,
    [def.name, def.sport, indoor ? "Indoor" : "Outdoor", def.group, def.kind, def.team_min, def.team_max, def.capacity, def.rules, id]);
    return json({ ok: true });
  }
  if (truthy(d.reset_rules)) {
    await run("UPDATE alpha_events SET rules=?, rules_edited=0 WHERE id=?", [def?.rules ?? "", id]);
  } else if ("rules" in d) {
    await run("UPDATE alpha_events SET rules=?, rules_edited=1 WHERE id=?", [cleanRules(d.rules), id]);
  }
  // the event's details: name, sport name, category, type, team min / max, entry cap
  if ("name" in d && ev.slug !== "cl-meet") {
    const name = clean(d.name, 80), sport = clean(d.sport, 120);
    if (!name) return json({ error: "Event name is required" }, 400);
    const indoor = String(d.category ?? "").toLowerCase().startsWith("in");
    const type = String(d.kind ?? "individual");
    let kind = "individual", tmin = 1, tmax = 1;
    if (type === "doubles") { kind = "team"; tmin = 2; tmax = 2; }
    else if (type === "team") { kind = "team"; tmin = Math.trunc(Number(d.team_min) || 0); tmax = Math.trunc(Number(d.team_max) || 0); }
    else if (type !== "individual") return json({ error: "Unknown type" }, 400);
    if (tmin < 1 || tmax < tmin || tmax > 50) return json({ error: "Team maximum must be at least the minimum (and 50 at most)" }, 400);
    const cap = Math.max(0, Math.trunc(Number(d.capacity) || 0));
    await run(`UPDATE alpha_events SET name=?, description=?, category=?, group_name=?, kind=?, team_min=?, team_max=?, capacity=?, details_edited=1
      WHERE id=?`, [name, sport, indoor ? "Indoor" : "Outdoor", indoor ? "Indoor Sports" : "Outdoor Sports", kind, tmin, tmax, cap, id]);
  }
  return json({ ok: true });
}));

on("PUT", "/api/admin/events/:id/reg-status", tab("events")(async (c) => {
  const st = String((await c.body()).status ?? "");
  if (!(st in STATUS_LABELS)) return json({ error: "Unknown status" }, 400);
  await run("UPDATE alpha_events SET reg_status=?, reg_open=? WHERE id=?", [st, st === "open" ? 1 : 0, Number(c.p.id)]);
  return json({ ok: true });
}));

on("POST", "/api/admin/registration-window", tab("events")(async (c) => {
  const isOpen = truthy((await c.body()).open) ? 1 : 0;
  // hidden events stay hidden
  await run("UPDATE alpha_events SET reg_open=?, reg_status=? WHERE archived=0 AND reg_status<>'hidden'", [isOpen, isOpen ? "open" : "closed"]);
  return json({ ok: true, open: Boolean(isOpen) });
}));

// ------------------------------------------------------------------ admin: notifications, outbox, sheet, backup
on("GET", "/api/admin/notify", tab("msgs")(async () => json({
  channels: await getChannels(), email_configured: cfg.emailOn, sendgrid: sendgridReady(),
  public_base: cfg.publicBase,
})));

on("POST", "/api/admin/notify", tab("msgs")(async (c) => {
  const chans = (Array.isArray((await c.body()).channels) ? (await c.body()).channels : []).filter((x: unknown) => x === "email");
  await setSetting("notify_channels", JSON.stringify(chans));
  return json({ ok: true, channels: chans });
}));

on("GET", "/api/admin/outbox", tab("msgs")(async () => json(await q(`SELECT o.*, r.name, r.ref, r.event_id FROM alpha_outbox o
  LEFT JOIN alpha_registrations r ON r.id = o.registration_id ORDER BY o.id DESC LIMIT 300`))));

on("POST", "/api/admin/sheet", tab("sheet")(async (c) => {
  const url = clean((await c.body()).url, 400);
  if (url && !url.startsWith("https://script.google.com/")) {
    return json({ error: "Paste the Apps Script Web App URL (starts with https://script.google.com/)" }, 400);
  }
  await setSetting("sheet_webhook", url);
  return json({ ok: true });
}));

/** The Google Sheet's own address, for the "Open Google Sheet" button. */
on("POST", "/api/admin/sheet/link", tab("sheet")(async (c) => {
  const link = clean((await c.body()).link, 400);
  if (link && !/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]+/.test(link)) {
    return json({ error: "Paste the Google Sheet link (starts with https://docs.google.com/spreadsheets/d/)" }, 400);
  }
  await setSetting("sheet_link", link);
  return json({ ok: true });
}));

on("POST", "/api/admin/sheet/sync", tab("sheet")(async () => {
  if (!(await getSetting("sheet_webhook"))) return json({ error: "Save the Google Sheet webhook URL first" }, 400);
  const rows = (await q(REG_SQL + " ORDER BY r.created_at")).map(sheetRow);
  for (let i = 0; i < rows.length; i += 200) await pushSheet({ action: "upsert", rows: rows.slice(i, i + 200) });
  later(() => pushSheetTabs());
  return json({ ok: true, sent: rows.length, note: "Sync running in background (Registrations, Dashboard, Scoring, College Records, Colleges, Check-in / QR, Sponsors). Check status in a few seconds." });
}));

const csvCell = (v: unknown) => { const s = v === null || v === undefined ? "" : String(v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

on("GET", "/api/admin/export.csv", tab("regs")(async () => {
  const lines = [SHEET_HEADERS.map(csvCell).join(",")];
  for (const r of await q(REG_SQL + " ORDER BY r.created_at")) { const s = sheetRow(r); lines.push(SHEET_HEADERS.map((h) => csvCell(s[h])).join(",")); }
  return new Response(lines.join("\r\n") + "\r\n", { headers: { "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": "attachment; filename=alpha-registrations.csv", "Cache-Control": "no-store" } });
}));

on("GET", "/api/admin/backup.json", tab("sheet")(async () => {
  const data = { exported_at: nowIso(), events: await q("SELECT * FROM alpha_events"),
    colleges: (await q("SELECT * FROM alpha_colleges")).map((c) => Object.fromEntries(Object.entries(c).filter(([k]) => !k.endsWith("_hash")))),
    registrations: await q("SELECT * FROM alpha_registrations") };
  return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json",
    "Content-Disposition": "attachment; filename=alpha-backup.json", "Cache-Control": "no-store" } });
}));

// ------------------------------------------------------------------ music
on("GET", "/api/music/current", async () => {
  const active = await getSetting("music_track");
  const t = active ? await findTrack(active) : null;
  return json(t ? { url: trackUrl(t), name: active } : { url: "", name: "" });
});

on("GET", "/api/music/list", async () => json({ tracks: (await tracks()).map((t) => ({ name: t.name, url: t.url, active: t.active })) }));

on("GET", "/api/music/file/:name", async (c) => {
  const data = readLocal(c.p.name);
  if (!data) return json({ error: "Not found" }, 404);
  return new Response(new Uint8Array(data), { headers: { "Content-Type": contentType(c.p.name), "Cache-Control": "public, max-age=86400" } });
});

on("GET", "/api/admin/music", tab("music")(async () => json(await tracks())));

on("POST", "/api/admin/music", tab("music")(async (c) => {
  let f: File | null = null;
  try { const fd = await c.req.formData(); const v = fd.get("file"); f = v instanceof File ? v : null; } catch { f = null; }
  if (!f || !f.name) return json({ error: "Choose an audio file (mp3, ogg, wav or m4a)" }, 400);
  const ext = extOf(f.name);
  if (!MUSIC_EXT.includes(ext)) return json({ error: "Only mp3, ogg, wav or m4a files are allowed" }, 400);
  if (f.size > 90 * 1024 * 1024) return json({ error: "The file is too large (up to 80 MB)" }, 413);
  const name = secureFilename(f.name) || "track" + ext;
  await storeTrack(name, Buffer.from(await f.arrayBuffer()));
  if (!(await getSetting("music_track"))) await setSetting("music_track", name);
  return json({ ok: true, name });
}));

on("PUT", "/api/admin/music/active", tab("music")(async (c) => {
  const name = String((await c.body()).name ?? "").split(/[\\/]/).pop() || "";
  if (name && !(await findTrack(name))) return json({ error: "That track no longer exists" }, 404);
  await setSetting("music_track", name);
  return json({ ok: true });
}));

on("DELETE", "/api/admin/music/:name*", tab("music")(async (c) => {
  const name = c.p.name.split(/[\\/]/).pop() || "";
  await removeTrack(name);
  if ((await getSetting("music_track")) === name) await setSetting("music_track", "");
  return json({ ok: true });
}));

// ------------------------------------------------------------------ legacy gallery (home page collage)
const publicItem = (it: GalleryItem) => ({ id: it.id, kind: it.kind, url: it.url, size: it.size });
on("GET", "/api/gallery", async () => json((await galleryItems()).map(publicItem)));

on("GET", "/api/gallery/file/:name", async (c) => {
  const data = readGalleryLocal(c.p.name);
  if (!data) return json({ error: "Not found" }, 404);
  return new Response(new Uint8Array(data), { headers: { "Content-Type": galleryType(c.p.name), "Cache-Control": "public, max-age=31536000, immutable" } });
});

on("GET", "/api/admin/gallery", tab("gallery")(async () => json((await galleryItems()).map(publicItem))));

/** Upload a photo or video: added at the end, or (replace=<id>) put in place of that tile, keeping its size. */
on("POST", "/api/admin/gallery", tab("gallery")(async (c) => {
  let f: File | null = null, replace = "";
  try { const fd = await c.req.formData(); const v = fd.get("file"); f = v instanceof File ? v : null; replace = String(fd.get("replace") || ""); }
  catch { f = null; }
  if (!f || !f.name) return json({ error: "Choose a photo or video" }, 400);
  const kind = galleryKind(f.name);
  if (!kind) return json({ error: "Only photos (jpg, png, webp, gif, avif) or videos (mp4, webm, mov) are allowed" }, 400);
  const max = kind === "video" ? 150 : 20;
  if (f.size > max * 1024 * 1024) return json({ error: `The file is too large (${kind === "video" ? "videos" : "photos"} up to ${max} MB)` }, 413);
  const items = await galleryItems();
  const at = replace ? items.findIndex((x) => x.id === replace) : -1;
  if (replace && at < 0) return json({ error: "That tile no longer exists. Refresh the page." }, 404);
  const item = await storeGalleryFile(f.name, Buffer.from(await f.arrayBuffer()), at >= 0 ? items[at].size : "");
  if (at >= 0) { await removeGalleryFile(items[at]); items[at] = item; } else items.push(item);
  await saveGallery(items);
  return json({ ok: true, item: publicItem(item) });
}));

/** New order and tile sizes: the same tiles, listed as [{ id, size }]. */
on("PUT", "/api/admin/gallery", tab("gallery")(async (c) => {
  const list = (await c.body()).items;
  if (!Array.isArray(list)) return json({ error: "Send the list of tiles" }, 400);
  const items = await galleryItems(), byId = new Map(items.map((x) => [x.id, x]));
  const ids = list.map((x: { id?: unknown }) => String(x?.id ?? ""));
  if (ids.length !== items.length || new Set(ids).size !== ids.length || ids.some((id) => !byId.has(id))) {
    return json({ error: "The gallery changed in the meantime. Refresh the page." }, 409);
  }
  await saveGallery(list.map((x: { id: string; size?: unknown }) => ({ ...byId.get(String(x.id))!, size: isTileSize(x.size) ? x.size : byId.get(String(x.id))!.size })));
  return json({ ok: true });
}));

on("DELETE", "/api/admin/gallery/:id", tab("gallery")(async (c) => {
  const items = await galleryItems(), it = items.find((x) => x.id === c.p.id);
  if (!it) return json({ error: "That tile no longer exists" }, 404);
  await removeGalleryFile(it);
  await saveGallery(items.filter((x) => x !== it));
  return json({ ok: true });
}));

// ------------------------------------------------------------------ countdown (India time)
const IST_MS = 5.5 * 3600 * 1000;

async function countdownState() {
  const target = await getSetting("countdown_target"), start = await getSetting("countdown_start");
  const targetMs = target ? Number(target) : null;
  let targetLocal = "";
  if (targetMs) {
    const d = new Date(targetMs + IST_MS), p = (n: number) => String(n).padStart(2, "0");
    targetLocal = `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
  }
  return { enabled: (await getSetting("countdown_enabled", "0")) === "1", label: await getSetting("countdown_label", "Fest starts in"),
    target_ms: targetMs, start_ms: start ? Number(start) : null, target_local: targetLocal, now_ms: Date.now() };
}

on("GET", "/api/countdown", async () => json(await countdownState()));
on("GET", "/api/admin/countdown", tab("countdown")(async () => json(await countdownState())));

on("PUT", "/api/admin/countdown", tab("countdown")(async (c) => {
  const d = await c.body();
  const enabled = truthy(d.enabled);
  const raw = clean(d.target, 40);
  if (enabled || raw) {
    const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
    if (!m) return json({ error: "Pick a valid date and time" }, 400);
    const targetMs = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - IST_MS;
    if (Number.isNaN(targetMs)) return json({ error: "Pick a valid date and time" }, 400);
    if (enabled && targetMs <= Date.now()) return json({ error: "The target date and time must be in the future" }, 400);
    await setSetting("countdown_target", String(targetMs));
    await setSetting("countdown_start", String(Date.now()));
  }
  await setSetting("countdown_enabled", enabled ? "1" : "0");
  await setSetting("countdown_label", clean(d.label || "Fest starts in", 60));
  return json({ ok: true, ...(await countdownState()) });
}));

// ------------------------------------------------------------------ page text (paragraphs per section)
const SECTIONS: [string, string][] = [
  ["hero", "Home: under the title"], ["events", "Events: under 'Pick your arena'"], ["clmeet", "CL Meet"],
  ["legacy", "Legacy"], ["how", "How it works"], ["leaderboard", "Leaderboard"], ["my-events", "My Events"],
];

on("GET", "/api/content", async () => {
  const out: Record<string, { id: number; body: string }[]> = Object.fromEntries(SECTIONS.map(([k]) => [k, []]));
  for (const r of await q("SELECT id, section, body FROM alpha_paragraphs ORDER BY section, position, id")) (out[r.section] ||= []).push({ id: r.id, body: r.body });
  return json(out);
});

on("GET", "/api/admin/content", tab("content")(async () => {
  const rows = await q("SELECT id, section, body FROM alpha_paragraphs ORDER BY section, position, id");
  return json({ sections: SECTIONS.map(([key, label]) => ({ key, label,
    items: rows.filter((r) => r.section === key).map((r) => ({ id: r.id, body: r.body })) })) });
}));

on("POST", "/api/admin/content", tab("content")(async (c) => {
  const d = await c.body();
  const sec = String(d.section ?? ""), body = String(d.body ?? "").trim().slice(0, 2000);
  if (!SECTIONS.some(([k]) => k === sec)) return json({ error: "Unknown section" }, 400);
  if (!body) return json({ error: "Write the paragraph first" }, 400);
  const pos = Number((await one("SELECT COALESCE(MAX(position),0)+1 AS n FROM alpha_paragraphs WHERE section=?", [sec]))!.n);
  await run("INSERT INTO alpha_paragraphs (section, body, position, created_at) VALUES (?,?,?,?)", [sec, body, pos, nowIso()]);
  return json({ ok: true }, 201);
}));

on("PUT", "/api/admin/content/:id", tab("content")(async (c) => {
  const body = String((await c.body()).body ?? "").trim().slice(0, 2000);
  if (!body) return json({ error: "The paragraph cannot be empty" }, 400);
  await run("UPDATE alpha_paragraphs SET body=? WHERE id=?", [body, Number(c.p.id)]);
  return json({ ok: true });
}));

on("DELETE", "/api/admin/content/:id", tab("content")(async (c) => {
  await run("DELETE FROM alpha_paragraphs WHERE id=?", [Number(c.p.id)]);
  return json({ ok: true });
}));

on("POST", "/api/admin/access/dept-password", superOnly(async (c) => {
  const pw = String((await c.body()).password ?? "");
  if (pw.length < 6) return json({ error: "Use at least 6 characters" }, 400);
  await setSetting("dept_password_hash", await hashPassword(pw));
  return json({ ok: true, note: "The Admin Department password has been changed." });
}));

// ------------------------------------------------------------------ access: people and their tabs (Super Admin)
async function userPublic(u: Row) {
  const col = u.college_id ? await one("SELECT name FROM alpha_colleges WHERE id=?", [u.college_id]) : null;
  return { id: u.id, email: u.email, name: u.name || "", role: u.role, role_label: ROLE_LABEL[u.role] || u.role,
    tabs: tabsOf(u), custom_tabs: u.role !== "super" && Boolean(u.tabs), active: Boolean(u.active),
    college_id: u.college_id ?? null, college: col?.name ?? "", rep_role: u.rep_role || "",
    created_at: u.created_at || "", last_login_at: u.last_login_at || "" };
}

on("GET", "/api/admin/users", superOnly(async (c) => {
  const users = [];
  for (const u of await q("SELECT * FROM alpha_admin_users ORDER BY FIELD(role,'super','dept','rep'), email")) users.push(await userPublic(u));
  return json({ users, me: (await who(c))?.email ?? null, tabs: TABS.map(([key, label]) => ({ key, label })), defaults: DEFAULT_TABS });
}));

on("POST", "/api/admin/users", superOnly(async (c) => {
  const d = await c.body();
  const email = clean(d.email, 160).toLowerCase(), name = clean(d.name, 120);
  const role = ["super", "dept", "rep"].includes(d.role) ? d.role : "";
  if (!EMAIL_RE.test(email)) return json({ error: "Enter a valid email" }, 400);
  if (!role) return json({ error: "Choose a role" }, 400);
  if (await one("SELECT 1 FROM alpha_admin_users WHERE email=?", [email])) return json({ error: `${email} is already in the list` }, 409);
  let collegeId: number | null = null, repRole = "";
  if (role === "rep") {
    repRole = String(d.rep_role || "").toUpperCase() === "ACL" ? "ACL" : "CL";
    const col = await one("SELECT * FROM alpha_colleges WHERE id=?", [Number(d.college_id)]);
    if (!col) return json({ error: "Choose the college" }, 400);
    const r = repRole.toLowerCase(), current = String(col[`${r}_email`] || "");
    if (current && current !== email) {
      return json({ error: `${col.name} already has a ${repRole} (${current}). Change it in Colleges & CL/ACL first.` }, 409);
    }
    const other = await one("SELECT name FROM alpha_colleges WHERE (cl_email=? OR acl_email=?) AND id<>?", [email, email, col.id]);
    if (other) return json({ error: `${email} is already CL/ACL of ${other.name}` }, 409);
    await run(`UPDATE alpha_colleges SET ${r}_email=?, ${r}_name=IF(?<>'', ?, ${r}_name) WHERE id=?`, [email, name, name, col.id]);
    await ensureCollegePin(col.id);
    collegeId = col.id;
  }
  // Admin (fest staff): the Super Admin picks the tabs; same as the role default → keep following the default
  let tabsJson: string | null = null;
  if (role === "dept" && Array.isArray(d.tabs)) {
    const picked = d.tabs.map(String);
    const tabs = ALL_TABS.filter((t) => t !== "access" && picked.includes(t));
    if (!tabs.length) return json({ error: "Tick at least one tab for this Admin" }, 400);
    const def = DEFAULT_TABS.dept;
    if (!(tabs.length === def.length && def.every((t) => tabs.includes(t)))) tabsJson = JSON.stringify(tabs);
  }
  const { id } = await run("INSERT INTO alpha_admin_users (email, name, role, active, college_id, rep_role, tabs, created_at) VALUES (?,?,?,1,?,?,?,?)",
    [email, name, role, collegeId, repRole, tabsJson, nowIso()]);
  return json({ ok: true, user: await userPublic((await one("SELECT * FROM alpha_admin_users WHERE id=?", [id]))!) }, 201);
}));

async function guardLastSuper(c: Ctx, u: Row, removing: boolean) {
  if (u.email === (await who(c))?.email && removing) return "You can't remove or switch off your own access.";
  if (u.role === "super" && removing) {
    const n = Number((await one("SELECT COUNT(*) n FROM alpha_admin_users WHERE role='super' AND active=1 AND id<>?", [u.id]))!.n);
    if (!n) return "Keep at least one active Super Admin.";
  }
  return "";
}

on("PUT", "/api/admin/users/:id", superOnly(async (c) => {
  const u = await one("SELECT * FROM alpha_admin_users WHERE id=?", [Number(c.p.id)]);
  if (!u) return json({ error: "Not found" }, 404);
  const d = await c.body();
  if ("active" in d) {
    const on = truthy(d.active);
    const err = on ? "" : await guardLastSuper(c, u, true);
    if (err) return json({ error: err }, 400);
    await run("UPDATE alpha_admin_users SET active=? WHERE id=?", [on ? 1 : 0, u.id]);
  }
  if ("role" in d && ["super", "dept"].includes(d.role) && u.role !== "rep" && d.role !== u.role) {
    const err = d.role !== "super" ? await guardLastSuper(c, u, true) : "";
    if (err) return json({ error: err }, 400);
    await run("UPDATE alpha_admin_users SET role=?, tabs=NULL WHERE id=?", [d.role, u.id]);
  }
  if ("tabs" in d) {
    if (u.role === "super") return json({ error: "A Super Admin always has every tab." }, 400);
    const tabs = d.tabs === null ? null : (Array.isArray(d.tabs) ? d.tabs : []).map(String).filter((t: string) => ALL_TABS.includes(t) && t !== "access");
    await run("UPDATE alpha_admin_users SET tabs=? WHERE id=?", [tabs === null ? null : JSON.stringify(tabs), u.id]);
  }
  return json({ ok: true, user: await userPublic((await one("SELECT * FROM alpha_admin_users WHERE id=?", [u.id]))!) });
}));

on("DELETE", "/api/admin/users/:id", superOnly(async (c) => {
  const u = await one("SELECT * FROM alpha_admin_users WHERE id=?", [Number(c.p.id)]);
  if (!u) return json({ error: "Not found" }, 404);
  const err = await guardLastSuper(c, u, true);
  if (err) return json({ error: err }, 400);
  if (u.role === "rep" && u.college_id && u.rep_role) {
    const r = u.rep_role === "ACL" ? "acl" : "cl";
    await run(`UPDATE alpha_colleges SET ${r}_email='' WHERE id=? AND ${r}_email=?`, [u.college_id, u.email]);
  }
  await run("DELETE FROM alpha_admin_users WHERE id=?", [u.id]);
  return json({ ok: true });
}));

// ------------------------------------------------------------------ sponsors
// Sponsorship enquiries from /sponsors. Each one is saved, and an email goes (SendGrid) to the notification
// address(es), which the Super Admin sets in the admin Sponsors tab.
const SPONSOR_TYPES: Record<string, string> = { monetary: "Monetary", barter: "Barter", dual: "Dual" };
const SPONSOR_STATUSES: Record<string, string> = { new: "New", contacted: "Contacted", closed: "Closed" };
const SPONSOR_NOTIFY_DEFAULT = "tech@atlasuniversity.edu.in";
const sponsorNotifyList = async () =>
  (await getSetting("sponsor_notify_email", SPONSOR_NOTIFY_DEFAULT)).split(/[\s,;]+/).filter((e) => EMAIL_RE.test(e));

async function notifySponsor(id: number) {
  const r = await one("SELECT * FROM alpha_sponsor_enquiries WHERE id=?", [id]);
  if (!r) return;
  const to = await sponsorNotifyList();
  let status: string;
  if (!sendgridReady()) status = "not sent: SENDGRID_API_KEY is not set";
  else if (!to.length) status = "not sent: no notification email set";
  else {
    const type = SPONSOR_TYPES[r.sponsor_type] || r.sponsor_type;
    const rows: [string, string][] = [["Name", r.name], ["Email", r.email], ["Phone", r.phone], ["Company", r.company],
      ["Type of sponsorship", type], ["Received", r.created_at]];
    const site = (process.env.PUBLIC_BASE_URL || "").replace(/\/+$/, "");
    try {
      await sendgridMail({
        to,
        subject: `New sponsorship enquiry: ${r.company} (${type})`,
        replyTo: { email: r.email, name: r.name },
        text: `A new sponsorship enquiry was sent from the ALPHA website.\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nMessage:\n${r.message}\n${site ? `\nSee all enquiries: ${site}/admin (Sponsors tab)\n` : ""}`,
        html: sponsorTeamEmail(rows, r.message, r.name, site || cfg.publicBase),
      });
      status = `sent to ${to.join(", ")}`;
    } catch (e) {
      status = `failed: ${String((e as Error).message || e)}`.slice(0, 250);
    }
  }
  // confirmation to the person who sent the enquiry
  let sender = "not sent: SENDGRID_API_KEY is not set";
  if (sendgridReady()) {
    try {
      await sendSponsorConfirmation(r, to[0]);
      sender = "confirmation sent";
    } catch (e) {
      sender = `confirmation failed: ${String((e as Error).message || e)}`;
    }
  }
  const both = `Team: ${status.slice(0, 120)} · Sender: ${sender.slice(0, 110)}`;
  await run("UPDATE alpha_sponsor_enquiries SET notify_status=? WHERE id=?", [both.slice(0, 255), id]);
}

/** "We received your enquiry" email to the sponsor (sponsorEmail.ts). Replies go to the team. */
async function sendSponsorConfirmation(r: Row, teamEmail?: string) {
  const mail = sponsorConfirmation({ name: r.name, email: r.email, phone: r.phone, company: r.company,
    type: SPONSOR_TYPES[r.sponsor_type] || r.sponsor_type, message: r.message }, process.env.PUBLIC_BASE_URL || "");
  await sendgridMail({ to: [r.email], ...mail, ...(teamEmail ? { replyTo: { email: teamEmail, name: "ALPHA Sponsorship Team" } } : {}) });
}

on("POST", "/api/sponsors", async (c) => {
  const key = "sponsor:" + c.ip;
  if (throttled(key, 5, 3600)) return json({ error: "Too many enquiries from this device. Please try again later." }, 429);
  const d = await c.body();
  if (clean(d.website, 50)) return json({ ok: true }); // hidden field: only bots fill it
  const name = clean(d.name, 120), email = clean(d.email, 160).toLowerCase(), phone = cleanPhone(d.phone);
  const company = clean(d.company, 160), type = clean(d.sponsor_type, 20).toLowerCase();
  const message = String(d.message ?? "").replace(/\r\n/g, "\n").trim().slice(0, 3000);
  if (name.length < 2) return json({ error: "Enter your full name" }, 400);
  if (!EMAIL_RE.test(email)) return json({ error: "Enter a valid email address" }, 400);
  if (!validPhone(phone)) return json({ error: "Enter a valid 10-digit phone number" }, 400);
  if (!company) return json({ error: "Enter your company name" }, 400);
  if (!SPONSOR_TYPES[type]) return json({ error: "Choose the type of sponsorship" }, 400);
  if (message.length < 5) return json({ error: "Write a short message about your sponsorship" }, 400);
  hit(key);
  const { id } = await run(`INSERT INTO alpha_sponsor_enquiries (name,email,phone,company,sponsor_type,message,status,ip,created_at)
    VALUES (?,?,?,?,?,?,'new',?,?)`, [name, email, phone, company, type, message, c.ip.slice(0, 64), nowIso()]);
  later(() => notifySponsor(id));
  return json({ ok: true, message: "Thank you! Your enquiry has been sent. Our sponsorship team will get in touch with you soon." });
});

on("GET", "/api/admin/sponsors", tab("sponsors")(async (c) => {
  const type = clean(c.url.searchParams.get("type"), 20), status = clean(c.url.searchParams.get("status"), 20);
  const qs = clean(c.url.searchParams.get("q"), 80);
  const where: string[] = [], args: (string | number)[] = [];
  if (SPONSOR_TYPES[type]) { where.push("sponsor_type=?"); args.push(type); }
  if (SPONSOR_STATUSES[status]) { where.push("status=?"); args.push(status); }
  if (qs) { where.push("(name LIKE ? OR email LIKE ? OR company LIKE ? OR phone LIKE ?)"); args.push(...Array(4).fill(`%${qs}%`)); }
  const rows = await q(`SELECT id,name,email,phone,company,sponsor_type,message,status,note,notify_status,created_at,updated_at
    FROM alpha_sponsor_enquiries ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY id DESC`, args);
  const counts = await q("SELECT status, COUNT(*) n FROM alpha_sponsor_enquiries GROUP BY status");
  return json({
    enquiries: rows.map((r) => ({ ...r, type_label: SPONSOR_TYPES[r.sponsor_type] || r.sponsor_type, status_label: SPONSOR_STATUSES[r.status] || r.status })),
    counts: Object.fromEntries(counts.map((r) => [r.status, Number(r.n)])),
    types: SPONSOR_TYPES, statuses: SPONSOR_STATUSES,
  });
}));

on("PUT", "/api/admin/sponsors/:id", tab("sponsors")(async (c) => {
  const d = await c.body();
  const r = await one("SELECT id FROM alpha_sponsor_enquiries WHERE id=?", [Number(c.p.id)]);
  if (!r) return json({ error: "Enquiry not found" }, 404);
  const sets: string[] = [], args: (string | number | null)[] = [];
  if (d.status !== undefined) {
    if (!SPONSOR_STATUSES[String(d.status)]) return json({ error: "Unknown status" }, 400);
    sets.push("status=?"); args.push(String(d.status));
  }
  if (d.note !== undefined) { sets.push("note=?"); args.push(String(d.note ?? "").trim().slice(0, 2000) || null); }
  if (!sets.length) return json({ error: "Nothing to change" }, 400);
  await run(`UPDATE alpha_sponsor_enquiries SET ${sets.join(", ")}, updated_at=? WHERE id=?`, [...args, nowIso(), r.id]);
  return json({ ok: true });
}));

on("DELETE", "/api/admin/sponsors/:id", tab("sponsors")(async (c) => {
  const { changed } = await run("DELETE FROM alpha_sponsor_enquiries WHERE id=?", [Number(c.p.id)]);
  return changed ? json({ ok: true }) : json({ error: "Enquiry not found" }, 404);
}));

on("GET", "/api/admin/sponsor-settings", tab("sponsors")(async (c) => json({
  notify_email: await getSetting("sponsor_notify_email", SPONSOR_NOTIFY_DEFAULT),
  sendgrid: sendgridReady(),
  can_edit: (await who(c))?.role === "super",
})));

on("PUT", "/api/admin/sponsor-settings", superOnly(async (c) => {
  const d = await c.body();
  const list = String(d.notify_email ?? "").split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!list.length) return json({ error: "Enter at least one email address" }, 400);
  const bad = list.find((e) => !EMAIL_RE.test(e));
  if (bad) return json({ error: `Not a valid email: ${bad}` }, 400);
  if (list.length > 10) return json({ error: "Up to 10 email addresses" }, 400);
  await setSetting("sponsor_notify_email", list.join(", "));
  return json({ ok: true, notify_email: list.join(", ") });
}));
