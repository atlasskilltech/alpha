/* eslint-disable @typescript-eslint/no-explicit-any */
// Public leaderboard. Auto-refreshes every 15 seconds so the crowd sees live scores.
// Port of the original static/leaderboard.js.
import { api, esc, Scope, toast } from "./common";

export function initLeaderboard(scope: Scope) {
  let DATA: any = null, TAB = "overall", alive = true;
  let lastRef: string | null = null;
  scope.add(() => { alive = false; });
  const medal = (r: number) => r <= 3 ? `r${r}` : "";

  function table(rows: any[], label: string) {
    if (!rows.length) return `<div style="padding:30px" class="muted">No scores published yet for ${esc(label)}.</div>`;
    const meRef = new URLSearchParams(location.search).get("ref") || lastRef;
    return `<table class="lb-table"><thead><tr><th>Rank</th><th>${label === "overall" ? "Participant" : "Participant / Team"}</th><th>College</th><th>Points</th></tr></thead><tbody>
    ${rows.map((r) => `<tr class="${r.ref && r.ref === meRef ? "me-row" : ""}">
      <td><span class="rk ${medal(r.rank)}">${r.rank}</span></td>
      <td><b>${esc(r.name)}</b></td>
      <td class="muted">${esc(r.college || "")}</td>
      <td><span class="pts">${r.points}</span></td></tr>`).join("")}
    </tbody></table>`;
  }

  function renderTabs() {
    const tabs = [{ id: "overall", name: "Overall", status: "" }, ...DATA.events.map((e: any) => ({ id: e.slug, name: e.name, status: e.status }))];
    document.getElementById("tabs")!.innerHTML = tabs.map((t) =>
      `<button class="chip ${TAB === t.id ? "on" : ""}" data-t="${t.id}">${esc(t.name)}${t.status === "live" ? " ●" : ""}</button>`).join("");
    document.querySelectorAll<HTMLElement>("#tabs .chip").forEach((b) => b.onclick = () => { TAB = b.dataset.t!; render(); });
    document.getElementById("liveBadge")!.style.display = DATA.events.some((e: any) => e.status === "live") ? "" : "none";
  }

  function render() {
    renderTabs();
    if (TAB === "overall") {
      document.getElementById("board")!.innerHTML = table(DATA.overall.map((o: any) => ({ ...o, ref: null })), "overall");
    } else {
      const ev = DATA.events.find((e: any) => e.slug === TAB);
      document.getElementById("board")!.innerHTML = `<div style="padding:16px 16px 0"><b style="font-family:var(--display);font-size:1.6rem;color:#fff">${esc(ev.name)}</b>
      <span class="muted" style="margin-left:10px">${ev.rows.length} entries</span></div>` + table(ev.rows, ev.name);
    }
  }

  function showMe(me: any) {
    const box = document.getElementById("me")!;
    if (!me) { box.innerHTML = `<div class="errbox" style="margin-top:12px">Reference ID not found. Check your ticket and try again.</div>`; return; }
    box.innerHTML = `<div class="grid2" style="margin-top:14px">
    <div class="stat card" style="padding:18px"><b>${me.event_rank ? "#" + me.event_rank : "—"}</b><span>${esc(me.event)} rank${me.event_total ? ` of ${me.event_total}` : ""}</span></div>
    <div class="stat card" style="padding:18px"><b>${me.points ?? "—"}</b><span>${esc(me.name)}'s points · ${esc(me.event)}</span></div></div>`;
  }

  async function load() {
    try {
      const d = await api("/api/leaderboard" + (lastRef ? `?ref=${encodeURIComponent(lastRef)}` : ""));
      if (!alive) return;
      DATA = d;
      render();
      if (DATA.me) showMe(DATA.me);
    } catch { /* keep the last standings */ }
  }

  scope.on(document.getElementById("refBtn")!, "click", async () => {
    lastRef = (document.getElementById("refInput") as HTMLInputElement).value.trim().toUpperCase();
    if (!lastRef) return;
    try { const d = await api(`/api/leaderboard?ref=${encodeURIComponent(lastRef)}`); DATA = d; render(); showMe(d.me); }
    catch (e: any) { toast(e.message, "err"); }
  });

  const qRef = new URLSearchParams(location.search).get("ref");
  if (qRef) { (document.getElementById("refInput") as HTMLInputElement).value = qRef; lastRef = qRef.toUpperCase(); }
  load();
  scope.interval(load, 15000);
}
