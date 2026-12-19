/**
 * PREVIEW BACKEND (runs in the browser).
 *
 * A TypeScript port of the Flask API's rules, kept in localStorage, so every page can be
 * clicked through before the real backend and database are connected.
 * Set NEXT_PUBLIC_API_BASE to send requests to the real server instead (see src/lib/api.ts).
 */
import type { EventKind, RegStatus } from "../types";
import { checkGenders, cleanRules } from "../eventRules";
import { EVENT_CATALOG, catalogEvent } from "../eventCatalog";
import { DEFAULT_GALLERY, GALLERY_IMAGE_EXT, GALLERY_VIDEO_EXT, isTileSize, type GalleryItem } from "../gallery";

type Row = Record<string, unknown>;

interface EventRow {
  id: number; slug: string; name: string; category: string; kind: EventKind; team_min: number; team_max: number;
  description: string; venue: string; event_date: string; capacity: number; reg_open: number; status: string;
  sort: number; group_name: string; reg_status: RegStatus; archived: number;
  gender?: string; one_per_college?: number; rules?: string; rules_edited?: number; details_edited?: number;
}
interface CollegeRow {
  id: number; code: string; name: string; cl_name: string; cl_email: string; cl_phone: string;
  acl_name: string; acl_email: string; acl_phone: string; active: number; created_at: string;
  college_pin: string; pin_set_at: string; cl_id_check?: string; acl_id_check?: string;
}
interface RegRow {
  id: number; ref: string; token: string; event_id: number; college_id: number | null; registered_by: string;
  name: string; email: string; phone: string; college: string; dept_year: string; team_name: string;
  members: string; points: number | null; checked_in_at: string | null; created_at: string; id_check?: string;
}
interface OutboxRowDb { id: number; registration_id: number; channel: "email" | "whatsapp"; to_addr: string; status: string; detail: string; created_at: string; sent_at: string | null }
interface ParagraphRow { id: number; section: string; body: string; position: number; created_at: string }
interface Track { name: string; url: string }

interface DB {
  v: number;
  seq: Record<string, number>;
  events: EventRow[];
  colleges: CollegeRow[];
  registrations: RegRow[];
  outbox: OutboxRowDb[];
  paragraphs: ParagraphRow[];
  settings: Record<string, string>;
  music: Track[];
  sponsors?: SponsorRow[];
  idchecks?: IdCheckRow[];
}
interface IdCheckRow { token: string; name: string; context: string; college: string; status: string; reasons: string[];
  gov: { name: string; id_number: string; type: string } ; uni: { name: string; id_number: string; type: string };
  files: { gov: { url: string; pdf: boolean }; uni: { url: string; pdf: boolean } };
  reviewed_by: string; reviewed_at: string; review_note: string; created_at: string }
interface SponsorRow { id: number; name: string; email: string; phone: string; company: string; sponsor_type: string; message: string;
  status: string; note: string | null; notify_status: string; created_at: string; updated_at: string | null }

interface Session { admin?: boolean; role?: "super" | "dept"; rep?: { college_id: number; role: "CL" | "ACL" } }

const KEY = "alpha.preview.db.v2";
const SKEY = "alpha.preview.session.v1";
export const FEST_NAME = "ALPHA Sports Fest";
const SUPER_PASSWORD = "alpha@admin";
const STATUS_LABELS: Record<string, string> = { hidden: "Hidden", coming_soon: "Coming Soon", open: "Registration Open", closed: "Registration Closed" };


export const SECTIONS: [string, string][] = [
  ["hero", "Home: under the title"],
  ["events", "Events: under 'Pick your arena'"],
  ["clmeet", "CL Meet"],
  ["legacy", "Legacy"],
  ["how", "How it works"],
  ["leaderboard", "Leaderboard"],
  ["my-events", "My Events"],
];

// ------------------------------------------------------------------ helpers
const pad = (n: number) => String(n).padStart(2, "0");
function nowIso(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function rand(n: number, chars = ALPHABET) {
  const buf = new Uint32Array(n);
  crypto.getRandomValues(buf);
  return Array.from(buf, (x) => chars[x % chars.length]).join("");
}
const token = () => rand(24, "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_");
const newPin = () => rand(6, "0123456789");
const clean = (s: unknown, n = 120) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const phone10 = (p: unknown) => {
  let d = String(p ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d.length === 10 ? d : "";
};
const cleanPhone = (p: unknown) => phone10(p) || clean(p, 20);
const validPhone = (p: string) => /^\d{10}$/.test(p || "");
const normName = (s: string) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");

class ApiError extends Error {
  constructor(public status: number, message: string, public extra: Row = {}) { super(message); }
}
const fail = (status: number, error: string, extra: Row = {}): never => { throw new ApiError(status, error, extra); };

// ------------------------------------------------------------------ storage
let cache: DB | null = null;

function seed(): DB {
  const db: DB = { v: 1, seq: {}, events: [], colleges: [], registrations: [], outbox: [], paragraphs: [], settings: {}, music: [] };
  const id = (t: string) => (db.seq[t] = (db.seq[t] || 0) + 1);
  // Same as the live site today: every event is "Coming Soon" until the admin opens registration
  // (Admin → Events, or the registration window). Descriptions are added later by the organisers.
  syncCatalog(db);
  db.events.push({ id: id("events"), slug: "cl-meet", name: "CL Meet", category: "Pre-Fest Meet", kind: "pair", team_min: 2, team_max: 2,
    description: "", venue: "", event_date: "", capacity: 0, reg_open: 0, status: "upcoming", sort: 100, group_name: "Pre-Fest", reg_status: "coming_soon", archived: 0 });

  const colleges: [string, string, string, string, string, string, string, string][] = [
    ["Atlas SkillTech University", "Aarav Mehta", "cl@atlas.demo", "9820000001", "Isha Kapoor", "acl@atlas.demo", "9820000002", "246810"],
    ["Northpoint College", "Rohan Das", "cl@northpoint.demo", "9820000003", "Meera Iyer", "acl@northpoint.demo", "9820000004", "135790"],
    ["Riverside Institute", "Kabir Shah", "cl@riverside.demo", "9820000005", "", "", "", "112233"],
  ];
  colleges.forEach(([name, cn, ce, cp, an, ae, ap, pin]) => {
    db.colleges.push({ id: id("colleges"), code: name.replace(/[^A-Z]/g, "").slice(0, 6), name, cl_name: cn, cl_email: ce, cl_phone: cp,
      acl_name: an, acl_email: ae, acl_phone: ap, active: 1, created_at: nowIso(), college_pin: pin, pin_set_at: nowIso() });
  });

  // No registrations yet, like the live site. CLs/ACLs add them from /rep once registration opens.

  const target = Date.now() + 1000 * 60 * 60 * 24 * 23 + 1000 * 60 * 60 * 5;
  db.settings = {
    countdown_enabled: "0", countdown_label: "Fest starts in", countdown_target: String(target), countdown_start: String(Date.now() - 1000 * 60 * 60 * 24 * 9),
    dept_password: "dept@alpha", notify_channels: JSON.stringify(["email"]), sheet_webhook: "", sheet_last_status: "Not synced yet", music_track: "",
  };
  return db;
}

/** Same as the server: the fixed events list, keeping each event's status. Events not in it are removed. */
function syncCatalog(db: DB) {
  EVENT_CATALOG.forEach((c, i) => {
    let e = db.events.find((x) => x.slug === c.slug);
    if (!e) {
      const st = c.start || "coming_soon";
      e = { id: nextId(db, "events"), slug: c.slug, name: c.name, category: "", kind: c.kind, team_min: 1, team_max: 1,
        description: "", venue: "", event_date: "", capacity: 0, reg_open: 0, status: "upcoming", sort: i, group_name: "",
        reg_status: st as RegStatus, archived: 0 };
      db.events.push(e);
    }
    if (!e.details_edited) Object.assign(e, { name: c.name, category: c.group === "Indoor Sports" ? "Indoor" : "Outdoor", kind: c.kind,
      team_min: c.team_min, team_max: c.team_max, description: c.sport, capacity: c.capacity, group_name: c.group });
    Object.assign(e, { sort: i, gender: c.gender,
      one_per_college: c.one_per_college ? 1 : 0, rules: e.rules_edited ? e.rules : c.rules, archived: 0 });
  });
  const keep = new Set([...EVENT_CATALOG.map((c) => c.slug), "cl-meet"]);
  const gone = new Set(db.events.filter((e) => !keep.has(e.slug)).map((e) => e.id));
  db.events = db.events.filter((e) => !gone.has(e.id));
  db.registrations = db.registrations.filter((r) => !gone.has(r.event_id));
}

function load(): DB {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as DB) : seed();
  } catch {
    cache = seed();
  }
  // Uploaded music lives in memory only (blob URLs do not survive a reload).
  cache.music = cache.music.filter((t) => blobUrls.has(t.name));
  syncCatalog(cache);
  save();
  return cache;
}
const blobUrls = new Map<string, string>();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* storage full: keep in memory */ }
}
function nextId(db: DB, t: string) { return (db.seq[t] = (db.seq[t] || 0) + 1); }
function getSession(): Session { try { return JSON.parse(localStorage.getItem(SKEY) || "{}"); } catch { return {}; } }
function setSession(s: Session) { localStorage.setItem(SKEY, JSON.stringify(s)); }

