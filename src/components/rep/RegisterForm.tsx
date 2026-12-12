"use client";
import { useMemo, useState, type FormEvent } from "react";
import { StatusPill } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";
import { api, ApiError } from "@/lib/api";
import type { AlphaEvent, RepMe } from "@/lib/types";
import { cn, kindLabel } from "@/lib/utils";
import type { CelebrationPass } from "./Celebration";

const GROUP_ORDER = ["Indoor Sports", "Outdoor Sports", "Pre-Fest"];
const emptyPerson = { name: "", email: "", phone: "", dept_year: "" };

export function RegisterForm({
  events, me, initialSlug, onRegistered,
}: { events: AlphaEvent[]; me: RepMe; initialSlug?: string; onRegistered: (p: CelebrationPass) => void }) {
  const initial = events.find((e) => e.slug === initialSlug && e.reg_status === "open");
  const [slug, setSlug] = useState<string>(initial?.slug ?? "");
  const [p, setP] = useState(emptyPerson);
  const [team, setTeam] = useState("");
  const [members, setMembers] = useState<{ name: string; phone: string }[]>(() =>
    initial?.kind === "team" ? Array.from({ length: Math.max(initial.team_min - 1, 0) }, () => ({ name: "", phone: "" })) : [],
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const ev = events.find((e) => e.slug === slug);
  const groups = useMemo(() => {
    const m = new Map<string, AlphaEvent[]>();
    for (const e of events) {
      const g = e.is_clmeet ? "Pre-Fest" : e.group_name || "Other";
      m.set(g, [...(m.get(g) || []), e]);
    }
    const rank = (g: string) => (GROUP_ORDER.includes(g) ? GROUP_ORDER.indexOf(g) : 99);
    return [...m.entries()].sort((a, b) => rank(a[0]) - rank(b[0]));
  }, [events]);

  const pick = (e: AlphaEvent) => {
    if (e.reg_status !== "open") return;
    setSlug(e.slug);
    setErr("");
    if (e.kind === "team") {
      const need = Math.max(e.team_min - 1, 0);
      setMembers((m) => (m.length >= need && m.length <= e.team_max - 1 ? m : Array.from({ length: need }, (_, i) => m[i] || { name: "", phone: "" })));
    }
  };

  const filled = members.filter((m) => m.name.trim()).length;
  const total = filled + 1;
  const teamOk = !ev || ev.kind !== "team" || (total >= ev.team_min && total <= ev.team_max);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ev) return;
    setBusy(true); setErr("");
    try {
      const body =
        ev.kind === "individual" ? { event: ev.slug, participant: p }
        : ev.kind === "team" ? { event: ev.slug, participant: p, team_name: team, members: members.filter((m) => m.name.trim()) }
        : { event: ev.slug };
      const r = await api.rep.register(body);
      const who = ev.kind === "pair" ? me.cl.name : p.name;
      onRegistered({ token: r.token, ref: r.ref, event: ev.name, name: who, college: me.college, team_name: ev.kind === "team" ? team : undefined });
      setP(emptyPerson); setTeam(""); setMembers(ev.kind === "team" ? Array.from({ length: Math.max(ev.team_min - 1, 0) }, () => ({ name: "", phone: "" })) : []);
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : "Could not register. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const setPerson = (k: keyof typeof emptyPerson) => (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: e.target.value });

  return (
    <Card>
      <h2 className="font-display text-3xl uppercase tracking-wide text-white">Register a participant</h2>
      <p className="mt-1 text-sm text-mute">Choose an event. Only events with registration open can be selected.</p>

      <div className="mt-5 space-y-5">
        {groups.map(([g, list]) => (
          <div key={g}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-sky">{g}</p>
            <div className="grid grid-cols-2 gap-2 xl:grid-cols-3">
              {list.map((e) => {
                const open = e.reg_status === "open";
                return (
                  <button
                    key={e.id}
                    type="button"
                    disabled={!open}
                    onClick={() => pick(e)}
                    aria-pressed={slug === e.slug}
                    className={cn(
                      "flex flex-col items-start gap-2 rounded-xl border px-3.5 py-3 text-left transition",
                      slug === e.slug ? "border-sky bg-blue/20 shadow-[0_0_24px_-8px_rgba(90,209,255,0.9)]" : "border-white/10 bg-ink-2/70 hover:border-white/25",
                      !open && "cursor-not-allowed opacity-55 hover:border-white/10",
                    )}
                  >
                    <span className="flex w-full flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                      <span className="font-semibold text-white">{e.name}</span>
                      <span className="text-[11px] text-mute">{kindLabel(e.kind, e.team_min, e.team_max)}</span>
                    </span>
                    <StatusPill status={e.reg_status} className="scale-90 origin-left" />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {ev && (
        <form onSubmit={submit} className="mt-7 animate-fade-up space-y-4 border-t border-line pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-2xl uppercase tracking-wide text-white">{ev.name}</h3>
            <span className="text-xs text-mute">{kindLabel(ev.kind, ev.team_min, ev.team_max)}</span>
          </div>

          {ev.kind === "pair" ? (
            <div className="space-y-3">
              <p className="text-sm text-mute">CL Meet registers your college&apos;s CL and ACL together, as one pair on one ticket. No details to fill in.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {(["cl", "acl"] as const).map((k) => (
                  <div key={k} className="rounded-xl border border-white/10 bg-ink-2/70 p-3.5 text-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-sky">{k.toUpperCase()}</p>
                    {me[k].email ? (
                      <>
                        <p className="mt-1 font-semibold text-white">{me[k].name}</p>
                        <p className="truncate text-mute">{me[k].email} · {me[k].phone}</p>
                      </>
                    ) : (
                      <p className="mt-1 text-amber">Not signed up yet</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              {ev.kind === "team" && (
                <Field label="Team name"><Input required value={team} onChange={(e) => setTeam(e.target.value)} /></Field>
              )}
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky">{ev.kind === "team" ? "Captain" : "Participant"}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name"><Input required value={p.name} onChange={setPerson("name")} /></Field>
                <Field label="Email"><Input required type="email" value={p.email} onChange={setPerson("email")} /></Field>
                <Field label="Phone"><Input required type="tel" inputMode="tel" value={p.phone} onChange={setPerson("phone")} placeholder="10-digit mobile" /></Field>
                <Field label="Dept / Year"><Input value={p.dept_year} onChange={setPerson("dept_year")} placeholder="Optional" /></Field>
              </div>
              {ev.kind === "team" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky">Players</p>
                    <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", teamOk ? "bg-volt/15 text-volt" : "bg-amber/15 text-amber")}>
                      {total} of {ev.team_min === ev.team_max ? ev.team_min : `${ev.team_min}–${ev.team_max}`} players (incl. captain)
                    </span>
                  </div>
                  {members.map((m, i) => (
                    <div key={i} className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-2 sm:grid-cols-[1.5rem_1fr_1fr_auto]">
                      <span className="text-center font-mono text-xs text-mute">{i + 2}</span>
                      <Input placeholder="Player name" value={m.name} onChange={(e) => setMembers(members.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                      <Input
                        placeholder="Phone"
                        type="tel"
                        inputMode="tel"
                        className="col-start-2 sm:col-start-auto"
                        value={m.phone}
                        onChange={(e) => setMembers(members.map((x, j) => (j === i ? { ...x, phone: e.target.value } : x)))}
                      />
                      <button
                        type="button"
                        aria-label={`Remove player ${i + 2}`}
                        onClick={() => setMembers(members.filter((_, j) => j !== i))}
                        className="row-start-1 col-start-3 grid size-10 place-items-center rounded-full text-mute hover:bg-danger/15 hover:text-danger sm:row-start-auto sm:col-start-auto"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  {members.length + 1 < ev.team_max && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setMembers([...members, { name: "", phone: "" }])}>+ Add player</Button>
                  )}
                </div>
              )}
            </>
          )}

          {err && <p className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-2.5 text-sm text-red-200">{err}</p>}
          <div className="flex justify-end">
            <Button type="submit" size="lg" loading={busy} disabled={!teamOk}>
              Register for {ev.name}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
