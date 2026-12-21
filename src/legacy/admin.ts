/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Organiser portal: login, dashboard, registrations, scoring, QR check-in, colleges & PINs,
 * confirmation messages, events, Google Sheet sync.
 * A TypeScript port of the original static/admin.js; it drives the markup in pages/AdminPage.tsx.
 */
import jsQR from "jsqr";
import { api as apiWrap, mediaUrl } from "@/lib/api";
import { TILE_SIZES } from "@/lib/gallery";
import { exportTable, type Cell } from "@/lib/exportTable";
import { api, esc, eventTags, kindLabel, rulesHtml, Scope, toast } from "./common";

const APPS_SCRIPT = `// ALPHA -> Google Sheet (paste into Extensions > Apps Script). Version 2: Registrations + Dashboard, Scoring,
// College Records, Colleges, Check-in / QR and Sponsors tabs, kept up to date by the website.
const SHEET_NAME = 'Registrations';
const KEY_COL = 'Ref';

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    const sh = getSheet_();
    if (body.action === 'upsert') body.rows.forEach(r => upsert_(sh, r));
    if (body.action === 'delete') body.refs.forEach(ref => removeRow_(sh, ref));
    if (body.action === 'tabs') body.tabs.forEach(t => writeTab_(t, body.updated));
    SpreadsheetApp.flush();
    return json_({ ok: true, tabs: body.tabs ? body.tabs.length : 0, count: body.rows ? body.rows.length : (body.refs ? body.refs.length : 0) });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet() { return json_({ ok: true, message: 'ALPHA sheet sync is running' }); }

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(['Ref','Event','Type','Name','Email','Phone','College','Dept/Year','Team','Members','Registered At','Points','Checked In At','Token','Registered By']);
    sh.setFrozenRows(1);
    sh.getRange(1,1,1,15).setFontWeight('bold').setBackground('#0b1b3f').setFontColor('#ffffff');
  }
  return sh;
}

function headers_(sh) {
  return sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0];
}

function rowIndexMap_(sh) {
  const data = sh.getDataRange().getValues();
  const map = {};
  const ki = data[0].indexOf(KEY_COL);
  for (let i = 1; i < data.length; i++) map[data[i][ki]] = i + 1;
  return map;
}

function upsert_(sh, row) {
  const h = headers_(sh);
  const values = h.map(k => row[k] !== undefined ? row[k] : '');
  const map = rowIndexMap_(sh);
  const existing = map[row[KEY_COL]];
  if (existing) sh.getRange(existing, 1, 1, values.length).setValues([values]);
  else sh.appendRow(values);
}

// a whole tab (Dashboard, Scoring, College Records, Colleges, Check-in / QR, Sponsors), rewritten each time
function writeTab_(t, updated) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(t.name);
  if (!sh) sh = ss.insertSheet(t.name);
  sh.clearContents();
  const values = [t.headers].concat(t.rows);
  sh.getRange(1, 1, values.length, t.headers.length).setValues(values);
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, t.headers.length).setFontWeight('bold').setBackground('#0b1b3f').setFontColor('#ffffff');
  sh.getRange(1, t.headers.length + 2).setValue('Updated: ' + (updated || new Date().toISOString())).setFontColor('#888888');
}

function removeRow_(sh, ref) {
  const map = rowIndexMap_(sh);
  if (map[ref]) sh.deleteRow(map[ref]);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}`;

const STATUS_OPTS = [["hidden", "Hidden"], ["coming_soon", "Coming Soon"], ["open", "Registration Open"], ["closed", "Registration Closed"]];

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Everyone in a registration, one entry each: the captain (or player) first, then the team members. */
function regPeople(r: any): { name: string; role: string; phone: string; email: string }[] {
  const members: any[] = Array.isArray(r.members) ? r.members : [];
  if (r.kind === "pair") return members.map((m) => ({ name: m.name || "", role: m.role || "Player", phone: m.phone || "", email: m.email || "" }));
  return [{ name: r.name, role: r.kind === "team" || members.length ? "Captain" : "Player", phone: r.phone || "", email: r.email || "" },
    ...members.map((m) => ({ name: m.name || "", role: "Player", phone: m.phone || "", email: m.email || "" }))];
}