export function resetPreviewData() {
  cache = seed();
  save();
  localStorage.removeItem(SKEY);
}

// ------------------------------------------------------------------ query helpers
function regJoined(db: DB, r: RegRow) {
  const e = db.events.find((x) => x.id === r.event_id);
  return { ...r, event_name: e?.name ?? "", kind: e?.kind ?? "individual", event_slug: e?.slug ?? "" };
}
function notifyMap(db: DB) {
  const latest = new Map<string, string>();
  for (const o of db.outbox) latest.set(`${o.registration_id}|${o.channel}`, o.status);
  const out: Record<number, string[]> = {};
  latest.forEach((st, k) => {
    const [rid, ch] = k.split("|");
    (out[+rid] ||= []).push(`${ch === "whatsapp" ? "WhatsApp" : "Email"}: ${st}`);
  });
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.join(" · ")])) as Record<number, string>;
}
function regPublic(db: DB, r: RegRow, nm: Record<number, string> = {}) {
  const j = regJoined(db, r);
  return {
    id: r.id, ref: r.ref, token: r.token, event_id: r.event_id, event: j.event_name, event_slug: j.event_slug, kind: j.kind,
    name: r.name, email: r.email, phone: r.phone, college: r.college, college_id: r.college_id, registered_by: r.registered_by,
    dept_year: r.dept_year, team_name: r.team_name, members: JSON.parse(r.members || "[]"), points: r.points,
    checked_in_at: r.checked_in_at, created_at: r.created_at, notify: nm[r.id] || "", id_check: r.id_check || "", prnc_code: "",
  };
}
function ranked<T extends { points: number | null }>(rows: T[]): [number, T][] {
  const out: [number, T][] = [];
  let last: number | null | undefined = undefined, rank = 0;
  rows.forEach((r, i) => { if (r.points !== last) { rank = i + 1; last = r.points; } out.push([rank, r]); });
  return out;
}
function eventsPublic(db: DB, withHidden = false) {
  return db.events.filter((e) => !e.archived && (withHidden || e.reg_status !== "hidden")).sort((a, b) => a.sort - b.sort || a.id - b.id).map((e) => ({
    ...e, registered: db.registrations.filter((r) => r.event_id === e.id).length, reg_open: !!e.reg_open,
    status_label: STATUS_LABELS[e.reg_status] || "Coming Soon", is_clmeet: e.slug === "cl-meet",
  }));
}
function leaderboardData(db: DB) {
  const events = db.events.filter((e) => !e.archived && e.reg_status !== "hidden").sort((a, b) => a.sort - b.sort || a.id - b.id);
  const scored = db.registrations.filter((r) => r.points !== null);
  const boards = events.map((ev) => {
    const rows = scored.filter((r) => r.event_id === ev.id).sort((a, b) => b.points! - a.points! || a.name.localeCompare(b.name));
    return { id: ev.id, slug: ev.slug, name: ev.name, status: ev.status, kind: ev.kind,
      rows: ranked(rows).map(([rank, r]) => ({ rank, ref: r.ref, name: r.team_name || r.name, college: r.college, points: r.points! })) };
  });
  const totals = new Map<string, { name: string; college: string; points: number; events: number }>();
  for (const r of scored) {
    const t = totals.get(r.email) || { name: r.name, college: r.college, points: 0, events: 0 };
    t.points += r.points!; t.events += 1; totals.set(r.email, t);
  }
  const overallRows = [...totals.values()].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  const overall = ranked(overallRows).map(([rank, t]) => ({ rank, ...t }));
  return { boards, overall };
}
function countdownState(db: DB) {
  const t = db.settings.countdown_target, s = db.settings.countdown_start;
  const target_ms = t ? +t : null;
  let target_local = "";
  if (target_ms) {
    const ist = new Date(target_ms + 5.5 * 3600 * 1000);
    target_local = ist.toISOString().slice(0, 16);
  }
  return { enabled: db.settings.countdown_enabled === "1", label: db.settings.countdown_label || "Fest starts in",
    target_ms, start_ms: s ? +s : null, target_local, now_ms: Date.now() };
}

function queueConfirmation(db: DB, regId: number) {
  const r = db.registrations.find((x) => x.id === regId);
  if (!r) return [];
  const channels: string[] = (JSON.parse(db.settings.notify_channels || '["email"]') as string[]).filter((c) => c === "email");
  return channels.map((ch) => {
    const to = ch === "email" ? r.email : r.phone;
    db.outbox.push({ id: nextId(db, "outbox"), registration_id: regId, channel: ch as "email" | "whatsapp", to_addr: to,
      status: "not configured", detail: "", created_at: nowIso(), sent_at: null });
    return { channel: ch, status: "not configured", to };
  });
}

function person(d: Row, label: string, college: string) {
  const name = clean(d?.name), email = clean(d?.email, 160).toLowerCase(), phone = cleanPhone(d?.phone);
  if (!name) fail(400, `${label}: name is required`);
  if (!EMAIL_RE.test(email)) fail(400, `${label}: a valid email is required`);
  if (!validPhone(phone)) fail(400, `${label}: a valid 10-digit phone is required`);
  return { name, email, phone, college, dept_year: clean(d?.dept_year, 60), id_check: clean(d?.id_check, 40) };
}

// ID verification (preview: no AI; a name with "blur" is rejected as blurry, "mismatch" as names that don't match)
function needIdCheck(db: DB, token: unknown, name: string, label: string) {
  const ck = (db.idchecks || []).find((x) => x.token === clean(token, 40));
  if (!ck) fail(400, `${label}: upload the Government ID and University ID and verify them first`);
  if (ck!.status === "rejected") fail(400, `${label}: ID verification was rejected. Re-upload clear photos of both IDs.`);
  if (normName(ck!.name) !== normName(name)) fail(400, `${label}: the IDs were verified for "${ck!.name}". Verify the IDs again for ${name}.`);
}
function idPublic(c: IdCheckRow) {
  const reasons = !c.reviewed_at ? c.reasons : c.status === "rejected" ? [c.review_note ? `Fest office: ${c.review_note}` : "The fest office rejected these IDs."] : [];
  const doc = (d: IdCheckRow["gov"]) => ({ type: d.type, name: d.name, id_number: d.id_number, checks: { clear: true, readable: true, valid: true } });
  return { token: c.token, status: c.status, name: c.name, reasons, reviewed: Boolean(c.reviewed_at), ai: "preview",
    gov: doc(c.gov), uni: doc(c.uni), names_match: !c.reasons.some((x) => x.startsWith("Names")) };
}
const idAdmin = (c: IdCheckRow) => ({ ...idPublic(c), context: c.context, college: c.college, created_at: c.created_at,
  reviewed_by: c.reviewed_by, reviewed_at: c.reviewed_at, review_note: c.review_note, files: c.files });
/** A small copy of an uploaded photo for the preview's admin view (localStorage is small). */
async function thumb(d: Row | undefined): Promise<{ url: string; pdf: boolean }> {
  const data = String(d?.data || ""), pdf = String(d?.type || "").includes("pdf");
  if (pdf || typeof createImageBitmap === "undefined") return { url: "", pdf };
  try {
    const bmp = await createImageBitmap(await (await fetch(data)).blob());
    const k = Math.min(1, 520 / Math.max(bmp.width, bmp.height)), cv = document.createElement("canvas");
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext("2d")!.drawImage(bmp, 0, 0, cv.width, cv.height);
    return { url: cv.toDataURL("image/jpeg", 0.7), pdf: false };
  } catch { return { url: "", pdf: false }; }
}

