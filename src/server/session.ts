/**
 * Login session in a signed cookie, like Flask's session: { admin, role, rep: { college_id, role }, prnc: { id } }.
 * HttpOnly, SameSite=Lax, ends when the browser closes. The signing key is ALPHA_SECRET, or a random key
 * created once and kept in the settings table.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getSetting, setSetting } from "./db";

export interface SessionData {
  admin?: boolean;
  role?: "super" | "dept";
  email?: string; // set when an admin signed in with Google
  rep?: { college_id: number; role: "CL" | "ACL" };
  prnc?: { id: number };
}

const COOKIE = "alpha_session";
let secretPromise: Promise<string> | null = null;

function secret() {
  if (process.env.ALPHA_SECRET) return Promise.resolve(process.env.ALPHA_SECRET);
  secretPromise ||= (async () => {
    let s = await getSetting("session_secret");
    if (!s) { s = randomBytes(32).toString("hex"); await setSetting("session_secret", s); }
    return s;
  })().catch((e) => { secretPromise = null; throw e; });
  return secretPromise;
}

const sign = (data: string, key: string) => createHmac("sha256", key).update(data).digest("base64url");

export async function readSession(req: Request): Promise<SessionData> {
  const raw = (req.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(COOKIE + "="));
  if (!raw) return {};
  const [data, sig] = raw.slice(COOKIE.length + 1).split(".");
  if (!data || !sig) return {};
  const want = Buffer.from(sign(data, await secret())), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return {};
  try { return JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as SessionData; } catch { return {}; }
}

export async function sessionCookie(s: SessionData, req: Request): Promise<string> {
  const https = (req.headers.get("x-forwarded-proto") || new URL(req.url).protocol.replace(":", "")) === "https";
  const empty = !s.admin && !s.rep && !s.prnc;
  const base = `Path=/; HttpOnly; SameSite=Lax${https ? "; Secure" : ""}`;
  if (empty) return `${COOKIE}=; ${base}; Max-Age=0`;
  const data = Buffer.from(JSON.stringify(s)).toString("base64url");
  return `${COOKIE}=${data}.${sign(data, await secret())}; ${base}`;
}
