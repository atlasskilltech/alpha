/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * PRNC portal (/prnc): every student registers as an individual PRNC (their own PRNC Code is shown only after
 * registering), logs in with email + code, enters events themselves (alone, or as captain of a team whose players each
 * get their own PRNC Code), reviews, final submits, and sees or changes their entries until registration closes.
 * Server side: the PRNC section of src/server/routes.ts.
 */
import { api, cardRulesButton, cardTagsHtml, esc, kindLabel, Scope, showCardRules, statusPill, toast } from "./common";
import { eventCards } from "@/lib/eventFamilies";
import { asksGender, effectiveGender } from "@/lib/eventRules";
import { idBox, idsReady, idToken, initIdChecks } from "./idcheck";

export function initPrnc(scope: Scope) {
  let ME: any = null, EVENTS: any[] = [], DRAFTS: any[] = [], REGS: any[] = [];
  let GRP = "", alive = true;
  scope.add(() => { alive = false; closeModal(); });

  const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
  const $in = (s: string) => $<HTMLInputElement>(s);
  const views = ["prLogin", "prCodeView", "prApp"];
  const show = (v: string) => views.forEach((id) => $("#" + id).classList.toggle("hidden", id !== v));
  const box = (sel: string, msg: string, bad = true) => { $(sel).innerHTML = msg ? `<div class="${bad ? "errbox" : "okbox"}">${esc(msg)}</div>` : ""; };
  const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

  async function boot() {
    try { ME = await api("/api/prnc/me"); if (alive) enterApp(); }
    catch { if (alive) show("prLogin"); }
  }

  // ---------- register / log in
  $("#sIdv").innerHTML = idBox("PRNC");
  initIdChecks(scope, $("#prSignup"));
  document.querySelectorAll<HTMLElement>("[data-auth]").forEach((b) => scope.on(b, "click", () => {
    document.querySelectorAll("[data-auth]").forEach((x) => x.classList.toggle("on", x === b));
    $("#prSignup").classList.toggle("hidden", b.dataset.auth !== "signup");
    $("#prLoginForm").classList.toggle("hidden", b.dataset.auth !== "login");
  }));
  scope.on($("#forgotLink"), "click", (e: Event) => { e.preventDefault(); $("#forgotBox").classList.toggle("hidden"); $in("#fEmail").value ||= $in("#lEmail").value; });
  scope.on($("#forgotSend"), "click", async () => {
    try { const r = await api("/api/prnc/forgot", { body: { email: $in("#fEmail").value.trim() } }); toast(r.message); }
    catch (err: any) { toast(err.message, "err"); }
  });

  scope.on($("#prSignup"), "submit", async (e: Event) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    if (!idsReady(form)) return;
    const btn = $<HTMLButtonElement>("#signupBtn"); btn.disabled = true; btn.textContent = "Registering…";
    box("#signupErr", "");
    try {
      const r = await api("/api/prnc/signup", { body: {
        college_name: $in("#sCollege").value.trim(), city: $in("#sCity").value.trim(),
        name: $in("#sName").value.trim(), email: $in("#sEmail").value.trim(), phone: $in("#sPhone").value.trim(),
        id_check: idToken($("#sIdv")),
      } });
      $("#cvCollege").textContent = r.college;
      $("#cvCode").textContent = r.code;
      $("#cvMsg").textContent = r.message;
      form.reset();
      $("#sIdv").innerHTML = idBox("PRNC");
      show("prCodeView");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) { box("#signupErr", err.message); }
    finally { btn.disabled = false; btn.textContent = "Register & get my PRNC Code"; }
  });
  scope.on($("#cvCopy"), "click", async () => {
    try { await navigator.clipboard.writeText($("#cvCode").textContent || ""); toast("PRNC Code copied"); }
    catch { toast("Select the code and copy it", "err"); }
  });
  scope.on($("#cvGo"), "click", async () => {
    try { ME = await api("/api/prnc/me"); enterApp(); } catch { show("prLogin"); }
  });

  scope.on($("#prLoginForm"), "submit", async (e: Event) => {
    e.preventDefault();
    box("#loginErr", "");
    try {
      await api("/api/prnc/login", { body: { email: $in("#lEmail").value.trim(), code: $in("#lCode").value.trim() } });
      ME = await api("/api/prnc/me"); enterApp();
    } catch (err: any) { box("#loginErr", err.message); }
  });

  scope.on($("#logoutBtn"), "click", async () => {
    try { await api("/api/prnc/logout", { body: {} }); } catch { /* ignore */ }
    location.href = "/prnc"; // eslint-disable-line @next/next/no-location-assign-relative-destination
  });

  // ---------- portal
  async function enterApp() {
    show("prApp");
    $("#apCollege").textContent = ME.college;
    $("#apName").textContent = ME.name;
    $("#apCode").textContent = ME.code;
    paintCounts(ME.counts);
    await Promise.all([loadEvents(), loadDrafts(), loadRegs()]);
  }
  function paintCounts(c: any) {
    $("#apEvents").textContent = String(c.events);
    $("#apPeople").textContent = String(c.participants);
    $("#apDrafts").textContent = String(c.drafts);
    $("#reviewCount").textContent = String(c.drafts);
  }
  async function refreshMe() {
    try { ME = await api("/api/prnc/me"); if (alive) paintCounts(ME.counts); } catch { /* keep the old numbers */ }
  }

  function step(name: string) {
    document.querySelectorAll<HTMLElement>("[data-step]").forEach((x) => x.classList.toggle("on", x.dataset.step === name));
    $("#stEvents").hidden = name !== "events"; $("#stReview").hidden = name !== "review"; $("#stList").hidden = name !== "list";
    if (name === "review") loadDrafts();
    if (name === "list") loadRegs();
  }
  document.querySelectorAll<HTMLElement>("[data-step]").forEach((b) => scope.on(b, "click", () => step(b.dataset.step!)));
  document.querySelectorAll<HTMLElement>("[data-grp]").forEach((b) => scope.on(b, "click", () => {
    GRP = b.dataset.grp!;
    document.querySelectorAll("[data-grp]").forEach((x) => x.classList.toggle("on", x === b));
    paintEvents();
  }));

  // ---------- 1. events
  const groupOf = (e: any) => /outdoor/i.test(`${e.group_name} ${e.category}`) ? "Outdoor" : "Indoor";
  async function loadEvents() {
    EVENTS = (await api("/api/events")).filter((e: any) => e.kind !== "pair");
    if (alive) paintEvents();
  }
  function paintEvents() {
    const inReview = (id: number) => DRAFTS.filter((d) => d.event_id === id).length;
    const done = (id: number) => REGS.filter((r) => r.event_id === id).length;
    const list = EVENTS.filter((e) => !GRP || groupOf(e) === GRP);
    $("#prEvents").innerHTML = eventCards(list).map((c) => {
      const ids = c.cats.map((x) => x.ev.id);
      const r = ids.reduce((n, id) => n + inReview(id), 0), d = ids.reduce((n, id) => n + done(id), 0);
      const one = c.cats.length === 1 ? c.cats[0].ev : null;
      const team = c.cats.every((x) => x.ev.kind === "team");
      return `<article class="card ev" style="${c.reg_open ? "" : "opacity:.55"}">
        <div class="ev-top"><span class="pill">${esc(groupOf(c.cats[0].ev))}</span>${statusPill(c)}</div>
        <h3>${esc(c.name)}</h3>
        ${c.sport ? `<p class="ev-sport">${esc(c.sport)}</p>` : ""}
        <div class="ev-meta">${one ? `<span class="pill">${esc(kindLabel(one))}</span>` : `<span class="pill">${c.cats.length} categories</span>`}
          ${d ? `<span class="pill open">${d} registered</span>` : ""}${r ? `<span class="pill pr-pill-review">${r} in review</span>` : ""}</div>
        ${cardTagsHtml(c)}
        <div style="display:flex;gap:8px;flex-wrap:wrap">${cardRulesButton(c)}<button class="btn ${c.reg_open ? "btn-primary" : "btn-ghost"}" data-add="${esc(c.key)}" ${c.reg_open ? "" : "disabled"}>${c.reg_open ? (team ? "+ Enter with my team" : "+ Enter this event") : esc(c.status_label || "Coming Soon")}</button></div>
      </article>`;
    }).join("") || `<p class="muted">No events here yet.</p>`;
  }
  const cardOf = (key: string) => eventCards(EVENTS).find((c) => c.key === key);
  scope.on($("#prEvents"), "click", (e: Event) => {
    const rl = (e.target as HTMLElement).closest<HTMLElement>("[data-rules]");
    if (rl) { const c = cardOf(rl.dataset.rules!); if (c) showCardRules(c); return; }
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-add]"); if (!b) return;
    const c = cardOf(b.dataset.add!);
    const ev = c?.cats.find((x) => x.ev.reg_open)?.ev;
    if (ev) openModal({ mode: "new", ev });
  });

  // ---------- entry form (in a dialog): new entry, edit an entry in review, or change a submitted one
  type Edit = { mode: "new" | "draft" | "reg"; ev: any; id?: number; data?: any };
  let modal: HTMLElement | null = null, offKey: (() => void) | null = null, offIds: (() => void) | null = null;
  function closeModal() {
    modal?.remove(); modal = null; document.body.style.overflow = "";
    offKey?.(); offKey = null; offIds?.(); offIds = null;
  }
  function genderPick(name: string, value = "") {
    return `<div class="field"><label>Gender *</label><div class="gender-pick">
      <label><input type="radio" name="${name}" value="M" ${value === "M" ? "checked" : ""} required> Male</label>
      <label><input type="radio" name="${name}" value="F" ${value === "F" ? "checked" : ""}> Female</label></div></div>`;
  }
  /** The participant / captain is always the logged-in PRNC member: their details are fixed (and their ID already verified). */
  function personFields(label: string, p: any = {}, gender = false) {
    return `<fieldset class="person" data-prefix="participant">
      <div class="section-title" style="margin-top:0">${label}</div>
      <div class="pr-self"><b>${esc(ME.name)}</b><span>${esc(ME.email)} · ${esc(ME.phone)} · PRNC ${esc(ME.code)}</span></div>
      <div class="field"><label>Department &amp; year</label><input name="dept_year" maxlength="60" placeholder="e.g. BBA · 2nd year" value="${esc(p.dept_year || "")}"></div>
      ${gender ? genderPick("p_gender", p.gender || "") : ""}
    </fieldset>`;
  }
  function openModal(ed: Edit) {
    closeModal();
    const ev = ed.ev, data = ed.data || {};
    const team = ev.kind === "team", askG = asksGender(ev), g = effectiveGender(ev);
    const blank = () => ({ name: "", phone: "", email: "", gender: "", id_check: "" });
    let members: { name: string; phone: string; email: string; gender: string; id_check: string }[] = team
      ? (data.members?.length ? data.members.map((m: any) => ({ name: m.name || "", phone: m.phone || "", email: m.email || "", gender: m.gender || "", id_check: m.id_check || "" }))
        : Array.from({ length: Math.max(0, ev.team_min - 1) }, blank))
      : [];
    const gNote = [g === "male" ? "This event is for boys only." : g === "female" ? "This event is for girls only."
      : askG ? (ev.team_min === 2 && ev.team_max === 2 ? "Mixed event: 1 male + 1 female." : "Mixed event: at least 1 male and 1 female player.") : "",
    team ? "You are the captain. Each player needs their own email: they get their own PRNC Code." : "",
    "CLs and ACLs are not eligible to participate in ALPHA events."].filter(Boolean).join(" ");
    const title = ed.mode === "new" ? "Add to review list" : ed.mode === "draft" ? "Change entry" : "Change registration";
    const btnText = ed.mode === "new" ? "Add to review list" : "Save changes";
    const card = eventCards(EVENTS).find((c) => c.cats.some((x) => x.ev.id === ev.id));
    const catSelect = ed.mode === "new" && card && card.cats.length > 1
      ? `<div class="field cat-pick"><label>Category *</label><select id="catSel">${card.cats.map(({ ev: x, label }) =>
        `<option value="${x.id}" ${x.id === ev.id ? "selected" : ""} ${x.reg_open ? "" : "disabled"}>${esc(label)}${x.reg_open ? "" : ` (${esc(x.status_label || "Coming Soon")})`}</option>`).join("")}</select></div>` : "";
    modal = document.createElement("div");
    modal.className = "pr-modal";
    modal.innerHTML = `<div class="pr-modal-box card panel" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <button type="button" class="pr-x" data-close aria-label="Close">✕</button>
      <div class="eyebrow">${esc(title)}</div>
      <h2 class="pr-modal-h">${esc(ev.name)}</h2>
      <p class="muted" style="margin-bottom:18px">${ev.description && ev.slug !== "cl-meet" ? `${esc(ev.description)} · ` : ""}${esc(kindLabel(ev))} · ${esc(ME.college)}</p>
      ${gNote ? `<div class="pr-note">${esc(gNote)}</div>` : ""}
      ${catSelect}
      <form id="entryForm" novalidate>
        ${team ? `<div class="field"><label>Team name *</label><input name="team_name" maxlength="80" value="${esc(data.team_name || "")}" required></div>` : ""}
        ${personFields(team ? "Captain (you)" : "Participant (you)", data.participant, askG)}
        ${team ? `<div class="section-title">Players</div><div id="members"></div>
          <button type="button" class="btn btn-ghost btn-sm" id="addMember">+ Add player</button>
          <p class="muted" style="font-size:.85rem;margin:12px 0 18px" id="sizeHint"></p>` : ""}
        <div id="entryErr"></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">
          <button class="btn btn-primary" type="submit" id="entryBtn">${btnText}</button>
          <button class="btn btn-ghost" type="button" data-close>Cancel</button>
        </div>
      </form></div>`;
    document.body.appendChild(modal);
    document.body.style.overflow = "hidden";
    const m = modal;
    const idScope = new Scope();
    initIdChecks(idScope, m);
    offIds = () => idScope.dispose();
    m.querySelector<HTMLSelectElement>("#catSel")?.addEventListener("change", (e) => {
      const next = EVENTS.find((x) => String(x.id) === (e.target as HTMLSelectElement).value);
      if (next) openModal({ mode: "new", ev: next });
    });
    const readMembers = () => [...m.querySelectorAll<HTMLElement>(".member")].map((row) => ({
      name: row.querySelector<HTMLInputElement>('[name="m_name"]')!.value, phone: row.querySelector<HTMLInputElement>('[name="m_phone"]')!.value,
      email: row.querySelector<HTMLInputElement>('[name="m_email"]')!.value, gender: row.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value || "", id_check: idToken(row) }));
    const draw = () => {
      if (!team) return;
      m.querySelector("#members")!.innerHTML = members.map((p, i) => `<div class="member"><div class="member-head"><span>Player ${i + 2}</span>
        <button type="button" class="btn btn-ghost btn-sm" data-remove="${i}" ${members.length + 1 <= ev.team_min ? "disabled" : ""}>Remove</button></div>
        <div class="grid2"><div class="field" style="margin:0"><label>Name *</label><input name="m_name" maxlength="120" value="${esc(p.name)}" required></div>
        <div class="field" style="margin:0"><label>Phone *</label><input name="m_phone" inputmode="tel" maxlength="20" value="${esc(p.phone)}" required></div></div>
        <div class="field" style="margin:10px 0 0"><label>Email * <small class="muted">their PRNC Code is sent here</small></label><input name="m_email" type="email" maxlength="160" value="${esc(p.email)}" required></div>
        ${askG ? genderPick(`m_gender_${i}`, p.gender) : ""}${idBox("Player", p.id_check)}</div>`).join("");
      m.querySelector("#sizeHint")!.textContent = `Players: ${members.length + 1} of ${ev.team_min}–${ev.team_max} (captain included)`;
      m.querySelector<HTMLButtonElement>("#addMember")!.disabled = members.length + 1 >= ev.team_max;
    };
    draw();
    m.addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      if (t === m || t.closest("[data-close]")) { closeModal(); return; }
      if (t.id === "addMember" && members.length + 1 < ev.team_max) { members = readMembers(); members.push(blank()); draw(); }
      const rm = t.closest<HTMLElement>("[data-remove]");
      if (rm && members.length + 1 > ev.team_min) { members = readMembers(); members.splice(Number(rm.dataset.remove), 1); draw(); }
    });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeModal(); };
    document.addEventListener("keydown", onKey);
    offKey = () => document.removeEventListener("keydown", onKey);
    m.querySelector<HTMLFormElement>("#entryForm")!.addEventListener("submit", (e) => { e.preventDefault(); saveEntry(ed, e.target as HTMLFormElement); });
    m.querySelector<HTMLInputElement>("input")?.focus();
  }

  async function saveEntry(ed: Edit, form: HTMLFormElement) {
    if (!form.checkValidity()) { form.reportValidity(); return; }
    if (!idsReady(form)) return;
    const fs = form.querySelector('[data-prefix="participant"]')!;
    const g = (n: string) => (fs.querySelector<HTMLInputElement>(`[name="${n}"]`)?.value || "").trim();
    const payload: any = { event: ed.ev.slug, participant: { dept_year: g("dept_year"),
      gender: fs.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value || "" } };
    if (ed.ev.kind === "team") {
      payload.team_name = form.querySelector<HTMLInputElement>('[name="team_name"]')!.value.trim();
      payload.members = [...form.querySelectorAll<HTMLElement>(".member")].map((row) => ({
        name: row.querySelector<HTMLInputElement>('[name="m_name"]')!.value.trim(), phone: row.querySelector<HTMLInputElement>('[name="m_phone"]')!.value.trim(),
        email: row.querySelector<HTMLInputElement>('[name="m_email"]')!.value.trim(), gender: row.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value || "", id_check: idToken(row) }));
    }
    const btn = form.querySelector<HTMLButtonElement>("#entryBtn")!, label = btn.textContent;
    btn.disabled = true; btn.textContent = "Saving…";
    try {
      if (ed.mode === "new") {
        await api("/api/prnc/drafts", { body: payload });
        toast(`Added to your review list · ${ed.ev.name}`);
      } else if (ed.mode === "draft") {
        await api(`/api/prnc/drafts/${ed.id}`, { method: "PUT", body: payload });
        toast("Entry updated");
      } else {
        const r = await api(`/api/prnc/registrations/${ed.id}`, { method: "PUT", body: payload });
        toast(r.message);
      }
      closeModal();
      await Promise.all([loadDrafts(), loadRegs(), refreshMe()]);
    } catch (err: any) {
      const er = form.querySelector("#entryErr");
      if (er) er.innerHTML = `<div class="errbox">${esc(err.message)}</div>`;
      btn.disabled = false; btn.textContent = label;
    }
  }

  // ---------- 2. review & submit
  const who = (x: any) => x.kind === "team"
    ? `<b>${esc(x.team_name)}</b><div class="pr-people">Captain: ${esc(x.participant?.name || x.name)} · ${esc(x.participant?.email || x.email)} · ${esc(x.participant?.phone || x.phone)}</div>
       ${(x.members || []).length ? `<div class="pr-people">Players: ${x.members.map((m: any) => esc(m.name) + (m.email ? ` (${esc(m.email)})` : m.phone ? ` (${esc(m.phone)})` : "")).join(", ")}</div>` : ""}`
    : `<b>${esc(x.participant?.name || x.name)}</b><div class="pr-people">${esc(x.participant?.email || x.email)} · ${esc(x.participant?.phone || x.phone)}${(x.participant?.dept_year || x.dept_year) ? " · " + esc(x.participant?.dept_year || x.dept_year) : ""}</div>`;

  async function loadDrafts() {
    try { DRAFTS = await api("/api/prnc/drafts"); } catch { return; }
    if (!alive) return;
    paintDrafts(); paintEvents();
  }
  function paintDrafts(problems: Record<number, string> = {}) {
    $("#reviewCount").textContent = String(DRAFTS.length);
    $("#apDrafts").textContent = String(DRAFTS.length);
    $("#prDrafts").innerHTML = DRAFTS.map((d) => `<div class="card pr-entry ${problems[d.id] ? "pr-bad" : ""}" data-id="${d.id}">
      <div class="pr-entry-main">
        <div class="pr-entry-ev"><span class="pill">${esc(groupOf({ group_name: d.group }))}</span> ${esc(d.event)} <span class="muted" style="font-size:.8rem">· ${plural(d.people, "player")}</span></div>
        ${who(d)}
        ${problems[d.id] ? `<div class="errbox" style="margin:10px 0 0">${esc(problems[d.id])}</div>` : ""}
      </div>
      <div class="pr-entry-act">
        <button class="btn btn-ghost btn-sm" data-dedit="${d.id}">Change</button>
        <button class="btn btn-danger btn-sm" data-ddel="${d.id}">Remove</button>
      </div></div>`).join("")
      || `<div class="card panel pr-empty"><p class="muted">Your review list is empty.</p><button class="btn btn-primary btn-sm" data-go="events">Choose events</button></div>`;
    const people = DRAFTS.reduce((n, d) => n + d.people, 0), events = new Set(DRAFTS.map((d) => d.event_id)).size;
    $("#prSum").innerHTML = `<div><b>${events}</b><span>Events</span></div><div><b>${DRAFTS.length}</b><span>Entries</span></div><div><b>${people}</b><span>Players</span></div>`;
    $("#prSubmitBox").hidden = !DRAFTS.length;
  }
  scope.on($("#prDrafts"), "click", async (e: Event) => {
    const t = e.target as HTMLElement;
    const ed = t.closest<HTMLElement>("[data-dedit]"), del = t.closest<HTMLElement>("[data-ddel]"), go = t.closest<HTMLElement>("[data-go]");
    if (go) step(go.dataset.go!);
    if (ed) {
      const d = DRAFTS.find((x) => String(x.id) === ed.dataset.dedit);
      const ev = d && EVENTS.find((x) => x.id === d.event_id);
      if (d && ev) openModal({ mode: "draft", ev, id: d.id, data: d });
      else toast("This event is no longer open. Remove this entry.", "err");
    }
    if (del) {
      if (!confirm("Remove this entry from your review list?")) return;
      try { await api(`/api/prnc/drafts/${del.dataset.ddel}`, { method: "DELETE" }); toast("Removed"); loadDrafts(); refreshMe(); }
      catch (err: any) { toast(err.message, "err"); }
    }
  });

  scope.on($("#submitBtn"), "click", async () => {
    box("#submitErr", "");
    if (!$in("#prConfirm").checked) { box("#submitErr", "Tick the box to confirm you have checked every entry."); return; }
    const btn = $<HTMLButtonElement>("#submitBtn"); btn.disabled = true; btn.textContent = "Submitting…";
    try {
      const r = await api("/api/prnc/submit", { body: { confirm: true } });
      $in("#prConfirm").checked = false;
      paintCounts(r.counts);
      toast(r.message);
      await Promise.all([loadDrafts(), loadRegs()]);
      step("list");
      $("#prDone").innerHTML = `<div class="okbox pr-done">✓ ${esc(r.message)} A summary has been emailed to ${esc(ME.email)}.</div>`;
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      const probs: Record<number, string> = {};
      for (const p of (err.data?.problems || []) as any[]) probs[p.id] = p.error;
      box("#submitErr", err.message);
      if (Object.keys(probs).length) paintDrafts(probs);
    } finally { btn.disabled = false; btn.textContent = "Final submit"; }
  });

  // ---------- my registrations
  async function loadRegs() {
    try { REGS = await api("/api/prnc/registrations"); } catch { return; }
    if (!alive) return;
    paintRegs(); paintEvents();
  }
  function paintRegs() {
    const q = $in("#listQ").value.trim().toLowerCase();
    const rows = REGS.filter((r) => !q || [r.ref, r.name, r.email, r.event, r.team_name, ...(r.members || []).map((m: any) => m.name)].join(" ").toLowerCase().includes(q));
    const people = REGS.reduce((n, r) => n + r.people, 0), events = new Set(REGS.map((r) => r.event_id)).size;
    const byEvent = new Map<string, any[]>();
    for (const r of rows) byEvent.set(r.event, [...(byEvent.get(r.event) || []), r]);
    $("#prRegs").innerHTML = `<div class="pr-totals">
        <div class="card stat"><b>${events}</b><span>Events</span></div>
        <div class="card stat"><b>${REGS.length}</b><span>Entries</span></div>
        <div class="card stat"><b>${people}</b><span>Total players</span></div></div>`
      + ([...byEvent.entries()].map(([ev, list]) => `<div class="card panel pr-evblock">
        <div class="pr-evblock-h"><h3 class="pr-h3">${esc(ev)}</h3><span class="pill">${plural(list.length, "entry", "entries")} · ${plural(list.reduce((n, r) => n + r.people, 0), "player")}</span></div>
        ${list.map((r) => `<div class="pr-reg">
          <div class="pr-entry-main">${who(r)}
            <div class="pr-people"><span class="ref" style="font-size:.74rem">${esc(r.ref)}</span>
              ${r.checked_in_at ? '<span class="pill open">Checked in</span>' : ""} ${r.mine ? "" : '<span class="pill">You play in this team</span>'} ${r.notify ? `<span class="muted" style="font-size:.76rem">${esc(r.notify)}</span>` : ""}
              ${r.registered_by && !r.registered_by.startsWith("PRNC") ? `<span class="muted" style="font-size:.76rem">· by ${esc(r.registered_by)}</span>` : ""}</div>
          </div>
          <div class="pr-entry-act">
            <a class="btn btn-ghost btn-sm" href="/ticket/${encodeURIComponent(r.token)}" target="_blank" rel="noopener">QR pass</a>
            ${r.can_change ? `<button class="btn btn-ghost btn-sm" data-redit="${r.id}">Change</button><button class="btn btn-danger btn-sm" data-rdel="${r.id}" data-ref="${esc(r.ref)}">Remove</button>` : ""}
          </div></div>`).join("")}
      </div>`).join("") || `<div class="card panel pr-empty"><p class="muted">${REGS.length ? "Nothing matches your search." : "Nothing submitted yet. Choose your events, review them and press Final submit."}</p></div>`);
  }
  scope.on($("#listQ"), "input", paintRegs);
  scope.on($("#prRegs"), "click", async (e: Event) => {
    const t = e.target as HTMLElement;
    const ed = t.closest<HTMLElement>("[data-redit]"), del = t.closest<HTMLElement>("[data-rdel]");
    if (ed) {
      const r = REGS.find((x) => String(x.id) === ed.dataset.redit);
      const ev = r && EVENTS.find((x) => x.id === r.event_id);
      if (r && ev) openModal({ mode: "reg", ev, id: r.id, data: { participant: { name: r.name, email: r.email, phone: r.phone, dept_year: r.dept_year, gender: r.gender, id_check: r.id_check }, team_name: r.team_name, members: r.members } });
    }
    if (del) {
      if (!confirm(`Remove ${del.dataset.ref}? Its QR pass stops working. This cannot be undone.`)) return;
      try { await api(`/api/prnc/registrations/${del.dataset.rdel}`, { method: "DELETE" }); toast("Removed"); loadRegs(); refreshMe(); }
      catch (err: any) { toast(err.message, "err"); }
    }
  });

  boot();
}
