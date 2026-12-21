/* eslint-disable @typescript-eslint/no-explicit-any */
// CL / ACL portal: log in, register participants for own college only, see and manage own list.
// Port of the original static/rep.js.
import { api, cardRulesButton, cardTagsHtml, esc, kindLabel, Scope, showCardRules, statusPill, toast } from "./common";
import { exportTable } from "@/lib/exportTable";
import { cardKeyOf, eventCards, type EventCard } from "@/lib/eventFamilies";
import { asksGender, effectiveGender } from "@/lib/eventRules";
import { celebrate } from "./celebrate";
import { idBox, idsReady, idToken, initIdChecks } from "./idcheck";

export function initRep(scope: Scope) {
  // /rep lists the event cards; Register opens /rep/register?e=<card> (a page of its own) with the form.
  // Old links (/rep?event=<slug>) go to the register page for that event's card and category.
  const qs = new URLSearchParams(location.search);
  const preEvent = qs.get("event");
  const REG = /^\/rep\/register\/?$/.test(location.pathname);
  if (!REG && preEvent) { location.replace(`/rep/register?e=${encodeURIComponent(cardKeyOf(preEvent))}&c=${encodeURIComponent(preEvent)}`); return; }
  const cardKey = qs.get("e"), wantCat = qs.get("c");
  let ME: any = null, EVENTS: any[] = [], CARDS: EventCard<any>[] = [], CARD: EventCard<any> | null = null, SELECTED: any = null;
  let alive = true;
  scope.add(() => { alive = false; document.querySelector(".cel")?.remove(); document.body.style.overflow = ""; });

  const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
  const $in = (s: string) => $<HTMLInputElement>(s);
  const show = (v: string) => { $("#loginView").classList.toggle("hidden", v !== "login"); $("#appView").classList.toggle("hidden", v !== "app"); };

  async function boot() {
    try { ME = await api("/api/rep/me"); if (alive) enterApp(); }
    catch { if (alive) show("login"); }
  }

  async function enterApp() {
    show("app");
    $("#collegeName").textContent = ME.college;
    $("#headerSub").textContent = ME.college.toUpperCase();
    document.querySelectorAll("[data-rep-nav]").forEach((el) => { el.textContent = ME.college; });
    $("#roleBadge").textContent = ME.role === "CL" ? "CL · Logged in" : "ACL · Logged in";
    await loadEvents();
    if (REG) openCard();
    loadList();
  }

  const flash = (sel: string, msg: string, bad = true) => { $(sel).innerHTML = msg ? `<div class="${bad ? "errbox" : "okbox"}">${esc(msg)}</div>` : ""; };

  // sign-up: the person's own Government ID + University ID
  $("#sIdv").innerHTML = idBox("CL");
  initIdChecks(scope, $("#signupForm"));
  document.querySelectorAll<HTMLElement>("button[data-role]").forEach((b) => scope.on(b, "click", () => {
    document.querySelectorAll("button[data-role]").forEach((x) => x.classList.toggle("on", x === b));
    $in("#sRole").value = b.dataset.role!;
    const box = document.querySelector<HTMLElement>("#sIdv .idv"); if (box) box.dataset.role = b.dataset.role!;
  }));
  document.querySelectorAll<HTMLElement>("[data-auth]").forEach((b) => scope.on(b, "click", () => {
    document.querySelectorAll("[data-auth]").forEach((x) => x.classList.toggle("on", x === b));
    $("#loginForm").classList.toggle("hidden", b.dataset.auth !== "login");
    $("#signupForm").classList.toggle("hidden", b.dataset.auth !== "signup");
  }));
  scope.on($("#forgotLink"), "click", (e: Event) => { e.preventDefault(); $("#forgotBox").classList.toggle("hidden"); });
  scope.on($("#forgotSend"), "click", async () => {
    try { const r = await api("/api/rep/forgot-pin", { body: { email: $in("#fEmail").value.trim() } }); toast(r.message); }
    catch (err: any) { toast(err.message, "err"); }
  });

  scope.on($("#loginForm"), "submit", async (e: Event) => {
    e.preventDefault();
    try {
      await api("/api/rep/login", { body: { email: $in("#lEmail").value.trim(), pin: $in("#lPin").value.trim() } });
      ME = await api("/api/rep/me"); enterApp();
    } catch (err: any) { flash("#loginErr", err.message); }
  });

  scope.on($("#signupForm"), "submit", async (e: Event) => {
    e.preventDefault();
    if (!idsReady($("#signupForm"))) return;
    const btn = $<HTMLButtonElement>("#signupBtn"); btn.disabled = true; btn.textContent = "Registering…";
    try {
      const r = await api("/api/rep/signup", { body: {
        college_name: $in("#sCollege").value.trim(),
        role: $in("#sRole").value,
        name: $in("#sName").value.trim(), email: $in("#sEmail").value.trim(), phone: $in("#sPhone").value.trim(),
        id_check: idToken($("#sIdv")),
      } });
      // success: a notification, then straight to the Log in tab with the email filled in
      const email = $in("#sEmail").value.trim();
      $("#signupMsg").innerHTML = "";
      toast(r.message, "ok", 8000);
      document.querySelector<HTMLElement>('[data-auth="login"]')!.click();
      $in("#lEmail").value = email;
      $in("#lPin").focus();
      $<HTMLFormElement>("#signupForm").reset();
      $("#sIdv").innerHTML = idBox("CL");
      document.querySelector<HTMLElement>('button[data-role="CL"]')?.click();
    } catch (err: any) { flash("#signupMsg", err.message); }
    finally { btn.disabled = false; btn.textContent = "Register my college"; }
  });

  scope.on($("#logoutBtn"), "click", async () => { try { await api("/api/rep/logout", { body: {} }); } catch { /* ignore */ } location.href = "/rep"; }); // eslint-disable-line @next/next/no-location-assign-relative-destination

  document.querySelectorAll<HTMLElement>("[data-tab]").forEach((b) => scope.on(b, "click", () => {
    document.querySelectorAll("[data-tab]").forEach((x) => x.classList.toggle("on", x === b));
    $("#tab-reg").hidden = b.dataset.tab !== "reg"; $("#tab-list").hidden = b.dataset.tab !== "list";
    if (b.dataset.tab === "list") loadList();
  }));

  // ---------- events
  async function loadEvents() {
    EVENTS = await api("/api/events");
    if (!alive) return;
    const cl = EVENTS.filter((e) => e.slug === "cl-meet");
    CARDS = [...eventCards(EVENTS.filter((e) => e.slug !== "cl-meet")), ...eventCards(cl)];
    if (REG) return;
    $("#repEvents").innerHTML = CARDS.map((c) => {
      const one = c.cats.length === 1 ? c.cats[0].ev : null;
      return `<article class="card ev" style="${c.reg_open ? "" : "opacity:.55"}">
      <div class="ev-top"><span class="pill">${esc(c.cats[0].ev.category)}</span>${statusPill(c)}</div>
      <h3>${esc(c.name)}</h3>
      ${c.sport && !(one && one.is_clmeet) ? `<p class="ev-sport">${esc(c.sport)}</p>` : ""}
      <div class="ev-meta"><span class="pill">${one ? esc(kindLabel(one)) : `${c.cats.length} categories`}</span></div>
      ${cardTagsHtml(c)}
      <div style="display:flex;gap:8px;flex-wrap:wrap">${cardRulesButton(c)}${c.reg_open
        ? `<a class="btn btn-primary" href="/rep/register?e=${encodeURIComponent(c.key)}">Register</a>`
        : `<button class="btn btn-ghost" disabled>${esc(c.status_label || "Coming Soon")}</button>`}</div>
    </article>`;
    }).join("");
  }
  scope.on($("#repEvents"), "click", (e: Event) => {
    const r = (e.target as HTMLElement).closest<HTMLElement>("[data-rules]");
    if (r) { const c = CARDS.find((x) => x.key === r.dataset.rules); if (c) showCardRules(c); }
  });

  /** Register page: the card from ?e=, starting on ?c= if open, else its first open category. */
  function openCard() {
    $(".adm-tabs").hidden = true; $("#repEvents").hidden = true; $("#tab-list").hidden = true; $("#tab-reg").hidden = false;
    CARD = CARDS.find((c) => c.key === cardKey) || null;
    if (!CARD) {
      formWrap.hidden = false;
      formWrap.innerHTML = `${backLink}<h2 style="font-size:2.2rem;margin:10px 0">Event not found</h2>
        <p class="muted">Pick an event from the list.</p>`;
      return;
    }
    const pick = CARD.cats.find((x) => x.ev.slug === wantCat && x.ev.reg_open) || CARD.cats.find((x) => x.ev.reg_open) || CARD.cats[0];
    openForm(pick.ev);
  }
  const backLink = `<div style="margin-bottom:16px"><a href="/rep" class="btn btn-ghost btn-sm">← All events</a></div>`;

  // ---------- form
  /** Male / Female choice, asked only for mixed events. */
  function genderPick(name: string, value = "") {
    return `<div class="field"><label>Gender *</label><div class="gender-pick">
      <label><input type="radio" name="${name}" value="M" ${value === "M" ? "checked" : ""} required> Male</label>
      <label><input type="radio" name="${name}" value="F" ${value === "F" ? "checked" : ""}> Female</label></div></div>`;
  }
  function personFields(prefix: string, label: string, p: any = {}, readonly = false, gender = false) {
    const ro = readonly ? "readonly" : "";
    return `<fieldset class="person" data-prefix="${prefix}">
    <div class="section-title" style="margin-top:0">${label}</div>
    <div class="grid2">
      <div class="field"><label>Full name *</label><input name="name" value="${esc(p.name || "")}" ${ro} required></div>
      <div class="field"><label>Phone *</label><input name="phone" inputmode="tel" value="${esc(p.phone || "")}" ${ro} required></div>
    </div>
    <div class="field"><label>Email *</label><input name="email" type="email" value="${esc(p.email || "")}" ${ro} required></div>
    <div class="field"><label>Department &amp; year</label><input name="dept_year" placeholder="e.g. CSE · 2nd year" value="${esc(p.dept_year || "")}"></div>
    ${gender ? genderPick(`${prefix}_gender`, p.gender) : ""}
    ${readonly ? "" : idBox(label.startsWith("Captain") ? "Captain" : "Participant", p.id_check || "")}
  </fieldset>`;
  }
  function memberRow(i: number, m: { name?: string; phone?: string; gender?: string; id_check?: string } = {}, gender = false) {
    return `<div class="member"><div class="member-head"><span>Player ${i + 2}</span>
    <button type="button" class="btn btn-ghost btn-sm" data-remove="${i}">Remove</button></div>
    <div class="grid2"><div class="field" style="margin:0"><label>Name *</label><input name="m_name" value="${esc(m.name || "")}" required></div>
    <div class="field" style="margin:0"><label>Phone</label><input name="m_phone" inputmode="tel" value="${esc(m.phone || "")}"></div></div>
    ${gender ? genderPick(`m_gender_${i}`, m.gender) : ""}${idBox("Player", m.id_check || "")}</div>`;
  }
  /** The players typed so far, so adding or removing one keeps what was entered. */
  const readMembers = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>(".member")].map((row) => ({
    name: row.querySelector<HTMLInputElement>('[name="m_name"]')!.value.trim(),
    phone: row.querySelector<HTMLInputElement>('[name="m_phone"]')!.value.trim(),
    gender: row.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value || "",
    id_check: idToken(row),
  }));

  // the original added a new click listener to #formWrap for every opened team form; keep one at a time
  let teamClick: ((e: Event) => void) | null = null;
  const formWrap = $("#formWrap");
  scope.add(() => { if (teamClick) formWrap.removeEventListener("click", teamClick); });
  initIdChecks(scope, formWrap);

  function openForm(ev: any) {
    SELECTED = ev;
    const wrap = formWrap;
    wrap.hidden = false;
    let body = "";
    const askG = asksGender(ev), g = effectiveGender(ev);
    const gNote = g === "male" ? "This event is for boys only." : g === "female" ? "This event is for girls only."
      : askG ? (ev.team_min === 2 && ev.team_max === 2 ? "Mixed event: 1 male + 1 female." : "Mixed event: at least 1 male and 1 female player.") : "";
    if (ev.kind === "individual") {
      body = personFields("participant", "Participant details");
    } else if (ev.kind === "team") {
      body = `<div class="field"><label>Team name *</label><input name="team_name" maxlength="80" required></div>
      ${personFields("participant", "Captain details", {}, false, askG)}
      <div class="section-title">Players</div><div id="members"></div>
      <button type="button" class="btn btn-ghost btn-sm" id="addMember">+ Add player</button>
      <p class="muted" style="font-size:.85rem;margin:12px 0 18px" id="sizeHint"></p>`;
    } else {
      body = `<div class="muted" style="margin-bottom:12px">Pair event. Your college's CL and ACL are registered together (one registration for ${esc(ME.college)}).</div>
      ${personFields("cl", "CL", ME.cl, true)}${personFields("acl", "ACL", ME.acl, true)}`;
    }
    const multi = CARD && CARD.cats.length > 1 ? CARD : null;
    const catSelect = multi ? `<div class="field cat-pick"><label for="catSel">Category *</label><select id="catSel">${multi.cats.map(({ ev: x, label }) =>
      `<option value="${esc(x.slug)}" ${x.slug === ev.slug ? "selected" : ""} ${x.reg_open ? "" : "disabled"}>${esc(label)}${x.reg_open ? "" : ` (${esc(x.status_label || "Coming Soon")})`}</option>`).join("")}</select></div>` : "";
    const clNote = ev.kind === "pair" ? "" : `<div class="pr-note">CLs and ACLs are not eligible to participate in ALPHA events.</div>`;
    const form = ev.reg_open ? `<form id="regForm" novalidate>${clNote}${body}
      <div id="err"></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">
        <button class="btn btn-primary" type="submit" id="submitBtn">Register &amp; send confirmation</button>
        <button class="btn btn-ghost" type="button" id="cancelBtn">Cancel</button>
      </div>
    </form>` : `<div class="pr-note">${esc(ev.status_label || "Registration is not open")}: this category is not taking registrations.</div>`;
    wrap.innerHTML = `${REG ? backLink : ""}
    <div class="eyebrow">Registering for</div>
    <h2 style="font-size:2.6rem;margin:6px 0 ${multi ? 14 : 4}px">${esc(multi ? multi.name : ev.name)}</h2>
    ${catSelect}
    <p class="muted" style="margin-bottom:${gNote || ev.one_per_college ? 8 : 18}px">${ev.description && ev.slug !== "cl-meet" ? `${esc(ev.description)} · ` : ""}${esc(kindLabel(ev))} · College: <b style="color:#fff">${esc(ME.college)}</b></p>
    ${gNote || ev.one_per_college ? `<p class="muted" style="margin-bottom:18px;color:#bfeaff">${esc([gNote, ev.one_per_college ? `Only one ${ev.kind === "team" ? "team" : "entry"} per college.` : ""].filter(Boolean).join(" "))}</p>` : ""}
    ${form}`;
    wrap.querySelector<HTMLSelectElement>("#catSel")?.addEventListener("change", (e) => {
      const next = EVENTS.find((x) => x.slug === (e.target as HTMLSelectElement).value);
      if (next) { openForm(next); history.replaceState(history.state, "", `/rep/register?e=${encodeURIComponent(CARD!.key)}&c=${encodeURIComponent(next.slug)}`); }
    });
    if (teamClick) { wrap.removeEventListener("click", teamClick); teamClick = null; }
    if (ev.kind === "team" && ev.reg_open) {
      let count = Math.max(0, ev.team_min - 1);
      let typed: { name?: string; phone?: string; gender?: string; id_check?: string }[] = [];
      const draw = () => {
        $("#members").innerHTML = Array.from({ length: count }, (_, i) => memberRow(i, typed[i], askG)).join("");
        $("#sizeHint").textContent = `Players: ${count + 1} of ${ev.team_min}–${ev.team_max} (captain included)`;
        $<HTMLButtonElement>("#addMember").disabled = count + 1 >= ev.team_max;
      };
      teamClick = (e: Event) => {
        const t = e.target as HTMLElement;
        if (t.id === "addMember" && count + 1 < ev.team_max) { typed = readMembers(wrap); count++; draw(); }
        const rm = t.closest<HTMLElement>("[data-remove]");
        if (rm && count + 1 > ev.team_min) { typed = readMembers(wrap); typed.splice(Number(rm.dataset.remove), 1); count--; draw(); }
      };
      wrap.addEventListener("click", teamClick);
      draw();
    }
    const cancel = wrap.querySelector<HTMLElement>("#cancelBtn");
    if (cancel) cancel.onclick = () => { if (REG) location.href = "/rep"; else wrap.hidden = true; }; // eslint-disable-line @next/next/no-location-assign-relative-destination
    if (!REG) wrap.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const readP = (form: HTMLElement, pre: string) => {
    const fs = form.querySelector(`[data-prefix="${pre}"]`)!;
    const g = (n: string) => (fs.querySelector<HTMLInputElement>(`[name="${n}"]`)?.value || "").trim();
    return { name: g("name"), phone: g("phone"), email: g("email"), dept_year: g("dept_year"),
      gender: fs.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value || "", id_check: idToken(fs) };
  };

  scope.on(formWrap, "submit", async (e: Event) => {
    const form = e.target as HTMLFormElement;
    if (form.id !== "regForm") return;
    e.preventDefault();
    const ev = SELECTED;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    if (!idsReady(form)) return;
    const payload: any = { event: ev.slug };
    if (ev.kind === "individual") payload.participant = readP(form, "participant");
    if (ev.kind === "team") {
      payload.team_name = form.querySelector<HTMLInputElement>('[name="team_name"]')!.value.trim();
      payload.participant = readP(form, "participant");
      payload.members = readMembers(form);
    }
    const btn = $<HTMLButtonElement>("#submitBtn"); btn.disabled = true; btn.textContent = "Registering…";
    try {
      const res = await api("/api/rep/register", { body: payload });
      celebrate({
        name: (payload.participant && payload.participant.name) || "CL & ACL",
        event: CARD && CARD.cats.length > 1 ? `${CARD.name} · ${CARD.cats.find((x) => x.ev.slug === ev.slug)?.label || ""}` : ev.name, ref: res.ref, college: ME.college, qrText: "ALPHA:" + res.token,
      });
      formWrap.innerHTML = `
      <div class="confirm"><div class="tick">✓</div><div>
        <h3 style="font-size:1.8rem;color:#fff">Registered · ${esc(CARD && CARD.cats.length > 1 ? `${CARD.name} · ${CARD.cats.find((x) => x.ev.slug === ev.slug)?.label || ""}` : ev.name)}</h3>
        <div class="muted">${esc(res.message)}</div>
        <div class="ref" style="margin-top:8px">${esc(res.ref)}</div></div></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <a class="btn btn-primary btn-sm" href="${res.ticket_url}" target="_blank">Open ticket &amp; QR</a>
        <button class="btn btn-ghost btn-sm" id="again">Register another</button>
      </div>`;
      $("#again").onclick = () => { if (REG) openForm(EVENTS.find((x) => x.slug === ev.slug) || ev); else formWrap.hidden = true; };
      toast("Registration confirmed");
      loadEvents(); loadList();
    } catch (err: any) {
      $("#err").innerHTML = `<div class="errbox">${esc(err.message)}</div>`;
      btn.disabled = false; btn.textContent = "Register & send confirmation";
    }
  });

  // ---------- list
  let ROWS: any[] = [];
  async function loadList() {
    try { ROWS = await api("/api/rep/registrations"); } catch { return; }
    if (!alive) return;
    paintList();
    $("#countBadge").textContent = `${ROWS.length} registration${ROWS.length === 1 ? "" : "s"}`;
  }
  function paintList() {
    const q = $in("#listQ").value.trim().toLowerCase();
    const rows = ROWS.filter((r) => !q || [r.ref, r.name, r.email, r.event, r.team_name].join(" ").toLowerCase().includes(q));
    $("#listRows").innerHTML = rows.map((r) => `<tr>
    <td><span class="ref" style="font-size:.78rem">${esc(r.ref)}</span></td>
    <td>${esc(r.event)}</td>
    <td><b>${esc(r.name)}</b><div class="muted" style="font-size:.78rem">${esc(r.registered_by)}</div></td>
    <td>${esc(r.email)}</td><td>${esc(r.team_name || "—")}</td>
    <td style="font-size:.8rem">${esc(r.notify || "—")}</td>
    <td style="white-space:nowrap">
      <a class="btn btn-ghost btn-sm" href="/ticket/${r.token}" target="_blank">QR</a>
      <button class="btn btn-ghost btn-sm" data-resend="${r.id}">Resend email</button>
      <button class="btn btn-danger btn-sm" data-del="${r.id}" data-ref="${esc(r.ref)}">Delete</button>
    </td></tr>`).join("") || `<tr><td colspan="7" class="muted" style="padding:24px">No registrations yet.</td></tr>`;
  }
  scope.on($("#listQ"), "input", paintList);
  scope.on($("#tab-list"), "click", (e: Event) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-export]"); if (!b) return;
    if (!ROWS.length) { toast("No registrations to download yet", "err"); return; }
    exportTable(b.dataset.kind!, `alpha-${(ME?.college || "college").toLowerCase()}-registrations`,
      ["Ref", "Event", "Name", "Email", "Phone", "Team", "Registered by", "Confirmation"],
      ROWS.map((r) => [r.ref, r.event, r.name, r.email, r.phone || "", r.team_name || "", r.registered_by || "", r.notify || ""]));
  });
  scope.on($("#listRows"), "click", async (e: Event) => {
    const t = e.target as HTMLElement;
    const rs = t.closest<HTMLElement>("[data-resend]"), dl = t.closest<HTMLElement>("[data-del]");
    if (rs) {
      try { const r = await api(`/api/rep/registrations/${rs.dataset.resend}/resend`, { body: {} }); toast(r.message, r.results.some((x: any) => x.status === "queued") ? "ok" : "err"); loadList(); }
      catch (err: any) { toast(err.message, "err"); }
    }
    if (dl) {
      if (!confirm(`Delete ${dl.dataset.ref}? This cannot be undone.`)) return;
      try { await api(`/api/rep/registrations/${dl.dataset.del}`, { method: "DELETE" }); toast("Deleted"); loadList(); loadEvents(); }
      catch (err: any) { toast(err.message, "err"); }
    }
  });

  boot();
}
