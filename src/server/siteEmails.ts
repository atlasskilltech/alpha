/**
 * The site's other emails, in the website's look (mailTheme.ts):
 *  - pinEmail: the college PIN for the CL / ACL (after sign-up, and when the Admin makes a new PIN)
 *  - registrationEmail: "you are registered" with the entry pass link (the QR code is attached)
 *  - ticketLinksEmail: all entry passes of one email address ("send me my passes")
 *  - sponsorTeamEmail: a new sponsorship enquiry, to the sponsorship team
 *  - idResultEmail: the ID verification result (verified, or rejected with the reasons)
 */
import { BODY, button, card, DISPLAY, e, kv, label, shell, siteOf } from "./mailTheme";

const first = (name: string) => String(name || "").split(/\s+/)[0] || name;
const h1 = (t: string) =>
  `<h1 class="h1" style="margin:12px 0 0;font-family:${DISPLAY};font-weight:400;font-size:40px;line-height:1.05;letter-spacing:.5px;color:#ffffff;text-transform:uppercase">${t}</h1>`;
const para = (html: string) => `<p style="margin:14px 0 0;font-family:${BODY};font-size:15px;line-height:1.7;color:#c4d0e6">${html}</p>`;
const bigBox = (title: string, value: string, sub: string) => `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b1a3d;background-image:linear-gradient(135deg,#0b2a66,#0a0f1c);border:1px solid #38e1ff;border-radius:16px">
      <tr><td align="center" style="padding:24px 18px">
        <div style="font-family:${BODY};font-size:11px;letter-spacing:4px;color:#7fd8ff;font-weight:700;text-transform:uppercase">${title}</div>
        <div class="code" style="margin-top:10px;font-family:'Courier New',Courier,monospace;font-size:36px;font-weight:700;letter-spacing:6px;color:#38e1ff;text-shadow:0 0 12px rgba(56,225,255,.75),0 0 2px rgba(56,225,255,.9)"><span style="color:#38e1ff">${e(value)}</span></div>
        <div style="margin-top:10px;font-family:${BODY};font-size:12px;color:#8c9ab6">${sub}</div>
      </td></tr>
    </table>`;
const section = (inner: string, pad = "22px 32px 0") => `<tr><td class="pad" style="padding:${pad}">${inner}</td></tr>`;
const cardTitle = (t: string) => `<tr><td style="padding:18px 22px 4px;font-family:${DISPLAY};font-size:19px;letter-spacing:.5px;color:#ffffff;text-transform:uppercase">${t}</td></tr>`;

export interface PinInfo { name: string; email: string; role: string; college: string; pin: string; cl?: string; acl?: string }

/** The college PIN. newPin: made by the Admin (the old PIN stops working). */
export function pinEmail(r: PinInfo, siteUrl: string, newPin = false) {
  const site = siteOf(siteUrl), portal = `${site}/rep`;
  const subject = newPin ? `Your new ALPHA login PIN · ${r.college}` : `Welcome to ALPHA · Your college PIN`;
  const text = `Hi ${r.name},

${newPin ? `A new login PIN was made for ${r.college}. The old PIN no longer works.` : `${r.college} is registered for ALPHA Intercollegiate Sports Fest, with you as its ${r.role}.`}

YOUR COLLEGE PIN: ${r.pin}

The same PIN works for both the CL and the ACL. Log in at ${portal} with your email (${r.email}) and this PIN to register your college's participants.
Keep it private.

College: ${r.college}
${r.cl ? `CL: ${r.cl}\n` : ""}${r.acl ? `ACL: ${r.acl}\n` : ""}
ALPHA · Rule the Game
${site}`;
  const body = `
  ${section(`${label(newPin ? "New PIN" : "Registration successful")}
    ${h1(newPin ? `New PIN, ${e(first(r.name))}` : `Welcome, ${e(first(r.name))}!`)}
    ${para(newPin
      ? `A new login PIN was made for <b style="color:#ffffff">${e(r.college)}</b>. The old PIN no longer works.`
      : `<b style="color:#ffffff">${e(r.college)}</b> is now registered for <b style="color:#ffffff">ALPHA Intercollegiate Sports Fest</b>, with you as its ${e(r.role)}.`)}`, "34px 32px 8px")}
  ${section(bigBox("Your college PIN", r.pin, `Log in with <b style="color:#ffffff">${e(r.email)}</b> and this PIN. The same PIN works for the CL and the ACL. Keep it private.`))}
  ${section(card(`${cardTitle("College")}${kv("College", r.college)}${kv("Your role", r.role)}${r.cl ? kv("CL", r.cl) : ""}${r.acl ? kv("ACL", r.acl) : ""}
      <tr><td style="padding:0 0 14px"></td></tr>`))}
  <tr><td align="center" class="pad" style="padding:26px 32px 34px">${button(portal, "Log in to the CL / ACL portal")}</td></tr>`;
  const html = shell({ subject, preheader: `Your ALPHA college PIN is ${r.pin}`, tag: "CL / ACL", body, site,
    note: "You are receiving this email because this address is registered as the CL or ACL of a college on the ALPHA website." });
  return { subject, text, html };
}

