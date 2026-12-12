export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

export const fmtPoints = (p: number | null | undefined) =>
  p === null || p === undefined ? "–" : Number.isInteger(p) ? String(p) : p.toFixed(1);

export function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function kindLabel(kind: string, min: number, max: number) {
  if (kind === "individual") return "Solo · 1 player";
  if (kind === "pair") return "CL + ACL pair";
  return min === max ? `Team · ${min} players` : `Team · ${min}–${max} players`;
}

export function download(filename: string, data: string | Blob, type = "text/plain") {
  const blob = typeof data === "string" ? new Blob([data], { type }) : data;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const siteOrigin = () =>
  process.env.NEXT_PUBLIC_SITE_URL || (typeof location !== "undefined" ? location.origin : "");

/** Text for the free WhatsApp share button (wa.me link with the message ready). */
export function whatsappLink(r: { name: string; event: string; ref: string; token: string; phone: string; college: string }) {
  const text =
    `Hi ${r.name}, you are registered for ${r.event} at ALPHA Sports Fest.\n` +
    `College: ${r.college}\nReference ID: ${r.ref}\n\n` +
    `Your entry pass (QR code): ${siteOrigin()}/ticket/${r.token}\n\nShow the QR code at the gate. Rule the Game – ALPHA`;
  let d = (r.phone || "").replace(/\D/g, "");
  if (d.length === 10) d = "91" + d;
  if (d.length === 11 && d.startsWith("0")) d = "91" + d.slice(1);
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}
