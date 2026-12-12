"use client";
import jsQR from "jsqr";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { CheckinResult } from "@/lib/types";
import { playScan } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { TabTitle, errMsg } from "./shared";
import { people } from "./Registrations";

const IGNORE_MS = 20_000;

export function Checkin() {
  const toast = useToast();
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const raf = useRef(0);
  const seen = useRef(new Map<string, number>());
  const busy = useRef(false);
  const [camOn, setCamOn] = useState(false);
  const [code, setCode] = useState("");
  const [result, setResult] = useState<CheckinResult | null>(null);
  const [working, setWorking] = useState(false);

  const submit = useCallback(async (raw: string, fromCamera = false) => {
    const text = raw.trim();
    if (!text || busy.current) return;
    if (fromCamera) {
      const last = seen.current.get(text);
      if (last && Date.now() - last < IGNORE_MS) return; // same QR: keep the result on screen
      seen.current.set(text, Date.now());
    }
    busy.current = true; setWorking(true);
    try {
      const r = await api.admin.checkin(text);
      setResult(r);
      playScan(r.status);
      if (navigator.vibrate) navigator.vibrate(r.status === "granted" ? 80 : [60, 60, 60]);
    } catch (e) { toast(errMsg(e), "error"); } finally { busy.current = false; setWorking(false); }
  }, [toast]);

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setCamOn(false);
  }, []);

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { toast("Camera is not available. Use https, or upload a photo / type the code.", "error"); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      stream.current = s;
      const v = video.current!;
      v.srcObject = s;
      await v.play();
      setCamOn(true);
      const c = canvas.current!, ctx = c.getContext("2d", { willReadFrequently: true })!;
      const tick = () => {
        if (v.readyState === v.HAVE_ENOUGH_DATA) {
          const w = Math.min(640, v.videoWidth), h = Math.round((v.videoHeight / v.videoWidth) * w);
          c.width = w; c.height = h;
          ctx.drawImage(v, 0, 0, w, h);
          const img = ctx.getImageData(0, 0, w, h);
          const found = jsQR(img.data, w, h, { inversionAttempts: "dontInvert" });
          if (found?.data) submit(found.data, true);
        }
        raf.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (e) { toast("Camera blocked: " + errMsg(e), "error"); }
  };
  useEffect(() => stop, [stop]);

  const fromFile = async (f: File) => {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
      c.width = img.width * scale; c.height = img.height * scale;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const d = ctx.getImageData(0, 0, c.width, c.height);
      const found = jsQR(d.data, c.width, c.height);
      URL.revokeObjectURL(url);
      if (found?.data) submit(found.data);
      else { setResult({ status: "invalid", message: "No QR code found in that image. Try a clearer photo, or type the ticket code." }); playScan("invalid"); }
    };
    img.src = url;
  };

  const undo = async () => {
    const id = result?.registration?.id;
    if (!id) return;
    try { await api.admin.undoCheckin(id); toast("Check-in undone", "success"); setResult(null); seen.current.clear(); } catch (e) { toast(errMsg(e), "error"); }
  };

  const reg = result?.registration;
  const tone = result?.status === "granted" ? "green" : result?.status === "already" ? "amber" : "red";

  return (
    <div>
      <TabTitle title="Check-in / QR">Scan the participant&apos;s QR, upload a photo or screenshot of it, or type the ticket code (e.g. ALP-SW5M9G). Each QR is one event registration.</TabTitle>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Card className="space-y-4">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-line bg-ink">
            <video ref={video} playsInline muted className={cn("size-full object-cover", !camOn && "hidden")} />
            <canvas ref={canvas} className="hidden" />
            {!camOn && (
              <div className="absolute inset-0 grid place-items-center text-center">
                <div>
                  <div className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl border border-blue-2/40 bg-blue/15 text-3xl">⌗</div>
                  <p className="text-sm text-mute">Camera is off</p>
                </div>
              </div>
            )}
            {camOn && (
              <>
                <div className="pointer-events-none absolute inset-[12%] rounded-3xl border-2 border-sky/70 shadow-[0_0_0_999px_rgba(4,6,12,0.45)]" />
                <div className="pointer-events-none absolute inset-x-[12%] top-[12%] h-[5%] bg-gradient-to-b from-transparent via-sky/60 to-transparent motion-safe:animate-scan" />
              </>
            )}
            {working && <div className="absolute right-3 top-3 rounded-full bg-ink/80 px-3 py-1 text-xs text-sky">Checking…</div>}
          </div>
          <div className="flex flex-wrap gap-2">
            {camOn ? <Button variant="ghost" onClick={stop}>Stop camera</Button> : <Button onClick={start}>Start camera</Button>}
            <label className="inline-flex h-10 cursor-pointer items-center rounded-full border border-white/10 bg-white/5 px-5 text-sm font-semibold text-white hover:bg-white/10">
              Upload QR photo
              <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) fromFile(f); e.target.value = ""; }} />
            </label>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); submit(code); setCode(""); }} className="flex gap-2">
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="ALP-XXXXXX, ticket link or QR text" className="font-mono" />
            <Button type="submit" loading={working}>Check</Button>
          </form>
        </Card>

        <div aria-live="polite">
          {!result ? (
            <Card className="grid min-h-72 place-items-center text-center">
              <div>
                <p className="font-display text-3xl uppercase text-white/30">Waiting for a scan</p>
                <p className="mt-2 text-sm text-mute">The result stays here until the next different QR.</p>
              </div>
            </Card>
          ) : (
            <div className={cn("animate-pop overflow-hidden rounded-3xl border-2",
              tone === "green" && "border-volt bg-volt/10", tone === "amber" && "border-amber bg-amber/10", tone === "red" && "border-danger bg-danger/10")}>
              <div className={cn("px-6 py-6 sm:px-8", tone === "green" && "bg-volt text-ink", tone === "amber" && "bg-amber text-ink", tone === "red" && "bg-danger text-white")}>
                <p className="font-display text-4xl uppercase leading-none sm:text-5xl">
                  {result.status === "granted" ? "✓ Entry granted" : result.status === "already" ? "⚠ Already checked in" : "✕ Invalid"}
                </p>
                <p className="mt-2 text-sm font-semibold opacity-80">{result.message}</p>
              </div>
              {reg && (
                <div className="space-y-4 px-6 py-6 sm:px-8">
                  <div>
                    <p className="text-2xl font-bold text-white">{reg.team_name || reg.name}</p>
                    <p className="text-sm text-mute">{reg.event} · {reg.college} · <span className="font-mono text-sky">{reg.ref}</span></p>
                  </div>
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-mute">{people(reg).length > 1 ? `Team (${people(reg).length})` : "Participant"}</p>
                    <ul className="grid gap-1.5 sm:grid-cols-2">
                      {people(reg).map((p, i) => (
                        <li key={i} className="rounded-lg bg-ink/50 px-3 py-1.5 text-sm text-white">{p.name} <span className="text-[11px] uppercase text-sky">{p.role}</span></li>
                      ))}
                    </ul>
                  </div>
                  {reg.all_registrations.length > 1 && (
                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-mute">All registrations of this person</p>
                      <ul className="space-y-1 text-sm">
                        {reg.all_registrations.map((x) => (
                          <li key={x.ref} className="flex justify-between gap-3"><span className="text-white/85">{x.event} <span className="font-mono text-xs text-mute">{x.ref}</span></span>
                            <span className={x.checked_in_at ? "text-volt" : "text-mute"}>{x.checked_in_at ? `In ${x.checked_in_at.slice(11, 16)}` : "Not in"}</span></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="flex gap-2 pt-2">
                    {result.status === "granted" && <Button variant="ghost" size="sm" onClick={undo}>Undo check-in</Button>}
                    <Button variant="ghost" size="sm" onClick={() => setResult(null)}>Clear</Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
