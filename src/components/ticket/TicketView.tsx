"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, Spinner } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import type { Ticket } from "@/lib/types";
import { cn, fmtPoints, ordinal, whatsappLink } from "@/lib/utils";
import { downloadQr, sharePass } from "./passActions";
import { QrImage } from "./QrImage";

export function TicketView({ token }: { token: string }) {
  const toast = useToast();
  const [t, setT] = useState<Ticket | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing" | "error">("loading");
  const [busy, setBusy] = useState<"" | "dl" | "share">("");

  useEffect(() => {
    let live = true;
    api.ticket(token)
      .then((x) => { if (live) { setT(x); setState("ok"); } })
      .catch((e) => live && setState(e instanceof ApiError && e.status === 404 ? "missing" : "error"));
    return () => { live = false; };
  }, [token]);

  if (state === "loading") return <div className="grid place-items-center py-24"><Spinner /></div>;
  if (state !== "ok" || !t)
    return (
      <div className="mx-auto max-w-md animate-fade-up py-16 text-center">
        <p className="font-metal text-8xl text-white/10">?</p>
        <h1 className="mt-2 font-display text-4xl uppercase text-white">{state === "missing" ? "Ticket not found" : "Could not load ticket"}</h1>
        <p className="mt-3 text-mute">
          {state === "missing" ? "This link may be wrong or the registration was removed. Ask your college CL/ACL to check." : "Check your connection and try again."}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <LinkButton href="/my-events">Find my events</LinkButton>
          <LinkButton href="/" variant="ghost">Home</LinkButton>
        </div>
      </div>
    );

  const passInfo = { qr_text: t.qr_text, event: t.event, ref: t.ref, name: t.name, college: t.college, team_name: t.team_name };
  const people = t.kind === "pair" ? t.members : [{ name: t.name, phone: t.phone, role: t.kind === "team" ? "Captain" : "Player" }, ...t.members];
  const others = t.all_registrations.filter((x) => x.token !== t.token);

  const dl = async () => { setBusy("dl"); try { await downloadQr(passInfo); } finally { setBusy(""); } };
  const share = async () => {
    setBusy("share");
    try { if ((await sharePass(passInfo)) === "downloaded") toast("Pass image downloaded.", "success"); } finally { setBusy(""); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr] lg:items-start print:block">
      {/* ---------- the pass ---------- */}
      <div className="animate-fade-up print:mx-auto print:max-w-[148mm] print:animate-none">
        <div className="relative overflow-hidden rounded-[2rem] border border-sky/25 bg-gradient-to-b from-panel-2 via-panel to-ink-2 shadow-[0_40px_100px_-30px_rgba(47,107,255,0.65)] print:rounded-none print:border-2 print:border-black print:bg-none print:bg-white print:text-black print:shadow-none">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-blue/40 blur-3xl print:hidden" />
          <div className="relative p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <span className="font-metal text-3xl tracking-[0.15em] text-white print:text-black">ALPHA</span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-sky print:text-black">Entry pass</span>
            </div>
            <p className="mt-5 text-xs uppercase tracking-[0.25em] text-mute print:text-gray-600">Event</p>
            <h1 className="font-display text-4xl uppercase leading-tight text-white sm:text-5xl print:text-black">{t.event}</h1>
            <p className="mt-2 text-lg font-semibold text-white print:text-black">{t.team_name || t.name}</p>
            {t.team_name && <p className="text-sm text-mute print:text-gray-700">Captain {t.name}</p>}
            <p className="text-sm text-mute print:text-gray-700">{t.college}</p>
          </div>
          <div className="relative flex items-center print:hidden">
            <span className="absolute -left-4 size-8 rounded-full bg-ink" />
            <span className="mx-6 h-px flex-1 border-t-2 border-dashed border-white/15" />
            <span className="absolute -right-4 size-8 rounded-full bg-ink" />
          </div>
          <div className="relative p-6 pt-5 sm:p-7 sm:pt-6">
            <QrImage text={t.qr_text} className="mx-auto w-full max-w-[17rem] print:max-w-[90mm] print:rounded-none print:p-0" />
            <p className="mt-4 text-center font-mono text-2xl font-bold tracking-wider text-sky print:text-black">{t.ref}</p>
            <p className="mt-1 text-center text-xs text-mute print:text-gray-600">Show this QR code at the gate</p>
            <div className="mt-4 flex justify-center">
              {t.checked_in_at ? (
                <Badge tone="green" className="print:border-black print:text-black">Checked in · {t.checked_in_at}</Badge>
              ) : (
                <Badge tone="blue" className="print:border-black print:text-black">Not checked in yet</Badge>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 print:hidden">
          <Button onClick={dl} loading={busy === "dl"}>Download QR (PNG)</Button>
          <Button variant="ghost" onClick={() => window.print()}>Print entry pass</Button>
          <Button variant="outline" onClick={share} loading={busy === "share"}>Share my pass</Button>
          <a
            href={whatsappLink(t)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center justify-center rounded-full border border-volt/40 bg-volt/10 text-sm font-semibold text-volt transition hover:bg-volt hover:text-ink"
          >
            WhatsApp
          </a>
        </div>
      </div>

      {/* ---------- details ---------- */}
      <div className="space-y-5 print:hidden">
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Points" value={fmtPoints(t.points)} />
          <Stat label="Event rank" value={t.event_rank ? ordinal(t.event_rank) : "–"} sub={t.event_rank ? `of ${t.event_entries}` : "Not scored"} />
          <Stat label="Overall" value={t.overall_rank ? ordinal(t.overall_rank) : "–"} />
        </div>

        <Card>
          <h2 className="font-display text-2xl uppercase tracking-wide text-white">{t.kind === "pair" ? "CL & ACL" : t.kind === "team" ? "Squad" : "Participant"}</h2>
          <ul className="mt-4 divide-y divide-line">
            {people.map((m, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2.5">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue/20 font-mono text-xs text-sky">{i + 1}</span>
                  <span className="truncate text-white">{m.name}</span>
                </span>
                <span className="shrink-0 text-xs uppercase tracking-wider text-mute">{m.role || "Player"}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
            <div><dt className="text-xs uppercase tracking-wider text-mute">College</dt><dd className="text-white">{t.college}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-mute">Registered by</dt><dd className="text-white">{t.registered_by || "—"}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-mute">Registered at</dt><dd className="text-white">{t.created_at}</dd></div>
            {t.dept_year && <div><dt className="text-xs uppercase tracking-wider text-mute">Dept / Year</dt><dd className="text-white">{t.dept_year}</dd></div>}
          </dl>
        </Card>

        {others.length > 0 && (
          <Card>
            <h2 className="font-display text-2xl uppercase tracking-wide text-white">Your other events</h2>
            <ul className="mt-4 space-y-2">
              {others.map((o) => (
                <li key={o.token}>
                  <Link href={`/ticket/${o.token}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-ink-2/60 px-4 py-3 transition hover:border-sky/50">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-white">{o.event}</span>
                      <span className="font-mono text-xs text-sky">{o.ref}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {o.points !== null && <Badge tone="amber">{fmtPoints(o.points)} pts</Badge>}
                      {o.checked_in_at && <Badge tone="green">In</Badge>}
                      <span className="text-sky">→</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <p className="text-center text-xs text-mute lg:text-left">
          Live standings on the <Link href="/leaderboard" className="text-sky hover:underline">leaderboard</Link>.
        </p>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className={cn("rounded-2xl border border-line bg-panel/80 p-3 text-center sm:p-4")}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-mute sm:text-xs">{label}</p>
      <p className="mt-1 font-display text-3xl text-white sm:text-4xl">{value}</p>
      {sub && <p className="text-[11px] text-mute">{sub}</p>}
    </div>
  );
}