function createRegistration(db: DB, ev: EventRow, college: CollegeRow, d: Row, by: string, ids = true) {
  if (!ev.reg_open) fail(403, `Registration for ${ev.name} is not open yet (${STATUS_LABELS[ev.reg_status] || "Coming Soon"})`);
  if (ev.capacity && db.registrations.filter((r) => r.event_id === ev.id).length >= ev.capacity) fail(409, `${ev.name} is full`);
  const cname = college.name;
  let p: { name: string; email: string; phone: string; college: string; dept_year: string; id_check?: string };
  let team_name = "", members: Row[] = [];
  if (ev.kind === "individual") {
    p = person((d.participant as Row) || {}, "Participant", cname);
  } else if (ev.kind === "team") {
    p = person((d.participant as Row) || {}, "Captain", cname);
    team_name = clean(d.team_name, 80);
    if (!team_name) fail(400, "Team name is required");
    for (const m of (d.members as Row[]) || []) {
      const nm = clean(m.name);
      if (!nm) continue;
      const ph = cleanPhone(m.phone);
      if (ph && !validPhone(ph)) fail(400, `${nm}: phone must be 10 digits`);
      members.push({ name: nm, phone: ph, gender: m.gender, id_check: clean(m.id_check, 40) });
    }
    const total = members.length + 1;
    if (total < ev.team_min || total > ev.team_max) fail(400, `Squad must have ${ev.team_min}-${ev.team_max} players (you have ${total}, including captain)`);
  } else {
    if (!(college.cl_email && college.cl_phone && college.acl_email && college.acl_phone))
      fail(400, "Your college needs both a CL and an ACL signed up. Both must sign up with the same college name.");
    if (db.registrations.some((r) => r.event_id === ev.id && r.college_id === college.id)) fail(409, `${cname} is already registered for ${ev.name}`);
    const cl = { name: college.cl_name, email: college.cl_email, phone: college.cl_phone };
    const acl = { name: college.acl_name, email: college.acl_email, phone: college.acl_phone };
    p = { ...cl, college: cname, dept_year: "CL" };
    members = [{ ...cl, role: "CL" }, { ...acl, role: "ACL" }];
  }
  if (db.registrations.some((r) => r.event_id === ev.id && r.email === p.email)) fail(409, `${p.email} is already registered for ${ev.name}`);
  if (ev.kind !== "pair") {
    if (ev.one_per_college && db.registrations.some((r) => r.event_id === ev.id && r.college_id === college.id)) {
      fail(409, `${ev.name} takes only one ${ev.kind === "team" ? "team" : "entry"} per college, and ${cname} already has one`);
    }
    const tag = catalogEvent(ev.slug)?.exclusive;
    if (tag) {
      const others = new Set(db.events.filter((e) => e.slug !== ev.slug && catalogEvent(e.slug)?.exclusive === tag).map((e) => e.id));
      const digits = (v: unknown) => String(v || "").replace(/\D/g, "").slice(-10);
      const phones = new Set([p.phone, ...members.map((m) => m.phone)].map(digits).filter((x) => x.length === 10));
      for (const r of db.registrations.filter((x) => others.has(x.event_id))) {
        const theirs = [r.phone, ...(JSON.parse(r.members || "[]") as Row[]).map((m) => m.phone)].map(digits);
        if (r.email === p.email || theirs.some((x) => phones.has(x))) {
          fail(409, `A player in this entry is already registered for ${db.events.find((e) => e.id === r.event_id)?.name}. A player can play only one of the Padel categories.`);
        }
      }
    }
    let gs: string[] = [];
    try { gs = checkGenders(ev, [(d.participant as Row)?.gender, ...members.map((m) => m.gender)]); } catch (e) { fail(400, (e as Error).message); }
    members = members.map((m, i) => (gs[i + 1] ? { ...m, gender: gs[i + 1] } : { name: m.name, phone: m.phone, id_check: m.id_check || "" }));
    if (ids) {
      needIdCheck(db, p.id_check, p.name, ev.kind === "team" ? "Captain" : "Participant");
      for (const m of members) needIdCheck(db, m.id_check, String(m.name), String(m.name));
    }
  }
  let ref = "";
  do { ref = "ALP-" + rand(6); } while (db.registrations.some((r) => r.ref === ref));
  const reg: RegRow = { id: nextId(db, "registrations"), ref, token: token(), event_id: ev.id, college_id: college.id, registered_by: by,
    name: p.name, email: p.email, phone: p.phone, college: p.college, dept_year: p.dept_year, team_name, members: JSON.stringify(members),
    points: null, checked_in_at: null, created_at: nowIso(), id_check: p.id_check || "" };
  db.registrations.push(reg);
  return reg;
}

function findByCode(db: DB, raw: string) {
  raw = String(raw || "").trim();
  const m = raw.match(/(?:ALPHA:|\/ticket\/)([A-Za-z0-9_-]+)/);
  if (m) return db.registrations.find((r) => r.token === m[1]);
  const norm = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (norm.length === 9 && norm.startsWith("ALP")) {
    const r = db.registrations.find((x) => x.ref === "ALP-" + norm.slice(3));
    if (r) return r;
  }
  return db.registrations.find((r) => r.token === raw);
}

function collegePublic(db: DB, c: CollegeRow) {
  return { id: c.id, name: c.name, cl_name: c.cl_name, cl_email: c.cl_email, cl_phone: c.cl_phone, acl_name: c.acl_name,
    acl_email: c.acl_email, acl_phone: c.acl_phone, active: !!c.active, pin_set: !!c.college_pin, pin_set_at: c.pin_set_at,
    registrations: db.registrations.filter((r) => r.college_id === c.id).length };
}
function collegeFields(d: Row) {
  const out: Record<string, string> = {};
  for (const k of ["name", "cl_name", "acl_name"]) out[k] = clean(d[k], 120);
  for (const k of ["cl_email", "acl_email"]) out[k] = clean(d[k], 160).toLowerCase();
  for (const k of ["cl_phone", "acl_phone"]) out[k] = cleanPhone(d[k]);
  if (out.cl_email && !EMAIL_RE.test(out.cl_email)) fail(400, "CL email is not valid");
  if (out.acl_email && !EMAIL_RE.test(out.acl_email)) fail(400, "ACL email is not valid");
  if (out.cl_phone && !validPhone(out.cl_phone)) fail(400, "CL phone must be 10 digits");
  if (out.acl_phone && !validPhone(out.acl_phone)) fail(400, "ACL phone must be 10 digits");
  return out;
}
function recordPeople(kind: EventKind, r: RegRow) {
  const members: Row[] = JSON.parse(r.members || "[]");
  if (kind === "pair") return members.map((m) => ({ name: String(m.name || ""), role: String(m.role || ""), email: String(m.email || ""), phone: String(m.phone || "") }));
  return [{ name: r.name, role: kind === "team" ? "Captain" : "Player", email: r.email, phone: r.phone },
    ...members.map((m) => ({ name: String(m.name || ""), role: "Player", email: String(m.email || ""), phone: String(m.phone || "") }))];
}

const SHEET_HEADERS = ["Ref", "Event", "Type", "Name", "Email", "Phone", "College", "Dept/Year", "Team", "Members", "Registered At", "Points", "Checked In At", "Token", "Registered By"];
function sheetRow(db: DB, r: RegRow) {
  const j = regJoined(db, r);
  const members = (JSON.parse(r.members || "[]") as Row[]).map((m) => `${m.name || ""} (${m.role || m.email || m.phone || ""})`).join("; ");
  return [r.ref, j.event_name, j.kind, r.name, r.email, r.phone, r.college, r.dept_year, r.team_name, members, r.created_at,
    r.points ?? "", r.checked_in_at || "", r.token, r.registered_by];
}

// ------------------------------------------------------------------ router
type Handler = (ctx: { db: DB; s: Session; body: Row; query: URLSearchParams; params: string[] }) => unknown;
const routes: [string, RegExp, Handler, ("admin" | "super" | "rep")?][] = [];
const on = (method: string, pattern: string, h: Handler, guard?: "admin" | "super" | "rep") =>
  routes.push([method, new RegExp("^" + pattern.replace(/:(\w+)/g, "([^/]+)") + "$"), h, guard]);

function repCollege(db: DB, s: Session) {
  if (!s.rep) fail(401, "Log in as CL or ACL first");
  const col = db.colleges.find((c) => c.id === s.rep!.college_id && c.active);
  if (!col) { delete s.rep; setSession(s); fail(401, "Your college access is disabled. Contact the fest office."); }
  return col!;
}