export function initAdmin(scope: Scope) {
  const $ = <T extends HTMLElement = any>(s: string) => document.querySelector(s) as T;
  let alive = true;
  scope.add(() => { alive = false; delete document.body.dataset.role; });
  const later = (fn: () => void, ms: number) => scope.timeout(() => { if (alive) fn(); }, ms);
  let EVENTS: any[] = [], COLLEGES: any[] = [];

  // ---------- auth
  async function boot() {
    const me = await api("/api/admin/me");
    if (!alive) return;
    if (me.admin) { showApp(me); return; }
    $("#login").classList.remove("hidden");
    const params = new URLSearchParams(location.search);
    const gErr = params.get("login_error");
    if (gErr) {
      $("#loginErr").innerHTML = `<div class="errbox">${esc(gErr)}</div>`;
      history.replaceState(null, "", location.pathname);
    }
  }
  const DEPT_TABS = ["dash", "regs", "score", "scan", "records", "colleges", "events"];
  async function showApp(me?: any) {
    me ||= await api("/api/admin/me");
    if (!alive) return;
    if (!me.admin) { location.reload(); return; }
    $("#login").classList.add("hidden"); $("#app").classList.remove("hidden");
    document.body.dataset.role = me.role === "super" ? "super" : "dept";
    const all = [...document.querySelectorAll<HTMLElement>(".adm-tabs button")].map((b) => b.dataset.tab!);
    const allowed: string[] = Array.isArray(me.tabs) && me.tabs.length ? me.tabs : (me.role === "super" ? all : DEPT_TABS);
    document.querySelectorAll<HTMLElement>(".adm-tabs button").forEach((b) => { b.hidden = !allowed.includes(b.dataset.tab!); });
    loadEvents().then(() => { if (alive) showTab(allowed.includes("dash") ? "dash" : allowed[0]); });
  }
  scope.on($("#loginForm"), "submit", async (e: Event) => {
    e.preventDefault();
    try { await api("/api/admin/login", { body: { password: $<HTMLInputElement>("#pw").value } }); await showApp(); }
    catch (err: any) { $("#loginErr").innerHTML = `<div class="errbox">${esc(err.message)}</div>`; }
  });
  scope.on($("#logout"), "click", async () => { await api("/api/admin/logout", { body: {} }); stopCam(); location.reload(); });

  // ---------- access: people, roles and their tabs (Super Admin)
  let ACCESS: any = null;
  const tabLabel = (k: string) => ACCESS?.tabs.find((t: any) => t.key === k)?.label || k;
  async function loadAccess() {
    try { ACCESS = await api("/api/admin/users"); } catch (err: any) {
      $("#userRows").innerHTML = `<tr><td colspan="5" class="muted" style="padding:24px">${esc(err.message)}</td></tr>`; return;
    }
    if (!alive) return;
    const cols = await api("/api/admin/colleges");
    if (!alive) return;
    $("#userCollege").innerHTML = `<option value="">Choose…</option>` + cols.map((c: any) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
    syncUserForm();
    renderUsers();
  }
  function syncUserForm() {
    const role = $<HTMLSelectElement>("#userRole").value;
    $("#userCollegeWrap").hidden = role !== "rep"; $("#userRepWrap").hidden = role !== "rep";
    const d: string[] = ACCESS?.defaults?.[role] || [];
    const pick = role === "dept" && !!ACCESS;
    $("#userTabsWrap").hidden = !pick; $("#userDefaultWrap").hidden = pick;
    if (pick) {
      if (!NEW_TABS) NEW_TABS = [...d];
      $("#userTabs").innerHTML = ACCESS.tabs.filter((t: any) => t.key !== "access").map((t: any) =>
        `<button type="button" class="acc-tab ${NEW_TABS!.includes(t.key) ? "on" : ""}" data-ntab="${t.key}">${esc(t.label)}</button>`).join("");
    }
    $("#userDefaultTabs").innerHTML = d.length ? d.map((k) => `<b>${esc(tabLabel(k))}</b>`).join(", ")
      : "none in the admin portal (they use the CL / ACL page). You can still give them tabs after adding.";
  }
  let NEW_TABS: string[] | null = null; // tabs ticked for a new Admin (fest staff)
  scope.on($("#userRole"), "change", syncUserForm);
  scope.on($("#userTabs"), "click", (e: Event) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-ntab]");
    if (!b || !NEW_TABS) return;
    const k = b.dataset.ntab!;
    NEW_TABS = NEW_TABS.includes(k) ? NEW_TABS.filter((x) => x !== k) : [...NEW_TABS, k];
    syncUserForm();
  });
  scope.on($("#userTabsReset"), "click", (e: Event) => { e.preventDefault(); NEW_TABS = null; syncUserForm(); });
  function renderUsers() {
    const assignable = ACCESS.tabs.filter((t: any) => t.key !== "access");
    $("#userRows").innerHTML = ACCESS.users.map((u: any) => {
      const isMe = u.email === ACCESS.me, isSuper = u.role === "super";
      const chips = isSuper
        ? `<span class="muted" style="font-size:.85rem">Every tab (Super Admin)</span>`
        : `<div class="acc-tabs">${assignable.map((t: any) => `<button type="button" class="acc-tab ${u.tabs.includes(t.key) ? "on" : ""}" data-utab="${u.id}" data-key="${t.key}">${esc(t.label)}</button>`).join("")}</div>
           <div class="muted" style="font-size:.76rem;margin-top:6px">${u.custom_tabs ? `Changed for this person · <a href="#" data-ureset="${u.id}" style="color:var(--cyan)">back to ${esc(u.role_label)} default</a>` : `${esc(u.role_label)} default`}</div>`;
      const roleCell = u.role === "rep"
        ? `<span class="pill">${esc(u.rep_role || "CL")}</span><div class="muted" style="font-size:.78rem;margin-top:4px">${esc(u.college || "")}</div>`
        : `<select data-urole="${u.id}" ${isMe ? "disabled" : ""} style="width:auto;padding:6px 10px"><option value="super" ${isSuper ? "selected" : ""}>Super Admin</option><option value="dept" ${!isSuper ? "selected" : ""}>Admin</option></select>`;
      return `<tr>
        <td><b>${esc(u.name || u.email)}</b>${u.name ? `<div class="muted" style="font-size:.78rem">${esc(u.email)}</div>` : ""}
          <div class="muted" style="font-size:.74rem">${u.last_login_at ? "Last login " + esc(u.last_login_at) : "Not logged in yet"}${isMe ? " · you" : ""}</div></td>
        <td>${roleCell}</td>
        <td>${chips}</td>
        <td><input type="checkbox" data-uactive="${u.id}" ${u.active ? "checked" : ""} ${isMe ? "disabled" : ""} style="width:auto"></td>
        <td>${isMe ? "" : `<button class="btn btn-danger btn-sm" data-udel="${u.id}">Remove</button>`}</td></tr>`;
    }).join("") || `<tr><td colspan="5" class="muted" style="padding:24px">No one yet.</td></tr>`;
  }
  async function saveUser(id: number, body: any, msg: string) {
    try { await api(`/api/admin/users/${id}`, { method: "PUT", body }); toast(msg); }
    catch (err: any) { toast(err.message, "err"); }
    await loadAccess();
  }
  scope.on($("#userRows"), "click", async (e: Event) => {
    const t = e.target as HTMLElement;
    const chip = t.closest<HTMLElement>("[data-utab]"), reset = t.closest<HTMLElement>("[data-ureset]"), del = t.closest<HTMLElement>("[data-udel]");
    if (chip) {
      const u = ACCESS.users.find((x: any) => x.id === Number(chip.dataset.utab));
      const key = chip.dataset.key!;
      const tabs = u.tabs.includes(key) ? u.tabs.filter((k: string) => k !== key) : [...u.tabs, key];
      await saveUser(u.id, { tabs }, `${tabLabel(key)} ${u.tabs.includes(key) ? "removed from" : "given to"} ${u.name || u.email}`);
    } else if (reset) {
      e.preventDefault();
      await saveUser(Number(reset.dataset.ureset), { tabs: null }, "Back to the role's default tabs");
    } else if (del) {
      const u = ACCESS.users.find((x: any) => x.id === Number(del.dataset.udel));
      if (!confirm(`Remove ${u.email}? They will lose access right away.`)) return;
      try { await api(`/api/admin/users/${u.id}`, { method: "DELETE" }); toast("Removed"); } catch (err: any) { toast(err.message, "err"); }
      await loadAccess();
    }
  });
  scope.on($("#userRows"), "change", async (e: Event) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.uactive) await saveUser(Number(t.dataset.uactive), { active: t.checked }, t.checked ? "Access switched on" : "Access switched off");
    if (t.dataset.urole) await saveUser(Number(t.dataset.urole), { role: t.value }, "Role changed");
  });
  scope.on($("#userForm"), "submit", async (e: Event) => {
    e.preventDefault();
    const f: Record<string, any> = Object.fromEntries(new FormData(e.target as HTMLFormElement));
    $("#userErr").innerHTML = "";
    if (f.role === "dept") {
      if (!NEW_TABS?.length) { $("#userErr").innerHTML = `<div class="errbox">Tick at least one tab for this Admin.</div>`; return; }
      f.tabs = NEW_TABS;
    }
    try {
      await api("/api/admin/users", { body: f });
      (e.target as HTMLFormElement).reset(); NEW_TABS = null; syncUserForm();
      toast(`${f.email} added`);
      await loadAccess();
    } catch (err: any) { $("#userErr").innerHTML = `<div class="errbox">${esc(err.message)}</div>`; }
  });

  // ---------- tabs
  function showTab(name: string) {
    document.querySelectorAll<HTMLElement>(".adm-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
    document.querySelectorAll(".tab").forEach((s) => s.classList.add("hidden"));
    $("#tab-" + name).classList.remove("hidden");
    if (name !== "scan") stopCam();
    const loaders: Record<string, () => unknown> = {
      dash: loadDash, regs: loadRegs, score: loadScore, scan: loadScan, colleges: () => { loadColleges(); loadManualOptions(); },
      msgs: loadMsgs, events: loadEventsAdmin, sheet: loadSheet, music: loadMusic, gallery: loadGallery, countdown: loadCountdown, content: loadContentAdmin, access: loadAccess, records: loadRecords, sponsors: loadSponsors, prnc: loadPrnc, verify: loadVerify,
    };
    (loaders[name] || (() => {}))();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  document.querySelectorAll<HTMLElement>(".adm-tabs button").forEach((b) => scope.on(b, "click", () => showTab(b.dataset.tab!)));

  async function loadEvents() {
    EVENTS = await api("/api/admin/events");
    if (!alive) return;
    const opts = EVENTS.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join("");
    $("#rEvent").innerHTML = `<option value="">All events</option>` + opts;
    $("#sEvent").innerHTML = opts;
    $("#clearEvent").innerHTML = `<option value="">All events (everything)</option>` + opts;
    COLLEGES = await api("/api/admin/colleges");
    if (!alive) return;
    $("#rCollege").innerHTML = `<option value="">All colleges</option>` + COLLEGES.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
  }

  // ---------- CSV / Excel downloads of the Dashboard, Scoring, Colleges and College Records tables
  let DASH_EVENTS: any[] = [], SCORE_ROWS: any[] = [], RECORDS: any[] = [];
  const REG_TEXT: Record<string, string> = { open: "Open", coming_soon: "Coming Soon", closed: "Closed", hidden: "Hidden" };
  function exportData(key: string): [string, string[], Cell[][]] | null {
    if (key === "dash") return ["alpha-events-overview",
      ["Event", "Sport", "Capacity", "Registrations", "Places left", "Checked in", "Status", "Registration"],
      DASH_EVENTS.map((e) => { const cap = Number(e.capacity) || 0, n = Number(e.registered) || 0;
        return [e.name, e.slug === "cl-meet" ? "" : e.description || "", cap || "No limit", n, cap ? Math.max(0, cap - n) : "", Number(e.checked_in) || 0,
          e.status, REG_TEXT[e.reg_status] || (e.reg_open ? "Open" : "Closed")]; })];
    if (key === "score") {
      const ev = EVENTS.find((e) => e.id == $<HTMLSelectElement>("#sEvent").value);
      return [`alpha-scores-${ev?.slug || "event"}`, ["Rank", "Ref", "Team / entry", "Name", "College", "Points"],
        SCORE_ROWS.map((r) => [r.rank, r.ref, r.team_name || r.name, r.name, r.college, r.points ?? ""])];
    }
    if (key === "colleges") return ["alpha-colleges",
      ["College", "CL name", "CL email", "CL phone", "ACL name", "ACL email", "ACL phone", "Registrations", "Active", "PIN"],
      COLLEGES.map((c) => [c.name, c.cl_name, c.cl_email, c.cl_phone, c.acl_name, c.acl_email, c.acl_phone, Number(c.registrations) || 0,
        c.active ? "Yes" : "No", c.pin || (c.pin_set ? "Set" : "")])];
    if (key === "regs") {
      const rows: Cell[][] = [];
      for (const r of REGS) for (const p of regPeople(r)) rows.push([r.ref, r.event, r.team_name || "", p.name, p.role, p.phone || "", p.email || "",
        r.college, r.source === "prnc" ? "PRNC" : "Contingent", r.prnc_code || "", r.clacl || "", r.registered_by || "", r.notify || "", r.checked_in_at ? "Yes" : "No", r.created_at || ""]);
      return ["alpha-registrations", ["Ref", "Event", "Team", "Participant", "Role", "Phone", "Email", "College", "Source", "PRNC Code", "CL / ACL flag", "Registered by", "Confirmation", "Checked in", "Registered at"], rows];
    }
    if (key === "records") {
      const rows: Cell[][] = [];
      for (const c of RECORDS) for (const ev of c.events) for (const en of ev.entries) for (const p of en.people) {
        rows.push([c.name, ev.event, ev.group || "", en.ref, en.team_name || en.captain, p.name, p.role || "", p.email || "", p.phone || "",
          en.count, en.checked_in ? "Yes" : "No"]);
      }
      return ["alpha-college-records", ["College", "Event", "Group", "Ref", "Team / entry", "Participant", "Role", "Email", "Phone", "People in entry", "Checked in"], rows];
    }
    if (key === "verify") return ["alpha-id-verification",
      ["Name", "Role", "College", "PRNC Code", "Event", "Ref", "Team", "Phone", "Email", "ID status", "Government ID status", "University ID status", "Date of birth",
        "Name on Government ID", "Government ID number (masked)", "Name on University ID", "University ID number (masked)", "Reasons", "Reviewed by", "Uploaded at"],
      vfFiltered().map((r) => { const ck = r.check;
        return [r.name, r.role, r.college, r.prnc_code || "", r.event || "", r.ref || "", r.team || "", r.phone || "", r.email || "", vfLabel(r),
          DOC_TXT[ck?.gov?.status] || "", DOC_TXT[ck?.uni?.status] || "", ck?.dob || "",
          ck?.gov?.name || "", ck?.gov?.id_number || "", ck?.uni?.name || "", ck?.uni?.id_number || "", (ck?.reasons || []).join(" "),
          ck?.reviewed_by || "", ck?.created_at || ""]; })];
    return null;
  }
  scope.on(document, "click", (e: Event) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-export]"); if (!b) return;
    const d = exportData(b.dataset.export!);
    if (!d) return;
    if (!d[2].length) { toast("Nothing to download yet", "err"); return; }
    exportTable(b.dataset.kind!, ...d);
  });

  // ---------- dashboard
  /** Capacity tracker: how many of the event cap are filled (entries; a team counts as one). */
  function capTracker(e: any) {
    const n = Number(e.registered) || 0, cap = Number(e.capacity) || 0;
    if (!cap) return `<div class="cap-track"><b>${n}</b> <span class="muted">/ no limit</span></div>`;
    const pct = Math.min(100, Math.round((100 * n) / cap)), left = Math.max(0, cap - n);
    const cls = n >= cap ? "full" : pct >= 80 ? "near" : "";
    return `<div class="cap-track ${cls}"><div class="cap-nums"><b>${n} / ${cap}</b><span>${n >= cap ? "Full" : `${left} left`}</span></div>
      <div class="cap-bar" role="progressbar" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="${cap}"><i style="width:${pct}%"></i></div></div>`;
  }
  const REG_LABEL: Record<string, [string, string]> = { open: ["open", "Open"], coming_soon: ["soon", "Coming Soon"], closed: ["closed", "Closed"], hidden: ["", "Hidden"] };
  const regPill = (e: any) => { const [c, l] = REG_LABEL[e.reg_status] || (e.reg_open ? REG_LABEL.open : REG_LABEL.closed); return `<span class="pill ${c}">${l}</span>`; };
  async function loadDash() {
    const s = await api("/api/admin/stats");
    if (!alive) return;
    DASH_EVENTS = s.events;
    $("#stats").innerHTML = ([["Registrations", s.total_registrations], ["Unique people", s.unique_people],
      ["Checked in", s.checked_in], ["Colleges", s.colleges]] as [string, number][])
      .map(([l, v]) => `<div class="card stat"><b>${v}</b><span>${l}</span></div>`).join("");
    $("#evStats").innerHTML = s.events.map((e: any) => `<tr><td><b>${esc(e.name)}</b>${e.description && e.slug !== "cl-meet" ? `<div class="muted" style="font-size:.78rem">${esc(e.description)}</div>` : ""}</td>
      <td>${capTracker(e)}</td><td>${e.registered}</td><td>${e.checked_in || 0}</td><td>${esc(e.status)}</td><td>${regPill(e)}</td></tr>`).join("");
  }

  // ---------- registrations
  let REGS: any[] = [];
  const entryBadge = (r: any) => r.checked_in_at ? '<span class="pill open">In</span>' : '<span class="pill">—</span>';
  async function loadRegs() {
    const ev = $<HTMLSelectElement>("#rEvent").value, col = $<HTMLSelectElement>("#rCollege").value, q = $<HTMLInputElement>("#rq").value.trim();
    const src = $<HTMLSelectElement>("#rSource").value;
    REGS = await api(`/api/admin/registrations?event_id=${ev}&college_id=${col}&source=${src === "flag" ? "" : src}&q=${encodeURIComponent(q)}`);
    if (src === "flag") REGS = REGS.filter((r) => r.clacl);
    if (!alive) return;
    $("#regRows").innerHTML = REGS.map((r) => {
      const ppl = regPeople(r), n = ppl.length, rs = n > 1 ? ` rowspan="${n}"` : "";
      return ppl.map((p, i) => `<tr class="${i ? "mrow" : "mrow-first"}">
      ${i ? "" : `<td${rs}><span class="ref" style="font-size:.78rem">${esc(r.ref)}</span></td>
      <td${rs}>${esc(r.event)}${r.team_name ? `<div class="muted" style="font-size:.78rem">Team: ${esc(r.team_name)}</div>` : ""}</td>`}
      <td>${i ? esc(p.name) : `<b>${esc(p.name)}</b>`} <span class="muted" style="font-size:.78rem">${n > 1 ? `(${esc(p.role)})` : ""}</span></td>
      <td style="white-space:nowrap">${esc(p.phone || "—")}</td>
      ${i ? "" : `<td${rs}>${esc(r.email)}</td>
      <td${rs}>${esc(r.college)}${r.source === "prnc" ? ' <span class="pill">PRNC</span>' : ""}
        ${r.clacl ? `<div class="clacl-flag" title="${esc(r.clacl)}">⚠ CL / ACL: ${esc(r.clacl)}</div>` : ""}</td><td${rs}>${r.prnc_code ? `<span class="ref" style="font-size:.78rem">${esc(r.prnc_code)}</span>` : '<span class="muted">—</span>'}</td>
      <td${rs} class="muted" style="font-size:.8rem">${esc(r.registered_by || "—")}</td>
      <td${rs} style="font-size:.78rem">${esc(r.notify || "—")}</td><td${rs}>${entryBadge(r)}</td>
      <td${rs} style="white-space:nowrap">
        <button class="btn btn-ghost btn-sm" data-resend="${r.id}">Resend</button>
        <button class="btn btn-danger btn-sm" data-del="${r.id}" data-ref="${esc(r.ref)}">Delete</button></td>`}</tr>`).join("");
    }).join("")
      || `<tr><td colspan="11" class="muted" style="padding:24px">No registrations.</td></tr>`;
  }
  ["rEvent", "rCollege", "rSource"].forEach((id) => scope.on($("#" + id), "change", loadRegs));
  let rT: ReturnType<typeof setTimeout> | undefined;
  scope.on($("#rq"), "input", () => { clearTimeout(rT); rT = later(loadRegs, 250); });
  scope.on($("#regRows"), "click", async (e: Event) => {
    const t = e.target as Element;
    const del = t.closest<HTMLElement>("[data-del]"), rs = t.closest<HTMLElement>("[data-resend]");
    if (rs) {
      try { await api(`/api/admin/registrations/${rs.dataset.resend}/resend`, { body: {} }); toast("Confirmation queued"); later(loadRegs, 800); }
      catch (err: any) { toast(err.message, "err"); }
    }
    if (del) {
      if (!confirm(`Delete registration ${del.dataset.ref}? This cannot be undone.`)) return;
      try { await api(`/api/admin/registrations/${del.dataset.del}`, { method: "DELETE" }); toast("Deleted " + del.dataset.ref); loadRegs(); }
      catch (err: any) { toast(err.message, "err"); }
    }
  });
  scope.on($("#clearBtn"), "click", async () => {
    const sel = $<HTMLSelectElement>("#clearEvent");
    const ev = sel.value;
    const label = ev ? sel.selectedOptions[0].text : "ALL events";
    if (!confirm(`Clear all entries for ${label}? Scores and check-ins are deleted too.`)) return;
    try {
      const r = await api("/api/admin/registrations/clear", { body: { confirm: $<HTMLInputElement>("#clearConfirm").value, event_id: ev || null } });
      toast(`Cleared ${r.deleted} entries`); $<HTMLInputElement>("#clearConfirm").value = ""; loadRegs(); loadDash();
    } catch (err: any) { toast(err.message, "err"); }
  });

  // ---------- scoring
  let SCORE_REGS: any[] = [];
  async function loadScore() {
    const id = $<HTMLSelectElement>("#sEvent").value;
    const ev = EVENTS.find((e) => e.id == id);
    if (ev) $<HTMLSelectElement>("#sStatus").value = ev.status || "upcoming";
    SCORE_REGS = await api(`/api/admin/registrations?event_id=${id}`);
    if (!alive) return;
    paintScore();
  }
  function paintScore() {
    const q = $<HTMLInputElement>("#sq").value.trim().toLowerCase();
    const rows = SCORE_REGS.filter((r) => !q || (r.ref + r.name + r.team_name).toLowerCase().includes(q))
      .sort((a, b) => (b.points ?? -1e9) - (a.points ?? -1e9) || a.name.localeCompare(b.name));
    let rank = 0, last: unknown = null, i = 0;
    SCORE_ROWS = [];
    $("#scoreRows").innerHTML = rows.map((r) => {
      i++; if (r.points !== last) { rank = i; last = r.points; }
      SCORE_ROWS.push({ ...r, rank: r.points == null ? "" : rank });
      return `<tr><td>${r.points == null ? "—" : rank}</td><td class="ref" style="font-size:.78rem">${esc(r.ref)}</td>
        <td><b>${esc(r.team_name || r.name)}</b><div class="muted" style="font-size:.8rem">${esc(r.name)}</div></td>
        <td class="muted">${esc(r.college)}</td>
        <td><input type="number" step="any" value="${r.points ?? ""}" data-id="${r.id}" class="pinput" style="width:90px"></td>
        <td><button class="btn btn-ghost btn-sm" data-save="${r.id}">Save</button></td></tr>`;
    }).join("") || `<tr><td colspan="6" class="muted" style="padding:24px">No registrations for this event.</td></tr>`;
  }
  scope.on($("#sEvent"), "change", loadScore);
  scope.on($("#sq"), "input", paintScore);
  scope.on($("#sStatus"), "change", async () => {
    await api(`/api/admin/events/${$<HTMLSelectElement>("#sEvent").value}`, { method: "PUT", body: { status: $<HTMLSelectElement>("#sStatus").value } });
    EVENTS = await api("/api/admin/events"); toast("Event status updated");
  });
  async function savePoints(id: number, val: string) {
    try { await api("/api/admin/score", { body: { registration_id: id, points: val } }); toast("Score saved"); }
    catch (err: any) { toast(err.message, "err"); }
  }
  scope.on($("#scoreRows"), "click", (e: Event) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-save]"); if (!b) return;
    const inp = document.querySelector<HTMLInputElement>(`.pinput[data-id="${b.dataset.save}"]`)!;
    savePoints(+b.dataset.save!, inp.value).then(loadScore);
  });
  scope.on($("#scoreRows"), "keydown", (e: KeyboardEvent) => {
    const t = e.target as HTMLInputElement;
    if (e.key !== "Enter" || !t.classList.contains("pinput")) return;
    savePoints(+t.dataset.id!, t.value).then(loadScore);
  });

  // ---------- check-in (camera, image upload, or pasted code)
  let stream: MediaStream | null = null, raf = 0, scanning = false;
  const cam = $<HTMLVideoElement>("#cam"), cnv = $<HTMLCanvasElement>("#cnv"), ctx = cnv.getContext("2d", { willReadFrequently: true })!;

  async function loadScan() {
    const s = await api("/api/admin/stats");
    if (!alive) return;
    $("#ciTotal").textContent = s.checked_in;
    $("#ciRate").textContent = s.total_registrations ? Math.round(100 * s.checked_in / s.total_registrations) + "%" : "0%";
    const regs: any[] = await api("/api/admin/registrations");
    if (!alive) return;
    $("#recent").innerHTML = regs.filter((r) => r.checked_in_at).sort((a, b) => b.checked_in_at.localeCompare(a.checked_in_at)).slice(0, 8)
      .map((r) => `<tr><td><b>${esc(r.name)}</b><div class="muted" style="font-size:.78rem">${esc(r.event)}</div></td><td class="muted" style="font-size:.8rem">${esc(r.checked_in_at)}</td></tr>`).join("")
      || `<tr><td class="muted">No entries yet.</td></tr>`;
  }

  function verdict(res: any) {
    const box = $("#verdict");
    if (res.status === "invalid") {
      box.innerHTML = `<div class="verdict invalid"><h3>✕ Invalid</h3><p>${esc(res.message)}</p></div>`; beep(false); return;
    }
    const r = res.registration;
    const others = (r.all_registrations || []).map((o: any) => `<li style="padding:4px 0">${esc(o.event)} ${o.checked_in_at ? "✓" : "·"}</li>`).join("");
    const granted = res.status === "granted";
    box.innerHTML = `<div class="verdict ${granted ? "granted" : "already"}">
      <h3>${granted ? "✓ Entry granted" : "⚠ Already checked in"}</h3>
      <p style="margin-top:6px">${esc(res.message)}</p>
      <div class="kv" style="grid-template-columns:1fr 1fr;margin-top:14px">
        <div><small>Name</small><b>${esc(r.name)}</b></div>
        <div><small>Event</small><b>${esc(r.event)}</b></div>
        <div><small>Ref</small><b class="ref">${esc(r.ref)}</b></div>
        <div><small>College</small><b>${esc(r.college)}</b></div>
        ${r.team_name ? `<div><small>Team</small><b>${esc(r.team_name)}</b></div>` : ""}
        <div><small>Phone</small><b>${esc(r.phone)}</b></div>
      </div>
      ${r.members && r.members.length ? `<div style="margin-top:12px"><div class="muted" style="font-size:.78rem;letter-spacing:.12em;text-transform:uppercase">Team members (${r.members.length + 1} including captain)</div><div style="margin-top:6px;line-height:1.7"><b>${esc(r.name)}</b> <span class="muted">(captain)</span>${r.members.map((m: any) => `<br>${esc(m.name)}${m.role ? ` <span class="muted">(${esc(m.role)})</span>` : ""}`).join("")}</div></div>` : ""}
      ${others ? `<div class="muted" style="font-size:.85rem;margin-top:12px">Other registrations:<ul style="list-style:none;margin-top:6px">${others}</ul></div>` : ""}
      ${granted ? `<button class="btn btn-ghost btn-sm" style="margin-top:14px" data-undo="${r.id}">Undo check-in</button>` : ""}
    </div>`;
    if (navigator.vibrate) navigator.vibrate(granted ? 120 : [80, 60, 80]);
    beep(granted);
  }
  function beep(ok: boolean) {
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      const a = new AC(); const o = a.createOscillator(); const g = a.createGain();
      o.frequency.value = ok ? 880 : 220; g.gain.value = 0.08; o.connect(g); g.connect(a.destination);
      o.start(); setTimeout(() => { o.stop(); a.close(); }, ok ? 140 : 320);
    } catch { /* no audio */ }
  }

  async function checkCode(code: unknown) {
    const c = String(code || "").trim();
    if (!c) return;
    try {
      const res = await api("/api/admin/checkin", { body: { code: c } });
      if (!alive) return;
      verdict(res); loadScan();
    } catch (err: any) {
      if (!alive) return;
      if (err.status === 404 && err.data && err.data.status === "invalid") verdict({ status: "invalid", message: err.message });
      else toast(err.message, "err");
    }
  }
  scope.on($("#manualBtn"), "click", () => { checkCode($<HTMLInputElement>("#manual").value); $<HTMLInputElement>("#manual").value = ""; });
  scope.on($("#manual"), "keydown", (e: KeyboardEvent) => { if (e.key === "Enter") $("#manualBtn").click(); });

  // Read a QR from an uploaded photo/screenshot
  scope.on($("#qrFile"), "change", (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files && input.files[0]; if (!file) return;
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
      cnv.width = Math.round(img.width * scale); cnv.height = Math.round(img.height * scale);
      ctx.drawImage(img, 0, 0, cnv.width, cnv.height);
      const data = ctx.getImageData(0, 0, cnv.width, cnv.height);
      const code = jsQR(data.data, cnv.width, cnv.height, { inversionAttempts: "attemptBoth" });
      if (code && code.data) checkCode(code.data);
      else { verdict({ status: "invalid", message: "No QR code found in that image. Try a sharper photo, or paste the code." }); }
      input.value = "";
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  });

  async function startCam() {
    if (!navigator.mediaDevices?.getUserMedia) { toast("Camera not available here. Use upload or paste.", "err"); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
      if (!alive) { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s;
      cam.srcObject = stream; await cam.play();
      scanning = true; $<HTMLButtonElement>("#camBtn").disabled = true; $<HTMLButtonElement>("#camStop").disabled = false; $("#scanBox").classList.add("on");
      tick();
    } catch { toast("Camera blocked or not found. Use upload or paste.", "err"); }
  }
  function stopCam() {
    scanning = false; if (raf) cancelAnimationFrame(raf);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null; if (cam) cam.srcObject = null;
    const camBtn = document.querySelector<HTMLButtonElement>("#camBtn");
    if (camBtn) { camBtn.disabled = false; $<HTMLButtonElement>("#camStop").disabled = true; $("#scanBox").classList.remove("on"); }
  }
  scope.add(stopCam);
  // Each QR is handled once: after a scan we pause briefly, and the same QR is ignored for
  // 20 seconds, so the green "Entry granted" result is never overwritten by a repeat scan.
  const seenAt = new Map<string, number>();
  let pauseUntil = 0;
  function tick() {
    if (!scanning) return;
    const now = Date.now();
    if (now >= pauseUntil && cam.readyState === cam.HAVE_ENOUGH_DATA) {
      const w = cnv.width = cam.videoWidth, h = cnv.height = cam.videoHeight;
      ctx.drawImage(cam, 0, 0, w, h);
      const img = ctx.getImageData(0, 0, w, h);
      const code = jsQR(img.data, w, h, { inversionAttempts: "attemptBoth" });
      if (code && code.data) {
        const last = seenAt.get(code.data) || 0;
        if (now - last > 20000) {
          seenAt.set(code.data, now);
          pauseUntil = now + 2500;
          checkCode(code.data);
        }
      }
    }
    raf = requestAnimationFrame(tick);
  }
  scope.on($("#camBtn"), "click", startCam);
  scope.on($("#camStop"), "click", stopCam);
  scope.on($("#verdict"), "click", async (e: Event) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-undo]"); if (!b) return;
    await api("/api/admin/checkin/undo", { body: { registration_id: +b.dataset.undo! } });
    toast("Check-in undone"); $("#verdict").innerHTML = ""; loadScan();
  });

  // ---------- colleges & CL / ACL access
  let EDITING: any = null;
  async function loadColleges() {
    COLLEGES = await api("/api/admin/colleges");
    if (!alive) return;
    $("#collegeRows").innerHTML = COLLEGES.map((c) => `<tr>
      <td><b>${esc(c.name)}</b><div class="muted" style="font-size:.78rem">CL: ${esc(c.cl_name || "—")} · ACL: ${esc(c.acl_name || "—")}</div></td>
      <td>${c.registrations}</td>
      <td><input type="checkbox" data-active="${c.id}" ${c.active ? "checked" : ""} style="width:auto"></td>
      <td style="white-space:nowrap">
        <button class="btn btn-ghost btn-sm" data-edit="${c.id}">Edit</button>
        <span class="muted" style="font-size:.9rem">${c.pin ? `PIN <b style="letter-spacing:.15em;font-size:1.05rem;color:#fff">${esc(c.pin)}</b> · same for CL &amp; ACL` : (c.pin_set ? "PIN set" : "No PIN yet")}</span>
        <button class="btn btn-ghost btn-sm" data-pin="${c.id}">New PIN</button>
        <button class="btn btn-danger btn-sm super-only" data-cdel="${c.id}">Delete</button></td></tr>`).join("")
      || `<tr><td colspan="4" class="muted" style="padding:24px">No colleges yet. Add one on the left.</td></tr>`;
  }
  function setCollegeForm(c: any) {
    EDITING = c;
    const f = $<HTMLFormElement>("#collegeForm");
    const field = (k: string) => f.elements.namedItem(k) as HTMLInputElement;
    ["name", "cl_name", "cl_phone", "cl_email", "acl_name", "acl_phone", "acl_email"].forEach((k) => { field(k).value = c ? (c[k] || "") : ""; });
    field("id").value = c ? c.id : "";
    $("#collegeFormTitle").textContent = c ? `Edit ${c.name}` : "Add a college";
    $("#collegeSubmit").textContent = c ? "Save changes" : "Save college & create PINs";
    $("#collegeCancel").hidden = !c;
  }
  scope.on($("#collegeCancel"), "click", () => { setCollegeForm(null); $("#pinBox").innerHTML = ""; });
  scope.on($("#collegeForm"), "submit", async (e: Event) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const f: Record<string, any> = Object.fromEntries(new FormData(form));
    try {
      if (EDITING) {
        const { code, id, ...rest } = f; // eslint-disable-line @typescript-eslint/no-unused-vars
        await api(`/api/admin/colleges/${EDITING.id}`, { method: "PUT", body: rest });
        toast("College updated"); setCollegeForm(null);
      } else {
        const r = await api("/api/admin/colleges", { body: f });
        $("#pinBox").innerHTML = `<div class="verdict granted"><h3>${esc(r.name)} added</h3><p>${esc(r.note)}</p></div>`;
        toast("College added");
        form.reset();
      }
      loadColleges(); loadEvents();
    } catch (err: any) { toast(err.message, "err"); }
  });
  function pinCard(title: string, pins: [string, string][]) {
    return `<div class="verdict granted"><h3>${esc(title)}</h3>
      <p class="muted" style="margin:8px 0 12px">Log in at <b>/rep</b> with the CL or ACL email and PIN. Save these now. They are shown only once.</p>
      ${pins.map(([role, pin]) => `<div class="kv" style="grid-template-columns:1fr 1fr"><div><small>${role} PIN</small><b class="ref" style="font-size:1.6rem">${esc(pin)}</b></div></div>`).join("")}
    </div>`;
  }
  scope.on($("#collegeRows"), "click", async (e: Event) => {
    const t = e.target as Element;
    const ed = t.closest<HTMLElement>("[data-edit]"), pin = t.closest<HTMLElement>("[data-pin]"), del = t.closest<HTMLElement>("[data-cdel]");
    if (ed) { setCollegeForm(COLLEGES.find((c) => c.id == ed.dataset.edit)); window.scrollTo({ top: 0, behavior: "smooth" }); }
    if (pin) {
      if (!confirm(`Create a new ${pin.dataset.role} PIN? The old one stops working.`)) return;
      try {
        const r = await api(`/api/admin/colleges/${pin.dataset.pin}/reset-pin`, { method: "POST", body: {} });
        $("#pinBox").innerHTML = pinCard(COLLEGES.find((c) => c.id == pin.dataset.pin).name, [["CL & ACL", r.pin]]);
        loadColleges();
        toast("New PIN created. Share it now.");
      } catch (err: any) { toast(err.message, "err"); }
    }
    if (del) {
      if (!confirm("Delete this college? Only possible when it has no registrations.")) return;
      try { await api(`/api/admin/colleges/${del.dataset.cdel}`, { method: "DELETE" }); toast("College deleted"); loadColleges(); loadEvents(); }
      catch (err: any) { toast(err.message, "err"); }
    }
  });
  scope.on($("#collegeRows"), "change", async (e: Event) => {
    const cb = (e.target as Element).closest<HTMLInputElement>("[data-active]"); if (!cb) return;
    await api(`/api/admin/colleges/${cb.dataset.active}`, { method: "PUT", body: { active: cb.checked } });
    toast(cb.checked ? "College access on" : "College access off");
  });

  // ---------- messages
  async function loadMsgs() {
    const n = await api("/api/admin/notify");
    if (!alive) return;
    $<HTMLInputElement>("#chEmail").checked = n.channels.includes("email");
    $("#notifyStatus").innerHTML = `Email: <b style="color:${n.email_configured ? "var(--ok)" : "var(--warn)"}">${n.sendgrid ? "SendGrid configured" : n.email_configured ? "configured (SMTP)" : "not configured yet"}</b><br>
      Ticket links use: <span class="ref" style="font-size:.8rem">${esc(n.public_base)}</span>`;
    const rows: any[] = await api("/api/admin/outbox");
    if (!alive) return;
    $("#outRows").innerHTML = rows.map((o) => `<tr>
      <td class="muted" style="font-size:.8rem">${esc(o.created_at)}</td>
      <td>${esc(o.name || "—")}</td><td><span class="ref" style="font-size:.78rem">${esc(o.ref || "")}</span></td>
      <td>${o.channel === "whatsapp" ? "WhatsApp (old)" : "Email"}</td><td>${esc(o.to_addr)}</td>
      <td style="font-size:.8rem;color:${o.status === "sent" ? "var(--ok)" : o.status.startsWith("failed") ? "var(--bad)" : "var(--warn)"}">${esc(o.status)}</td></tr>`).join("")
      || `<tr><td colspan="6" class="muted" style="padding:24px">No messages yet. They appear here when a CL / ACL or PRNC registers someone.</td></tr>`;
  }
  scope.on($("#chSave"), "click", async () => {
    const channels = [$<HTMLInputElement>("#chEmail").checked && "email"].filter(Boolean);
    await api("/api/admin/notify", { body: { channels } });
    toast("Saved"); loadMsgs();
  });

  // ---------- events & registration window
  // The events come from src/lib/eventCatalog.ts (the organisers' sheets). Here the admin sets each one's status and
  // may edit its name, sport name, category, type, team min / max, entry cap and rules, or reset them to the default.
  const typeOf = (e: any) => (e.kind === "individual" ? "individual" : e.team_min === 2 && e.team_max === 2 ? "doubles" : "team");
  const opt = (v: string, l: string, cur: string) => `<option value="${v}" ${v === cur ? "selected" : ""}>${l}</option>`;
  function editForm(e: any) {
    const edited = e.details_edited || e.rules_edited, cat = e.group_name === "Indoor Sports" ? "Indoor" : "Outdoor", type = typeOf(e);
    return `<details class="ev-edit" style="grid-column:1/-1;margin-top:2px"><summary class="muted" style="cursor:pointer;font-size:.86rem">Edit event &amp; rules${edited ? ' <span class="pill" style="font-size:.66rem;padding:2px 8px">Edited</span>' : ""}</summary>
      <form class="ev-settings" data-evedit="${e.id}" novalidate>
        <div class="field wide"><label>Event Name</label><input name="name" maxlength="80" required value="${esc(e.name)}"></div>
        <div class="field wide"><label>Sports Name</label><input name="sport" maxlength="120" value="${esc(e.description || "")}"></div>
        <div class="field"><label>Category</label><select name="category">${opt("Indoor", "Indoor", cat)}${opt("Outdoor", "Outdoor", cat)}</select></div>
        <div class="field"><label>Type</label><select name="kind" data-kindsel>${opt("individual", "Solo (1 player)", type)}${opt("doubles", "Doubles (pair of 2)", type)}${opt("team", "Team", type)}</select></div>
        <div class="field" data-team-only><label>Team Minimum</label><input name="team_min" type="number" min="1" max="50" value="${e.team_min}"></div>
        <div class="field" data-team-only><label>Team Maximum</label><input name="team_max" type="number" min="1" max="50" value="${e.team_max}"></div>
        <div class="field"><label>Event Cap (0 = no limit)</label><input name="capacity" type="number" min="0" value="${e.capacity || 0}"></div>
        <div class="field full"><label>Rules: one per line. Start a line with <b>-</b> for a bullet; end a line with <b>:</b> for a heading.</label>
          <textarea name="rules" rows="10" maxlength="8000" data-rules-text="${e.id}">${esc(e.rules || "")}</textarea></div>
        <div class="field full"><label>Rules preview</label><div class="rules-body ev-rules-preview" data-rules-preview="${e.id}">${rulesHtml(e.rules || "") || '<p class="muted">No rules.</p>'}</div></div>
        <div class="full" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <button class="btn btn-primary btn-sm">Save</button>
          ${edited ? `<button class="btn btn-ghost btn-sm" type="button" data-evreset="${e.id}">Reset to default</button>` : ""}
          ${e.registered ? `<span class="muted" style="font-size:.8rem">${e.registered} already registered: team size changes apply to new registrations and edits.</span>` : ""}
        </div>
      </form></details>`;
  }
  /** Team min / max only for a team. */
  function syncKind(form: HTMLElement) {
    const team = form.querySelector<HTMLSelectElement>('[name="kind"]')!.value === "team";
    form.querySelectorAll<HTMLElement>("[data-team-only]").forEach((el) => { el.hidden = !team; });
  }
  async function loadEventsAdmin(reopen?: string) {
    EVENTS = await api("/api/admin/events");
    if (!alive) return;
    $("#eventsAdmin").innerHTML = EVENTS.map((e) => `
      <div class="ev-admin ev-fixed${e.reg_status === "hidden" ? " is-hidden" : ""}">
        <div><b>${esc(e.name)}</b>
          <div class="muted" style="font-size:.8rem">${e.slug === "cl-meet" ? "CL Meet · CL + ACL of each college" : `${esc(e.description || "")}`}</div>
          <div class="muted" style="font-size:.78rem">${esc(e.group_name || "")} · ${esc(kindLabel(e))}${eventTags(e).map((t) => ` · ${esc(t)}`).join("")} · ${e.registered} registered</div></div>
        <div><select data-regstatus="${e.id}" aria-label="Status of ${esc(e.name)}" style="padding:9px">
          ${STATUS_OPTS.map(([v, l]) => `<option value="${v}" ${e.reg_status === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        ${e.slug === "cl-meet" ? `<details style="grid-column:1/-1;margin-top:6px"><summary class="muted" style="cursor:pointer;font-size:.9rem">Description</summary>
          <textarea data-desc="${e.id}" rows="3" style="width:100%;margin:8px 0">${esc(e.description || "")}</textarea>
          <button class="btn btn-ghost btn-sm" data-descsave="${e.id}">Save description</button></details>` : editForm(e)}
      </div>`).join("");
    document.querySelectorAll<HTMLFormElement>("#eventsAdmin [data-evedit]").forEach(syncKind);
    if (reopen) document.querySelector(`[data-evedit="${reopen}"]`)?.closest("details")?.setAttribute("open", "");
  }
  scope.on($("#eventsAdmin"), "change", async (e: Event) => {
    const k = (e.target as Element).closest<HTMLSelectElement>("[data-kindsel]");
    if (k) { syncKind(k.form!); return; }
    const r = (e.target as Element).closest<HTMLSelectElement>("[data-regstatus]"); if (!r) return;
    try { await api(`/api/admin/events/${r.dataset.regstatus}/reg-status`, { method: "PUT", body: { status: r.value } }); toast("Status updated"); loadEventsAdmin(); loadEvents(); }
    catch (err: any) { toast(err.message, "err"); }
  });
  scope.on($("#eventsAdmin"), "input", (e: Event) => {
    const ta = (e.target as Element).closest<HTMLTextAreaElement>("[data-rules-text]"); if (!ta) return;
    const pv = document.querySelector<HTMLElement>(`[data-rules-preview="${ta.dataset.rulesText}"]`);
    if (pv) pv.innerHTML = rulesHtml(ta.value) || '<p class="muted">No rules.</p>';
  });
  scope.on($("#eventsAdmin"), "submit", async (e: Event) => {
    const form = (e.target as Element).closest<HTMLFormElement>("[data-evedit]"); if (!form) return;
    e.preventDefault();
    const id = form.dataset.evedit!, ev = EVENTS.find((x) => String(x.id) === id);
    const f: Record<string, any> = Object.fromEntries(new FormData(form));
    const body: Record<string, any> = {};
    // send only what changed, so an untouched part keeps following the default
    const details = ["name", "sport", "category", "kind", "team_min", "team_max", "capacity"];
    const now = { name: ev.name, sport: ev.description || "", category: ev.group_name === "Indoor Sports" ? "Indoor" : "Outdoor", kind: typeOf(ev),
      team_min: String(ev.team_min), team_max: String(ev.team_max), capacity: String(ev.capacity || 0) } as Record<string, string>;
    if (details.some((k) => String(f[k] ?? "") !== now[k] && !(k.startsWith("team_") && f.kind !== "team"))) details.forEach((k) => { body[k] = f[k]; });
    if (String(f.rules).replace(/\r/g, "") !== (ev.rules || "")) body.rules = f.rules;
    if (!Object.keys(body).length) { toast("Nothing changed"); return; }
    const btn = form.querySelector<HTMLButtonElement>("button")!; btn.disabled = true;
    try { await api(`/api/admin/events/${id}`, { method: "PUT", body }); toast("Event saved"); await loadEventsAdmin(id); loadEvents(); }
    catch (err: any) { toast(err.message, "err"); btn.disabled = false; }
  });
  scope.on($("#eventsAdmin"), "click", async (e: Event) => {
    const rs = (e.target as Element).closest<HTMLButtonElement>("[data-evreset]"); if (!rs) return;
    if (!confirm("Put back the default name, sport name, category, type, team size, cap and rules from the organisers' sheet? Your edits to this event are lost.")) return;
    rs.disabled = true;
    try { await api(`/api/admin/events/${rs.dataset.evreset}`, { method: "PUT", body: { reset: 1 } }); toast("Default restored"); await loadEventsAdmin(rs.dataset.evreset); loadEvents(); }
    catch (err: any) { toast(err.message, "err"); rs.disabled = false; }
  });
  async function setWindow(open: boolean) {
    await api("/api/admin/registration-window", { body: { open } });
    toast(open ? "All registrations opened" : "All registrations closed");
    loadEventsAdmin(); loadEvents();
  }
  scope.on($("#winOpen"), "click", () => setWindow(true));
  scope.on($("#winClose"), "click", () => { if (confirm("Close registration for ALL events?")) setWindow(false); });

  // ---------- sheet
  $("#appsScript").textContent = APPS_SCRIPT;
  scope.on($("#copyScript"), "click", async () => { await navigator.clipboard.writeText(APPS_SCRIPT); toast("Script copied"); });

  async function loadSheet() {
    const s = await api("/api/admin/stats");
    if (!alive) return;
    $<HTMLInputElement>("#sheetUrl").value = s.sheet_webhook || "";
    $<HTMLInputElement>("#sheetLink").value = s.sheet_link || "";
    $("#sheetOpenBox").innerHTML = s.sheet_link
      ? `<a class="btn btn-primary" href="${esc(s.sheet_link)}" target="_blank" rel="noopener">Open Google Sheet ↗</a>`
      : '<span class="muted" style="font-size:.88rem">Paste the sheet\'s link below to open it from here.</span>';
    $("#sheetStatus").innerHTML = `Registrations tab: ${esc(s.sheet_last_status)}<br>Dashboard / Scoring / College Records / Colleges tabs: ${esc(s.sheet_tabs_status || "Not updated yet")}`;
  }
  scope.on($("#sheetSave"), "click", async () => {
    try { await api("/api/admin/sheet", { body: { url: $<HTMLInputElement>("#sheetUrl").value.trim() } }); toast("Sheet URL saved"); }
    catch (err: any) { toast(err.message, "err"); }
  });
  scope.on($("#sheetSync"), "click", async () => {
    try { const r = await api("/api/admin/sheet/sync", { body: {} }); toast(`Syncing ${r.sent} registrations…`); later(loadSheet, 4000); }
    catch (err: any) { toast(err.message, "err"); }
  });
  scope.on($("#sheetLinkSave"), "click", async () => {
    try { await api("/api/admin/sheet/link", { body: { link: $<HTMLInputElement>("#sheetLink").value.trim() } }); toast("Sheet link saved"); loadSheet(); }
    catch (err: any) { toast(err.message, "err"); }
  });

  // ---------- Music tab
  async function loadMusic() {
    const tracks: any[] = await api("/api/admin/music");
    if (!alive) return;
    $("#musicList").innerHTML = tracks.length ? tracks.map((t) => `
      <div class="ev-admin" style="grid-template-columns:2fr 1fr 1.4fr auto">
        <div><b>${esc(t.name)}</b>${t.active ? ' <span class="pill open">On site</span>' : ""}</div>
        <div><audio controls preload="none" src="${esc(mediaUrl(t.url))}" style="width:100%;max-width:240px"></audio></div>
        <div>${t.active ? '<span class="muted" style="font-size:.85rem">Plays when visitors press Enter</span>' : `<button class="btn btn-ghost btn-sm" data-music-use="${esc(t.name)}">Use on site</button>`}</div>
        <div><button class="btn btn-danger btn-sm" data-music-del="${esc(t.name)}">Delete</button></div>
      </div>`).join("")
      : '<div class="muted">No tracks uploaded yet. Upload one above.</div>';
  }
  scope.on($("#musicUpload"), "click", async () => {
    const input = $<HTMLInputElement>("#musicFile");
    const file = input.files && input.files[0];
    if (!file) return toast("Choose a file first", "err");
    try {
      const j = await apiWrap.admin.uploadMusic(file);
      toast("Uploaded " + j.name); input.value = ""; loadMusic();
    } catch (err: any) { toast(err.message || "Upload failed", "err"); }
  });
  scope.on($("#musicList"), "click", async (e: Event) => {
    const t = e.target as Element;
    const u = t.closest<HTMLElement>("[data-music-use]"), d = t.closest<HTMLElement>("[data-music-del]");
    try {
      if (u) { await api("/api/admin/music/active", { method: "PUT", body: { name: u.dataset.musicUse } }); toast("Now playing on the site"); loadMusic(); }
      if (d && confirm("Delete this track?")) { await api("/api/admin/music/" + encodeURIComponent(d.dataset.musicDel!), { method: "DELETE" }); toast("Deleted"); loadMusic(); }
    } catch (err: any) { toast(err.message, "err"); }
  });

  // ---------- Legacy Gallery tab: the home page collage, same layout; drag or arrows to move, size, replace, delete
  let GAL: { id: string; kind: string; url: string; size: string }[] = [];
  async function loadGallery() {
    GAL = await api("/api/admin/gallery");
    if (alive) paintGallery();
  }
  function paintGallery() {
    const sizes = TILE_SIZES.map(([k, l]) => [k, l] as [string, string]);
    $("#galGrid").innerHTML = GAL.map((it, i) => `
      <figure class="shot ${it.size || ""}" draggable="true" data-gi="${i}">
        ${it.kind === "video"
          ? `<video src="${esc(mediaUrl(it.url))}" muted loop playsinline autoplay preload="metadata"></video>`
          : `<img src="${esc(mediaUrl(it.url))}" loading="lazy" alt="">`}
        <span class="gal-n">${i + 1}${it.kind === "video" ? " · Video" : ""}</span>
        <div class="gal-tools">
          <button type="button" class="btn btn-ghost btn-sm" data-gmove="-1" title="Move back" ${i === 0 ? "disabled" : ""}>&#8592;</button>
          <button type="button" class="btn btn-ghost btn-sm" data-gmove="1" title="Move forward" ${i === GAL.length - 1 ? "disabled" : ""}>&#8594;</button>
          <select data-gsize aria-label="Tile size">${sizes.map(([k, l]) => `<option value="${k}" ${k === (it.size || "") ? "selected" : ""}>${l}</option>`).join("")}</select>
          <button type="button" class="btn btn-ghost btn-sm" data-grep>Replace</button>
          <button type="button" class="btn btn-danger btn-sm" data-gdel>Delete</button>
        </div>
      </figure>`).join("") || '<div class="muted">No photos or videos yet. Add some above.</div>';
  }
  async function saveGallery(msg: string) {
    try { await api("/api/admin/gallery", { method: "PUT", body: { items: GAL.map((x) => ({ id: x.id, size: x.size })) } }); toast(msg); }
    catch (err: any) { toast(err.message, "err"); }
    loadGallery();
  }
  const moveTile = (from: number, to: number) => {
    if (to < 0 || to >= GAL.length || from === to) return false;
    const [it] = GAL.splice(from, 1); GAL.splice(to, 0, it); paintGallery(); return true;
  };
  async function uploadGallery(files: File[], replace = "") {
    const st = $("#galStatus");
    let done = 0;
    for (const f of files) {
      st.textContent = `Uploading ${done + 1} of ${files.length}: ${f.name}…`;
      try { await apiWrap.admin.uploadGallery(f, replace); done++; }
      catch (err: any) { toast(`${f.name}: ${err.message || "Upload failed"}`, "err"); }
    }
    st.textContent = "";
    if (done) toast(replace ? "Replaced" : `${done} added to the gallery`);
    loadGallery();
  }
  scope.on($("#galUpload"), "click", () => {
    const input = $<HTMLInputElement>("#galFile");
    const files = [...(input.files || [])];
    if (!files.length) return toast("Choose photos or videos first", "err");
    input.value = "";
    uploadGallery(files);
  });
  let replaceId = "";
  scope.on($("#galReplace"), "change", () => {
    const input = $<HTMLInputElement>("#galReplace");
    const f = input.files && input.files[0]; input.value = "";
    if (f && replaceId) uploadGallery([f], replaceId);
  });
  const grid = $<HTMLElement>("#galGrid");
  const tileIndex = (t: Element) => Number(t.closest<HTMLElement>("[data-gi]")?.dataset.gi ?? -1);
  scope.on(grid, "click", async (e: Event) => {
    const t = e.target as Element, i = tileIndex(t);
    if (i < 0) return;
    const mv = t.closest<HTMLElement>("[data-gmove]");
    if (mv) { if (moveTile(i, i + Number(mv.dataset.gmove))) saveGallery("Moved"); return; }
    if (t.closest("[data-grep]")) { replaceId = GAL[i].id; $<HTMLInputElement>("#galReplace").click(); return; }
    if (t.closest("[data-gdel]")) {
      if (!confirm("Delete this " + (GAL[i].kind === "video" ? "video" : "photo") + " from the gallery?")) return;
      try { await api("/api/admin/gallery/" + encodeURIComponent(GAL[i].id), { method: "DELETE" }); toast("Deleted"); }
      catch (err: any) { toast(err.message, "err"); }
      loadGallery();
    }
  });
  scope.on(grid, "change", (e: Event) => {
    const sel = (e.target as Element).closest<HTMLSelectElement>("[data-gsize]"); if (!sel) return;
    const i = tileIndex(sel); if (i < 0) return;
    GAL[i].size = sel.value; paintGallery(); saveGallery("Size changed");
  });
  let dragFrom = -1;
  scope.on(grid, "dragstart", (e: DragEvent) => {
    dragFrom = tileIndex(e.target as Element);
    (e.target as HTMLElement).classList.add("dragging");
    e.dataTransfer?.setData("text/plain", String(dragFrom));
  });
  scope.on(grid, "dragend", () => { dragFrom = -1; grid.querySelectorAll(".drop-on,.dragging").forEach((x) => x.classList.remove("drop-on", "dragging")); });
  scope.on(grid, "dragover", (e: DragEvent) => {
    const to = tileIndex(e.target as Element); if (dragFrom < 0 || to < 0) return;
    e.preventDefault();
    grid.querySelectorAll(".drop-on").forEach((x) => x.classList.remove("drop-on"));
    (e.target as Element).closest(".shot")?.classList.add("drop-on");
  });
  scope.on(grid, "drop", (e: DragEvent) => {
    e.preventDefault();
    const to = tileIndex(e.target as Element);
    if (dragFrom >= 0 && to >= 0 && moveTile(dragFrom, to)) saveGallery("Moved");
    dragFrom = -1;
  });

  // ---------- Countdown tab
  async function loadCountdown() {
    const s = await api("/api/admin/countdown");
    if (!alive) return;
    $<HTMLInputElement>("#cdEnabled").checked = s.enabled;
    $<HTMLInputElement>("#cdLabel").value = s.label || "";
    $<HTMLInputElement>("#cdTarget").value = s.target_local || "";
    $("#cdStatus").textContent = s.target_ms
      ? (s.enabled ? "Live on the site. Counting down to " + s.target_local.replace("T", " ") + " IST" : "Saved, but hidden on the site")
      : "No date set yet";
  }
  scope.on($("#cdSave"), "click", async () => {
    try {
      await api("/api/admin/countdown", { method: "PUT", body: {
        enabled: $<HTMLInputElement>("#cdEnabled").checked, label: $<HTMLInputElement>("#cdLabel").value.trim(), target: $<HTMLInputElement>("#cdTarget").value } });
      toast("Countdown saved"); loadCountdown();
    } catch (err: any) { toast(err.message, "err"); }
  });

  // ---------- PRNC (from /prnc): individual members, each with their own code; their entries are kept apart from the colleges
  let PRNC: any[] = [], PR_EDIT = false;
  async function loadPrnc() {
    const d = await api("/api/admin/prnc");
    if (!alive) return;
    PRNC = d.prnc; PR_EDIT = d.can_edit;
    const st = d.stats || {};
    $("#prStats").innerHTML = ([["PRNC members", st.members || 0], ["Colleges", st.colleges || 0], ["PRNC entries", st.entries || 0], ["Players in PRNC entries", st.participants || 0]] as [string, number][])
      .map(([l, v]) => `<div class="card stat"><b>${v}</b><span>${l}</span></div>`).join("");
    $("#prMailState").innerHTML = d.sendgrid ? (st.unsent ? `<b style="color:var(--warn)">${st.unsent} code${st.unsent === 1 ? " has" : "s have"} not been emailed yet.</b>` : "")
      : '<b style="color:var(--bad)">SENDGRID_API_KEY is not set on the server, so codes are not emailed.</b>';
    paintPrnc();
  }
  const prMatches = (r: any, qs: string) => !qs || [r.college, r.city, r.name, r.email, r.phone, r.code].join(" ").toLowerCase().includes(qs);
  function paintPrnc() {
    const qs = $<HTMLInputElement>("#prQ").value.trim().toLowerCase();
    const rows = PRNC.filter((r) => prMatches(r, qs));
    const ed = (r: any, k: string, w = 150) => PR_EDIT
      ? `<input data-pr-edit="${r.id}" data-k="${k}" value="${esc(r[k] || "")}" style="min-width:${w}px;font-size:.85rem;padding:6px 8px">`
      : esc(r[k] || "");
    $("#prRows").innerHTML = rows.map((r) => `<tr>
      <td style="font-size:.86rem;line-height:1.9">${PR_EDIT ? ed(r, "name") : `<b>${esc(r.name)}</b>`}<br>${ed(r, "email", 200)}<br>${ed(r, "phone", 120)}</td>
      <td><span class="ref" style="font-size:.86rem;white-space:nowrap">${esc(r.code)}</span><div class="muted" style="font-size:.72rem;margin-top:6px">${esc(r.code_mail || "not emailed yet")}</div></td>
      <td>${PR_EDIT ? ed(r, "college", 180) : `<b>${esc(r.college)}</b>`}<div class="muted" style="font-size:.8rem">${PR_EDIT ? "" : esc(r.city || "")}</div>${PR_EDIT ? ed(r, "city", 120) : ""}
        ${r.added_by ? `<div class="muted" style="font-size:.74rem">Team player of ${esc(r.added_by)}</div>` : ""}</td>
      <td>${r.events}</td><td><b>${r.registrations}</b><div class="muted" style="font-size:.75rem">${r.entries_led} as captain / participant</div></td><td>${r.drafts}</td>
      <td style="font-size:.8rem;white-space:nowrap">${esc(String(r.created_at || "").replace("T", " ").slice(0, 16))}</td>
      <td>${PR_EDIT ? `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-pr-active="${r.id}" ${r.active ? "checked" : ""} style="width:auto"> On</label>` : (r.active ? "On" : "Off")}</td>
      <td style="white-space:nowrap"><button class="btn btn-ghost btn-sm" data-pr-code="${r.id}">Email code</button>
        <a class="btn btn-ghost btn-sm" href="#" data-pr-regs="${esc(r.code)}">Entries</a></td></tr>`).join("")
      || `<tr><td colspan="9" class="muted" style="padding:24px">${PRNC.length ? "Nothing matches your search." : "No PRNC registered yet."}</td></tr>`;
  }
  scope.on($("#prQ"), "input", paintPrnc);
  scope.on($("#prRows"), "change", async (e: Event) => {
    const t = e.target as HTMLInputElement;
    try {
      if (t.dataset.prEdit) {
        await api(`/api/admin/prnc/${t.dataset.prEdit}`, { method: "PUT", body: { [t.dataset.k!]: t.value } });
        toast("PRNC saved"); loadPrnc();
      } else if (t.dataset.prActive) {
        await api(`/api/admin/prnc/${t.dataset.prActive}`, { method: "PUT", body: { active: t.checked } });
        toast(t.checked ? "PRNC access on" : "PRNC access off"); loadPrnc();
      }
    } catch (err: any) { toast(err.message, "err"); loadPrnc(); }
  });
  scope.on($("#prRows"), "click", async (e: Event) => {
    const t = e.target as Element;
    const code = t.closest<HTMLElement>("[data-pr-code]"), regs = t.closest<HTMLElement>("[data-pr-regs]");
    if (code) {
      try { const r = await api(`/api/admin/prnc/${code.dataset.prCode}/send-code`, { body: {} }); toast(r.message); later(loadPrnc, 1500); }
      catch (err: any) { toast(err.message, "err"); }
    }
    if (regs) {
      e.preventDefault();
      const tabBtn = document.querySelector<HTMLElement>('#tabs [data-tab="regs"]');
      if (!tabBtn || tabBtn.hidden) { toast("You don't have the Registrations tab", "err"); return; }
      $<HTMLSelectElement>("#rCollege").value = "";
      $<HTMLSelectElement>("#rSource").value = "prnc";
      $<HTMLInputElement>("#rq").value = regs.dataset.prRegs!;
      tabBtn.click();
    }
  });
  scope.on($("#prSendUnsent"), "click", async () => {
    if (!confirm("Email the PRNC Code to every active member whose code has not been emailed yet?")) return;
    try { const r = await api("/api/admin/prnc/send-unsent", { body: {} }); toast(r.message); later(loadPrnc, 2500); }
    catch (err: any) { toast(err.message, "err"); }
  });
  const csvCell = (v: unknown) => { let t = String(v ?? ""); if (/^[=+\-@\t]/.test(t)) t = "'" + t; return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  scope.on($("#prExport"), "click", () => {
    const cols: [string, string][] = [["name", "Name"], ["email", "Email"], ["phone", "Phone"], ["code", "PRNC Code"], ["college", "College"], ["city", "City"],
      ["added_by", "Team player of"], ["events", "Events"], ["registrations", "Entries"], ["entries_led", "As captain / participant"], ["drafts", "In review"],
      ["code_mail", "Code email"], ["created_at", "Registered"]];
    const qs = $<HTMLInputElement>("#prQ").value.trim().toLowerCase();
    const csv = [cols.map(([, h]) => h).join(","), ...PRNC.filter((r) => prMatches(r, qs)).map((r) => cols.map(([k]) => csvCell(r[k])).join(","))].join("\r\n");
    download("alpha-prnc-members.csv", "\ufeff" + csv, "text/csv");
  });
  scope.on($("#prExportEntries"), "click", async () => {
    try {
      const regs: any[] = await api("/api/admin/registrations?source=prnc");
      const rows: Cell[][] = [];
      for (const r of regs) for (const p of regPeople(r)) rows.push([r.ref, r.event, r.team_name || "", p.name, p.role, p.phone || "", p.email || "",
        r.college, r.prnc_code || "", r.clacl || "", r.checked_in_at ? "Yes" : "No", r.created_at || ""]);
      if (!rows.length) { toast("Nothing to download yet", "err"); return; }
      exportTable("csv", "alpha-prnc-entries", ["Ref", "Event", "Team", "Participant", "Role", "Phone", "Email", "College", "PRNC Code (captain)", "CL / ACL flag", "Checked in", "Registered at"], rows);
    } catch (err: any) { toast(err.message, "err"); }
  });

  // ---------- sponsorship enquiries (from /sponsors)
  let SPONSORS: any[] = [];
  const spDate = (iso: string) => esc(String(iso || "").replace("T", " ").slice(0, 16));
  async function loadSponsors() {
    const type = $<HTMLSelectElement>("#spType").value, status = $<HTMLSelectElement>("#spStatus").value;
    const qs = $<HTMLInputElement>("#spQ").value.trim();
    const d = await api(`/api/admin/sponsors?type=${type}&status=${status}&q=${encodeURIComponent(qs)}`);
    if (!alive) return;
    SPONSORS = d.enquiries;
    const n = (k: string) => d.counts?.[k] || 0;
    $("#spStats").innerHTML = ([["All enquiries", n("new") + n("contacted") + n("closed")], ["New", n("new")], ["Contacted", n("contacted")], ["Closed", n("closed")]] as [string, number][])
      .map(([l, v]) => `<div class="card stat"><b>${v}</b><span>${l}</span></div>`).join("");
    const opts = (cur: string) => Object.entries(d.statuses as Record<string, string>)
      .map(([k, l]) => `<option value="${k}" ${k === cur ? "selected" : ""}>${esc(l)}</option>`).join("");
    $("#spRows").innerHTML = SPONSORS.map((r) => `<tr>
      <td style="white-space:nowrap;font-size:.82rem">${spDate(r.created_at)}</td>
      <td><b>${esc(r.name)}</b><div style="font-size:.8rem;line-height:1.6"><a href="mailto:${esc(r.email)}" style="color:var(--cyan)">${esc(r.email)}</a><br><a href="tel:${esc(r.phone)}">${esc(r.phone)}</a></div></td>
      <td>${esc(r.company)}</td>
      <td><span class="pill ${r.sponsor_type === "monetary" ? "open" : ""}">${esc(r.type_label)}</span></td>
      <td style="font-size:.86rem;white-space:pre-wrap;max-width:360px">${esc(r.message)}${r.notify_status ? `<div class="muted" style="font-size:.72rem;margin-top:6px">Email · ${esc(r.notify_status)}</div>` : ""}</td>
      <td><select data-sp-status="${r.id}" style="min-width:130px">${opts(r.status)}</select></td>
      <td><textarea data-sp-note="${r.id}" rows="2" maxlength="2000" placeholder="Add a note…" style="min-width:190px;font-size:.85rem">${esc(r.note || "")}</textarea></td>
      <td><button class="btn btn-danger btn-sm" data-sp-del="${r.id}" data-name="${esc(r.company)}">Delete</button></td></tr>`).join("")
      || `<tr><td colspan="8" class="muted" style="padding:24px">No enquiries yet.</td></tr>`;
    loadSponsorSettings();
  }
  async function loadSponsorSettings() {
    try {
      const s = await api("/api/admin/sponsor-settings");
      if (!alive) return;
      const inp = $<HTMLInputElement>("#spNotify"), btn = $<HTMLButtonElement>("#spNotifySave");
      if (document.activeElement !== inp) inp.value = s.notify_email || "";
      inp.disabled = btn.disabled = !s.can_edit;
      $("#spMailState").innerHTML = (s.sendgrid ? "" : '<b style="color:var(--bad)">SENDGRID_API_KEY is not set on the server, so no email is sent.</b> ')
        + (s.can_edit ? "" : "Only the Super Admin can change it.");
    } catch { /* the list still works */ }
  }
  ["spType", "spStatus"].forEach((id) => scope.on($("#" + id), "change", loadSponsors));
  let spT: ReturnType<typeof setTimeout> | undefined;
  scope.on($("#spQ"), "input", () => { clearTimeout(spT); spT = later(loadSponsors, 250); });
  scope.on($("#spRows"), "change", async (e: Event) => {
    const t = e.target as HTMLElement;
    try {
      if (t.dataset.spStatus) {
        await api(`/api/admin/sponsors/${t.dataset.spStatus}`, { method: "PUT", body: { status: (t as HTMLSelectElement).value } });
        toast("Status saved"); loadSponsors();
      } else if (t.dataset.spNote) {
        await api(`/api/admin/sponsors/${t.dataset.spNote}`, { method: "PUT", body: { note: (t as HTMLTextAreaElement).value } });
        toast("Note saved");
      }
    } catch (err: any) { toast(err.message, "err"); }
  });
  scope.on($("#spRows"), "click", async (e: Event) => {
    const del = (e.target as Element).closest<HTMLElement>("[data-sp-del]");
    if (!del || !confirm(`Delete the enquiry from ${del.dataset.name}? This cannot be undone.`)) return;
    try { await api(`/api/admin/sponsors/${del.dataset.spDel}`, { method: "DELETE" }); toast("Enquiry deleted"); loadSponsors(); }
    catch (err: any) { toast(err.message, "err"); }
  });
  scope.on($("#spNotifySave"), "click", async () => {
    try {
      const r = await api("/api/admin/sponsor-settings", { method: "PUT", body: { notify_email: $<HTMLInputElement>("#spNotify").value } });
      $<HTMLInputElement>("#spNotify").value = r.notify_email; toast("Notification email saved");
    } catch (err: any) { toast(err.message, "err"); }
  });
  scope.on($("#spExport"), "click", () => {
    const cols: [string, string][] = [["created_at", "Received"], ["name", "Full name"], ["email", "Email"], ["phone", "Phone"], ["company", "Company"],
      ["type_label", "Type of sponsorship"], ["message", "Message"], ["status_label", "Status"], ["note", "Team note"]];
    const cell = (v: unknown) => { let t = String(v ?? ""); if (/^[=+\-@\t]/.test(t)) t = "'" + t; return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const csv = [cols.map(([, h]) => h).join(","), ...SPONSORS.map((r) => cols.map(([k]) => cell(r[k])).join(","))].join("\r\n");
    download("alpha-sponsor-enquiries.csv", "\ufeff" + csv, "text/csv");
  });

  boot();

  // ---------- Manual registration on a college's behalf
  async function loadManualOptions() {
    if (!document.querySelector("#mrCollege")) return;
    const cs: any[] = await api("/api/admin/colleges");
    if (!alive) return;
    $("#mrCollege").innerHTML = cs.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
    const evs: any[] = await api("/api/events");
    if (!alive) return;
    $("#mrEvent").innerHTML = evs.filter((e) => e.kind === "individual" && e.slug !== "cl-meet")
      .map((e) => `<option value="${esc(e.slug)}">${esc(e.name)}</option>`).join("");
  }
  scope.on($("#manualRegForm"), "submit", async (e: Event) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const f: Record<string, any> = Object.fromEntries(new FormData(form));
    const cid = f.cid; delete f.cid;
    const body = { event: f.event, participant: { name: f.name, email: f.email, phone: f.phone, dept_year: f.dept_year || "", college: "" } };
    try {
      const r = await api(`/api/admin/colleges/${cid}/register`, { body });
      $("#mrMsg").innerHTML = `<div class="okbox">${esc(r.message)} Ref: <b>${esc(r.ref)}</b></div>`;
      form.reset(); toast("Registered");
    } catch (err: any) { $("#mrMsg").innerHTML = `<div class="errbox">${esc(err.message)}</div>`; }
  });

  // ---------- Page text (Super Admin)
  async function loadContentAdmin() {
    const d = await api("/api/admin/content");
    if (!alive) return;
    $("#contentSections").innerHTML = d.sections.map((sec: any) => `
      <div class="section-title" style="font-size:1.1rem;margin:18px 0 8px">${esc(sec.label)}</div>
      ${sec.items.map((i: any) => `<div class="ev-admin" style="grid-template-columns:1fr auto auto">
          <textarea data-body="${i.id}" rows="2" style="width:100%">${esc(i.body)}</textarea>
          <button class="btn btn-ghost btn-sm" data-save-p="${i.id}">Save</button>
          <button class="btn btn-danger btn-sm" data-del-p="${i.id}">Delete</button></div>`).join("") || '<div class="muted" style="font-size:.85rem">No paragraphs yet.</div>'}
      <div class="ev-admin" style="grid-template-columns:1fr auto">
          <textarea data-new="${sec.key}" rows="2" placeholder="Write a new paragraph for this heading" style="width:100%"></textarea>
          <button class="btn btn-primary btn-sm" data-add-p="${sec.key}">Add</button></div>`).join("");
  }
  scope.on($("#contentSections"), "click", async (e: Event) => {
    const t = e.target as Element;
    const save = t.closest<HTMLElement>("[data-save-p]"), del = t.closest<HTMLElement>("[data-del-p]"), add = t.closest<HTMLElement>("[data-add-p]");
    try {
      if (save) { await api(`/api/admin/content/${save.dataset.saveP}`, { method: "PUT", body: { body: document.querySelector<HTMLTextAreaElement>(`[data-body="${save.dataset.saveP}"]`)!.value } }); toast("Saved"); }
      if (del && confirm("Delete this paragraph?")) { await api(`/api/admin/content/${del.dataset.delP}`, { method: "DELETE" }); toast("Deleted"); }
      if (add) { const v = document.querySelector<HTMLTextAreaElement>(`[data-new="${add.dataset.addP}"]`)!.value; await api("/api/admin/content", { body: { section: add.dataset.addP, body: v } }); toast("Added"); }
      loadContentAdmin();
    } catch (err: any) { toast(err.message, "err"); }
  });

  // ---------- Admin Department password (Super Admin)
  scope.on($("#deptPwForm"), "submit", async (e: Event) => {
    e.preventDefault();
    try { const r = await api("/api/admin/access/dept-password", { body: { password: $<HTMLInputElement>("#deptPw").value } }); toast(r.note); $<HTMLInputElement>("#deptPw").value = ""; }
    catch (err: any) { toast(err.message, "err"); }
  });

  // ---------- Sports: description editing per event
  scope.on($("#eventsAdmin"), "click", async (e: Event) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-descsave]");
    if (!b) return;
    try {
      await api(`/api/admin/events/${b.dataset.descsave}`, { method: "PUT", body: { description: document.querySelector<HTMLTextAreaElement>(`[data-desc="${b.dataset.descsave}"]`)!.value } });
      toast("Description saved"); loadEventsAdmin();
    } catch (err: any) { toast(err.message, "err"); }
  });

  // ---------- College records: every college, every event, every participant
  // ---------- ID verification: one status per document; the whole check is Verified only when both are
  let VF: any[] = [];
  const vfState = (r: any) => (r.check ? r.check.status : "missing");
  const aiPassed = (ck: any) => ck?.status === "pending" && ck.uni?.status === "verified" && ck.gov?.status === "pending" && ck.detail?.gov?.ai_passed;
  const hasError = (ck: any) => ck && (ck.gov?.status === "error" || ck.uni?.status === "error");
  const DOC_TXT: Record<string, string> = { verified: "Verified", pending: "Pending", rejected: "Rejected", error: "Verification Error", not_uploaded: "Not Uploaded" };
  const DOC_CLS: Record<string, string> = { verified: "approved", pending: "pending", rejected: "rejected", error: "rejected", not_uploaded: "missing" };
  function vfLabel(r: any) {
    const st = vfState(r);
    return st === "approved" ? (r.check.reviewed ? "Verified (admin)" : "Verified") : st === "rejected" ? (r.check.reviewed ? "Rejected (admin)" : "Rejected")
      : st === "pending" ? (aiPassed(r.check) ? "Pending · AI passed" : hasError(r.check) ? "Verification Error" : "Pending") : "Not uploaded";
  }
  function vfFiltered() {
    const q = ($<HTMLInputElement>("#vfQ")?.value || "").trim().toLowerCase(), st = $<HTMLSelectElement>("#vfStatus")?.value || "", role = $<HTMLSelectElement>("#vfRole")?.value || "";
    const okSt = (r: any) => !st || (st === "unused" ? r.unused : !r.unused && (st === "aipassed" ? aiPassed(r.check) : st === "error" ? hasError(r.check) : vfState(r) === st));
    return VF.filter((r) => okSt(r) && (!role || r.role === role)
      && (!q || [r.name, r.college, r.event, r.ref, r.team, r.prnc_code, r.email, r.phone].join(" ").toLowerCase().includes(q)));
  }
  async function loadVerify() {
    loadAi();
    const d = await api("/api/admin/verification");
    if (!alive) return;
    VF = d.rows;
    const people = VF.filter((r) => !r.unused), n = (st: string) => people.filter((r) => vfState(r) === st).length;
    $("#vfStats").innerHTML = ([["Verified", n("approved")], ["Rejected", n("rejected")], ["Pending", n("pending")], ["Not uploaded", n("missing")]] as [string, number][])
      .map(([l, v]) => `<div class="card stat"><b>${v}</b><span>${l}</span></div>`).join("");
    const old = $<HTMLButtonElement>("#vfRecheck");
    old.textContent = `Re-check old uploads (${d.old_checks || 0})`; old.disabled = !d.old_checks;
    paintVerify();
  }
  const docChip = (label: string, d: any) => d ? `<div class="vf-docline"><span class="muted">${label}</span> <span class="pill vf-${DOC_CLS[d.status] || "missing"}">${esc(DOC_TXT[d.status] || d.status)}</span></div>` : "";
  function paintVerify() {
    const pill = (r: any) => { const st = vfState(r);
      return `<span class="pill vf-${st}">${st === "approved" ? "✓ " : st === "rejected" ? "✕ " : ""}${esc(vfLabel(r))}</span>`; };
    const read = (d: any, label: string) => d && (d.name || d.id_number) ? `<div style="font-size:.8rem"><span class="muted">${label}:</span> <b>${esc(d.name || "—")}</b>${d.id_number ? ` · ${esc(d.id_number)}` : ""}</div>` : "";
    $("#vfRows").innerHTML = vfFiltered().map((r) => { const ck = r.check;
      return `<tr>
      <td><b>${esc(r.name || "—")}</b>${r.phone ? `<div class="muted" style="font-size:.78rem">${esc(r.phone)}</div>` : ""}${ck?.dob ? `<div class="muted" style="font-size:.74rem">DOB ${esc(ck.dob)}</div>` : ""}</td>
      <td>${esc(r.role)}${r.unused ? '<div class="muted" style="font-size:.74rem">not registered yet</div>' : ""}${r.source === "prnc" ? '<div><span class="pill">PRNC</span></div>' : ""}</td>
      <td>${esc(r.college || "—")}</td>
      <td>${r.prnc_code ? `<span class="ref" style="font-size:.78rem">${esc(r.prnc_code)}</span>` : '<span class="muted">—</span>'}</td>
      <td>${r.event ? `${esc(r.event)}${r.team ? `<div class="muted" style="font-size:.78rem">${esc(r.team)}</div>` : ""}<div><span class="ref" style="font-size:.72rem">${esc(r.ref)}</span></div>` : '<span class="muted">—</span>'}</td>
      <td>${pill(r)}${ck ? docChip("Govt", ck.gov) + docChip("Univ", ck.uni) : ""}${ck?.reviewed_by ? `<div class="muted" style="font-size:.72rem">by ${esc(ck.reviewed_by)}</div>` : ""}${ck?.cost_usd ? `<div class="muted" style="font-size:.72rem">AI cost ${money(ck.cost_usd, ck.cost_inr)}</div>` : ""}</td>
      <td>${ck ? read(ck.gov, "Govt") + read(ck.uni, "Univ") || '<span class="muted">—</span>' : '<span class="muted">—</span>'}</td>
      <td style="font-size:.8rem;max-width:280px">${ck ? (ck.reasons || []).map((x: string) => esc(x)).join("<br>") || '<span class="muted">—</span>' : '<span class="muted">No IDs uploaded</span>'}
        ${(ck?.detail?.gov?.review || []).concat(ck?.detail?.uni?.review || []).map((x: string) => `<div style="color:var(--warn)">⚑ ${esc(x)}</div>`).join("")}</td>
      <td style="white-space:nowrap">${ck ? `<button class="btn btn-primary btn-sm" data-vview="${esc(ck.token)}">Review</button>` : ""}
        ${["CL", "ACL", "PRNC"].includes(r.role) || r.unused ? `<button class="btn btn-danger btn-sm super-only" data-vdel="${VF.indexOf(r)}">Delete</button>` : ""}</td></tr>`; }).join("")
      || `<tr><td colspan="9" class="muted" style="padding:24px">Nobody here.</td></tr>`;
  }
  ["vfStatus", "vfRole"].forEach((id) => scope.on($("#" + id), "change", paintVerify));
  scope.on($("#vfQ"), "input", paintVerify);
  scope.on($("#vfRows"), "click", async (e: Event) => {
    const v = (e.target as Element).closest<HTMLElement>("[data-vview]");
    if (v) showIds(VF.find((r) => r.check?.token === v.dataset.vview));
    const del = (e.target as Element).closest<HTMLElement>("[data-vdel]");
    if (del) {
      const r = VF[Number(del.dataset.vdel)]; if (!r) return;
      const what = r.unused ? `this upload of ${r.name}` : `${r.role} ${r.name}${r.college ? ` (${r.college})` : ""}`;
      if (!confirm(`Delete ${what} and all their ID documents? This cannot be undone.`)) return;
      try {
        const out = await api("/api/admin/verification/delete", { body: { role: r.role, college_id: r.college_id, prnc_id: r.prnc_id, token: r.check?.token || "", unused: Boolean(r.unused) } });
        toast(out.message); loadVerify();
      } catch (err: any) { toast(err.message, "err"); }
    }
  });
  scope.on($("#vfRecheck"), "click", async () => {
    if (!confirm("Check every upload made under the old rules again with the AI? This uses AI credits (about one check each).")) return;
    try { const r = await api("/api/admin/idcheck/recheck-old", { body: {} }); toast(r.message); }
    catch (err: any) { toast(err.message, "err"); }
  });
  /** AI panel: OpenAI on or off (key in AI_API_KEY, .env), and what the ID checks have cost so far in US$ and ₹. */
  const money = (usd: number, inr: number) => `$${usd < 1 ? usd.toFixed(4) : usd.toFixed(2)} · ₹${inr < 10 ? inr.toFixed(2) : Math.round(inr).toLocaleString("en-IN")}`;
  function paintAi(a: any, msg = "", ok?: boolean) {
    $("#aiState").innerHTML = a.on
      ? `<span class="pill vf-approved">On</span> ${esc(a.model)} · key ${esc(a.masked)} (from the server .env)`
      : '<span class="pill vf-pending">Off</span> AI_API_KEY is not set in the server .env: IDs are saved as Pending for a manual check.';
    const u = a.usage || {};
    const tile = (v: string, l: string) => `<div><b>${v}</b><span>${l}</span></div>`;
    $("#aiCost").innerHTML = [
      tile(String(u.uploads || 0), "ID uploads"),
      tile(String(u.checked || 0), "Checked by AI"),
      tile(money(u.usd || 0, u.inr || 0), "AI cost so far"),
      tile(money(u.per_check_usd || 0, (u.per_check_usd || 0) * (u.rate || 88)), "Per check (average)"),
    ].join("");
    const note = `Estimate from OpenAI's prices, $1 = ₹${u.rate || 88}. Tokens: ${(u.tokens_in || 0).toLocaleString("en-IN")} in, ${(u.tokens_out || 0).toLocaleString("en-IN")} out${u.errors ? ` · ${u.errors} failed AI calls (left Pending)` : ""}. The exact bill is on platform.openai.com → Usage.`;
    const last = a.last ? `Last AI call: ${esc(a.last)}` : "";
    $("#aiMsg").innerHTML = (msg ? `<span style="color:${ok ? "#34d399" : "#f87171"}">${esc(msg)}</span><br>` : "") + [last, esc(note)].filter(Boolean).join("<br>");
  }
  async function loadAi() {
    try { const a = await api("/api/admin/ai"); if (alive) paintAi(a); } catch { /* tab not allowed */ }
  }
  scope.on($("#aiTest"), "click", async () => {
    const b = $<HTMLButtonElement>("#aiTest"); b.disabled = true; b.textContent = "Testing…";
    try { const a = await api("/api/admin/ai/test", { method: "POST", body: {} }); paintAi(a, a.message, a.ok); }
    catch (err: any) { toast(err.message, "err"); }
    finally { b.disabled = false; b.textContent = "Test key"; }
  });
  /** Review a check: both documents side by side, what was read and matched, actions per document, earlier attempts and the log. */
  async function showIds(r: any) {
    if (!r?.check) return;
    let ck = r.check;
    const m = document.createElement("div");
    m.className = "vf-modal";
    document.body.appendChild(m);
    const yes = (v: any) => (v === true ? '<span style="color:var(--ok)">✓</span>' : v === false ? '<span style="color:var(--bad)">✕</span>' : '<span class="muted">—</span>');
    const doc = (w: "gov" | "uni", label: string) => {
      const f = ck.files?.[w] || {}, url = esc(f.url || ""), d = ck[w] || {}, det = ck.detail?.[w] || {};
      const media = !f.url ? '<p class="muted">File not available.</p>' : f.pdf ? `<iframe src="${url}" title="${label}"></iframe>`
        : `<a href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="${label}"></a>`;
      const fields = Object.entries(det.fields || {}).filter(([, v]) => v).map(([k, v]) => `<div><span class="muted">${esc(k.replace(/_/g, " "))}:</span> ${esc(String(v))}</div>`).join("");
      const matches = Object.entries(det.matches || {}).map(([k, v]) => `<span class="vf-match">${yes(v)} ${esc(k.replace(/_/g, " "))}</span>`).join("");
      return `<figure class="vf-doc"><figcaption>${label} <span class="pill vf-${DOC_CLS[d.status] || "missing"}">${esc(DOC_TXT[d.status] || "")}</span>
          ${det.ai_passed && d.status === "pending" ? '<span class="pill vf-approved">AI passed</span>' : ""}</figcaption>${media}
        <div class="vf-fields">${fields || '<span class="muted">Nothing read.</span>'}</div>
        ${matches ? `<div class="vf-matches">${matches}</div>` : ""}
        ${(d.reasons || []).length ? `<ul class="vf-reasons">${d.reasons.map((x: string) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${(det.review || []).map((x: string) => `<div style="color:var(--warn);font-size:.82rem">⚑ ${esc(x)}</div>`).join("")}
        <div class="vf-acts">${d.status !== "verified" ? `<button class="btn btn-primary btn-sm" data-act="approve" data-doc="${w}">Approve ${label}</button>` : ""}
          ${d.status !== "rejected" ? `<button class="btn btn-danger btn-sm" data-act="reject" data-doc="${w}">Reject ${label}</button>` : ""}</div></figure>`;
    };
    const paint = () => {
      const hist = (ck.attempts || []).map((a: any) => `<li>${esc(String(a.created_at || "").replace("T", " ").slice(0, 16))} · ${esc(a.status)} (Govt ${esc(DOC_TXT[a.gov] || a.gov)}, Univ ${esc(DOC_TXT[a.uni] || a.uni)})
        ${(a.reasons || []).length ? `<div class="muted">${a.reasons.map((x: string) => esc(x)).join(" · ")}</div>` : ""}</li>`).join("");
      const log = (ck.log || []).map((l: any) => `<li>${esc(String(l.at || "").replace("T", " ").slice(0, 16))} · <b>${esc(l.action)}</b> by ${esc(l.by_who)}
        ${l.from_status ? ` · ${esc(l.from_status)} →` : ""} ${esc(l.to_status || "")}${l.note ? `<div class="muted">${esc(l.note)}</div>` : ""}</li>`).join("");
      m.innerHTML = `<div class="card panel vf-box" role="dialog" aria-modal="true" aria-label="Review IDs">
        <button type="button" class="vf-x" data-close aria-label="Close">✕</button>
        <div class="eyebrow">${esc(r.role)} · ${esc(r.college || "")}${ck.dob ? ` · DOB entered ${esc(ck.dob)}` : ""}</div>
        <h2 style="font-size:2rem;margin:6px 0 0;color:#fff">${esc(ck.name || r.name)} <span class="pill vf-${ck.status}">${esc(vfLabel({ check: ck }))}</span></h2>
        <div class="vf-docs">${doc("gov", "Government ID")}${doc("uni", "University ID")}</div>
        <div class="vf-acts" style="margin-top:12px">
          ${ck.gov?.status !== "verified" || ck.uni?.status !== "verified" ? '<button class="btn btn-primary btn-sm" data-act="approve" data-doc="both">Approve both</button>' : ""}
          <button class="btn btn-ghost btn-sm" data-act="rerun">Re-run automatic check</button></div>
        ${hist ? `<div class="section-title">Earlier attempts</div><ol class="vf-log">${hist}</ol>` : ""}
        ${log ? `<div class="section-title">Audit log</div><ol class="vf-log">${log}</ol>` : ""}</div>`;
    };
    const fresh = async () => { try { ck = (await api(`/api/admin/idcheck/${encodeURIComponent(ck.token)}`)).check; } catch { /* keep */ } if (m.isConnected) paint(); };
    paint(); fresh();
    m.addEventListener("click", async (e) => {
      const x = e.target as HTMLElement;
      if (x === m || x.closest("[data-close]")) { m.remove(); loadVerify(); return; }
      const b = x.closest<HTMLElement>("[data-act]"); if (!b) return;
      const act = b.dataset.act!, docSel = b.dataset.doc || "both";
      try {
        if (act === "rerun") {
          b.textContent = "Running…"; (b as HTMLButtonElement).disabled = true;
          ck = (await api(`/api/admin/idcheck/${encodeURIComponent(ck.token)}/rerun`, { body: {} })).check; toast("Checked again");
        } else {
          const st = docSel === "both" ? null : ck[docSel]?.status;
          const override = act === "approve" && (docSel === "both" ? ck.gov?.status === "rejected" || ck.uni?.status === "rejected" : st === "rejected");
          const note = prompt(act === "reject" ? "Reason for rejecting (the participant sees it):"
            : override ? "This overrides a rejection by the automatic check. Reason (required, logged):" : "Note (optional, logged):", "");
          if (note === null) return;
          ck = (await api(`/api/admin/idcheck/${encodeURIComponent(ck.token)}`, { method: "PUT", body: { action: act, doc: docSel, note } })).check;
          toast(act === "approve" ? "Approved" : "Rejected");
        }
        paint();
      } catch (err: any) { toast(err.message, "err"); paint(); }
    });
  }

  async function loadRecords() {
    const cols: any[] = await api("/api/admin/college-records");
    if (!alive) return;
    RECORDS = cols;
    const totalParticipants = cols.reduce((n, c) => n + c.participants_total, 0);
    const totalTeams = cols.reduce((n, c) => n + c.teams_count, 0);
    $("#recordsTotals").innerHTML = ([["Colleges", cols.length], ["Registrations (teams and players)", totalTeams], ["Participants in total", totalParticipants]] as [string, number][])
      .map(([l, v]) => `<div class="card stat"><b>${v}</b><span>${l}</span></div>`).join("");
    $("#recordsBox").innerHTML = cols.filter((c) => c.teams_count > 0).map((c) => `
      <details class="card" style="padding:16px;margin-bottom:12px">
        <summary style="cursor:pointer;font-family:var(--display);font-size:1.5rem;color:#fff;letter-spacing:.03em">${esc(c.name)}
          <span class="muted" style="font-family:var(--body);font-size:.85rem;letter-spacing:0;margin-left:10px">${c.events_count} events · ${c.teams_count} registrations · <b style="color:#38e1ff">${c.participants_total} participants</b></span></summary>
        <div class="kv" style="grid-template-columns:1fr 1fr;margin:14px 0">
          <div><small>CL</small><b>${esc(c.cl.name || "—")}</b><br><span class="muted" style="font-size:.85rem">${esc(c.cl.email || "")} ${esc(c.cl.phone || "")}</span></div>
          <div><small>ACL</small><b>${esc(c.acl.name || "—")}</b><br><span class="muted" style="font-size:.85rem">${esc(c.acl.email || "")} ${esc(c.acl.phone || "")}</span></div>
        </div>
        ${c.events.map((ev: any) => `
          <div style="margin-top:16px">
            <div class="section-title" style="font-size:1.15rem;margin:0 0 8px">${esc(ev.event)} <span class="muted" style="font-family:var(--body);font-size:.8rem">${esc(ev.group || "")} · ${ev.teams} team${ev.teams === 1 ? "" : "s"} · ${ev.participants} participant${ev.participants === 1 ? "" : "s"}</span></div>
            <div class="tbl-wrap"><table class="data" style="min-width:640px"><thead><tr><th>Ref</th><th>Team / entry</th><th>Participant</th><th>Phone</th><th>Count</th><th>Check-in</th></tr></thead><tbody>
            ${ev.entries.map((en: any) => { const n = en.people.length || 1, rs = n > 1 ? ` rowspan="${n}"` : "";
              return (en.people.length ? en.people : [{ name: en.captain, role: "", phone: "" }]).map((p: any, i: number) => `<tr class="${i ? "mrow" : "mrow-first"}">
              ${i ? "" : `<td${rs}><span class="ref" style="font-size:.78rem">${esc(en.ref)}</span></td><td${rs}><b>${esc(en.team_name || en.captain)}</b></td>`}
              <td>${esc(p.name)} <span class="muted">(${esc(p.role || "")})</span></td>
              <td style="white-space:nowrap">${esc(p.phone || "—")}</td>
              ${i ? "" : `<td${rs}><b>${en.count}</b></td>
              <td${rs}>${en.checked_in ? '<span class="pill open">In</span>' : '<span class="pill">—</span>'}</td>`}</tr>`).join(""); }).join("")}
            </tbody></table></div>
          </div>`).join("")}
      </details>`).join("") || '<div class="card panel muted">No college has registered yet.</div>';
  }
}
