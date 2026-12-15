/**
 * Every /api endpoint of the original app.py, with the same rules, messages and JSON, on MySQL.
 * src/app/api/[...path]/route.ts sends each request here.
 */
import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { getSetting, nowIso, one, q, run, setSetting, type Row } from "./db";
import {
  cfg, emailLater, getChannels, later, notifyMap, parseMembers, pushRegistration, pushSheet, queueConfirmation, REG_SQL,
  SHEET_HEADERS, sheetRow,
} from "./notify";
import { sendgridMail, sendgridReady } from "./sendgrid";
import { checkPassword, hashPassword } from "./password";
import { readSession, sessionCookie, type SessionData } from "./session";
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
const STATUS_LABELS: Record<string, string> = { coming_soon: "Coming Soon", open: "Registration Open", closed: "Registration Closed" };
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".split("").filter((ch) => !"0O1IL".includes(ch)).join("");

const clean = (s: unknown, n = 120) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const validPhone = (p: unknown) => String(p || "").replace(/\D/g, "").length >= 10;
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
  const name = clean(d?.name), email = clean(d?.email, 160).toLowerCase(), phone = clean(d?.phone, 20);
  if (!name) throw new RegError(`${label}: name is required`);
  if (!EMAIL_RE.test(email)) throw new RegError(`${label}: a valid email is required`);
  if (!validPhone(phone)) throw new RegError(`${label}: a valid 10-digit phone is required`);
  return { name, email, phone, college: collegeName, dept_year: clean(d?.dept_year, 60) };
}

const eventBySlug = (slug: string) => one("SELECT * FROM alpha_events WHERE slug=?", [slug]);

function regPublic(r: Row, notify: Record<number, string> = {}) {
  return {
    id: r.id, ref: r.ref, token: r.token, event_id: r.event_id, event: r.event_name ?? null, event_slug: r.event_slug ?? null,
    kind: r.kind ?? null, name: r.name, email: r.email, phone: r.phone, college: r.college, college_id: r.college_id ?? null,
    registered_by: r.registered_by || "", dept_year: r.dept_year, team_name: r.team_name, members: parseMembers(r.members),
    points: r.points, checked_in_at: r.checked_in_at, created_at: r.created_at, notify: notify[r.id] || "",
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
  const events = await q("SELECT * FROM alpha_events ORDER BY sort, id");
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
  ["countdown", "Countdown"], ["music", "Music"], ["sheet", "Google Sheet & Backup"], ["content", "Page Text"], ["sponsors", "Sponsors"],
  ["access", "Access"],
];
const ALL_TABS = TABS.map(([k]) => k);
export const DEFAULT_TABS: Record<string, string[]> = {
  super: ALL_TABS,
  dept: ["dash", "regs", "score", "scan", "records", "colleges", "events"],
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
  if (!col) {
    delete c.s.rep; c.dirty = true;
    return json({ error: "Your college access is disabled. Contact the fest office." }, 401);
  }
  return fn(c, col, r);
};

// ------------------------------------------------------------------ public API
async function eventsList() {
  const events = await q("SELECT * FROM alpha_events WHERE archived=0 ORDER BY sort, id");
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
    const lines = rows.map((r) => `- ${r.event_name} (Ref ${r.ref}): ${cfg.publicBase}/ticket/${r.token}`).join("\n");
    emailLater(email, `Your ${cfg.fest} entry passes`,
      `Hi ${rows[0].name},\n\nHere are your entry passes (each page has your QR code):\n\n${lines}\n\nShow the QR code at the gate.`);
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
  if (colId === null) return json({ found: false, message: "No events found for this email." });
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
  const email = clean(d.email, 160).toLowerCase(), phone = clean(d.phone, 20);
  if (!cname) return json({ error: "College name is required" }, 400);
  if (!name) return json({ error: "Your name is required" }, 400);
  if (!EMAIL_RE.test(email)) return json({ error: "A valid email is required" }, 400);
  if (!validPhone(phone)) return json({ error: "Phone must be 10 digits" }, 400);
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
    await run(`UPDATE alpha_colleges SET ${r}_name=?, ${r}_email=?, ${r}_phone=? WHERE id=?`, [name, email, phone, col.id]);
    collegeId = col.id;
  } else {
    const [cl, acl] = role === "CL" ? [[name, email, phone], ["", "", ""]] : [["", "", ""], [name, email, phone]];
    collegeId = (await run(`INSERT INTO alpha_colleges (code,name,cl_name,cl_email,cl_phone,acl_name,acl_email,acl_phone,college_pin_hash,active,created_at)
      VALUES (?,?,?,?,?,?,?,?, '', 1, ?)`, [await collegeCodeFor(cname), cname, ...cl, ...acl, nowIso()])).id;
  }
  await ensureCollegePin(collegeId);
  return json({ ok: true, role, message: "Registered. The fest office will send your college PIN by email. Log in with it once you receive it." }, 201);
});

