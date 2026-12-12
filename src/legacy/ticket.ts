/* eslint-disable @typescript-eslint/no-explicit-any */
// Ticket: confirmation, QR code, download as PNG, and a clean print layout.
// Port of the original static/ticket.js.
import qrcode from "qrcode-generator";
import { api, esc, Scope, toast } from "./common";
import { celebrate } from "./celebrate";

export function initTicket(scope: Scope, token: string) {
  const isNew = new URLSearchParams(location.search).get("new") === "1";
  let T: any = null, alive = true;
  scope.add(() => { alive = false; document.querySelector(".cel")?.remove(); document.body.style.overflow = ""; });

  function qrDataUrl(text: string) {
    const qr = qrcode(0, "M");
    qr.addData(text); qr.make();
    return qr.createDataURL(8, 4);   // GIF data URL: prints and downloads reliably
  }
  function fmt(s: string) { return s ? s.replace("T", " ").slice(0, 16) : ""; }

  function passDetails(t: any): [string, string][] {
    const rows: [string, string][] = [
      ["Name", t.name], ["College", t.college], ["Email", t.email], ["Phone", t.phone],
    ];
    if (t.team_name) rows.push(["Team", t.team_name]);
    if (t.registered_by) rows.push(["Registered by", t.registered_by]);
    return rows;
  }

  function render(t: any) {
    T = t;
    const qr = qrDataUrl(t.qr_text);
    const ticketUrl = `${location.origin}/ticket/${t.token}`;
    const memberList = t.kind === "pair" ? t.members.filter((m: any) => m.role === "ACL") : t.members;
    const members = memberList.map((m: any) => `<div class="kv" style="grid-template-columns:1fr"><div><small>${esc(m.role || "Player")}</small><b>${esc(m.name)}</b></div></div>`).join("");
    const others = t.all_registrations.filter((r: any) => r.token !== t.token);
    const checked = t.checked_in_at ? `<span class="pill open">Checked in ${esc(fmt(t.checked_in_at))}</span>` : `<span class="pill">Not checked in yet</span>`;
    const notify = t.notify ? `<div class="muted" style="font-size:.85rem;margin-top:10px">Confirmation: ${esc(t.notify)}</div>` : "";

    document.getElementById("out")!.innerHTML = `
    ${isNew ? `<div class="confirm"><div class="tick">✓</div><div>
        <h3 style="font-size:1.8rem;color:#fff">You're registered</h3>
        <div class="muted">Confirmation for <b style="color:#fff">${esc(t.event)}</b>. Keep this page, or download the QR below.</div>
      </div></div>` : ""}
    <div class="card ticket pass-in">
      <div class="ticket-main">
        <span class="eyebrow">Entry pass</span>
        <h2 style="margin-top:10px">${esc(t.event)}</h2>
        <div class="ref" style="margin-top:10px">${esc(t.ref)}</div>
        <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">${checked}${t.venue ? `<span class="pill">${esc(t.venue)}</span>` : ""}</div>
        <div class="kv">${passDetails(t).map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v || "—")}</b></div>`).join("")}</div>
        ${members ? `<div class="section-title" style="font-size:1.1rem;margin:22px 0 10px">${t.kind === "pair" ? "ACL" : "Squad"}</div>${members}` : ""}
        <div class="score-row">
          <div class="card stat"><b>${t.points == null ? "—" : esc(t.points)}</b><span>Your score</span></div>
          <div class="card stat"><b>${t.event_rank ? "#" + t.event_rank : "—"}</b><span>Event rank${t.event_entries ? ` of ${t.event_entries}` : ""}</span></div>
          <div class="card stat"><b>${t.overall_rank ? "#" + t.overall_rank : "—"}</b><span>Overall</span></div>
        </div>
        ${notify}
        <div style="margin-top:22px;display:flex;gap:10px;flex-wrap:wrap">
          <a class="btn btn-ghost btn-sm" href="/leaderboard?ref=${esc(t.ref)}">Full leaderboard</a>
        </div>
        ${others.length ? `<div class="others"><div class="section-title" style="font-size:1.1rem;margin:0 0 8px">Other registrations</div>
          ${others.map((o: any) => `<a href="/ticket/${esc(o.token)}"><span>${esc(o.event)}</span><span class="muted">${esc(o.ref)}</span></a>`).join("")}</div>` : ""}
      </div>
      <div class="ticket-side">
        <div class="qr qr-reveal"><img src="${qr}" alt="QR code for ${esc(t.ref)}" width="210" height="210" style="width:100%;height:100%;image-rendering:pixelated"></div>
        <div class="ref" style="font-size:.85rem">${esc(t.ref)}</div>
        <div class="muted" style="font-size:.78rem;text-align:center;max-width:220px">Show this QR at the gate on event day</div>
        <div style="display:flex;flex-direction:column;gap:8px;width:100%;max-width:220px;margin-top:6px">
          <button class="btn btn-primary btn-sm" id="dlQr">Download QR (PNG)</button>
          <button class="btn btn-ghost btn-sm" id="printBtn">Print entry pass</button>
        </div>
      </div>
    </div>`;

    document.getElementById("printArea")!.innerHTML = `
    <div class="print-card">
      <div class="print-head"><b>ALPHA</b> Sports Fest · Entry Pass</div>
      <div class="print-body">
        <img src="${qr}" alt="QR code" class="print-qr">
        <div class="print-info">
          <div class="print-event">${esc(t.event)}</div>
          <div class="print-ref">${esc(t.ref)}</div>
          ${passDetails(t).map(([k, v]) => `<div><span>${esc(k)}:</span> ${esc(v || "—")}</div>`).join("")}
          ${t.kind === "pair" ? `<div><span>ACL:</span> ${esc((t.members.find((m: any) => m.role === "ACL") || {}).name || "")}</div>` : ""}
        </div>
      </div>
      <div class="print-foot">Show this QR code at the gate. Ticket: ${esc(ticketUrl)}</div>
    </div>`;
    document.title = `${t.event} · ALPHA ticket`;
    if (isNew) celebrate({ name: t.name, event: t.event, ref: t.ref, college: t.college, qrText: t.qr_text });

    document.getElementById("printBtn")!.onclick = () => window.print();
    document.getElementById("dlQr")!.onclick = downloadQr;
  }

  function downloadQr() {
    const img = new Image();
    img.onload = () => {
      const pad = 60, size = img.width * 2;
      const c = document.createElement("canvas");
      c.width = size + pad * 2; c.height = size + pad * 2 + 110;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, pad, pad, size, size);
      ctx.fillStyle = "#000000"; ctx.textAlign = "center";
      ctx.font = "bold 44px Arial"; ctx.fillText(T.event, c.width / 2, size + pad * 2 + 10);
      ctx.font = "34px monospace"; ctx.fillText(T.ref, c.width / 2, size + pad * 2 + 60);
      ctx.font = "26px Arial"; ctx.fillText("ALPHA Sports Fest · " + T.name, c.width / 2, size + pad * 2 + 100);
      c.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `ALPHA-${T.ref}-QR.png`;
        document.body.appendChild(a); a.click(); a.remove();
        toast("QR downloaded");
      }, "image/png");
    };
    img.src = qrDataUrl(T.qr_text);
  }

  (async function () {
    try {
      const t = await api(`/api/ticket/${encodeURIComponent(token)}`);
      if (alive) render(t);
    } catch {
      if (!alive) return;
      document.getElementById("out")!.innerHTML = `<div class="card panel"><h3>Ticket not found</h3>
      <p class="muted" style="margin:10px 0 20px">This link is not valid. Check your confirmation message or look up your tickets.</p>
      <a class="btn btn-primary" href="/my-tickets">Find my tickets</a></div>`;
    }
  })();
}
