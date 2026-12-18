/**
 * Confirmations (email with the QR image) and the Google Sheets sync, ported from the original app.py.
 * Sending happens in the background; the outbox table records the result.
 *
 * Email goes through SendGrid (SENDGRID_API_KEY, sent from tech@atlasuniversity.edu.in, see sendgrid.ts);
 * without a SendGrid key, SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS/SMTP_FROM are used if set.
 * Nothing is sent on WhatsApp: the site uses email only.
 * Environment: PUBLIC_BASE_URL, FEST_NAME
 */
import nodemailer from "nodemailer";
import QRCode from "qrcode";
import { getSetting, nowIso, one, q, run, setSetting, type Row } from "./db";
import { sendgridMail, sendgridReady } from "./sendgrid";
import { registrationEmail } from "./siteEmails";

export const cfg = {
  get publicBase() { return (process.env.PUBLIC_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://alpha.atlasskilltech.app").replace(/\/+$/, ""); },
  get fest() { return process.env.FEST_NAME || "ALPHA Sports Fest"; },
  get smtpHost() { return process.env.SMTP_HOST || ""; },
  get smtpPort() { return Number(process.env.SMTP_PORT || 587); },
  get emailOn() { return sendgridReady() || Boolean(this.smtpHost); },
};

export const REG_SQL = `SELECT r.*, e.name AS event_name, e.kind AS kind, e.slug AS event_slug, e.description AS event_sport FROM alpha_registrations r
                        JOIN alpha_events e ON e.id = r.event_id`;

/** Runs work after the response is sent; errors are logged, never thrown. */
export function later(fn: () => Promise<unknown>) {
  setTimeout(() => { fn().catch((e) => console.error("[alpha] background task failed:", e)); }, 0);
}

// ------------------------------------------------------------------ email
type Attachment = { filename: string; content: Buffer };

export async function sendEmail(to: string, subject: string, text: string, attachments: Attachment[] = [], html?: string, bcc?: string[]) {
  if (sendgridReady()) {
    await sendgridMail({ to: [to], bcc, subject, text, html, attachments: attachments.map((a) => ({ ...a, type: "image/png" })) });
    return;
  }
  if (!cfg.smtpHost) throw new Error("Email not configured");
  const port = cfg.smtpPort;
  const t = nodemailer.createTransport({
    host: cfg.smtpHost, port, secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || "" } : undefined,
    connectionTimeout: 25000, greetingTimeout: 25000, socketTimeout: 25000,
  });
  await t.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER, to, ...(bcc?.length ? { bcc } : {}), subject, text, ...(html ? { html } : {}),
    attachments: attachments.map((a) => ({ filename: a.filename, content: a.content, contentType: "image/png" })),
  });
}

export function emailLater(to: string, subject: string, text: string, html?: string, bcc?: string[]) {
  later(() => sendEmail(to, subject, text, [], html, bcc));
}

/** Where a copy of every PIN email goes, to keep a record (PIN_COPY_EMAIL, default tech@atlasuniversity.edu.in). */
export const pinCopyTo = () => (process.env.PIN_COPY_EMAIL ?? "tech@atlasuniversity.edu.in").split(/[\s,;]+/).filter((x) => /.+@.+\..+/.test(x));

export function normalizePhone(p: string) {
  let d = String(p || "").replace(/\D/g, "");
  if (d.length === 10) d = "91" + d; // India default for 10-digit numbers
  if (d.length === 11 && d.startsWith("0")) d = "91" + d.slice(1);
  return d;
}

/** Confirmation channels: email only (WhatsApp is not used on this site). */
export async function getChannels(): Promise<string[]> {
  const raw = await getSetting("notify_channels");
  try { return raw ? (JSON.parse(raw) as string[]).filter((c) => c === "email") : ["email"]; } catch { return ["email"]; }
}

/** Creates outbox entries for each enabled channel and sends them in the background. */
export async function queueConfirmation(regId: number, only?: string[]) {
  const r = await one(REG_SQL + " WHERE r.id=?", [regId]);
  if (!r) return [];
  const ticketUrl = `${cfg.publicBase}/ticket/${r.token}`;
  let png: Buffer | null = null;
  try { png = await QRCode.toBuffer("ALPHA:" + r.token, { margin: 4, scale: 10, type: "png" }); } catch { png = null; }
  const attachments = png ? [{ filename: `ALPHA-${r.ref}-QR.png`, content: png }] : [];
  const { subject, text: body, html } = registrationEmail({ name: r.name, event: r.event_sport && r.event_slug !== "cl-meet" ? `${r.event_name} · ${r.event_sport}` : r.event_name, college: r.college, ref: r.ref,
    team: r.team_name || "", ticketUrl, qrAttached: Boolean(png) }, cfg.publicBase);

  const results: { channel: string; status: string; to: string }[] = [];
  for (const ch of only || (await getChannels())) {
    const to = r.email;
    const configured = cfg.emailOn;
    const status = configured ? "queued" : "not configured";
    const { id: oid } = await run("INSERT INTO alpha_outbox (registration_id,channel,to_addr,status,detail,created_at) VALUES (?,?,?,?,?,?)",
      [regId, ch, to, status, "", nowIso()]);
    if (configured) {
      later(async () => {
        let st: string;
        try {
          await sendEmail(to, subject, body, attachments, html);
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

/** Latest email delivery status per registration, e.g. "Email: sent". */
export async function notifyMap(): Promise<Record<number, string>> {
  const latest = new Map<string, { rid: number; st: string }>();
  for (const r of await q("SELECT registration_id, channel, status, id FROM alpha_outbox WHERE channel='email' ORDER BY id")) {
    latest.set(String(r.registration_id), { rid: r.registration_id, st: r.status });
  }
  const out: Record<number, string[]> = {};
  for (const { rid, st } of latest.values()) (out[rid] ||= []).push(`Email: ${st}`);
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

/** Posts to the sheet's Apps Script now and records the result ("tabs": the Dashboard / Scoring / … tabs). */
export async function pushSheetNow(payload: unknown, kind: "rows" | "tabs" = "rows") {
  const url = await getSetting("sheet_webhook");
  if (!url) return;
  let status: string;
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload), signal: AbortSignal.timeout(kind === "tabs" ? 60000 : 25000) });
    const text = (await res.text()).replace(/ /g, "");
    if (res.status >= 400 || !text.includes('"ok":true')) status = kind === "tabs" && text.includes('"ok":false') ? `failed: ${text.slice(0, 160)}` : "sent (no confirmation from script)";
    else if (kind === "tabs" && !text.includes('"tabs":')) status = "not updated: the sheet has the old script. Paste the new script and deploy a new version.";
    else status = "ok";
  } catch (e) {
    status = `failed: ${(e as Error).message || e}`;
  }
  await setSetting(kind === "tabs" ? "sheet_tabs_status" : "sheet_last_status", `${nowIso()} - ${status}`);
}

export async function pushSheet(payload: unknown) {
  if (!(await getSetting("sheet_webhook"))) return;
  later(() => pushSheetNow(payload));
}

export async function pushRegistration(regId: number) {
  const r = await one(REG_SQL + " WHERE r.id=?", [regId]);
  if (r) await pushSheet({ action: "upsert", rows: [sheetRow(r)] });
}
