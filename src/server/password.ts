/**
 * Password/PIN hashes in the same format as the original app (werkzeug generate_password_hash),
 * e.g. "scrypt:32768:8:1$<salt>$<hex>", so hashes made by either app can be checked by the other.
 */
import { pbkdf2, randomInt, scrypt, timingSafeEqual } from "node:crypto";

const SALT_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const salt = (n = 16) => Array.from({ length: n }, () => SALT_CHARS[randomInt(SALT_CHARS.length)]).join("");

const scryptHex = (pw: string, s: string, n: number, r: number, p: number) =>
  new Promise<string>((res, rej) =>
    scrypt(pw, s, 64, { N: n, r, p, maxmem: 132 * n * r * p }, (e, k) => (e ? rej(e) : res(k.toString("hex")))));

const pbkdf2Hex = (pw: string, s: string, iters: number, digest: string) =>
  new Promise<string>((res, rej) => {
    const len = digest === "sha512" ? 64 : digest === "sha1" ? 20 : 32;
    pbkdf2(pw, s, iters, len, digest, (e, k) => (e ? rej(e) : res(k.toString("hex"))));
  });

export async function hashPassword(pw: string): Promise<string> {
  const s = salt();
  return `scrypt:32768:8:1$${s}$${await scryptHex(pw, s, 32768, 8, 1)}`;
}

export async function checkPassword(stored: string, pw: string): Promise<boolean> {
  const [method, s, hex] = String(stored || "").split("$");
  if (!method || s === undefined || !hex) return false;
  const parts = method.split(":");
  let got: string;
  try {
    if (parts[0] === "scrypt") got = await scryptHex(pw, s, Number(parts[1] || 32768), Number(parts[2] || 8), Number(parts[3] || 1));
    else if (parts[0] === "pbkdf2") got = await pbkdf2Hex(pw, s, Number(parts[2] || 600000), parts[1] || "sha256");
    else return false;
  } catch { return false; }
  const a = Buffer.from(got), b = Buffer.from(hex);
  return a.length === b.length && timingSafeEqual(a, b);
}
