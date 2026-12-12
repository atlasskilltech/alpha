/* eslint-disable @typescript-eslint/no-explicit-any */
// My Events: port of the inline script of the original static/my-tickets.html.
import { api, esc, Scope } from "./common";

function eventRows(rows: any[]) {
  return '<div class="others">' + rows.map((r) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 16px;border:1px solid var(--line);border-radius:12px;margin-bottom:10px">
      <span><b>${esc(r.event)}</b><br><span class="muted" style="font-size:.85rem">${esc(r.participant)}${r.checked_in ? " · checked in" : ""}</span></span>
      <span class="ref" style="font-size:.85rem">${esc(r.ref)}</span></div>`).join("") + "</div>";
}

export function initMyEvents(scope: Scope) {
  let alive = true;
  scope.add(() => { alive = false; });

  // CL / ACL: their college's events, no email needed
  (async function () {
    try {
      const me = await api("/api/rep/me");
      const rows: any[] = await api("/api/rep/registrations");
      if (!alive) return;
      document.getElementById("repTickets")!.hidden = false;
      document.getElementById("repTitle")!.textContent = me.college + " · My Events";
      document.getElementById("repList")!.innerHTML = rows.length
        ? '<div class="others">' + rows.map((r) => `<a href="/ticket/${esc(r.token)}">
          <span><b>${esc(r.name)}</b> · ${esc(r.event)}<br><span class="muted" style="font-size:.82rem">${esc(r.team_name ? "Team: " + r.team_name + " · " : "")}Registered by ${esc(r.registered_by || "CL/ACL")}</span></span>
          <span class="ref" style="font-size:.85rem">${esc(r.ref)}</span></a>`).join("") + "</div>"
        : '<div class="muted">No registrations for your college yet.</div>';
    } catch { /* not logged in as CL/ACL */ }
  })();

  // Participants: the events of the college registered with this email (only that college)
  scope.on(document.getElementById("f")!, "submit", async (e: Event) => {
    e.preventDefault();
    const btn = document.getElementById("sendBtn") as HTMLButtonElement, msg = document.getElementById("msg")!, res = document.getElementById("results")!;
    btn.disabled = true; btn.textContent = "Checking…"; res.innerHTML = ""; msg.innerHTML = "";
    try {
      const r = await api("/api/events/lookup?email=" + encodeURIComponent((document.getElementById("email") as HTMLInputElement).value.trim()));
      if (!r.found) { msg.innerHTML = `<div class="muted">${esc(r.message)}</div>`; }
      else {
        msg.innerHTML = `<div class="okbox">Events registered by <b>${esc(r.college)}</b></div>`;
        res.innerHTML = r.events.length ? eventRows(r.events) : '<div class="muted">No events yet.</div>';
      }
    } catch (err: any) { msg.innerHTML = `<div class="errbox">${esc(err.message)}</div>`; }
    finally { btn.disabled = false; btn.textContent = "Show my events"; }
  });
}
