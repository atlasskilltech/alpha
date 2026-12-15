/**
 * Confirmations (email with the QR image, WhatsApp template) and the Google Sheets sync,
 * ported from the original app.py. Sending happens in the background; the outbox table records the result.
 *
 * Environment: PUBLIC_BASE_URL, FEST_NAME, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM,
 *              WA_TOKEN, WA_PHONE_ID, WA_TEMPLATE
 */
import nodemailer from "nodemailer";
import QRCode from "qrcode";
import { getSetting, nowIso, one, q, run, setSetting, type Row } from "./db";

export const cfg = {
  get publicBase() { return (process.env.PUBLIC_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://alpha.atlasskilltech.app").replace(/\/+$/, ""); },
  get fest() { return process.env.FEST_NAME || "ALPHA Sports Fest"; },
  get smtpHost() { return process.env.SMTP_HOST || ""; },
  get smtpPort() { return Number(process.env.SMTP_PORT || 587); },
  get waToken() { return process.env.WA_TOKEN || ""; },
  get waPhoneId() { return process.env.WA_PHONE_ID || ""; },
  get waTemplate() { return process.env.WA_TEMPLATE || "alpha_registration_confirmation"; },
  get emailOn() { return Boolean(this.smtpHost); },
  get waOn() { return Boolean(this.waToken && this.waPhoneId); },
};

export const REG_SQL = `SELECT r.*, e.name AS event_name, e.kind AS kind, e.slug AS event_slug FROM alpha_registrations r
                        JOIN alpha_events e ON e.id = r.event_id`;

/** Runs work after the response is sent; errors are logged, never thrown. */
export function later(fn: () => Promise<unknown>) {
  setTimeout(() => { fn().catch((e) => console.error("[alpha] background task failed:", e)); }, 0);
}

// ------------------------------------------------------------------ email / WhatsApp
type Attachment = { filename: string; content: Buffer };

export async function sendEmail(to: string, subject: string, text: string, attachments: Attachment[] = []) {
  if (!cfg.smtpHost) throw new Error("SMTP not configured");
  const port = cfg.smtpPort;
  const t = nodemailer.createTransport({
    host: cfg.smtpHost, port, secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || "" } : undefined,
    connectionTimeout: 25000, greetingTimeout: 25000, socketTimeout: 25000,
  });
  await t.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER, to, subject, text,
    attachments: attachments.map((a) => ({ filename: a.filename, content: a.content, contentType: "image/png" })),
  });
}

export function emailLater(to: string, subject: string, text: string) {
  later(() => sendEmail(to, subject, text));
}

export function normalizePhone(p: string) {
  let d = String(p || "").replace(/\D/g, "");
  if (d.length === 10) d = "91" + d; // India default for 10-digit numbers
  if (d.length === 11 && d.startsWith("0")) d = "91" + d.slice(1);
  return d;
}