// public
on("GET", "/api/events", ({ db }) => eventsPublic(db));
on("POST", "/api/register", () => fail(403, "Registration is done by your college's CL or ACL. Ask them to register you, or log in at /rep if you are a CL/ACL."));
on("GET", "/api/ticket/:token", ({ db, params }) => {
  const r = db.registrations.find((x) => x.token === params[0]);
  if (!r) fail(404, "Ticket not found");
  const reg = r!;
  const evRows = db.registrations.filter((x) => x.event_id === reg.event_id && x.points !== null).sort((a, b) => b.points! - a.points! || a.name.localeCompare(b.name));
  const evRank = ranked(evRows).find(([, x]) => x.token === reg.token)?.[0] ?? null;
  const totals = new Map<string, number>();
  for (const x of db.registrations) if (x.points !== null) totals.set(x.email, (totals.get(x.email) || 0) + x.points);
  let overall: number | null = null;
  if (totals.has(reg.email)) { const mine = totals.get(reg.email)!; overall = 1 + [...totals.values()].filter((v) => v > mine).length; }
  const mine = db.registrations.filter((x) => x.email === reg.email);
  return { ...regPublic(db, reg, notifyMap(db)), qr_text: "ALPHA:" + reg.token, event_rank: evRank, event_entries: evRows.length, overall_rank: overall,
    all_registrations: mine.map((x) => ({ ref: x.ref, event: regJoined(db, x).event_name, token: x.token, points: x.points, checked_in_at: x.checked_in_at })) };
});
on("POST", "/api/tickets/send-links", ({ body }) => {
  if (!EMAIL_RE.test(clean(body.email, 160).toLowerCase())) fail(400, "Enter a valid email");
  return fail(503, "Email is not set up on this site yet. Contact the fest office.", { ok: false, message: "Email is not set up on this site yet. Contact the fest office." });
});
on("GET", "/api/events/lookup", ({ db, query }) => {
  const email = clean(query.get("email"), 160).toLowerCase();
  if (!EMAIL_RE.test(email)) fail(400, "Enter a valid email");
  let colId = db.registrations.find((r) => r.email === email && r.college_id !== null)?.college_id ?? null;
  if (colId === null) colId = db.colleges.find((c) => c.cl_email === email || c.acl_email === email)?.id ?? null;
  if (colId === null) return { found: false, message: "No events found for this email." };
  const col = db.colleges.find((c) => c.id === colId)!;
  const rows = db.registrations.filter((r) => r.college_id === colId);
  return { found: true, college: col.name, events: rows.map((x) => ({ event: regJoined(db, x).event_name, participant: x.team_name || x.name, ref: x.ref, checked_in: !!x.checked_in_at })) };
});
on("GET", "/api/leaderboard", ({ db, query }) => {
  const { boards, overall } = leaderboardData(db);
  let me: Row | null = null;
  const ref = clean(query.get("ref"), 20).toUpperCase();
  if (ref) {
    const r = db.registrations.find((x) => x.ref === ref);
    if (r) {
      const m: Row = { name: r.name, ref: r.ref, event: regJoined(db, r).event_name, points: r.points, event_rank: null };
      const b = boards.find((x) => x.id === r.event_id);
      if (b) { m.event_rank = b.rows.find((x) => x.ref === ref)?.rank ?? null; m.event_total = b.rows.length; }
      m.registrations = db.registrations.filter((x) => x.email === r.email).map((x) => ({ event: regJoined(db, x).event_name, points: x.points }));
      me = m;
    }
  }
  return { events: boards, overall, me };
});
on("GET", "/api/countdown", ({ db }) => countdownState(db));

// sponsorship enquiries (/sponsors and the admin Sponsors tab); no email is sent in the preview
const SP_TYPES: Record<string, string> = { monetary: "Monetary", barter: "Barter", dual: "Dual" };
const SP_STATUSES: Record<string, string> = { new: "New", contacted: "Contacted", closed: "Closed" };
on("POST", "/api/sponsors", ({ db, body }) => {
  const t = (k: string, n = 160) => String(body[k] ?? "").trim().slice(0, n);
  if (t("website")) return { ok: true };
  const type = t("sponsor_type", 20).toLowerCase();
  if (t("name").length < 2) fail(400, "Enter your full name");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t("email"))) fail(400, "Enter a valid email address");
  if (!phone10(t("phone", 20))) fail(400, "Enter a valid 10-digit phone number");
  if (!t("company")) fail(400, "Enter your company name");
  if (!SP_TYPES[type]) fail(400, "Choose the type of sponsorship");
  if (t("message", 3000).length < 5) fail(400, "Write a short message about your sponsorship");
  (db.sponsors ||= []).push({ id: nextId(db, "sponsors"), name: t("name", 120), email: t("email").toLowerCase(), phone: phone10(t("phone", 20)),
    company: t("company"), sponsor_type: type, message: t("message", 3000), status: "new", note: null,
    notify_status: "not sent: preview", created_at: nowIso(), updated_at: null });
  save();
  return { ok: true, message: "Thank you! Your enquiry has been sent. Our sponsorship team will get in touch with you soon." };
});
on("GET", "/api/admin/sponsors", ({ db, query }) => {
  const all = db.sponsors || [], type = query.get("type") || "", status = query.get("status") || "", qs = (query.get("q") || "").toLowerCase();
  const rows = all.filter((r) => (!type || r.sponsor_type === type) && (!status || r.status === status)
    && (!qs || [r.name, r.email, r.company, r.phone].some((v) => v.toLowerCase().includes(qs)))).slice().reverse();
  const counts: Record<string, number> = {};
  all.forEach((r) => { counts[r.status] = (counts[r.status] || 0) + 1; });
  return { enquiries: rows.map((r) => ({ ...r, type_label: SP_TYPES[r.sponsor_type], status_label: SP_STATUSES[r.status] })),
    counts, types: SP_TYPES, statuses: SP_STATUSES };
}, "super");
on("PUT", "/api/admin/sponsors/:id", ({ db, body, params }) => {
  const r = (db.sponsors || []).find((x) => x.id === Number(params[0]));
  if (!r) fail(404, "Enquiry not found");
  if (body.status !== undefined) { if (!SP_STATUSES[String(body.status)]) fail(400, "Unknown status"); r!.status = String(body.status); }
  if (body.note !== undefined) r!.note = String(body.note ?? "").trim().slice(0, 2000) || null;
  r!.updated_at = nowIso(); save();
  return { ok: true };
}, "super");
on("DELETE", "/api/admin/sponsors/:id", ({ db, params }) => {
  const before = (db.sponsors || []).length;
  db.sponsors = (db.sponsors || []).filter((x) => x.id !== Number(params[0]));
  if (db.sponsors.length === before) fail(404, "Enquiry not found");
  save(); return { ok: true };
}, "super");
on("GET", "/api/admin/sponsor-settings", ({ db }) => ({
  notify_email: db.settings.sponsor_notify_email || "tech@atlasuniversity.edu.in", sendgrid: false, can_edit: true }), "super");
