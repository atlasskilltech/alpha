"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { PageTitle } from "@/components/site/PageShell";
import { useRep } from "@/components/site/useRep";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, Empty, Spinner } from "@/components/ui/Card";
import { Input } from "@/components/ui/Field";
import { api, ApiError } from "@/lib/api";
import type { Paragraph, Registration } from "@/lib/types";

type Lookup = Awaited<ReturnType<typeof api.lookupEvents>>;

export function MyEvents() {
  const { me, loading } = useRep();
  const [paras, setParas] = useState<Paragraph[]>([]);
  useEffect(() => { api.content().then((c) => setParas(c["my-events"] || [])).catch(() => {}); }, []);

  return (
    <>
      <PageTitle eyebrow={me ? me.college : "Participants"} title={<>My <span className="text-sky">Events</span></>}>
        {me ? "Every participant your college has registered, with their entry passes." : "Enter your email to see the events your college has registered you for."}
      </PageTitle>
      {paras.length > 0 && (
        <div className="-mt-4 mb-8 max-w-2xl space-y-3 text-mute">
          {paras.map((p) => <p key={p.id}>{p.body}</p>)}
        </div>
      )}
      {loading ? <div className="grid place-items-center py-16"><Spinner /></div> : me ? <CollegeList /> : <EmailLookup />}
    </>
  );
}

function CollegeList() {
  const [rows, setRows] = useState<Registration[] | null>(null);
  useEffect(() => { api.rep.registrations().then(setRows).catch(() => setRows([])); }, []);
  if (!rows) return <div className="grid place-items-center py-16"><Spinner /></div>;
  if (!rows.length)
    return (
      <Empty>
        No registrations yet. <Link href="/rep" className="text-sky hover:underline">Register participants</Link>.
      </Empty>
    );
  return (
    <div className="grid animate-fade-up gap-3 sm:grid-cols-2">
      {rows.map((r) => (
        <Link
          key={r.id}
          href={`/ticket/${r.token}`}
          className="group flex flex-col justify-between gap-3 rounded-2xl border border-line bg-panel/80 p-4 transition hover:-translate-y-0.5 hover:border-sky/50 hover:shadow-[0_20px_50px_-25px_rgba(47,107,255,0.8)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-[0.2em] text-sky">{r.event}</p>
              <p className="mt-1 truncate text-lg font-semibold text-white">{r.team_name || r.name}</p>
            </div>
            {r.checked_in_at ? <Badge tone="green">Checked in</Badge> : <Badge>Pending</Badge>}
          </div>
          <div className="flex items-center justify-between">
            <span className="font-mono text-sm text-sky">{r.ref}</span>
            <span className="text-sm text-mute transition group-hover:text-white">Open pass →</span>
          </div>
        </Link>
      ))}
    </div>
  );
}

function EmailLookup() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Lookup | null>(null);
  const [err, setErr] = useState("");
  const [sendMsg, setSendMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [sending, setSending] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(""); setRes(null); setSendMsg(null);
    try { setRes(await api.lookupEvents(email.trim())); }
    catch (x) { setErr(x instanceof ApiError ? x.message : "Could not look up. Try again."); }
    finally { setBusy(false); }
  };
  const sendLinks = async () => {
    setSending(true);
    try {
      const r = await api.sendTicketLinks(email.trim());
      setSendMsg({ text: r.message || "Sent.", ok: true });
    } catch (x) {
      const msg = x instanceof ApiError ? String(x.data.message || x.message) : "Could not send. Try again.";
      setSendMsg({ text: msg, ok: false });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="animate-fade-up">
        <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@college.edu" aria-label="Email" className="h-12 text-base" />
          <Button type="submit" size="lg" loading={busy} className="shrink-0">Find my events</Button>
        </form>
        <p className="mt-3 text-xs text-mute">QR codes are never shown here. They are sent to your email, or ask your CL/ACL.</p>
        {err && <p className="mt-4 rounded-xl border border-danger/40 bg-danger/10 px-4 py-2.5 text-sm text-red-200">{err}</p>}
      </Card>

      {res && !res.found && <Empty>{res.message || "No events found for this email."} Ask your college CL/ACL to register you.</Empty>}

      {res?.found && (
        <Card className="animate-fade-up">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-sky">College</p>
              <h2 className="font-display text-3xl uppercase tracking-wide text-white">{res.college}</h2>
            </div>
            <Button variant="outline" onClick={sendLinks} loading={sending}>Email me my ticket links</Button>
          </div>
          {sendMsg && (
            <p className={sendMsg.ok ? "mt-4 rounded-xl border border-volt/40 bg-volt/10 px-4 py-2.5 text-sm text-volt" : "mt-4 rounded-xl border border-amber/40 bg-amber/10 px-4 py-2.5 text-sm text-amber"}>
              {sendMsg.text}
            </p>
          )}
          {res.events && res.events.length ? (
            <>
              <div className="mt-5 hidden overflow-x-auto sm:block">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wider text-mute">
                    <tr className="border-b border-line">
                      <th className="py-2 pr-4 font-semibold">Event</th>
                      <th className="py-2 pr-4 font-semibold">Participant / team</th>
                      <th className="py-2 pr-4 font-semibold">Ref</th>
                      <th className="py-2 font-semibold">Entry</th>
                    </tr>
                  </thead>
                  <tbody>
                    {res.events.map((e) => (
                      <tr key={e.ref} className="border-b border-line/60 last:border-0">
                        <td className="py-3 pr-4 font-semibold text-white">{e.event}</td>
                        <td className="py-3 pr-4 text-white/85">{e.participant}</td>
                        <td className="py-3 pr-4 font-mono text-sky">{e.ref}</td>
                        <td className="py-3">{e.checked_in ? <Badge tone="green">Checked in</Badge> : <Badge>Pending</Badge>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="mt-5 space-y-2 sm:hidden">
                {res.events.map((e) => (
                  <li key={e.ref} className="rounded-xl border border-white/10 bg-ink-2/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{e.event}</span>
                      {e.checked_in ? <Badge tone="green">In</Badge> : <Badge>Pending</Badge>}
                    </div>
                    <p className="text-sm text-white/80">{e.participant}</p>
                    <p className="font-mono text-xs text-sky">{e.ref}</p>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <Empty className="mt-5">Your college has not registered for any events yet.</Empty>
          )}
        </Card>
      )}

      <div className="flex flex-wrap gap-3 text-sm text-mute">
        Are you a CL or ACL? <LinkButton href="/rep" size="sm" variant="ghost">Log in to see every participant</LinkButton>
      </div>
    </div>
  );
}
