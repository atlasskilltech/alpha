/**
 * Sends an email with the SendGrid Web API (https://api.sendgrid.com/v3/mail/send).
 * Needs SENDGRID_API_KEY. The sender is SENDGRID_FROM_EMAIL (a sender verified in SendGrid), else the address in
 * SMTP_FROM; SENDGRID_FROM_NAME names it (default: the fest name).
 */
const EMAIL_IN = /[^\s<>"]+@[^\s<>"]+\.[^\s<>"]+/;

export const sendgridReady = () => Boolean(process.env.SENDGRID_API_KEY);

function sender(fallback: string) {
  const raw = process.env.SENDGRID_FROM_EMAIL || process.env.SMTP_FROM || "";
  return (raw.match(EMAIL_IN) || [fallback])[0];
}

export async function sendgridMail(m: { to: string[]; subject: string; text: string; html: string; replyTo?: { email: string; name?: string } }) {
  const key = process.env.SENDGRID_API_KEY;
  if (!key) throw new Error("SENDGRID_API_KEY is not set");
  const body = {
    personalizations: [{ to: m.to.map((email) => ({ email })) }],
    from: { email: sender(m.to[0]), name: process.env.SENDGRID_FROM_NAME || process.env.FEST_NAME || "ALPHA Sports Fest" },
    ...(m.replyTo ? { reply_to: m.replyTo } : {}),
    subject: m.subject,
    content: [{ type: "text/plain", value: m.text }, { type: "text/html", value: m.html }],
  };
  const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`SendGrid ${res.status}: ${(await res.text()).slice(0, 200)}`);
}