on("PUT", "/api/admin/sponsor-settings", ({ db, body }) => {
  const list = String(body.notify_email ?? "").split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!list.length) fail(400, "Enter at least one email address");
  const bad = list.find((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
  if (bad) fail(400, `Not a valid email: ${bad}`);
  db.settings.sponsor_notify_email = list.join(", "); save();
  return { ok: true, notify_email: db.settings.sponsor_notify_email };
}, "super");
on("GET", "/api/content", ({ db }) => {
  const out: Record<string, { id: number; body: string }[]> = Object.fromEntries(SECTIONS.map(([k]) => [k, []]));
  [...db.paragraphs].sort((a, b) => a.position - b.position || a.id - b.id).forEach((p) => (out[p.section] ||= []).push({ id: p.id, body: p.body }));
  return out;
});
on("GET", "/api/music/current", ({ db }) => {
  const t = db.music.find((m) => m.name === db.settings.music_track);
  return t ? { url: blobUrls.get(t.name) || t.url, name: t.name } : { url: "", name: "" };
});
on("GET", "/api/music/list", ({ db }) => ({ tracks: db.music.map((t) => ({ name: t.name, url: blobUrls.get(t.name) || t.url, active: t.name === db.settings.music_track })) }));

// CL / ACL
on("POST", "/api/rep/login", ({ db, s, body }) => {
  const pin = String(body.pin ?? "").replace(/\D/g, "").slice(0, 6);
  const email = clean(body.email, 160).toLowerCase();
  const col = email ? db.colleges.find((c) => c.cl_email === email || c.acl_email === email) : undefined;
  if (!col || !col.active || !col.college_pin || col.college_pin !== pin) fail(401, "Email or PIN is wrong. Your PIN is issued by the fest office.");
  const role = col!.cl_email === email ? "CL" : "ACL";
  s.rep = { college_id: col!.id, role }; setSession(s);
  return { ok: true, role };
});
on("POST", "/api/rep/signup", ({ db, body }) => {
  const role = String(body.role || "").toUpperCase() === "ACL" ? "ACL" : "CL";
  const cname = clean(body.college_name, 120), name = clean(body.name, 120);
  const email = clean(body.email, 160).toLowerCase(), phone = cleanPhone(body.phone);
  if (!cname) fail(400, "College name is required");
  if (!name) fail(400, "Your name is required");
  if (!EMAIL_RE.test(email)) fail(400, "A valid email is required");
  if (!validPhone(phone)) fail(400, "Phone must be 10 digits");
  const idc = clean(body.id_check, 40);
  needIdCheck(db, idc, name, "Your ID");
  if (db.colleges.some((c) => c.cl_email === email || c.acl_email === email)) fail(409, "This email is already registered as CL/ACL. Contact the fest office.");
  let col = db.colleges.find((c) => normName(c.name) === normName(cname));
  const k = role.toLowerCase() as "cl" | "acl";
  if (col && col[`${k}_email`]) fail(409, `The ${role} for ${col.name} is already registered. If this is wrong, contact the fest office.`);
  if (col) { col[`${k}_name`] = name; col[`${k}_email`] = email; col[`${k}_phone`] = phone; col[`${k}_id_check`] = idc; }
  else {
    col = { id: nextId(db, "colleges"), code: cname.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6), name: cname, cl_name: "", cl_email: "", cl_phone: "",
      acl_name: "", acl_email: "", acl_phone: "", active: 1, created_at: nowIso(), college_pin: "", pin_set_at: "" };
    col[`${k}_name`] = name; col[`${k}_email`] = email; col[`${k}_phone`] = phone; col[`${k}_id_check`] = idc;
    db.colleges.push(col);
  }
  if (!col.college_pin) { col.college_pin = newPin(); col.pin_set_at = nowIso(); }
  return { ok: true, role, message: "Registered. The fest office will send your college PIN by email. Log in with it once you receive it." };
});
on("POST", "/api/rep/forgot-pin", () => ({ ok: true, message: "PINs are issued by the fest office. Contact them to get your PIN." }));
on("POST", "/api/rep/logout", ({ s }) => { delete s.rep; setSession(s); return { ok: true }; });
on("GET", "/api/rep/nav", ({ db, s }) => {
  const col = s.rep ? db.colleges.find((c) => c.id === s.rep!.college_id && c.active) : undefined;
  return { college: col ? col.name : null };
});
on("GET", "/api/rep/me", ({ db, s }) => {
  const col = repCollege(db, s);
  return { college: col.name, role: s.rep!.role, cl: { name: col.cl_name, email: col.cl_email, phone: col.cl_phone }, acl: { name: col.acl_name, email: col.acl_email, phone: col.acl_phone } };
});
on("GET", "/api/rep/registrations", ({ db, s }) => {
  const col = repCollege(db, s);
  const nm = notifyMap(db);
  return db.registrations.filter((r) => r.college_id === col.id).sort((a, b) => b.id - a.id).map((r) => regPublic(db, r, nm));
});
on("POST", "/api/rep/register", ({ db, s, body }) => {
  const col = repCollege(db, s);
  const ev = db.events.find((e) => e.slug === clean(body.event, 60));
  if (!ev) fail(404, "Event not found");
  const by = `${s.rep!.role} · ${s.rep!.role === "CL" ? col.cl_name : col.acl_name}`;
  const reg = createRegistration(db, ev!, col, body, by);
  queueConfirmation(db, reg.id);
  return { ok: true, ref: reg.ref, token: reg.token, ticket_url: `/ticket/${reg.token}`,
    message: `Registered for ${ev!.name}. Confirmation: no automatic email/WhatsApp set up. Use the WhatsApp button to send the message yourself.` };
});
on("DELETE", "/api/rep/registrations/:id", ({ db, s, params }) => {
  const col = repCollege(db, s);
  const r = db.registrations.find((x) => x.id === +params[0] && x.college_id === col.id);
  if (!r) fail(404, "Registration not found for your college");
  if (!db.events.find((e) => e.id === r!.event_id)?.reg_open) fail(403, "Registration is closed, so this entry can't be removed. Ask the fest office.");
  db.registrations = db.registrations.filter((x) => x.id !== r!.id);
  return { ok: true };
});
on("POST", "/api/rep/registrations/:id/resend", ({ db, s, params }) => {
  const col = repCollege(db, s);
  if (!db.registrations.some((x) => x.id === +params[0] && x.college_id === col.id)) fail(404, "Not found for your college");
  return { ok: true, results: queueConfirmation(db, +params[0]), message: "Automatic email is not set up on this server, so nothing was sent. Use the WhatsApp button instead." };
});

on("POST", "/api/idcheck", async ({ db, s, body }) => {
  const name = clean(body.name, 120);
  if (!name) fail(400, "Type the participant's full name first, then upload the IDs");
  const g = body.gov as Row | undefined, u = body.uni as Row | undefined;
  if (!g?.data) fail(400, "Upload your Government ID");
  if (!u?.data) fail(400, "Upload your University ID");
  await new Promise((r) => setTimeout(r, 1400)); // the real check takes a few seconds
  const reasons: string[] = [];
  const low = name.toLowerCase();
  if (low.includes("blur")) reasons.push("Government ID: the photo is blurry or unclear.", "Government ID: Image is blurry. Text cannot be read reliably.");
  const other = low.includes("mismatch") ? name.replace(/mismatch/i, "").trim() + " Kumar" : name;
  if (low.includes("mismatch")) reasons.push(`Names do not match: "${name}" on the Government ID and "${other}" on the University ID.`);
  const col = s.rep ? db.colleges.find((c) => c.id === s.rep!.college_id)?.name || "" : clean(body.college, 120);
  const ck: IdCheckRow = { token: token(), name, context: String(body.role || "Participant"), college: col, status: reasons.length ? "rejected" : "approved", reasons,
    gov: { name, id_number: "XXXX XXXX " + rand(4, "0123456789"), type: "Aadhaar card" },
    uni: { name: other, id_number: "UNI-2026-" + rand(4, "0123456789"), type: "College ID card" },
    files: { gov: await thumb(g), uni: await thumb(u) }, reviewed_by: "", reviewed_at: "", review_note: "", created_at: nowIso() };
  (db.idchecks ||= []).push(ck);
  save();
  return idPublic(ck);
});
on("GET", "/api/idcheck/:token", ({ db, params }) => {
  const ck = (db.idchecks || []).find((x) => x.token === params[0]);
  if (!ck) fail(404, "ID check not found");
  return idPublic(ck!);
});
on("GET", "/api/admin/verification", ({ db }) => {
  const checks = new Map((db.idchecks || []).map((c) => [c.token, c]));
  const used = new Set<string>(), rows: Row[] = [];
  const add = (x: Row) => { const ck = x.token ? checks.get(String(x.token)) : undefined; if (ck) used.add(ck.token); rows.push({ ...x, prnc_code: "", check: ck ? idAdmin(ck) : null }); };
  for (const c of [...db.colleges].sort((a, b) => a.name.localeCompare(b.name))) {
    if (c.cl_email) add({ role: "CL", name: c.cl_name, email: c.cl_email, phone: c.cl_phone, college: c.name, college_id: c.id, token: c.cl_id_check });
    if (c.acl_email) add({ role: "ACL", name: c.acl_name, email: c.acl_email, phone: c.acl_phone, college: c.name, college_id: c.id, token: c.acl_id_check });
  }
  for (const r of db.registrations) {
    const j = regJoined(db, r);
    if (j.kind === "pair") continue;
    const base = { event: j.event_name, ref: r.ref, team: r.team_name, college: r.college, college_id: r.college_id };
    add({ ...base, role: j.kind === "team" ? "Captain" : "Participant", name: r.name, email: r.email, phone: r.phone, token: r.id_check });
    for (const m of JSON.parse(r.members || "[]") as Row[]) add({ ...base, role: "Player", name: m.name, email: "", phone: m.phone || "", token: m.id_check });
  }
  for (const c of [...checks.values()].reverse()) if (!used.has(c.token)) rows.push({ role: c.context, name: c.name, college: c.college, prnc_code: "", unused: true, check: idAdmin(c) });
  return { rows };
}, "admin");
on("PUT", "/api/admin/idcheck/:token", ({ db, s, body, params }) => {
  const ck = (db.idchecks || []).find((x) => x.token === params[0]);
  if (!ck) fail(404, "ID check not found");
  const st = String(body.status);
  if (!["approved", "rejected"].includes(st)) fail(400, "Choose Approve or Reject");
  ck!.status = st; ck!.reviewed_by = s.role === "super" ? "Super Admin (preview)" : "Admin (preview)"; ck!.reviewed_at = nowIso(); ck!.review_note = clean(body.note, 500);
  save();
  return { ok: true, check: idAdmin(ck!) };
}, "admin");

