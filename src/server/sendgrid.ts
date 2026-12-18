/**
 * Sends an email with the SendGrid Web API (https://api.sendgrid.com/v3/mail/send).
 * Needs SENDGRID_API_KEY. Emails are sent from tech@atlasuniversity.edu.in (a sender verified in SendGrid);
 * SENDGRID_FROM_EMAIL changes it and SENDGRID_FROM_NAME names it (default: the fest name).
 */
const EMAIL_IN = /[^\s<>"]+@[^\s<>"]+\.[^\s<>"]+/;

export const sendgridReady = () => Boolean(process.env.SENDGRID_API_KEY);

const DEFAULT_FROM = "tech@atlasuniversity.edu.in";
function sender() {
  return ((process.env.SENDGRID_FROM_EMAIL || "").match(EMAIL_IN) || [DEFAULT_FROM])[0];
}

export interface MailAttachment { filename: string; content: Buffer; type?: string }

export async function sendgridMail(m: {
  to: string[]; bcc?: string[]; subject: string; text: string; html?: string; replyTo?: { email: string; name?: string }; attachments?: MailAttachment[];
}) {
  const key = process.env.SENDGRID_API_KEY;
  if (!key) throw new Error("SENDGRID_API_KEY is not set");
  const body = {
    personalizations: [{ to: m.to.map((email) => ({ email })),
      ...(m.bcc?.filter((b) => !m.to.includes(b)).length ? { bcc: m.bcc.filter((b) => !m.to.includes(b)).map((email) => ({ email })) } : {}) }],
    from: { email: sender(), name: process.env.SENDGRID_FROM_NAME || process.env.FEST_NAME || "ALPHA Sports Fest" },
    ...(m.replyTo ? { reply_to: m.replyTo } : {}),
    subject: m.subject,
    content: [{ type: "text/plain", value: m.text }, ...(m.html ? [{ type: "text/html", value: m.html }] : [])],
    ...(m.attachments?.length ? { attachments: m.attachments.map((a) => ({
      filename: a.filename, content: a.content.toString("base64"), type: a.type || "application/octet-stream", disposition: "attachment",
    })) } : {}),
  };
  const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`SendGrid ${res.status}: ${(await res.text()).slice(0, 200)}`);
}