export interface RegInfo { name: string; event: string; college: string; ref: string; team?: string; ticketUrl: string; qrAttached: boolean }

/** "You are registered" with the entry pass. */
export function registrationEmail(r: RegInfo, siteUrl: string) {
  const site = siteOf(siteUrl);
  const subject = `Your ALPHA registration: ${r.event}`;
  const text = `Hi ${r.name},

You are registered for ${r.event} at ALPHA Sports Fest.
College: ${r.college}${r.team ? `\nTeam: ${r.team}` : ""}
Reference ID: ${r.ref}

Your entry pass (QR code) and details:
${r.ticketUrl}

${r.qrAttached ? "Your QR code is attached as an image. Show it at the gate on event day." : "Show the QR code at the gate on event day."}

ALPHA · Rule the Game`;
  const body = `
  ${section(`${label("You're in")}
    ${h1(`See you on the field, ${e(first(r.name))}!`)}
    ${para(`You are registered for <b style="color:#ffffff">${e(r.event)}</b> at <b style="color:#ffffff">ALPHA Intercollegiate Sports Fest</b>.`)}`, "34px 32px 8px")}
  ${section(bigBox("Reference ID", r.ref, r.qrAttached ? "Your QR code is attached. Show it at the gate on event day." : "Show your QR code at the gate on event day."))}
  ${section(card(`${cardTitle("Registration")}${kv("Event", r.event)}${kv("Name", r.name)}${r.team ? kv("Team", r.team) : ""}${kv("College", r.college)}
      <tr><td style="padding:0 0 14px"></td></tr>`))}
  <tr><td align="center" class="pad" style="padding:26px 32px 34px">${button(r.ticketUrl, "Open my entry pass")}</td></tr>`;
  const html = shell({ subject, preheader: `You are registered for ${r.event}. Ref ${r.ref}`, tag: "ENTRY PASS", body, site,
    note: "You are receiving this email because you were registered for an event on the ALPHA website." });
  return { subject, text, html };
}

/** Every entry pass of one email address. */
export function ticketLinksEmail(name: string, rows: { event: string; ref: string; url: string }[], siteUrl: string) {
  const site = siteOf(siteUrl);
  const subject = "Your ALPHA entry passes";
  const text = `Hi ${name},

Here are your entry passes (each page has your QR code):

${rows.map((r) => `- ${r.event} (Ref ${r.ref}): ${r.url}`).join("\n")}

Show the QR code at the gate.

ALPHA · Rule the Game`;
  const list = rows.map((r) => `<tr><td style="padding:12px 22px;border-top:1px solid #1d2a4a">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td valign="middle"><div style="font-family:${BODY};font-size:14px;font-weight:700;color:#ffffff">${e(r.event)}</div>
        <div style="font-family:'Courier New',Courier,monospace;font-size:12px;color:#38e1ff;margin-top:3px">${e(r.ref)}</div></td>
      <td align="right" valign="middle"><a href="${e(r.url)}" style="font-family:${BODY};font-size:12px;font-weight:800;letter-spacing:2px;color:#38e1ff;text-decoration:none;text-transform:uppercase">Open pass &#8594;</a></td>
    </tr></table></td></tr>`).join("");
  const body = `
  ${section(`${label("Entry passes")}${h1(`Here you go, ${e(first(name))}`)}${para("Each pass has your QR code. Show it at the gate on event day.")}`, "34px 32px 8px")}
  ${section(card(`${cardTitle("Your events")}${list}`), "22px 32px 34px")}`;
  const html = shell({ subject, preheader: `${rows.length} entry pass${rows.length === 1 ? "" : "es"}`, tag: "ENTRY PASS", body, site,
    note: "You are receiving this email because someone asked the ALPHA website to send the entry passes of this address." });
  return { subject, text, html };
}

