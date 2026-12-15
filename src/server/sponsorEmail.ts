/**
 * The "we received your sponsorship enquiry" email sent to a sponsor, designed like the website
 * (dark blue, Anton / Impact headings, cyan accents). Email-safe: tables and inline styles only;
 * images are public files under media/email/ (uploaded to S3 with the other media).
 */
import { media } from "@/lib/media";

export interface SponsorEnquiry { name: string; email: string; phone: string; company: string; type: string; message: string }

export const SPONSOR_CONTACT = { name: "Hansika Shastri", role: "Vice President (Marketing & Sponsorship)", phone: "+91 77109 27479" };

const e = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const DISPLAY = "'Anton','Impact','Arial Narrow Bold','Arial Black',sans-serif";
const BODY = "'Inter','Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function sponsorConfirmation(r: SponsorEnquiry, siteUrl: string) {
  const site = (siteUrl || "https://alpha.atlasskilltech.app").replace(/\/+$/, "");
  const first = r.name.split(/\s+/)[0] || r.name;
  const tel = SPONSOR_CONTACT.phone.replace(/\s/g, "");
  const subject = "We received your sponsorship enquiry · ALPHA";
  const rows: [string, string][] = [["Name", r.name], ["Company", r.company], ["Email", r.email], ["Phone", r.phone]];

  const text = `Hi ${r.name},

Thank you for your interest in partnering with ALPHA Intercollegiate Sports Fest. We have received your sponsorship enquiry, and our sponsorship team will get in touch with you soon.

YOUR ENQUIRY
${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}
Type of sponsorship: ${r.type}
Message:
${r.message}

CONTACT PERSON
${SPONSOR_CONTACT.name}, ${SPONSOR_CONTACT.role}
${SPONSOR_CONTACT.phone}

${site}
ALPHA · Rule the Game`;

  const step = (n: string, title: string, body: string) => `
    <td class="col3" width="33%" valign="top" style="padding:0 6px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0f1830;border:1px solid #1d2a4a;border-radius:14px">
        <tr><td style="padding:16px 14px">
          <div style="font-family:${DISPLAY};font-size:26px;line-height:1;color:#38e1ff">${n}</div>
          <div style="font-family:${BODY};font-size:14px;font-weight:700;color:#ffffff;margin-top:8px">${title}</div>
          <div style="font-family:${BODY};font-size:12px;line-height:1.5;color:#8c9ab6;margin-top:4px">${body}</div>
        </td></tr>
      </table>
    </td>`;
  const photo = (i: number) => `
    <td width="33%" style="padding:0 4px">
      <img src="${media(`email/alpha-photo-${i}.jpg`)}" width="176" alt="ALPHA last year" style="display:block;width:100%;max-width:176px;height:auto;border-radius:12px;border:1px solid #1d2a4a">
    </td>`;

  const html = `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<title>${e(subject)}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;600;700&display=swap');
  body{margin:0;padding:0;background:#03050a}
  a{color:#38e1ff}
  @media (max-width:620px){
    .wrap{width:100%!important}
    .pad{padding-left:22px!important;padding-right:22px!important}
    .h1{font-size:34px!important}
    .col3{display:block!important;width:100%!important;padding:0 0 10px!important}
    .col3 img{max-width:100%!important}
  }
</style>
</head>
<body style="margin:0;padding:0;background:#03050a">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">Thank you, ${e(first)}! We have received your sponsorship enquiry for ${e(r.company)}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#03050a">
<tr><td align="center" style="padding:28px 12px">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:#0a0f1c;border:1px solid #1d2a4a;border-radius:20px;overflow:hidden">

  <!-- top bar -->
  <tr><td class="pad" style="padding:20px 32px;border-bottom:1px solid #1d2a4a">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="font-family:${DISPLAY};font-size:26px;letter-spacing:1px;color:#ffffff">ALPHA <span style="color:#38e1ff">&#9632;</span>
        <span style="font-family:${BODY};font-size:10px;letter-spacing:3px;color:#8c9ab6;font-weight:600">&nbsp;SPORTS FEST</span></td>
      <td align="right" style="font-family:${BODY};font-size:10px;letter-spacing:3px;color:#38e1ff;font-weight:700">SPONSORSHIPS</td>
    </tr></table>
  </td></tr>

  <!-- banner -->
  <tr><td style="padding:0;background:#0b2a66">
    <a href="${e(site)}" style="text-decoration:none"><img src="${media("email/sponsor-banner.jpg")}" width="600" alt="ALPHA Intercollegiate Sports Fest · Rule the Game"
      style="display:block;width:100%;max-width:600px;height:auto;border:0;color:#ffffff;font-family:${DISPLAY};font-size:30px"></a>
  </td></tr>

  <!-- thank you -->
  <tr><td class="pad" style="padding:34px 32px 8px">
    <div style="font-family:${BODY};font-size:12px;letter-spacing:4px;color:#38e1ff;font-weight:700;text-transform:uppercase">&#8212;&nbsp; Enquiry received</div>
    <h1 class="h1" style="margin:12px 0 0;font-family:${DISPLAY};font-weight:400;font-size:42px;line-height:1.05;letter-spacing:.5px;color:#ffffff;text-transform:uppercase">Thank you, ${e(first)}!</h1>
    <p style="margin:14px 0 0;font-family:${BODY};font-size:15px;line-height:1.7;color:#c4d0e6">
      Thank you for your interest in partnering with <b style="color:#ffffff">ALPHA Intercollegiate Sports Fest</b>.
      We have received your sponsorship enquiry, and our sponsorship team will get in touch with you soon.</p>
  </td></tr>

  <!-- the enquiry -->
  <tr><td class="pad" style="padding:22px 32px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0f1830;border:1px solid #1d2a4a;border-radius:16px">
      <tr><td style="padding:20px 22px 6px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
          <td style="font-family:${DISPLAY};font-size:20px;letter-spacing:.5px;color:#ffffff;text-transform:uppercase">Your enquiry</td>
          <td align="right"><span style="display:inline-block;padding:6px 14px;border:1px solid #38e1ff;border-radius:999px;font-family:${BODY};font-size:11px;letter-spacing:2px;font-weight:700;color:#38e1ff;text-transform:uppercase">${e(r.type)}</span></td>
        </tr></table>
      </td></tr>
      ${rows.map(([k, v]) => `<tr><td style="padding:7px 22px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
          <td width="34%" style="font-family:${BODY};font-size:13px;color:#8c9ab6">${e(k)}</td>
          <td style="font-family:${BODY};font-size:14px;color:#ffffff;font-weight:600;word-break:break-word">${e(v)}</td>
        </tr></table></td></tr>`).join("")}
      <tr><td style="padding:10px 22px 22px">
        <div style="font-family:${BODY};font-size:13px;color:#8c9ab6;margin-bottom:8px">Your message</div>
        <div style="font-family:${BODY};font-size:14px;line-height:1.65;color:#eaf2ff;white-space:pre-wrap;word-break:break-word;border-left:3px solid #38e1ff;background:#0a1226;padding:12px 14px;border-radius:0 10px 10px 0">${e(r.message)}</div>
      </td></tr>
    </table>
  </td></tr>

  <!-- what happens next -->
  <tr><td class="pad" style="padding:30px 26px 0">
    <div style="padding:0 6px 12px;font-family:${BODY};font-size:12px;letter-spacing:4px;color:#38e1ff;font-weight:700;text-transform:uppercase">&#8212;&nbsp; What happens next</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      ${step("01", "We review", "Our team goes through your proposal.")}
      ${step("02", "We call you", "We get in touch to talk it through.")}
      ${step("03", "Rule the game", "Your brand joins the ALPHA arena.")}
    </tr></table>
  </td></tr>

  <!-- contact person -->
  <tr><td class="pad" style="padding:26px 32px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b1a3d;background-image:linear-gradient(135deg,#0b2a66,#0a0f1c);border:1px solid #1d3b78;border-radius:16px">
      <tr><td style="padding:20px 22px">
        <div style="font-family:${BODY};font-size:11px;letter-spacing:3px;color:#38e1ff;font-weight:700;text-transform:uppercase">Contact person</div>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:12px"><tr>
          <td width="54" valign="middle"><div style="width:48px;height:48px;line-height:48px;border-radius:50%;background:#2f7bff;background-image:linear-gradient(140deg,#2f7bff,#38e1ff);text-align:center;font-family:${DISPLAY};font-size:18px;color:#ffffff">HS</div></td>
          <td valign="middle" style="padding-left:12px">
            <div style="font-family:${DISPLAY};font-size:20px;letter-spacing:.5px;color:#ffffff;text-transform:uppercase">${e(SPONSOR_CONTACT.name)}</div>
            <div style="font-family:${BODY};font-size:12px;letter-spacing:1px;color:#7fd8ff;text-transform:uppercase;font-weight:600">${e(SPONSOR_CONTACT.role)}</div>
          </td>
        </tr></table>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:16px"><tr><td style="border:1px solid #38e1ff;border-radius:999px">
          <a href="tel:${tel}" style="display:inline-block;padding:10px 20px;font-family:${BODY};font-size:15px;font-weight:700;letter-spacing:1px;color:#ffffff;text-decoration:none">&#9742;&nbsp; ${e(SPONSOR_CONTACT.phone)}</a>
        </td></tr></table>
      </td></tr>
    </table>
  </td></tr>

  <!-- last year's ALPHA -->
  <tr><td class="pad" style="padding:30px 28px 0">
    <div style="padding:0 4px 12px;font-family:${BODY};font-size:12px;letter-spacing:4px;color:#38e1ff;font-weight:700;text-transform:uppercase">&#8212;&nbsp; Last year&#39;s ALPHA</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${photo(1)}${photo(2)}${photo(3)}</tr></table>
  </td></tr>

  <!-- button -->
  <tr><td align="center" class="pad" style="padding:32px 32px 34px">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#2f7bff" style="border-radius:999px;background:#2f7bff;background-image:linear-gradient(90deg,#2f7bff,#38e1ff)">
      <a href="${e(site)}" style="display:inline-block;padding:15px 34px;font-family:${BODY};font-size:13px;font-weight:800;letter-spacing:3px;color:#03050a;text-decoration:none;text-transform:uppercase">Visit the ALPHA website</a>
    </td></tr></table>
  </td></tr>

  <!-- footer -->
  <tr><td class="pad" style="padding:20px 32px;border-top:1px solid #1d2a4a">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="font-family:${DISPLAY};font-size:16px;letter-spacing:1px;color:#ffffff;text-transform:uppercase">Rule the game</td>
      <td align="right" style="font-family:${BODY};font-size:11px;color:#8c9ab6"><a href="${e(site)}" style="color:#38e1ff;text-decoration:none">${e(site.replace(/^https?:\/\//, ""))}</a></td>
    </tr></table>
    <p style="margin:12px 0 0;font-family:${BODY};font-size:11px;line-height:1.6;color:#5f6c86">You are receiving this email because you sent a sponsorship enquiry on the ALPHA website. Reply to this email to reach our sponsorship team.</p>
  </td></tr>

</table>
</td></tr>
</table>
</body></html>`;
  return { subject, text, html };
}