// AI key (preview: kept in the browser, never used: the preview has no AI)
const aiState = (db: DB) => { const k = db.settings.ai_api_key || ""; const provider = k.startsWith("sk-ant-") ? "claude" : "gemini";
  return { source: k ? "admin" : "none", provider: k ? provider : "", model: k ? db.settings.ai_model || (provider === "claude" ? "claude-opus-5-5" : "gemini-2.5-flash") : "",
    masked: k ? `${k.slice(0, 4)}…${k.slice(-4)}` : "", last: db.settings.ai_last_status || "" }; };
on("GET", "/api/admin/ai", ({ db }) => aiState(db), "admin");
on("PUT", "/api/admin/ai", ({ db, body }) => {
  if (body.clear === true) db.settings.ai_api_key = "";
  else if (typeof body.key === "string" && body.key.trim()) {
    if (!/^[\x21-\x7e]{20,}$/.test(body.key.trim())) fail(400, "That doesn't look like an API key. Paste the whole key.");
    db.settings.ai_api_key = body.key.trim();
  }
  if (typeof body.model === "string") db.settings.ai_model = body.model.trim().replace(/[^\w.:-]/g, "").slice(0, 80);
  save();
  return aiState(db);
}, "super");
on("POST", "/api/admin/ai/test", ({ db }) => ({ ok: false, message: db.settings.ai_api_key ? "The preview can't call the AI. Test on the live site." : "No AI key saved yet.", ...aiState(db) }), "super");

// admin auth
on("POST", "/api/admin/login", ({ db, s, body }) => {
  const pw = String(body.password ?? "");
  if (pw === SUPER_PASSWORD) { s.admin = true; s.role = "super"; setSession(s); return { ok: true, role: "super" }; }
  if (pw && pw === db.settings.dept_password) { s.admin = true; s.role = "dept"; setSession(s); return { ok: true, role: "dept" }; }
  return fail(401, "Wrong password");
});
on("POST", "/api/admin/logout", ({ s }) => { delete s.admin; delete s.role; setSession(s); return { ok: true }; });
on("GET", "/api/admin/me", ({ s }) => ({ admin: !!s.admin, role: s.admin ? s.role : null }));

// admin data
on("GET", "/api/admin/stats", ({ db }) => ({
  total_registrations: db.registrations.length,
  unique_people: new Set(db.registrations.map((r) => r.email)).size,
  checked_in: db.registrations.filter((r) => r.checked_in_at).length,
  colleges: db.colleges.length,
  events: eventsPublic(db).map((e) => ({ id: e.id, name: e.name, slug: e.slug, description: e.description, reg_open: e.reg_open, reg_status: e.reg_status, status: e.status, kind: e.kind, capacity: e.capacity,
    registered: e.registered, checked_in: db.registrations.filter((r) => r.event_id === e.id && r.checked_in_at).length })),
  sheet_webhook: db.settings.sheet_webhook || "", sheet_last_status: db.settings.sheet_last_status || "Not synced yet", sheet_link: db.settings.sheet_link || "",
}), "admin");
on("GET", "/api/admin/registrations", ({ db, query }) => {
  const ev = query.get("event_id"), col = query.get("college_id"), qs = clean(query.get("q"), 80).toLowerCase();
  const nm = notifyMap(db);
  let rows = db.registrations.filter((r) => (!ev || r.event_id === +ev) && (!col || r.college_id === +col)).sort((a, b) => b.id - a.id).map((r) => regPublic(db, r, nm));
  if (qs) rows = rows.filter((r) => [r.ref, r.name, r.email, r.phone, r.college, r.team_name, r.event].join(" ").toLowerCase().includes(qs));
  return rows;
}, "admin");
on("DELETE", "/api/admin/registrations/:id", ({ db, params }) => {
  if (!db.registrations.some((r) => r.id === +params[0])) fail(404, "Not found");
  db.registrations = db.registrations.filter((r) => r.id !== +params[0]);
  return { ok: true };
}, "admin");
on("POST", "/api/admin/registrations/:id/resend", ({ db, params }) => {
  if (!db.registrations.some((r) => r.id === +params[0])) fail(404, "Not found");
  return { ok: true, results: queueConfirmation(db, +params[0]) };
}, "super");
on("POST", "/api/admin/registrations/clear", ({ db, body }) => {
  if (body.confirm !== "DELETE") fail(400, "Type DELETE to confirm");
  const before = db.registrations.length;
  db.registrations = body.event_id ? db.registrations.filter((r) => r.event_id !== +String(body.event_id)) : [];
  return { ok: true, deleted: before - db.registrations.length };
}, "admin");
on("POST", "/api/admin/score", ({ db, body }) => {
  const raw = body.points;
  const pts = raw === null || raw === undefined || raw === "" ? null : Number(raw);
  if (pts !== null && Number.isNaN(pts)) fail(400, "Points must be a number");
  const r = db.registrations.find((x) => x.id === +String(body.registration_id));
  if (r) r.points = pts;
  return { ok: true };
}, "admin");
on("POST", "/api/admin/checkin", ({ db, body }) => {
  const r = findByCode(db, String(body.code ?? ""));
  if (!r) fail(404, "Ticket not found. Check the code (e.g. ALP-SW5M9G) or scan the QR again.", { status: "invalid", message: "Ticket not found. Check the code (e.g. ALP-SW5M9G) or scan the QR again." });
  const reg = r!;
  const info = { ...regPublic(db, reg), all_registrations: db.registrations.filter((x) => x.email === reg.email).map((x) => ({ event: regJoined(db, x).event_name, ref: x.ref, checked_in_at: x.checked_in_at })) };
  if (reg.checked_in_at) return { status: "already", message: `Already checked in at ${reg.checked_in_at}`, registration: info };
  reg.checked_in_at = nowIso();
  info.checked_in_at = reg.checked_in_at;
  info.all_registrations = info.all_registrations.map((x) => (x.ref === reg.ref ? { ...x, checked_in_at: reg.checked_in_at } : x));
  return { status: "granted", message: "Entry granted", registration: info };
}, "admin");
on("POST", "/api/admin/checkin/undo", ({ db, body }) => {
  const r = db.registrations.find((x) => x.id === +String(body.registration_id));
  if (r) r.checked_in_at = null;
  return { ok: true };
}, "admin");

