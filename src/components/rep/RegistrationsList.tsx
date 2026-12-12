"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, Empty, Spinner } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import type { Registration } from "@/lib/types";
import { cn, fmtPoints, whatsappLink } from "@/lib/utils";

export function RegistrationsList({ rows, loading, onChanged }: { rows: Registration[]; loading: boolean; onChanged: () => void }) {
  const toast = useToast();
  const [ev, setEv] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [del, setDel] = useState<Registration | null>(null);
  const [busy, setBusy] = useState(false);

  const events = useMemo(() => [...new Set(rows.map((r) => r.event))].sort(), [rows]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter(
      (r) => (!ev || r.event === ev) && (!s || [r.ref, r.name, r.email, r.phone, r.team_name, r.event, ...r.members.map((m) => m.name)].join(" ").toLowerCase().includes(s)),
    );
  }, [rows, ev, q]);

  const resend = async (r: Registration) => {
    try { toast((await api.rep.resend(r.id)).message || "Done", "info"); onChanged(); }
    catch (x) { toast(x instanceof ApiError ? x.message : "Could not resend", "error"); }
  };
  const remove = async () => {
    if (!del) return;
    setBusy(true);
    try { await api.rep.remove(del.id); toast(`Deleted ${del.ref}`, "success"); setDel(null); onChanged(); }
    catch (x) { toast(x instanceof ApiError ? x.message : "Could not delete", "error"); }
    finally { setBusy(false); }
  };

  return (
    <Card>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-3xl uppercase tracking-wide text-white">Your registrations</h2>
          <p className="mt-1 text-sm text-mute">Shared by your college&apos;s CL and ACL. {rows.length} total.</p>
        </div>
        <div className="grid gap-2 sm:w-[28rem] sm:grid-cols-2">
          <Select value={ev} onChange={(e) => setEv(e.target.value)} aria-label="Filter by event">
            <option value="">All events</option>
            {events.map((e) => <option key={e}>{e}</option>)}
          </Select>
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, ref, phone…" aria-label="Search" />
        </div>
      </div>

      <div className="mt-5">
        {loading ? (
          <div className="grid place-items-center py-10"><Spinner /></div>
        ) : list.length === 0 ? (
          <Empty>{rows.length ? "No registrations match." : "No registrations yet. Register your first participant above."}</Empty>
        ) : (
          <ul className="space-y-3">
            {list.map((r) => {
              const people = r.kind === "pair" ? r.members : [{ name: r.name, phone: r.phone, role: r.kind === "team" ? "Captain" : "Player" }, ...r.members];
              const expanded = open === r.id;
              return (
                <li key={r.id} className="rounded-2xl border border-white/10 bg-ink-2/60 p-4 transition hover:border-white/20">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="blue">{r.event}</Badge>
                        <span className="font-mono text-sm font-bold text-sky">{r.ref}</span>
                        {r.checked_in_at ? <Badge tone="green">Checked in</Badge> : <Badge>Not checked in</Badge>}
                        {r.points !== null && <Badge tone="amber">{fmtPoints(r.points)} pts</Badge>}
                      </div>
                      <p className="mt-2 truncate text-lg font-semibold text-white">{r.team_name || r.name}</p>
                      <p className="truncate text-xs text-mute">
                        {r.team_name ? `Captain ${r.name} · ` : ""}{r.email} · {r.phone}
                      </p>
                      <p className="mt-1 text-[11px] text-mute/80">
                        By {r.registered_by || "—"}{r.notify ? ` · ${r.notify}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 md:justify-end">
                      <Link href={`/ticket/${r.token}`} className="inline-flex h-8 items-center rounded-full bg-blue px-3.5 text-xs font-semibold text-white hover:bg-blue-2">View ticket</Link>
                      <a
                        href={whatsappLink(r)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center rounded-full border border-volt/40 bg-volt/10 px-3.5 text-xs font-semibold text-volt hover:bg-volt hover:text-ink"
                      >
                        WhatsApp
                      </a>
                      <Button size="sm" variant="ghost" onClick={() => resend(r)}>Resend email</Button>
                      <Button size="sm" variant="danger" onClick={() => setDel(r)}>Delete</Button>
                    </div>
                  </div>
                  {people.length > 1 && (
                    <div className="mt-3">
                      <button onClick={() => setOpen(expanded ? null : r.id)} className="text-xs font-semibold text-sky hover:text-white" aria-expanded={expanded}>
                        {expanded ? "Hide" : "Show"} {people.length} {r.kind === "pair" ? "people" : "players"} {expanded ? "▴" : "▾"}
                      </button>
                      <ul className={cn("grid gap-1.5 overflow-hidden transition-all sm:grid-cols-2", expanded ? "mt-2 max-h-[60rem]" : "max-h-0")}>
                        {people.map((m, i) => (
                          <li key={i} className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-3 py-1.5 text-sm">
                            <span className="truncate text-white">{m.name}</span>
                            <span className="shrink-0 text-xs text-mute">{m.role || "Player"}{m.phone ? ` · ${m.phone}` : ""}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Modal open={!!del} onClose={() => setDel(null)} title="Delete registration?">
        {del && (
          <>
            <p className="text-sm text-mute">
              This removes <span className="font-semibold text-white">{del.team_name || del.name}</span> from{" "}
              <span className="font-semibold text-white">{del.event}</span> ({del.ref}). Their QR code stops working.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setDel(null)}>Cancel</Button>
              <Button variant="danger" loading={busy} onClick={remove}>Delete</Button>
            </div>
          </>
        )}
      </Modal>
    </Card>
  );
}
