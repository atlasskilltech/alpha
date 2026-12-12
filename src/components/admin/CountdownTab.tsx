"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card, Spinner } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { TabTitle, Toggle, errMsg, useLoad } from "./shared";

/** Interpret "YYYY-MM-DDTHH:mm" as India time (UTC+5:30). */
function istMs(v: string) {
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - 5.5 * 3600 * 1000 : null;
}
function left(ms: number) {
  if (ms <= 0) return "IT'S ON!";
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h ${Math.floor((s % 3600) / 60)}m ${s % 60}s`;
}

export function CountdownTab() {
  const toast = useToast();
  const cd = useLoad(() => api.admin.countdown());
  const [f, setF] = useState({ enabled: false, label: "Fest starts in", target: "" });
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (cd.data) setF({ enabled: cd.data.enabled, label: cd.data.label, target: cd.data.target_local }); }, [cd.data]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const save = async () => {
    setBusy(true);
    try { await api.admin.saveCountdown(f); toast("Countdown saved. The homepage updates within a minute.", "success"); cd.reload(); } catch (e) { toast(errMsg(e), "error"); } finally { setBusy(false); }
  };
  if (!cd.data) return <Spinner />;
  const target = istMs(f.target);
  return (
    <div>
      <TabTitle title="Countdown">A live countdown bar under the hero on the homepage. Saving starts the progress bar from that moment. Past dates are refused.</TabTitle>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-5">
          <Toggle checked={f.enabled} onChange={(v) => setF({ ...f, enabled: v })} label={f.enabled ? "Countdown is on" : "Countdown is off"} />
          <Field label="Text"><Input value={f.label} maxLength={60} onChange={(e) => setF({ ...f, label: e.target.value })} /></Field>
          <Field label="Date and time (India time, IST)"><Input type="datetime-local" value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} className="[color-scheme:dark]" /></Field>
          <Button onClick={save} loading={busy}>Save</Button>
        </Card>
        <Card className="grid place-items-center text-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-sky">Preview</p>
            <p className="mt-3 text-sm uppercase tracking-widest text-mute">{f.label || "Fest starts in"}</p>
            <p className="mt-2 font-display text-4xl text-white sm:text-5xl">{target ? left(target - now) : "—"}</p>
            {!f.enabled && <p className="mt-3 text-xs text-amber">Hidden on the homepage while switched off.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}
