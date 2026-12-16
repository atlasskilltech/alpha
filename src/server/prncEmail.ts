/**
 * Emails to a PRNC, designed like the website and the sponsor email (dark blue, Anton / Impact headings,
 * cyan accents). Email-safe: tables and inline styles only. Sent with SendGrid from tech@atlasuniversity.edu.in.
 *  - prncCodeEmail: the PRNC Code, sent right after registering (and again from "Forgot your code?")
 *  - prncSummaryEmail: what the college has registered, sent after each final submit
 */
import { media } from "@/lib/media";

export const PRNC_FULL = "Participant Registration Non-Contingent";

const e = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const DISPLAY = "'Anton','Impact','Arial Narrow Bold','Arial Black',sans-serif";
const BODY = "'Inter','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const siteOf = (u: string) => (u || "https://alpha.atlasskilltech.app").replace(/\/+$/, "");

const label = (t: string) =>
  `<div style="font-family:${BODY};font-size:12px;letter-spacing:4px;color:#38e1ff;font-weight:700;text-transform:uppercase">&#8212;&nbsp; ${t}</div>`;

const button = (href: string, text: string) => `
  <table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#2f7bff" style="border-radius:999px;background:#2f7bff;background-image:linear-gradient(90deg,#2f7bff,#38e1ff)">
    <a href="${e(href)}" style="display:inline-block;padding:15px 34px;font-family:${BODY};font-size:13px;font-weight:800;letter-spacing:3px;color:#03050a;text-decoration:none;text-transform:uppercase">${text}</a>
  </td></tr></table>`;

const card = (inner: string) => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0f1830;border:1px solid #1d2a4a;border-radius:16px">${inner}</table>`;

const kv = (k: string, v: string) => `<tr><td style="padding:7px 22px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td width="36%" style="font-family:${BODY};font-size:13px;color:#8c9ab6">${e(k)}</td>
    <td style="font-family:${BODY};font-size:14px;color:#ffffff;font-weight:600;word-break:break-word">${e(v)}</td>
  </tr></table></td></tr>`;

