/**
 * Live summary tabs in the connected Google Sheet, next to "Registrations": Dashboard, Scoring, College Records,
 * Colleges, Check-in / QR and Sponsors, the same tables as the admin portal. After a change (registration, delete, points, check-in, college or
 * event change) the tabs are rewritten in full, at most once every few seconds.
 * The sheet's Apps Script (Google Sheet & Backup tab) must be the version that understands action "tabs".
 */
import { getSetting, nowIso, q, setSetting, type Row } from "./db";
import { later, parseMembers, pushSheetNow } from "./notify";

type Cell = string | number;
export interface SheetTab { name: string; headers: string[]; rows: Cell[][] }

const REG = { open: "Open", coming_soon: "Coming Soon", closed: "Closed", hidden: "Hidden" } as Record<string, string>;
const MATCH = { upcoming: "Upcoming", live: "Live now", completed: "Completed" } as Record<string, string>;

export async function buildSheetTabs(): Promise<SheetTab[]> {
  const events = await q(`SELECT e.*, COUNT(r.id) registered, SUM(CASE WHEN r.checked_in_at IS NOT NULL THEN 1 ELSE 0 END) checked_in
    FROM alpha_events e LEFT JOIN alpha_registrations r ON r.event_id = e.id WHERE e.archived=0 GROUP BY e.id ORDER BY e.sort, e.id`);
  const regs = await q(`SELECT r.*, e.name AS event_name, e.kind AS kind, e.group_name AS event_group, e.status AS match_status
    FROM alpha_registrations r JOIN alpha_events e ON e.id = r.event_id WHERE e.archived=0 ORDER BY e.sort, e.id, r.created_at`);
  const colleges = await q("SELECT * FROM alpha_colleges ORDER BY name");
  const collegeName = new Map(colleges.map((c) => [c.id, c.name]));
  const sport = (e: Row) => (e.slug === "cl-meet" ? "" : e.description || "");

  const dashboard: SheetTab = {
    name: "Dashboard",
    headers: ["Event", "Sport", "Category", "Capacity", "Registrations", "Places left", "Checked in", "Match status", "Registration"],
    rows: events.map((e) => {
      const cap = Number(e.capacity) || 0, n = Number(e.registered) || 0;
      return [e.name, sport(e), e.category || "", cap || "No limit", n, cap ? Math.max(0, cap - n) : "", Number(e.checked_in) || 0,
        MATCH[e.status] || e.status || "", REG[e.reg_status] || (e.reg_open ? "Open" : "Closed")];
    }),
  };

  // ranks per event: highest points first, equal points share a rank, no points = no rank
  const scoring: SheetTab = { name: "Scoring", headers: ["Event", "Rank", "Ref", "Team / entry", "Name", "College", "Points", "Match status"], rows: [] };
  for (const e of events) {
    const list = regs.filter((r) => r.event_id === e.id)
      .sort((a, b) => (b.points ?? -1e9) - (a.points ?? -1e9) || String(a.name).localeCompare(String(b.name)));
    let rank = 0, last: unknown = undefined;
    list.forEach((r, i) => {
      if (r.points !== last) { rank = i + 1; last = r.points; }
      scoring.rows.push([e.name, r.points == null ? "" : rank, r.ref, r.team_name || r.name, r.name,
        collegeName.get(r.college_id) || r.college || "", r.points ?? "", MATCH[e.status] || e.status || ""]);
    });
  }

  const records: SheetTab = {
    name: "College Records",
    headers: ["College", "Event", "Group", "Ref", "Team / entry", "Participant", "Role", "Email", "Phone", "People in entry", "Checked in"],
    rows: [],
  };
  for (const c of colleges) {
    for (const r of regs.filter((x) => x.college_id === c.id)) {
      const members = parseMembers(r.members);
      const people = r.kind === "pair"
        ? members.map((m) => ({ name: m.name || "", role: m.role || "", email: m.email || "", phone: m.phone || "" }))
        : [{ name: r.name, role: r.kind === "team" ? "Captain" : "Player", email: r.email, phone: r.phone },
          ...members.map((m) => ({ name: m.name || "", role: "Player", email: m.email || "", phone: m.phone || "" }))];
      for (const p of people) {
        records.rows.push([c.name, r.event_name, r.event_group || "", r.ref, r.team_name || r.name, p.name, p.role, p.email || "", p.phone || "",
          people.length, r.checked_in_at ? "Yes" : "No"]);
      }
    }
  }

  const count = new Map<number, number>();
  for (const r of regs) if (r.college_id) count.set(r.college_id, (count.get(r.college_id) || 0) + 1);
  const collegesTab: SheetTab = {
    name: "Colleges",
    headers: ["College", "CL name", "CL email", "CL phone", "ACL name", "ACL email", "ACL phone", "Registrations", "Active"],
    rows: colleges.map((c) => [c.name, c.cl_name || "", c.cl_email || "", c.cl_phone || "", c.acl_name || "", c.acl_email || "", c.acl_phone || "",
      count.get(c.id) || 0, c.active ? "Yes" : "No"]),
  };

  // Check-in / QR tracker: one row per ticket (each QR = one registration), checked in first (newest on top), then the rest
  const checkin: SheetTab = {
    name: "Check-in / QR",
    headers: ["Status", "Checked in at", "Ticket (QR) ref", "Event", "Group", "Team / entry", "Name", "College", "Phone", "Email", "People in entry"],
    rows: [],
  };
  const done = regs.filter((r) => r.checked_in_at).sort((a, b) => String(b.checked_in_at).localeCompare(String(a.checked_in_at)));
  const waiting = regs.filter((r) => !r.checked_in_at);
  for (const r of [...done, ...waiting]) {
    const people = r.kind === "pair" ? parseMembers(r.members).length || 1 : 1 + parseMembers(r.members).length;
    checkin.rows.push([r.checked_in_at ? "Checked in" : "Not yet", r.checked_in_at || "", r.ref, r.event_name, r.event_group || "",
      r.team_name || r.name, r.name, collegeName.get(r.college_id) || r.college || "", r.phone || "", r.email || "", people]);
  }

  // Sponsor enquiries from the website's sponsor form (newest first), with the status and note set in Admin → Sponsors
  const SP_TYPE: Record<string, string> = { monetary: "Monetary", barter: "Barter", dual: "Dual" };
  const SP_STATUS: Record<string, string> = { new: "New", contacted: "Contacted", closed: "Closed" };
  const sponsors: SheetTab = {
    name: "Sponsors",
    headers: ["Received", "Name", "Email", "Phone", "Company", "Type of sponsorship", "Message", "Status", "Note", "Last updated"],
    rows: (await q("SELECT * FROM alpha_sponsor_enquiries ORDER BY id DESC")).map((r) => [r.created_at || "", r.name || "", r.email || "",
      r.phone || "", r.company || "", SP_TYPE[r.sponsor_type] || r.sponsor_type || "", r.message || "", SP_STATUS[r.status] || r.status || "",
      r.note || "", r.updated_at || ""]),
  };

  return [dashboard, scoring, records, collegesTab, checkin, sponsors];
}

/** Sends the tabs now (when a sheet is connected). */
export async function pushSheetTabs() {
  if (!(await getSetting("sheet_webhook"))) return;
  const tabs = await buildSheetTabs();
  await pushSheetNow({ action: "tabs", updated: nowIso(), tabs }, "tabs");
}

// at most one refresh every few seconds, however many changes come in
const WAIT_MS = 8000;
let timer: ReturnType<typeof setTimeout> | null = null;
export function scheduleSheetTabs() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    later(async () => {
      try { await pushSheetTabs(); }
      catch (e) { await setSetting("sheet_tabs_status", `${nowIso()} - failed: ${String((e as Error).message || e).slice(0, 160)}`); }
    });
  }, WAIT_MS);
}