on("GET", "/api/admin/colleges", ({ db, s }) => [...db.colleges].sort((a, b) => a.name.localeCompare(b.name)).map((c) => {
  if (!c.college_pin) { c.college_pin = newPin(); c.pin_set_at = nowIso(); }
  return { ...collegePublic(db, c), ...(s.role === "super" ? { pin: c.college_pin } : {}) };
}), "admin");
on("POST", "/api/admin/colleges", ({ db, body }) => {
  if (!body.name) fail(400, "College name is required");
  const f = collegeFields(body);
  const c: CollegeRow = { id: nextId(db, "colleges"), code: f.name.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6), name: f.name,
    cl_name: f.cl_name, cl_email: f.cl_email, cl_phone: f.cl_phone, acl_name: f.acl_name, acl_email: f.acl_email, acl_phone: f.acl_phone,
    active: 1, created_at: nowIso(), college_pin: newPin(), pin_set_at: nowIso() };
  db.colleges.push(c);
  return { ok: true, id: c.id, name: c.name, note: "College added. The Super Admin generates its PIN so the CL and ACL can log in." };
}, "admin");
on("POST", "/api/admin/colleges/:id/register", ({ db, s, body, params }) => {
  const col = db.colleges.find((c) => c.id === +params[0] && c.active);
  if (!col) fail(404, "College not found or inactive");
  const ev = db.events.find((e) => e.slug === clean(body.event, 60));
  if (!ev) fail(404, "Event not found");
  const reg = createRegistration(db, ev!, col!, body, `Manual entry by the ${s.role || "admin"} team`, false);
  queueConfirmation(db, reg.id);
  return { ok: true, ref: reg.ref, message: `Registered for ${ev!.name} under ${col!.name}.` };
}, "admin");
on("PUT", "/api/admin/colleges/:id", ({ db, body, params }) => {
  const c = db.colleges.find((x) => x.id === +params[0]);
  if (!c) fail(404, "College not found");
  const f = collegeFields({ ...(c as unknown as Row), ...body });
  Object.assign(c!, f);
  if ("active" in body) c!.active = body.active ? 1 : 0;
  return { ok: true };
}, "admin");
on("POST", "/api/admin/colleges/:id/reset-pin", ({ db, params }) => {
  const c = db.colleges.find((x) => x.id === +params[0]);
  if (!c) fail(404, "College not found");
  c!.college_pin = newPin(); c!.pin_set_at = nowIso();
  return { ok: true, pin: c!.college_pin, emailed_to: [], note: "Share this PIN now. It is shown only once. Generating a new PIN stops the old one." };
}, "super");
on("DELETE", "/api/admin/colleges/:id", ({ db, params }) => {
  const n = db.registrations.filter((r) => r.college_id === +params[0]).length;
  if (n) fail(409, `This college has ${n} registrations. Delete them first, or deactivate the college.`);
  db.colleges = db.colleges.filter((c) => c.id !== +params[0]);
  return { ok: true };
}, "super");
on("GET", "/api/admin/college-records", ({ db }) => [...db.colleges].sort((a, b) => a.name.localeCompare(b.name)).map((c) => {
  const mine = db.registrations.filter((r) => r.college_id === c.id);
  const events = new Map<number, { event: string; group: string; kind: EventKind; entries: Row[]; teams?: number; participants?: number }>();
  for (const r of mine) {
    const e = db.events.find((x) => x.id === r.event_id)!;
    const item = events.get(e.id) || { event: e.name, group: e.group_name, kind: e.kind, entries: [] };
    const people = recordPeople(e.kind, r);
    item.entries.push({ ref: r.ref, team_name: r.team_name, captain: r.name, checked_in: !!r.checked_in_at, people, count: people.length });
    events.set(e.id, item);
  }
  const list = [...events.values()].map((e) => ({ ...e, teams: e.entries.length, participants: e.entries.reduce((s, x) => s + (x.count as number), 0) }));
  return { id: c.id, name: c.name, active: !!c.active, cl: { name: c.cl_name, email: c.cl_email, phone: c.cl_phone },
    acl: { name: c.acl_name, email: c.acl_email, phone: c.acl_phone }, events_count: list.length, teams_count: mine.length,
    participants_total: list.reduce((s, e) => s + e.participants, 0), events: list };
}), "admin");

on("GET", "/api/admin/events", ({ db }) => eventsPublic(db, true), "admin");
// events are fixed (eventCatalog.ts): only CL Meet's description can be edited
on("PUT", "/api/admin/events/:id", ({ db, body, params }) => {
  const e = db.events.find((x) => x.id === +params[0]);
  if (!e) return fail(404, "Event not found");
  if ("description" in body && e.slug !== "cl-meet") fail(400, "Use the sport name field to change an event's sport line.");
  if ("description" in body) e.description = clean(body.description, 600);
  if ("status" in body) e.status = clean(body.status, 40);
  const def = catalogEvent(e.slug);
  if (body.reset && def) {
    Object.assign(e, { name: def.name, description: def.sport, category: def.group === "Indoor Sports" ? "Indoor" : "Outdoor", group_name: def.group,
      kind: def.kind, team_min: def.team_min, team_max: def.team_max, capacity: def.capacity, rules: def.rules, details_edited: 0, rules_edited: 0 });
    return { ok: true };
  }
  if (body.reset_rules) { e.rules = def?.rules ?? ""; e.rules_edited = 0; }
  else if ("rules" in body) { e.rules = cleanRules(body.rules); e.rules_edited = 1; }
  if ("name" in body && e.slug !== "cl-meet") {
    const name = clean(body.name, 80);
    if (!name) fail(400, "Event name is required");
    const indoor = String(body.category ?? "").toLowerCase().startsWith("in"), type = String(body.kind ?? "individual");
    let kind: EventKind = "individual", tmin = 1, tmax = 1;
    if (type === "doubles") { kind = "team"; tmin = 2; tmax = 2; }
    else if (type === "team") { kind = "team"; tmin = Math.trunc(Number(body.team_min) || 0); tmax = Math.trunc(Number(body.team_max) || 0); }
    if (tmin < 1 || tmax < tmin || tmax > 50) fail(400, "Team maximum must be at least the minimum (and 50 at most)");
    Object.assign(e, { name, description: clean(body.sport, 120), category: indoor ? "Indoor" : "Outdoor", group_name: indoor ? "Indoor Sports" : "Outdoor Sports",
      kind, team_min: tmin, team_max: tmax, capacity: Math.max(0, Math.trunc(Number(body.capacity) || 0)), details_edited: 1 });
  }
  return { ok: true };
}, "admin");
on("PUT", "/api/admin/events/:id/reg-status", ({ db, body, params }) => {
  const st = String(body.status);
  if (!(st in STATUS_LABELS)) fail(400, "Unknown status");
  const e = db.events.find((x) => x.id === +params[0]);
  if (e) { e.reg_status = st as RegStatus; e.reg_open = st === "open" ? 1 : 0; }
  return { ok: true };
}, "admin");
on("POST", "/api/admin/registration-window", ({ db, body }) => {
  const open = !!body.open;
  db.events.filter((e) => !e.archived && e.reg_status !== "hidden").forEach((e) => { e.reg_open = open ? 1 : 0; e.reg_status = open ? "open" : "closed"; });
  return { ok: true, open };
}, "admin");

on("GET", "/api/admin/notify", ({ db }) => ({ channels: JSON.parse(db.settings.notify_channels || "[]"), email_configured: false,
  sendgrid: false, public_base: typeof location !== "undefined" ? location.origin : "" }), "super");
on("POST", "/api/admin/notify", ({ db, body }) => {
  const chans = ((body.channels as string[]) || []).filter((c) => c === "email");
  db.settings.notify_channels = JSON.stringify(chans);
  return { ok: true, channels: chans };
}, "super");
on("GET", "/api/admin/outbox", ({ db }) => [...db.outbox].reverse().slice(0, 300).map((o) => {
  const r = db.registrations.find((x) => x.id === o.registration_id);
  return { ...o, name: r?.name ?? null, ref: r?.ref ?? null, event_id: r?.event_id ?? null };
}), "super");
on("POST", "/api/admin/sheet", ({ db, body }) => {
  const url = clean(body.url, 400);
  if (url && !url.startsWith("https://script.google.com/")) fail(400, "Paste the Apps Script Web App URL (starts with https://script.google.com/)");
  db.settings.sheet_webhook = url;
  return { ok: true };
}, "super");
on("POST", "/api/admin/sheet/link", ({ db, body }) => {
  const link = clean(body.link, 400);
  if (link && !/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]+/.test(link)) fail(400, "Paste the Google Sheet link (starts with https://docs.google.com/spreadsheets/d/)");
  db.settings.sheet_link = link;
  return { ok: true };
}, "super");
on("POST", "/api/admin/sheet/sync", ({ db }) => {
  if (!db.settings.sheet_webhook) fail(400, "Save the Google Sheet webhook URL first");
  db.settings.sheet_last_status = `${nowIso()} - preview mode: nothing was sent`;
  return { ok: true, sent: db.registrations.length, note: "Sync running in background. Check status in a few seconds." };
}, "super");
on("GET", "/api/admin/export.csv", ({ db }) => {
  const esc = (v: unknown) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [SHEET_HEADERS, ...db.registrations.map((r) => sheetRow(db, r))].map((row) => row.map(esc).join(",")).join("\r\n");
}, "admin");
on("GET", "/api/admin/backup.json", ({ db }) => JSON.stringify({ exported_at: nowIso(), events: db.events,
  colleges: db.colleges.map(({ college_pin: _pin, ...c }) => { void _pin; return c; }), registrations: db.registrations }, null, 2), "super");

