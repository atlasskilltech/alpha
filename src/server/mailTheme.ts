/**
 * The shared look of every email the site sends: dark blue like the website, Anton / Impact headings, cyan accents,
 * the ALPHA banner on top. Email-safe: tables and inline styles only.
 */
import { media } from "@/lib/media";

export const e = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
export const DISPLAY = "'Anton','Impact','Arial Narrow Bold','Arial Black',sans-serif";
export const BODY = "'Inter','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
export const siteOf = (u: string) => (u || "https://alpha.atlasskilltech.app").replace(/\/+$/, "");

export const label = (t: string) =>
  `<div style="font-family:${BODY};font-size:12px;letter-spacing:4px;color:#38e1ff;font-weight:700;text-transform:uppercase">&#8212;&nbsp; ${t}</div>`;

export const button = (href: string, text: string) => `
  <table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#2f7bff" style="border-radius:999px;background:#2f7bff;background-image:linear-gradient(90deg,#2f7bff,#38e1ff)">
    <a href="${e(href)}" style="display:inline-block;padding:15px 34px;font-family:${BODY};font-size:13px;font-weight:800;letter-spacing:3px;color:#03050a;text-decoration:none;text-transform:uppercase">${text}</a>
  </td></tr></table>`;

export const card = (inner: string) => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0f1830;border:1px solid #1d2a4a;border-radius:16px">${inner}</table>`;

export const kv = (k: string, v: string) => `<tr><td style="padding:7px 22px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td width="36%" style="font-family:${BODY};font-size:13px;color:#8c9ab6">${e(k)}</td>
    <td style="font-family:${BODY};font-size:14px;color:#ffffff;font-weight:600;word-break:break-word">${e(v)}</td>
  </tr></table></td></tr>`;

export function shell(o: { subject: string; preheader: string; tag: string; body: string; site: string; note: string }) {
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

