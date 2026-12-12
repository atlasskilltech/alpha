import QRCode from "qrcode";

export const qrDataUrl = (text: string, size = 512) =>
  QRCode.toDataURL(text, { width: size, margin: 2, errorCorrectionLevel: "M", color: { dark: "#05070dff", light: "#ffffffff" } });

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });

function canvasToBlob(c: HTMLCanvasElement) {
  return new Promise<Blob>((res) => c.toBlob((b) => res(b!), "image/png"));
}

export interface PassInfo {
  qr_text: string;
  event: string;
  ref: string;
  name: string;
  college: string;
  team_name?: string;
}

/** Labelled QR PNG (Download QR button). */
export async function labelledQrBlob(p: PassInfo) {
  const c = document.createElement("canvas");
  c.width = 720; c.height = 920;
  const x = c.getContext("2d")!;
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#05070d"; x.textAlign = "center";
  x.font = "bold 44px Anton, Impact, sans-serif"; x.fillText("ALPHA SPORTS FEST", 360, 76);
  x.font = "600 30px 'Inter Variable', sans-serif"; x.fillStyle = "#2f6bff"; x.fillText(p.event.toUpperCase(), 360, 124);
  const qr = await loadImg(await qrDataUrl(p.qr_text, 560));
  x.drawImage(qr, 80, 150, 560, 560);
  x.fillStyle = "#05070d"; x.font = "bold 40px 'JetBrains Mono', monospace"; x.fillText(p.ref, 360, 770);
  x.font = "600 28px 'Inter Variable', sans-serif"; x.fillText(p.team_name || p.name, 360, 820);
  x.fillStyle = "#555"; x.font = "24px 'Inter Variable', sans-serif"; x.fillText(p.college, 360, 862);
  return canvasToBlob(c);
}

/** 1080×1350 share image (Share my pass). */
export async function shareImageBlob(p: PassInfo) {
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#04060c"); g.addColorStop(0.55, "#0c1530"); g.addColorStop(1, "#0a2a7a");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const glow = x.createRadialGradient(W / 2, 520, 40, W / 2, 520, 620);
  glow.addColorStop(0, "rgba(47,107,255,0.55)"); glow.addColorStop(1, "rgba(47,107,255,0)");
  x.fillStyle = glow; x.fillRect(0, 0, W, H);
  x.strokeStyle = "rgba(90,209,255,0.35)"; x.lineWidth = 3; x.strokeRect(40, 40, W - 80, H - 80);
  x.textAlign = "center";
  const chrome = x.createLinearGradient(0, 120, 0, 260);
  chrome.addColorStop(0, "#ffffff"); chrome.addColorStop(0.5, "#9fb4d9"); chrome.addColorStop(1, "#ffffff");
  x.fillStyle = chrome; x.font = "180px Anton, Impact, sans-serif"; x.fillText("ALPHA", W / 2, 260);
  x.fillStyle = "#5ad1ff"; x.font = "600 34px 'Inter Variable', sans-serif"; x.fillText("RULE THE GAME · ENTRY PASS", W / 2, 318);
  x.fillStyle = "#ffffff"; x.font = "72px Anton, Impact, sans-serif"; x.fillText(p.event.toUpperCase(), W / 2, 430);
  x.fillStyle = "#ffffff"; roundRect(x, W / 2 - 260, 480, 520, 520, 36); x.fill();
  const qr = await loadImg(await qrDataUrl(p.qr_text, 480));
  x.drawImage(qr, W / 2 - 240, 500, 480, 480);
  x.fillStyle = "#ffffff"; x.font = "600 52px 'Inter Variable', sans-serif"; x.fillText(p.team_name || p.name, W / 2, 1090);
  x.fillStyle = "#8b96b3"; x.font = "34px 'Inter Variable', sans-serif"; x.fillText(p.college, W / 2, 1144);
  x.fillStyle = "#5ad1ff"; x.font = "bold 48px 'JetBrains Mono', monospace"; x.fillText(p.ref, W / 2, 1230);
  return canvasToBlob(c);
}

function roundRect(x: CanvasRenderingContext2D, l: number, t: number, w: number, h: number, r: number) {
  x.beginPath();
  x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r);
  x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath();
}