function shell(o: { subject: string; preheader: string; tag: string; body: string; site: string; note: string }) {
  return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<title>${e(o.subject)}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;600;700&display=swap');
  body{margin:0;padding:0;background:#03050a}
  a{color:#38e1ff}
  @media (max-width:620px){
    .wrap{width:100%!important}
    .pad{padding-left:20px!important;padding-right:20px!important}
    .h1{font-size:32px!important}
    .code{font-size:30px!important;letter-spacing:2px!important}
  }
</style>
</head>
<body style="margin:0;padding:0;background:#03050a">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${e(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#03050a">
<tr><td align="center" style="padding:28px 12px">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:#0a0f1c;border:1px solid #1d2a4a;border-radius:20px;overflow:hidden">
  <tr><td class="pad" style="padding:20px 32px;border-bottom:1px solid #1d2a4a">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="font-family:${DISPLAY};font-size:26px;letter-spacing:1px;color:#ffffff">ALPHA <span style="color:#38e1ff">&#9632;</span>
        <span style="font-family:${BODY};font-size:10px;letter-spacing:3px;color:#8c9ab6;font-weight:600">&nbsp;SPORTS FEST</span></td>
      <td align="right" style="font-family:${BODY};font-size:10px;letter-spacing:3px;color:#38e1ff;font-weight:700">${e(o.tag)}</td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:0;background:#0b2a66">
    <a href="${e(o.site)}" style="text-decoration:none"><img src="${media("email/sponsor-banner.jpg")}" width="600" alt="ALPHA Intercollegiate Sports Fest · Rule the Game"
      style="display:block;width:100%;max-width:600px;height:auto;border:0;color:#ffffff;font-family:${DISPLAY};font-size:30px"></a>
  </td></tr>
  ${o.body}
  <tr><td class="pad" style="padding:20px 32px;border-top:1px solid #1d2a4a">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="font-family:${DISPLAY};font-size:16px;letter-spacing:1px;color:#ffffff;text-transform:uppercase">Rule the game</td>
      <td align="right" style="font-family:${BODY};font-size:11px;color:#8c9ab6"><a href="${e(o.site)}" style="color:#38e1ff;text-decoration:none">${e(o.site.replace(/^https?:\/\//, ""))}</a></td>
    </tr></table>
    <p style="margin:12px 0 0;font-family:${BODY};font-size:11px;line-height:1.6;color:#5f6c86">${o.note}</p>
  </td></tr>
</table>
</td></tr>
</table>
</body></html>`;
}

export interface PrncInfo { name: string; email: string; phone: string; college: string; city: string; code: string }

/** The PRNC Code email. reminder: sent again from "Forgot your code?". */
export function prncCodeEmail(r: PrncInfo, siteUrl: string, reminder = false) {
  const site = siteOf(siteUrl), portal = `${site}/prnc`;
  const first = r.name.split(/\s+/)[0] || r.name;
  const subject = reminder ? "Your PRNC Code · ALPHA" : "Welcome to ALPHA · Your PRNC Code";
  const text = `Hi ${r.name},

${reminder ? "Here is your PRNC Code, as requested." : `${r.college} is registered for ALPHA Intercollegiate Sports Fest, with you as its PRNC (${PRNC_FULL}).`}

YOUR PRNC CODE: ${r.code}

Log in at ${portal} with your email (${r.email}) and this code to register your college's participants for events, review them and submit.
Keep this code private.

College: ${r.college}${r.city ? `, ${r.city}` : ""}
PRNC: ${r.name} · ${r.phone}

ALPHA · Rule the Game
${site}`;

  const steps = [
    ["01", "Log in", `Open the PRNC portal and log in with your email and this code.`],
    ["02", "Add participants", "Choose Indoor / Outdoor events and fill in each participant or team."],
    ["03", "Review & submit", "Check everything on the review page, then press Final Submit."],
  ].map(([n, t, b]) => `<tr><td style="padding:0 0 10px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0f1830;border:1px solid #1d2a4a;border-radius:14px"><tr>
      <td width="58" valign="top" style="padding:14px 0 14px 16px;font-family:${DISPLAY};font-size:26px;line-height:1;color:#38e1ff">${n}</td>
      <td style="padding:14px 16px 14px 4px"><div style="font-family:${BODY};font-size:14px;font-weight:700;color:#ffffff">${t}</div>
        <div style="font-family:${BODY};font-size:12px;line-height:1.5;color:#8c9ab6;margin-top:3px">${b}</div></td>
    </tr></table></td></tr>`).join("");

  const body = `
  <tr><td class="pad" style="padding:34px 32px 8px">
    ${label(reminder ? "Your code" : "Registration successful")}
    <h1 class="h1" style="margin:12px 0 0;font-family:${DISPLAY};font-weight:400;font-size:40px;line-height:1.05;letter-spacing:.5px;color:#ffffff;text-transform:uppercase">${reminder ? `Here you go, ${e(first)}` : `Welcome, ${e(first)}!`}</h1>
    <p style="margin:14px 0 0;font-family:${BODY};font-size:15px;line-height:1.7;color:#c4d0e6">${reminder
      ? "Here is your PRNC Code. Use it with your email to log in to the PRNC portal."
      : `<b style="color:#ffffff">${e(r.college)}</b> is now registered for <b style="color:#ffffff">ALPHA Intercollegiate Sports Fest</b>, with you as its PRNC (${PRNC_FULL}).`}</p>
  </td></tr>
  <tr><td class="pad" style="padding:22px 32px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b1a3d;background-image:linear-gradient(135deg,#0b2a66,#0a0f1c);border:1px solid #38e1ff;border-radius:16px">
      <tr><td align="center" style="padding:24px 18px">
        <div style="font-family:${BODY};font-size:11px;letter-spacing:4px;color:#7fd8ff;font-weight:700;text-transform:uppercase">Your PRNC Code</div>
        <div class="code" style="margin-top:10px;font-family:'Courier New',Courier,monospace;font-size:36px;font-weight:700;letter-spacing:4px;color:#ffffff">${e(r.code)}</div>
        <div style="margin-top:10px;font-family:${BODY};font-size:12px;color:#8c9ab6">Log in with <b style="color:#ffffff">${e(r.email)}</b> and this code. Keep it private.</div>
      </td></tr>
    </table>
  </td></tr>
  <tr><td class="pad" style="padding:22px 32px 0">
    ${card(`<tr><td style="padding:18px 22px 4px;font-family:${DISPLAY};font-size:19px;letter-spacing:.5px;color:#ffffff;text-transform:uppercase">College profile</td></tr>
      ${kv("College", r.college)}${r.city ? kv("City", r.city) : ""}${kv("PRNC", r.name)}${kv("Email", r.email)}${kv("Phone", r.phone)}
      <tr><td style="padding:0 0 14px"></td></tr>`)}
  </td></tr>
  <tr><td class="pad" style="padding:28px 32px 0">
    <div style="padding:0 0 12px">${label("Next steps")}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${steps}</table>
  </td></tr>
  <tr><td align="center" class="pad" style="padding:22px 32px 34px">${button(portal, "Open the PRNC portal")}</td></tr>`;

  const html = shell({ subject, preheader: `Your PRNC Code is ${r.code}`, tag: "PRNC", body, site,
    note: "You are receiving this email because this address was used to register a college as PRNC on the ALPHA website." });
  return { subject, text, html };
}

export interface SummaryRow { event: string; group: string; ref: string; name: string; team: string; people: number }

/** Sent after a final submit: everything the college has registered so far. */
export function prncSummaryEmail(r: PrncInfo, rows: SummaryRow[], added: number, siteUrl: string) {
  const site = siteOf(siteUrl), portal = `${site}/prnc`;
  const first = r.name.split(/\s+/)[0] || r.name;
  const events = new Set(rows.map((x) => x.event)).size;
  const people = rows.reduce((n, x) => n + x.people, 0);
  const subject = `${r.college}: ${events} event${events === 1 ? "" : "s"}, ${people} participant${people === 1 ? "" : "s"} registered · ALPHA`;
  const text = `Hi ${r.name},

Your submission is saved: ${added} new entr${added === 1 ? "y" : "ies"} for ${r.college}.
Each participant (or team captain) gets their own QR entry pass by email.

YOUR COLLEGE NOW HAS
Events: ${events}
Participants: ${people}

${rows.map((x) => `- ${x.event}: ${x.team ? `${x.team} (captain ${x.name})` : x.name}, ${x.people} participant${x.people === 1 ? "" : "s"}, Ref ${x.ref}`).join("\n")}

You can log in any time at ${portal} with your email and PRNC Code (${r.code}) to see or change these until registration closes.

ALPHA · Rule the Game
${site}`;

  const stat = (n: number, l: string) => `<td width="50%" style="padding:0 6px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0f1830;border:1px solid #1d2a4a;border-radius:14px"><tr><td align="center" style="padding:18px 10px">
      <div style="font-family:${DISPLAY};font-size:38px;line-height:1;color:#38e1ff">${n}</div>
      <div style="font-family:${BODY};font-size:11px;letter-spacing:3px;color:#8c9ab6;font-weight:700;text-transform:uppercase;margin-top:6px">${l}</div>
    </td></tr></table></td>`;
  const list = rows.map((x) => `<tr><td style="padding:10px 22px;border-top:1px solid #1d2a4a">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td valign="top"><div style="font-family:${BODY};font-size:14px;font-weight:700;color:#ffffff">${e(x.event)}</div>
        <div style="font-family:${BODY};font-size:12px;color:#8c9ab6;margin-top:2px">${x.team ? `${e(x.team)} · captain ${e(x.name)}` : e(x.name)}</div></td>
      <td align="right" valign="top" style="white-space:nowrap"><div style="font-family:'Courier New',Courier,monospace;font-size:12px;color:#38e1ff">${e(x.ref)}</div>
        <div style="font-family:${BODY};font-size:12px;color:#8c9ab6;margin-top:2px">${x.people} participant${x.people === 1 ? "" : "s"}</div></td>
    </tr></table></td></tr>`).join("");

  const body = `
  <tr><td class="pad" style="padding:34px 32px 8px">
    ${label("Submission saved")}
    <h1 class="h1" style="margin:12px 0 0;font-family:${DISPLAY};font-weight:400;font-size:40px;line-height:1.05;letter-spacing:.5px;color:#ffffff;text-transform:uppercase">All set, ${e(first)}!</h1>
    <p style="margin:14px 0 0;font-family:${BODY};font-size:15px;line-height:1.7;color:#c4d0e6">Your submission for <b style="color:#ffffff">${e(r.college)}</b> is saved
      (${added} new entr${added === 1 ? "y" : "ies"}). Each participant, or team captain, gets their own QR entry pass by email.</p>
  </td></tr>
  <tr><td class="pad" style="padding:22px 26px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${stat(events, "Events")}${stat(people, "Participants")}</tr></table></td></tr>
  <tr><td class="pad" style="padding:22px 32px 0">
    ${card(`<tr><td style="padding:18px 22px 12px;font-family:${DISPLAY};font-size:19px;letter-spacing:.5px;color:#ffffff;text-transform:uppercase">Your college's registrations</td></tr>${list}`)}
  </td></tr>
  <tr><td class="pad" style="padding:18px 32px 0;font-family:${BODY};font-size:13px;line-height:1.6;color:#8c9ab6">
    You can log in any time with your email and PRNC Code <b style="color:#ffffff;font-family:'Courier New',Courier,monospace">${e(r.code)}</b> to see these, or change them until registration closes.</td></tr>
  <tr><td align="center" class="pad" style="padding:24px 32px 34px">${button(portal, "Open the PRNC portal")}</td></tr>`;

  const html = shell({ subject, preheader: `${events} events, ${people} participants registered for ${r.college}`, tag: "PRNC", body, site,
    note: "You are receiving this email because you are the PRNC for this college on the ALPHA website." });
  return { subject, text, html };
}
