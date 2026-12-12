/* eslint-disable @typescript-eslint/no-explicit-any */
// CL / ACL portal: log in, register participants for own college only, see and manage own list.
// Port of the original static/rep.js.
import { api, esc, kindLabel, Scope, statusPill, toast } from "./common";
import { celebrate } from "./celebrate";

export function initRep(scope: Scope) {
  const preEvent = new URLSearchParams(location.search).get("event");
  let ME: any = null, EVENTS: any[] = [], SELECTED: any = null;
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
    if (preEvent) { const ev = EVENTS.find((e) => e.slug === preEvent); if (ev) openForm(ev); }
    loadList();
  }

  const flash = (sel: string, msg: string, bad = true) => { $(sel).innerHTML = msg ? `<div class="${bad ? "errbox" : "okbox"}">${esc(msg)}</div>` : ""; };

  document.querySelectorAll<HTMLElement>("[data-role]").forEach((b) => scope.on(b, "click", () => {
    document.querySelectorAll("[data-role]").forEach((x) => x.classList.toggle("on", x === b));
    $in("#sRole").value = b.dataset.role!;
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
    const btn = $<HTMLButtonElement>("#signupBtn"); btn.disabled = true; btn.textContent = "Registering…";
    try {
      const r = await api("/api/rep/signup", { body: {
        college_name: $in("#sCollege").value.trim(),
        role: $in("#sRole").value,
        name: $in("#sName").value.trim(), email: $in("#sEmail").value.trim(), phone: $in("#sPhone").value.trim(),
      } });
      const pinBox = "";   // PINs are issued only by the fest office, never shown here
      $("#signupMsg").innerHTML = `<div class="okbox">${esc(r.message)}</div>${pinBox}
        <button type="button" class="btn btn-primary btn-sm" style="margin-top:12px" id="goLogin">Go to log in</button>`;
      $("#goLogin").onclick = () => document.querySelector<HTMLElement>('[data-auth="login"]')!.click();
      $<HTMLFormElement>("#signupForm").reset();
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
    $("#repEvents").innerHTML = EVENTS.map((e) => `
    <article class="card ev" style="${e.reg_open ? "" : "opacity:.55"}">
      <div class="ev-top"><span class="pill">${esc(e.category)}</span>${statusPill(e)}</div>
      <h3>${esc(e.name)}</h3>
      
      <div class="ev-meta"><span class="pill">${esc(kindLabel(e))}</span></div>
      <button class="btn ${e.reg_open ? "btn-primary" : "btn-ghost"}" data-open="${e.slug}" ${e.reg_open ? "" : "disabled"}>${e.reg_open ? "Register" : esc(e.status_label || "Coming Soon")}</button>
    </article>`).join("");
  }
  scope.on($("#repEvents"), "click", (e: Event) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-open]"); if (!b) return;
    openForm(EVENTS.find((x) => x.slug === b.dataset.open));
  });

  // ---------- form
  function personFields(prefix: string, label: string, p: any = {}, readonly = false) {
    const ro = readonly ? "readonly" : "";
    return `<fieldset class="person" data-prefix="${prefix}">
    <div class="section-title" style="margin-top:0">${label}</div>
    <div class="grid2">
      <div class="field"><label>Full name *</label><input name="name" value="${esc(p.name || "")}" ${ro} required></div>
      <div class="field"><label>Phone *</label><input name="phone" inputmode="tel" value="${esc(p.phone || "")}" ${ro} required></div>
    </div>
    <div class="field"><label>Email *</label><input name="email" type="email" value="${esc(p.email || "")}" ${ro} required></div>
    <div class="field"><label>Department &amp; year</label><input name="dept_year" placeholder="e.g. CSE · 2nd year" value="${esc(p.dept_year || "")}"></div>
  </fieldset>`;
  }
  function memberRow(i: number) {
    return `<div class="member"><div class="member-head"><span>Player ${i + 2}</span>
    <button type="button" class="btn btn-ghost btn-sm" data-remove="${i}">Remove</button></div>
    <div class="grid2"><div class="field" style="margin:0"><label>Name *</label><input name="m_name" required></div>
    <div class="field" style="margin:0"><label>Phone</label><input name="m_phone" inputmode="tel"></div></div></div>`;
  }

  // the original added a new click listener to #formWrap for every opened team form; keep one at a time
  let teamClick: ((e: Event) => void) | null = null;
  const formWrap = $("#formWrap");
  scope.add(() => { if (teamClick) formWrap.removeEventListener("click", teamClick); });

  function openForm(ev: any) {
    SELECTED = ev;
    const wrap = formWrap;
    wrap.hidden = false;
    let body = "";
    if (ev.kind === "individual") {
      body = personFields("participant", "Participant details");
    } else if (ev.kind === "team") {
      body = `<div class="field"><label>Team name *</label><input name="team_name" maxlength="80" required></div>
      ${personFields("participant", "Captain details")}
      <div class="section-title">Players</div><div id="members"></div>
      <button type="button" class="btn btn-ghost btn-sm" id="addMember">+ Add player</button>
      <p class="muted" style="font-size:.85rem;margin:12px 0 18px" id="sizeHint"></p>`;
    } else {
      body = `<div class="muted" style="margin-bottom:12px">Pair event. Your college's CL and ACL are registered together (one registration for ${esc(ME.college)}).</div>
      ${personFields("cl", "CL", ME.cl, true)}${personFields("acl", "ACL", ME.acl, true)}`;
    }
    wrap.innerHTML = `
    <div class="eyebrow">Registering for</div>
    <h2 style="font-size:2.6rem;margin:6px 0 4px">${esc(ev.name)}</h2>
    <p class="muted" style="margin-bottom:18px">${esc(kindLabel(ev))} · College: <b style="color:#fff">${esc(ME.college)}</b></p>
    <form id="regForm" novalidate>${body}
      <div id="err"></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">
        <button class="btn btn-primary" type="submit" id="submitBtn">Register &amp; send confirmation</button>
        <button class="btn btn-ghost" type="button" id="cancelBtn">Cancel</button>
      </div>
    </form>`;
    if (teamClick) { wrap.removeEventListener("click", teamClick); teamClick = null; }
    if (ev.kind === "team") {
      let count = Math.max(0, ev.team_min - 1);
      const draw = () => {
        $("#members").innerHTML = Array.from({ length: count }, (_, i) => memberRow(i)).join("");
        $("#sizeHint").textContent = `Players: ${count + 1} of ${ev.team_min}–${ev.team_max} (captain included)`;
        $<HTMLButtonElement>("#addMember").disabled = count + 1 >= ev.team_max;
      };
      teamClick = (e: Event) => {
        const t = e.target as HTMLElement;
        if (t.id === "addMember" && count + 1 < ev.team_max) { count++; draw(); }
        const rm = t.closest("[data-remove]");
        if (rm && count + 1 > ev.team_min) { count--; draw(); }
      };
      wrap.addEventListener("click", teamClick);
      draw();
    }
    $("#cancelBtn").onclick = () => { wrap.hidden = true; };
    wrap.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const readP = (form: HTMLElement, pre: string) => {
    const fs = form.querySelector(`[data-prefix="${pre}"]`)!;
    const g = (n: string) => (fs.querySelector<HTMLInputElement>(`[name="${n}"]`)?.value || "").trim();
    return { name: g("name"), phone: g("phone"), email: g("email"), dept_year: g("dept_year") };
  };

  scope.on(formWrap, "submit", async (e: Event) => {
    const form = e.target as HTMLFormElement;
    if (form.id !== "regForm") return;
    e.preventDefault();
    const ev = SELECTED;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const payload: any = { event: ev.slug };
    if (ev.kind === "individual") payload.participant = readP(form, "participant");
    if (ev.kind === "team") {
      payload.team_name = form.querySelector<HTMLInputElement>('[name="team_name"]')!.value.trim();
      payload.participant = readP(form, "participant");
      const names = [...form.querySelectorAll<HTMLInputElement>('[name="m_name"]')], phones = [...form.querySelectorAll<HTMLInputElement>('[name="m_phone"]')];
      payload.members = names.map((n, i) => ({ name: n.value.trim(), phone: phones[i].value.trim() }));
    }
    const btn = $<HTMLButtonElement>("#submitBtn"); btn.disabled = true; btn.textContent = "Registering…";
    try {
      const res = await api("/api/rep/register", { body: payload });
      celebrate({
        name: (payload.participant && payload.participant.name) || "CL & ACL",
        event: ev.name, ref: res.ref, college: ME.college, qrText: "ALPHA:" + res.token,
      });
      formWrap.innerHTML = `
      <div class="confirm"><div class="tick">✓</div><div>
        <h3 style="font-size:1.8rem;color:#fff">Registered · ${esc(ev.name)}</h3>
        <div class="muted">${esc(res.message)}</div>
        <div class="ref" style="margin-top:8px">${esc(res.ref)}</div></div></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <a class="btn btn-primary btn-sm" href="${res.ticket_url}" target="_blank">Open ticket &amp; QR</a>
        <button class="btn btn-ghost btn-sm" id="again">Register another</button>
      </div>`;
      $("#again").onclick = () => { formWrap.hidden = true; };
      toast("Registration confirmed");
      loadEvents(); loadList();
    } catch (err: any) {
      $("#err").innerHTML = `<div class="errbox">${esc(err.message)}</div>`;
      btn.disabled = false; btn.textContent = "Register & send confirmation";
    }
  });

  // ---------- list
  let ROWS: any[] = [];
  // One-tap WhatsApp: opens WhatsApp with the confirmation text ready. The CL/ACL taps Send.
  function waLink(r: any) {
    let num = String(r.phone || "").replace(/\D/g, "");
    if (num.length === 10) num = "91" + num;
    const msg = `Hi ${r.name}, you are registered for ${r.event} at ALPHA Sports Fest. Ref: ${r.ref}. Show this QR at the gate: ${location.origin}/ticket/${r.token}`;
    return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
  }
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
      <a class="btn btn-primary btn-sm" href="${waLink(r)}" target="_blank" rel="noopener">WhatsApp</a>
      <button class="btn btn-ghost btn-sm" data-resend="${r.id}">Resend email</button>
      <button class="btn btn-danger btn-sm" data-del="${r.id}" data-ref="${esc(r.ref)}">Delete</button>
    </td></tr>`).join("") || `<tr><td colspan="7" class="muted" style="padding:24px">No registrations yet.</td></tr>`;
  }
  scope.on($("#listQ"), "input", paintList);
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
