"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import type { AlphaEvent, College } from "@/lib/types";
import { kindLabel } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input, Select } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { errMsg } from "./shared";

const blank = { name: "", email: "", phone: "", dept_year: "" };

export function ManualRegister({ colleges, events, onDone }: { colleges: College[]; events: AlphaEvent[]; onDone: () => void }) {
  const toast = useToast();
  const open = events.filter((e) => e.reg_open);
  const [cid, setCid] = useState("");
  const [slug, setSlug] = useState("");
  const [p, setP] = useState(blank);
  const [team, setTeam] = useState("");
  const [members, setMembers] = useState<{ name: string; phone: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const ev = open.find((e) => e.slug === slug);

  const pickEvent = (s: string) => {
    setSlug(s);
    const e = open.find((x) => x.slug === s);
    setMembers(e?.kind === "team" ? Array.from({ length: Math.max(0, e.team_min - 1) }, () => ({ name: "", phone: "" })) : []);
  };
  const submit = async () => {
    if (!cid || !ev) { toast("Choose a college and an open event", "error"); return; }
    setBusy(true);
    try {
      const r = await api.admin.registerForCollege(+cid, {
        event: ev.slug,
        participant: ev.kind === "pair" ? undefined : p,
        team_name: ev.kind === "team" ? team : undefined,
        members: ev.kind === "team" ? members : undefined,
      });
      toast(`${r.message} Ref ${r.ref}`, "success");
      setP(blank); setTeam(""); pickEvent(slug); onDone();
    } catch (e) { toast(errMsg(e), "error"); } finally { setBusy(false); }
  };
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: e.target.value });

  return (
    <Card>
      <h3 className="font-display text-2xl uppercase tracking-wide text-white">Register a participant for a college</h3>
      <p className="mt-1 text-sm text-mute">Manual entry for colleges that could not register online. Only events with Registration Open are listed.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="College">
          <Select value={cid} onChange={(e) => setCid(e.target.value)}>
            <option value="">Choose college…</option>
            {colleges.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Event" hint={ev ? kindLabel(ev.kind, ev.team_min, ev.team_max) : open.length ? undefined : "No event is open right now"}>
          <Select value={slug} onChange={(e) => pickEvent(e.target.value)}>
            <option value="">Choose event…</option>
            {open.map((e) => <option key={e.id} value={e.slug}>{e.name}</option>)}
          </Select>
        </Field>
      </div>
      {ev && ev.kind === "pair" && <p className="mt-4 rounded-xl bg-blue/10 px-4 py-3 text-sm text-sky">CL Meet registers the college&apos;s CL and ACL together, using their saved details.</p>}
      {ev && ev.kind !== "pair" && (
        <div className="mt-5 space-y-4">
          {ev.kind === "team" && <Field label="Team name"><Input value={team} onChange={(e) => setTeam(e.target.value)} /></Field>}
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky">{ev.kind === "team" ? "Captain" : "Participant"}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input placeholder="Full name" value={p.name} onChange={set("name")} />
            <Input placeholder="Email" type="email" value={p.email} onChange={set("email")} />
            <Input placeholder="Phone (10 digits)" inputMode="tel" value={p.phone} onChange={set("phone")} />
            <Input placeholder="Dept / Year (optional)" value={p.dept_year} onChange={set("dept_year")} />
          </div>
          {ev.kind === "team" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky">Players ({members.length + 1} of {ev.team_min}–{ev.team_max}, including captain)</p>
              {members.map((m, i) => (
                <div key={i} className="flex gap-2">
                  <Input placeholder={`Player ${i + 2} name`} value={m.name} onChange={(e) => setMembers(members.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                  <Input placeholder="Phone" inputMode="tel" value={m.phone} onChange={(e) => setMembers(members.map((x, j) => (j === i ? { ...x, phone: e.target.value } : x)))} />
                  <button type="button" disabled={members.length + 1 <= ev.team_min} onClick={() => setMembers(members.filter((_, j) => j !== i))}
                    className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/10 text-mute hover:text-danger disabled:opacity-30" aria-label="Remove player">✕</button>
                </div>
              ))}
              {members.length + 1 < ev.team_max && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setMembers([...members, { name: "", phone: "" }])}>+ Add player</Button>
              )}
            </div>
          )}
        </div>
      )}
      <Button className="mt-6" onClick={submit} loading={busy} disabled={!ev || !cid}>Register</Button>
    </Card>
  );
}