on("POST", "/api/rep/forgot-pin", async () => json({ ok: true, message: "PINs are issued by the fest office. Contact them to get your PIN." }));

on("POST", "/api/rep/logout", async (c) => { delete c.s.rep; c.dirty = true; return json({ ok: true }); });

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

/** Shared by the CL/ACL portal and the admin. Returns the new registration's id, ref and token. */
async function createRegistration(ev: Row, college: Row, d: Row, by: string) {
  if (!ev.reg_open) throw new RegError(`Registration for ${ev.name} is not open yet (${STATUS_LABELS[ev.reg_status] || "Coming Soon"})`, 403);
  if (ev.capacity && (await one("SELECT COUNT(*) n FROM alpha_registrations WHERE event_id=?", [ev.id]))!.n >= ev.capacity) {
    throw new RegError(`${ev.name} is full`, 409);
  }
  const cname = college.name;
  let p: ReturnType<typeof person>, teamName = "", members: Row[] = [];
  if (ev.kind === "individual") {
    p = person(d.participant || {}, "Participant", cname);
  } else if (ev.kind === "team") {
    p = person(d.participant || {}, "Captain", cname);
    teamName = clean(d.team_name, 80);
    if (!teamName) throw new RegError("Team name is required");
    for (const m of Array.isArray(d.members) ? d.members : []) {
      const nm = clean(m?.name);
      if (nm) members.push({ name: nm, phone: clean(m?.phone, 20) });
    }
    const total = members.length + 1;
    if (!(ev.team_min <= total && total <= ev.team_max)) {
      throw new RegError(`Squad must have ${ev.team_min}-${ev.team_max} players (you have ${total}, including captain)`);
    }
  } else { // CL Meet: the college's CL + ACL, one registration per college
    if (!(college.cl_email && college.cl_phone && college.acl_email && college.acl_phone)) {
      throw new RegError("Your college needs both a CL and an ACL signed up. Both must sign up with the same college name.");
    }
    if (await one("SELECT 1 FROM alpha_registrations WHERE event_id=? AND college_id=?", [ev.id, college.id])) {
      throw new RegError(`${cname} is already registered for ${ev.name}`, 409);
    }
    const cl = { name: college.cl_name, email: college.cl_email, phone: college.cl_phone };
    const acl = { name: college.acl_name, email: college.acl_email, phone: college.acl_phone };
    p = { ...cl, college: cname, dept_year: "CL" };
    members = [{ ...cl, role: "CL" }, { ...acl, role: "ACL" }];
  }
  if (await one("SELECT 1 FROM alpha_registrations WHERE event_id=? AND email=?", [ev.id, p.email])) {
    throw new RegError(`${p.email} is already registered for ${ev.name}`, 409);
  }
  const ref = await newRef(), token = tokenUrlsafe(18);
  const { id } = await run(`INSERT INTO alpha_registrations (ref,token,event_id,college_id,registered_by,name,email,phone,college,dept_year,team_name,members,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  [ref, token, ev.id, college.id, by, p.name, p.email, p.phone, p.college, p.dept_year, teamName, JSON.stringify(members), nowIso()]);
  return { id, ref, token };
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
  const auto = results.filter((x) => x.status === "queued").map((x) => `${x.channel} (${x.to})`);
  let sentTo = auto.length ? "automatic: " + auto.join(", ") : "no automatic email/WhatsApp set up";
  sentTo += ". Use the WhatsApp button to send the message yourself.";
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
    ? "Confirmation email is on its way (WhatsApp is sent manually with the WhatsApp button)."
    : "Automatic email is not set up on this server, so nothing was sent. Use the WhatsApp button instead.";
  return json({ ok: true, results, message });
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
  const perEvent = await q(`SELECT e.id, e.name, e.slug, e.reg_open, e.status, e.kind, COUNT(r.id) registered,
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
  });
}));