/** A new sponsorship enquiry, to the sponsorship team. */
export function sponsorTeamEmail(rows: [string, string][], message: string, name: string, siteUrl: string) {
  const site = siteOf(siteUrl);
  const body = `
  ${section(`${label("Sponsorship")}${h1("New enquiry")}${para(`A new sponsorship enquiry was sent from the ALPHA website. Reply to this email to answer ${e(name)}.`)}`, "34px 32px 8px")}
  ${section(card(`${cardTitle("Details")}${rows.map(([k, v]) => kv(k, v)).join("")}<tr><td style="padding:0 0 14px"></td></tr>`))}
  ${section(card(`${cardTitle("Message")}<tr><td style="padding:6px 22px 20px;font-family:${BODY};font-size:14px;line-height:1.7;color:#c4d0e6;white-space:pre-wrap">${e(message)}</td></tr>`))}
  <tr><td align="center" class="pad" style="padding:26px 32px 34px">${button(`${site}/admin`, "Open the admin portal")}</td></tr>`;
  return shell({ subject: "New sponsorship enquiry", preheader: `New sponsorship enquiry from ${name}`, tag: "SPONSORS", body, site,
    note: "Sent to the sponsorship team by the ALPHA website." });
}

export interface IdResultInfo { name: string; approved: boolean; reasons: string[]; byOffice: boolean; forPlayer?: string; college?: string }

/** ID verification result: Verified, or Rejected with the reasons and what to do. */
export function idResultEmail(r: IdResultInfo, siteUrl: string) {
  const site = siteOf(siteUrl);
  const subject = r.approved ? `ID verified · ALPHA` : `ID verification rejected · action needed · ALPHA`;
  const head = r.approved
    ? `${r.forPlayer ? `The ID documents of ${r.forPlayer} (a player in your entry) are` : "Your ID documents are"} verified${r.byOffice ? " by the fest office" : ""}. Nothing more is needed.`
    : `${r.forPlayer ? `The ID documents of ${r.forPlayer} (a player in your entry) were` : "Your ID documents were"} rejected${r.byOffice ? " by the fest office" : ""}.`;
  const fix = "Upload clear photos of the documents again where you registered (Government ID and printed college ID card), with the same name and date of birth as on the IDs.";
  const text = `Hi ${r.name},

${head}
${r.approved ? "" : `\nReason${r.reasons.length === 1 ? "" : "s"}:\n${r.reasons.map((x) => `- ${x}`).join("\n") || "- The documents could not be verified."}\n\n${fix}\n`}
ALPHA · Rule the Game
${site}`;
  const list = r.reasons.map((x) => `<tr><td style="padding:10px 22px;border-top:1px solid #1d2a4a;font-family:${BODY};font-size:14px;line-height:1.6;color:#ffd0d5">${e(x)}</td></tr>`).join("");
  const body = `
  ${section(`${label(r.approved ? "ID verified" : "Action needed")}
    ${h1(r.approved ? `You're verified, ${e(first(r.name))}` : `ID rejected, ${e(first(r.name))}`)}
    ${para(e(head))}`, "34px 32px 8px")}
  ${r.approved ? "" : section(card(`${cardTitle(`Reason${r.reasons.length === 1 ? "" : "s"}`)}${list || `<tr><td style="padding:10px 22px;font-family:${BODY};font-size:14px;color:#ffd0d5">The documents could not be verified.</td></tr>`}
      <tr><td style="padding:0 0 10px"></td></tr>`))}
  ${r.approved ? "" : section(para(e(fix)))}
  <tr><td class="pad" style="padding:26px 32px 34px"></td></tr>`;
  const html = shell({ subject, preheader: r.approved ? "Your ID documents are verified" : "Your ID documents were rejected: see why", tag: "ID CHECK", body, site,
    note: "You are receiving this email because this address was given for an ALPHA registration." });
  return { subject, text, html };
}