on("GET", "/api/gallery", ({ db }) => liveGallery(db).map(({ id, kind, url, size }) => ({ id, kind, url, size })));
on("GET", "/api/admin/gallery", ({ db }) => liveGallery(db).map(({ id, kind, url, size }) => ({ id, kind, url, size })), "admin");
on("PUT", "/api/admin/gallery", ({ db, body }) => {
  const items = liveGallery(db), byId = new Map(items.map((x) => [x.id, x]));
  const list = Array.isArray(body.items) ? (body.items as { id: string; size?: unknown }[]) : [];
  if (list.length !== items.length || list.some((x) => !byId.has(x.id))) fail(409, "The gallery changed in the meantime. Refresh the page.");
  db.settings.gallery_items = JSON.stringify(list.map((x) => { const it = byId.get(x.id)!; return { ...it, url: it.file ? "" : it.url, size: isTileSize(x.size) ? x.size : it.size }; }));
  return { ok: true };
}, "admin");
on("DELETE", "/api/admin/gallery/:id", ({ db, params }) => {
  const items = liveGallery(db);
  const id = decodeURIComponent(params[0]);
  if (!items.some((x) => x.id === id)) fail(404, "That tile no longer exists");
  db.settings.gallery_items = JSON.stringify(items.filter((x) => x.id !== id).map((x) => (x.file ? { ...x, url: "" } : x)));
  return { ok: true };
}, "admin");
on("GET", "/api/admin/music", ({ db }) => db.music.map((t) => ({ name: t.name, url: blobUrls.get(t.name) || t.url, active: t.name === db.settings.music_track })), "super");
on("PUT", "/api/admin/music/active", ({ db, body }) => {
  const name = String(body.name || "");
  if (name && !db.music.some((t) => t.name === name)) fail(404, "That track no longer exists");
  db.settings.music_track = name;
  return { ok: true };
}, "super");
on("DELETE", "/api/admin/music/:name", ({ db, params }) => {
  const name = decodeURIComponent(params[0]);
  db.music = db.music.filter((t) => t.name !== name);
  const u = blobUrls.get(name); if (u) URL.revokeObjectURL(u); blobUrls.delete(name);
  if (db.settings.music_track === name) db.settings.music_track = "";
  return { ok: true };
}, "super");

on("GET", "/api/admin/countdown", ({ db }) => countdownState(db), "super");
on("PUT", "/api/admin/countdown", ({ db, body }) => {
  const enabled = !!body.enabled;
  const raw = clean(body.target, 40);
  if (enabled || raw) {
    const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) fail(400, "Pick a valid date and time");
    const target = Date.UTC(+m![1], +m![2] - 1, +m![3], +m![4], +m![5]) - 5.5 * 3600 * 1000; // India time
    if (enabled && target <= Date.now()) fail(400, "The target date and time must be in the future");
    db.settings.countdown_target = String(target);
    db.settings.countdown_start = String(Date.now());
  }
  db.settings.countdown_enabled = enabled ? "1" : "0";
  db.settings.countdown_label = clean(body.label || "Fest starts in", 60);
  return { ok: true, ...countdownState(db) };
}, "super");

on("GET", "/api/admin/content", ({ db }) => ({ sections: SECTIONS.map(([key, label]) => ({ key, label,
  items: db.paragraphs.filter((p) => p.section === key).sort((a, b) => a.position - b.position || a.id - b.id).map((p) => ({ id: p.id, body: p.body })) })) }), "super");
on("POST", "/api/admin/content", ({ db, body }) => {
  const sec = String(body.section || ""), text = String(body.body || "").trim().slice(0, 2000);
  if (!SECTIONS.some(([k]) => k === sec)) fail(400, "Unknown section");
  if (!text) fail(400, "Write the paragraph first");
  const pos = Math.max(0, ...db.paragraphs.filter((p) => p.section === sec).map((p) => p.position)) + 1;
  db.paragraphs.push({ id: nextId(db, "paragraphs"), section: sec, body: text, position: pos, created_at: nowIso() });
  return { ok: true };
}, "super");
on("PUT", "/api/admin/content/:id", ({ db, body, params }) => {
  const text = String(body.body || "").trim().slice(0, 2000);
  if (!text) fail(400, "The paragraph cannot be empty");
  const p = db.paragraphs.find((x) => x.id === +params[0]);
  if (p) p.body = text;
  return { ok: true };
}, "super");
on("DELETE", "/api/admin/content/:id", ({ db, params }) => { db.paragraphs = db.paragraphs.filter((p) => p.id !== +params[0]); return { ok: true }; }, "super");
on("POST", "/api/admin/access/dept-password", ({ db, body }) => {
  const pw = String(body.password || "");
  if (pw.length < 6) fail(400, "Use at least 6 characters");
  db.settings.dept_password = pw;
  return { ok: true, note: "The Admin Department password has been changed." };
}, "super");

/** Music upload is multipart on the real server; in preview the file is kept in memory. */
export function previewUploadMusic(file: File) {
  const db = load();
  const s = getSession();
  if (!s.admin) return { status: 401, data: { error: "Admin login required" } };
  if (s.role !== "super") return { status: 403, data: { error: "Super Admin access only" } };
  const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (![".mp3", ".ogg", ".wav", ".m4a"].includes(ext)) return { status: 400, data: { error: "Only mp3, ogg, wav or m4a files are allowed" } };
  const name = file.name.replace(/[^A-Za-z0-9._-]/g, "_");
  const old = blobUrls.get(name); if (old) URL.revokeObjectURL(old);
  blobUrls.set(name, URL.createObjectURL(file));
  db.music = db.music.filter((t) => t.name !== name).concat({ name, url: "" });
  if (!db.settings.music_track) db.settings.music_track = name;
  save();
  return { status: 200, data: { ok: true, name } };
}

// legacy gallery: uploads live as blob URLs for this browser tab only
const galleryOf = (db: DB): GalleryItem[] => { try { return db.settings.gallery_items ? JSON.parse(db.settings.gallery_items) : DEFAULT_GALLERY; } catch { return DEFAULT_GALLERY; } };
const liveGallery = (db: DB) => galleryOf(db).filter((x) => !x.file || blobUrls.has(x.file)).map((x) => ({ ...x, url: x.file ? blobUrls.get(x.file)! : x.url }));
export function previewUploadGallery(file: File, replace = "") {
  const db = load();
  if (!getSession().admin) return { status: 401, data: { error: "Admin login required" } };
  const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  const kind = GALLERY_IMAGE_EXT.includes(ext) ? "image" : GALLERY_VIDEO_EXT.includes(ext) ? "video" : null;
  if (!kind) return { status: 400, data: { error: "Only photos (jpg, png, webp, gif, avif) or videos (mp4, webm, mov) are allowed" } };
  const items = liveGallery(db), at = replace ? items.findIndex((x) => x.id === replace) : -1;
  const id = Math.random().toString(36).slice(2, 10), name = `${id}${ext}`;
  blobUrls.set(name, URL.createObjectURL(file));
  const item: GalleryItem = { id, kind, url: "", size: at >= 0 ? items[at].size : "", file: name, where: "local" };
  if (at >= 0) items[at] = item; else items.push(item);
  db.settings.gallery_items = JSON.stringify(items.map((x) => (x.file ? { ...x, url: "" } : x)));
  save();
  return { status: 200, data: { ok: true, item: { ...item, url: blobUrls.get(name) } } };
}

export async function previewFetch(method: string, url: string, body?: unknown): Promise<{ status: number; data: unknown }> {
  await new Promise((r) => setTimeout(r, 120 + Math.random() * 180)); // feel like a network
  const u = new URL(url, "http://preview.local");
  const db = load();
  const s = getSession();
  for (const [m, re, h, guard] of routes) {
    if (m !== method) continue;
    const match = u.pathname.match(re);
    if (!match) continue;
    try {
      if (guard === "admin" || guard === "super") {
        if (!s.admin) fail(401, "Admin login required");
        if (guard === "super" && s.role !== "super") fail(403, "Super Admin access only");
      }
      const data = await h({ db, s, body: (body as Row) || {}, query: u.searchParams, params: match.slice(1) });
      save();
      const created = method === "POST" && /\/(register|signup|colleges|events|content)$/.test(u.pathname) && !/login/.test(u.pathname);
      return { status: created ? 201 : 200, data };
    } catch (e) {
      if (e instanceof ApiError) return { status: e.status, data: { error: e.message, ...e.extra } };
      throw e;
    }
  }
  return { status: 404, data: { error: "Not found" } };
}