on("GET", "/api/admin/registrations", admin(async (c) => {
  const ev = c.url.searchParams.get("event_id"), col = c.url.searchParams.get("college_id");
  const qs = clean(c.url.searchParams.get("q"), 80).toLowerCase();
  let sql = REG_SQL + " WHERE 1=1";
  const args: number[] = [];
  if (ev) { sql += " AND r.event_id=?"; args.push(Number(ev)); }
  if (col) { sql += " AND r.college_id=?"; args.push(Number(col)); }
  sql += " ORDER BY r.created_at DESC, r.id DESC";
  const nm = await notifyMap();
  let rows = (await q(sql, args)).map((r) => regPublic(r, nm));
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
  for (const k of ["cl_phone", "acl_phone"]) out[k] = clean(d[k], 20);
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
  try { reg = await createRegistration(ev, col, d, `Manual entry by ${(await who(c))?.email || "the Admin Department"}`); } catch (e) {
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
    for (const [em, nm] of [[col.cl_email, col.cl_name], [col.acl_email, col.acl_name]]) {
      if (!em) continue;
      emailLater(em, `Your ${cfg.fest} login PIN`,
        `Hi ${nm},\n\nYour PIN for ${col.name} is: ${pin}\n\n`
        + `The same PIN works for both the CL and the ACL. Log in at ${cfg.publicBase}/rep with your email and this PIN.\n`
        + "Keep it private.");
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
on("GET", "/api/admin/events", admin(async () => json(await eventsList())));

on("POST", "/api/admin/events", tab("events")(async (c) => {
  const d = await c.body();
  const name = clean(d.name, 80);
  if (!name) return json({ error: "Sport name is required" }, 400);
  const slug = name.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^-+|-+$/g, "");
  if (!slug) return json({ error: "Use letters or numbers in the sport name" }, 400);
  if (await eventBySlug(slug)) return json({ error: "A sport with this name already exists" }, 409);
  const indoor = String(d.category ?? "").toLowerCase().startsWith("in");
  const [cat, group] = indoor ? ["Indoor", "Indoor Sports"] : ["Outdoor", "Outdoor Sports"];
  const team = String(d.kind ?? "solo").toLowerCase().startsWith("team");
  const tmin = team ? Math.trunc(Number(d.team_min) || 2) : 1;
  const tmax = team ? Math.trunc(Number(d.team_max) || tmin) : 1;
  if (tmax < tmin) return json({ error: "Maximum players must be at least the minimum" }, 400);
  const desc = clean(d.description ?? "", 600);
  const nxt = Number((await one("SELECT COALESCE(MAX(sort),0) + 1 AS n FROM alpha_events"))!.n);
  await run(`INSERT INTO alpha_events (slug,name,category,kind,team_min,team_max,description,group_name,reg_status,reg_open,sort,archived,capacity)
    VALUES (?,?,?,?,?,?,?,?, 'coming_soon', 0, ?, 0, 0)`, [slug, name, cat, team ? "team" : "individual", tmin, tmax, desc, group, nxt]);
  return json({ ok: true, slug, group }, 201);
}));

on("PUT", "/api/admin/events/:id", tab("events")(async (c) => {
  const d = await c.body();
  const str = (v: unknown) => clean(v, 300), int = (v: unknown) => Math.trunc(Number(v) || 0);
  const allowed: Record<string, (v: unknown) => string | number> = {
    group_name: str, name: str, category: str, kind: str, team_min: int, team_max: int, description: str,
    venue: str, event_date: str, capacity: int, reg_open: (v) => (truthy(v) ? 1 : 0), status: str,
  };
  const sets: string[] = [], args: (string | number)[] = [];
  for (const [k, cast] of Object.entries(allowed)) if (k in d) { sets.push(`${k}=?`); args.push(cast(d[k])); }
  if (sets.length) await run(`UPDATE alpha_events SET ${sets.join(", ")} WHERE id=?`, [...args, Number(c.p.id)]);
  return json({ ok: true });
}));

on("DELETE", "/api/admin/events/:id", tab("events")(async (c) => {
  const id = Number(c.p.id);
  const refs = (await q("SELECT ref FROM alpha_registrations WHERE event_id=?", [id])).map((r) => r.ref);
  await run("DELETE FROM alpha_events WHERE id=?", [id]);
  if (refs.length) await pushSheet({ action: "delete", refs });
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
  await run("UPDATE alpha_events SET reg_open=?, reg_status=? WHERE archived=0", [isOpen, isOpen ? "open" : "closed"]);
  return json({ ok: true, open: Boolean(isOpen) });
}));

// ------------------------------------------------------------------ admin: notifications, outbox, sheet, backup
on("GET", "/api/admin/notify", tab("msgs")(async () => json({
  channels: await getChannels(), email_configured: cfg.emailOn, whatsapp_configured: cfg.waOn,
  wa_template: cfg.waTemplate, public_base: cfg.publicBase,
})));

on("POST", "/api/admin/notify", tab("msgs")(async (c) => {
  const chans = (Array.isArray((await c.body()).channels) ? (await c.body()).channels : []).filter((x: unknown) => x === "email" || x === "whatsapp");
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

on("POST", "/api/admin/sheet/sync", tab("sheet")(async () => {
  if (!(await getSetting("sheet_webhook"))) return json({ error: "Save the Google Sheet webhook URL first" }, 400);
  const rows = (await q(REG_SQL + " ORDER BY r.created_at")).map(sheetRow);
  for (let i = 0; i < rows.length; i += 200) await pushSheet({ action: "upsert", rows: rows.slice(i, i + 200) });
  return json({ ok: true, sent: rows.length, note: "Sync running in background. Check status in a few seconds." });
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
  const { id } = await run("INSERT INTO alpha_admin_users (email, name, role, active, college_id, rep_role, created_at) VALUES (?,?,?,1,?,?,?)",
    [email, name, role, collegeId, repRole, nowIso()]);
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
const htmlEsc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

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
        html: `<div style="font-family:Arial,sans-serif;font-size:14px;color:#111">
          <h2 style="margin:0 0 12px">New sponsorship enquiry</h2>
          <table cellpadding="6" style="border-collapse:collapse">${rows.map(([k, v]) =>
            `<tr><td style="color:#555">${htmlEsc(k)}</td><td><b>${htmlEsc(v)}</b></td></tr>`).join("")}</table>
          <p style="margin:16px 0 6px;color:#555">Message</p>
          <div style="white-space:pre-wrap;border-left:3px solid #2f7bff;padding:8px 12px;background:#f4f7ff">${htmlEsc(r.message)}</div>
          ${site ? `<p style="margin-top:16px"><a href="${htmlEsc(site)}/admin">Open the admin portal</a> (Sponsors tab). Reply to this email to answer ${htmlEsc(r.name)}.</p>` : ""}
        </div>`,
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

/** "We received your enquiry" email to the sponsor, with what they sent and the contact person. Replies go to the team. */
async function sendSponsorConfirmation(r: Row, teamEmail?: string) {
  const type = SPONSOR_TYPES[r.sponsor_type] || r.sponsor_type;
  const rows: [string, string][] = [["Company", r.company], ["Type of sponsorship", type], ["Phone", r.phone]];
  const contact = { name: "Hansika Shastri", role: "Vice President (Marketing & Sponsorship)", phone: "+91 77109 27479" };
  await sendgridMail({
    to: [r.email],
    subject: "We received your sponsorship enquiry · ALPHA",
    ...(teamEmail ? { replyTo: { email: teamEmail, name: "ALPHA Sponsorship Team" } } : {}),
    text: `Hi ${r.name},\n\nThank you for your interest in partnering with ALPHA Intercollegiate Sports Fest. We have received your sponsorship enquiry, and our sponsorship team will get in touch with you soon.\n\nYour enquiry\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\nMessage:\n${r.message}\n\nFor anything urgent, contact:\n${contact.name}, ${contact.role}\n${contact.phone}\n\nALPHA · Rule the Game`,
    html: `<div style="background:#03050a;padding:28px 14px;font-family:Arial,sans-serif">
      <div style="max-width:560px;margin:0 auto;background:#0a0f1c;border:1px solid #1d2a4a;border-radius:16px;padding:28px;color:#eaf2ff">
        <div style="font-size:26px;font-weight:800;letter-spacing:2px;color:#fff">ALPHA <span style="color:#38e1ff;font-size:12px;letter-spacing:3px">SPORTS FEST</span></div>
        <h2 style="margin:22px 0 8px;color:#fff;font-size:20px">Thank you, ${htmlEsc(r.name)}!</h2>
        <p style="margin:0 0 18px;line-height:1.6;color:#c4d0e6">We have received your sponsorship enquiry. Our sponsorship team will get in touch with you soon.</p>
        <table cellpadding="6" style="border-collapse:collapse;font-size:14px">${rows.map(([k, v]) =>
          `<tr><td style="color:#8c9ab6">${htmlEsc(k)}</td><td style="color:#fff"><b>${htmlEsc(v)}</b></td></tr>`).join("")}</table>
        <p style="margin:16px 0 6px;color:#8c9ab6;font-size:14px">Your message</p>
        <div style="white-space:pre-wrap;border-left:3px solid #38e1ff;padding:8px 12px;background:#0f1830;color:#eaf2ff;font-size:14px">${htmlEsc(r.message)}</div>
        <div style="margin-top:22px;padding:14px 16px;border:1px solid #1d2a4a;border-radius:12px;font-size:14px;line-height:1.6">
          <div style="color:#38e1ff;font-size:11px;letter-spacing:2px;text-transform:uppercase">Contact person</div>
          <b style="color:#fff">${contact.name}</b><br><span style="color:#8c9ab6">${contact.role}</span><br>
          <a href="tel:${contact.phone.replace(/\s/g, "")}" style="color:#38e1ff;text-decoration:none">${contact.phone}</a>
        </div>
        <p style="margin:22px 0 0;color:#8c9ab6;font-size:12px">ALPHA · Rule the Game</p>
      </div></div>`,
  });
}

on("POST", "/api/sponsors", async (c) => {
  const key = "sponsor:" + c.ip;
  if (throttled(key, 5, 3600)) return json({ error: "Too many enquiries from this device. Please try again later." }, 429);
  const d = await c.body();
  if (clean(d.website, 50)) return json({ ok: true }); // hidden field: only bots fill it
  const name = clean(d.name, 120), email = clean(d.email, 160).toLowerCase(), phone = clean(d.phone, 20);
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