async function sendWhatsapp(to: string, params: string[]) {
  if (!cfg.waOn) throw new Error("WhatsApp not configured");
  const res = await fetch(`https://graph.facebook.com/v20.0/${cfg.waPhoneId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.waToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", to: normalizePhone(to), type: "template",
      template: { name: cfg.waTemplate, language: { code: "en" },
        components: [{ type: "body", parameters: params.map((p) => ({ type: "text", text: String(p) })) }] },
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error(`HTTP Error ${res.status}: ${(await res.text()).slice(0, 120)}`);
}

export async function getChannels(): Promise<string[]> {
  const raw = await getSetting("notify_channels");
  try { return raw ? JSON.parse(raw) : ["email", "whatsapp"]; } catch { return ["email", "whatsapp"]; }
}

/** Creates outbox entries for each enabled channel and sends them in the background. */
export async function queueConfirmation(regId: number, only?: string[]) {
  const r = await one(REG_SQL + " WHERE r.id=?", [regId]);
  if (!r) return [];
  const ticketUrl = `${cfg.publicBase}/ticket/${r.token}`;
  const subject = `Your ${cfg.fest} registration: ${r.event_name}`;
  let body = `Hi ${r.name},\n\nYou are registered for ${r.event_name} at ${cfg.fest}.\n`
    + `College: ${r.college}\nReference ID: ${r.ref}\n\n`
    + `Your entry pass (QR code) and details:\n${ticketUrl}\n\n`
    + `Show the QR code at the gate on event day.\n\nRule the Game - ALPHA`;
  const params = [r.name, r.event_name, r.ref, ticketUrl];
  let png: Buffer | null = null;
  try { png = await QRCode.toBuffer("ALPHA:" + r.token, { margin: 4, scale: 10, type: "png" }); } catch { png = null; }
  const attachments = png ? [{ filename: `ALPHA-${r.ref}-QR.png`, content: png }] : [];
  if (png) body = body.replace("Show the QR code at the gate", "Your QR code is attached as an image. Show it at the gate");

  const results: { channel: string; status: string; to: string }[] = [];
  for (const ch of only || (await getChannels())) {
    const to = ch === "email" ? r.email : r.phone;
    const configured = ch === "email" ? cfg.emailOn : cfg.waOn;
    const status = configured ? "queued" : "not configured";
    const { id: oid } = await run("INSERT INTO alpha_outbox (registration_id,channel,to_addr,status,detail,created_at) VALUES (?,?,?,?,?,?)",
      [regId, ch, to, status, "", nowIso()]);
    if (configured) {
      later(async () => {
        let st: string;
        try {
          if (ch === "email") await sendEmail(to, subject, body, attachments);
          else await sendWhatsapp(to, params);
          st = "sent";
        } catch (e) {
          st = "failed: " + String((e as Error).message || e).slice(0, 160);
        }
        await run("UPDATE alpha_outbox SET status=?, sent_at=? WHERE id=?", [st, nowIso(), oid]);
      });
    }
    results.push({ channel: ch, status, to });
  }
  return results;
}

/** Latest delivery status per registration, e.g. "Email: sent · WhatsApp: not configured". */
export async function notifyMap(): Promise<Record<number, string>> {
  const latest = new Map<string, { rid: number; ch: string; st: string }>();
  for (const r of await q("SELECT registration_id, channel, status, id FROM alpha_outbox ORDER BY id")) {
    latest.set(`${r.registration_id}|${r.channel}`, { rid: r.registration_id, ch: r.channel, st: r.status });
  }
  const out: Record<number, string[]> = {};
  for (const { rid, ch, st } of latest.values()) (out[rid] ||= []).push(`${ch === "whatsapp" ? "WhatsApp" : "Email"}: ${st}`);
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.join(" · ")]));
}

// ------------------------------------------------------------------ Google Sheets sync
export const SHEET_HEADERS = ["Ref", "Event", "Type", "Name", "Email", "Phone", "College", "Dept/Year",
  "Team", "Members", "Registered At", "Points", "Checked In At", "Token", "Registered By"];

export const parseMembers = (s: unknown): Row[] => { try { return JSON.parse(String(s || "[]")); } catch { return []; } };

export function sheetRow(r: Row): Record<string, unknown> {
  const members = parseMembers(r.members).map((m) => `${m.name || ""} (${m.role || m.email || ""})`.trim()).join("; ");
  return {
    Ref: r.ref, Event: r.event_name, Type: r.kind, Name: r.name, Email: r.email, Phone: r.phone, College: r.college,
    "Dept/Year": r.dept_year, Team: r.team_name, Members: members, "Registered At": r.created_at,
    Points: r.points === null || r.points === undefined ? "" : r.points,
    "Checked In At": r.checked_in_at || "", Token: r.token, "Registered By": r.registered_by || "",
  };
}

export async function pushSheet(payload: unknown) {
  const url = await getSetting("sheet_webhook");
  if (!url) return;
  later(async () => {
    let status: string;
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(25000) });
      const text = await res.text();
      status = res.status < 400 && text.replace(/ /g, "").includes('"ok":true') ? "ok" : "sent (no confirmation from script)";
    } catch (e) {
      status = `failed: ${(e as Error).message || e}`;
    }
    await setSetting("sheet_last_status", `${nowIso()} - ${status}`);
  });
}

export async function pushRegistration(regId: number) {
  const r = await one(REG_SQL + " WHERE r.id=?", [regId]);
  if (r) await pushSheet({ action: "upsert", rows: [sheetRow(r)] });
}
