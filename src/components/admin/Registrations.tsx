"use client";
import { Fragment, useState } from "react";
import { api } from "@/lib/api";
import type { AdminRole, Registration } from "@/lib/types";
import { cn, download, fmtPoints } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, Empty, Spinner } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Field, Input, Select } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { TabTitle, Table, errMsg, td, th, useLoad } from "./shared";

export function people(r: Registration) {
  if (r.kind === "pair") return r.members.map((m) => ({ name: m.name, role: m.role || "", phone: m.phone || "", email: m.email || "" }));
  return [
    { name: r.name, role: r.kind === "team" ? "Captain" : "Player", phone: r.phone, email: r.email },
    ...r.members.map((m) => ({ name: m.name, role: "Player", phone: m.phone || "", email: m.email || "" })),
  ];
}

export function Registrations({ role }: { role: AdminRole }) {
  const toast = useToast();
  const [ev, setEv] = useState("");
  const [col, setCol] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const events = useLoad(() => api.admin.events());
  const colleges = useLoad(() => api.admin.colleges());
  const regs = useLoad(() => api.admin.registrations({ event_id: ev, college_id: col, q }), [ev, col, q]);
  const [clearEv, setClearEv] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const remove = async (r: Registration) => {
    if (!window.confirm(`Delete ${r.ref} (${r.team_name || r.name}, ${r.event})?`)) return;
    try { await api.admin.deleteRegistration(r.id); toast("Entry deleted", "success"); regs.reload(); } catch (e) { toast(errMsg(e), "error"); }
  };
  const resend = async (r: Registration) => {
    try {
      const res = (await api.admin.resend(r.id)) as unknown as { results: { channel: string; status: string }[] };
      toast(res.results?.map((x) => `${x.channel}: ${x.status}`).join(" · ") || "Queued", "info");
      regs.reload();
    } catch (e) { toast(errMsg(e), "error"); }
  };
  const exportCsv = async () => {
    try { download("alpha-registrations.csv", await api.admin.exportCsv(), "text/csv"); } catch (e) { toast(errMsg(e), "error"); }
  };
  const clear = async () => {
    setBusy(true);
    try {
      const r = await api.admin.clear(confirm, clearEv || undefined);
      toast(`Deleted ${r.deleted} entries`, "success");
      setConfirm(""); regs.reload();
    } catch (e) { toast(errMsg(e), "error"); } finally { setBusy(false); }
  };

  const rows = regs.data || [];
  return (
    <div>
      <TabTitle title="Registrations" actions={<Button variant="ghost" size="sm" onClick={exportCsv}>Download CSV</Button>}>
        Every registration across colleges. Open a row to see the whole team.
      </TabTitle>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Select value={ev} onChange={(e) => setEv(e.target.value)} aria-label="Event">
          <option value="">All events</option>
          {events.data?.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </Select>
        <Select value={col} onChange={(e) => setCol(e.target.value)} aria-label="College">
          <option value="">All colleges</option>
          {colleges.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ref, name, email, phone…" />
      </div>
      <p className="mb-2 text-xs text-mute">{regs.loading ? "Loading…" : `${rows.length} entries`}</p>
      {regs.loading && !regs.data ? <Spinner /> : rows.length === 0 ? <Empty>No registrations match.</Empty> : (
        <Table>
          <thead>
            <tr>
              <th className={th}>Ref</th><th className={th}>Event</th><th className={th}>Name / Team</th><th className={th}>College</th>
              <th className={th}>Status</th><th className={th}></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const ppl = people(r);
              const isOpen = open === r.id;
              return (
                <Fragment key={r.id}>
                  <tr className={cn("hover:bg-white/[0.02]", isOpen && "bg-white/[0.03]")}>
                    <td className={cn(td, "font-mono text-sky whitespace-nowrap")}>{r.ref}</td>
                    <td className={td}>{r.event}</td>
                    <td className={td}>
                      <button onClick={() => setOpen(isOpen ? null : r.id)} className="text-left">
                        <span className="font-semibold text-white">{r.team_name || r.name}</span>
                        <span className="block text-xs text-mute">{ppl.length > 1 ? `${ppl.length} people · ${isOpen ? "hide" : "show"} team` : r.email}</span>
                      </button>
                    </td>
                    <td className={td}>{r.college}<span className="block text-xs text-mute">{r.registered_by}</span></td>
                    <td className={td}>
                      <div className="flex flex-col items-start gap-1">
                        {r.checked_in_at ? <Badge tone="green">In · {r.checked_in_at.slice(11, 16)}</Badge> : <Badge>Not in</Badge>}
                        {r.points !== null && <span className="text-xs text-mute">{fmtPoints(r.points)} pts</span>}
                        {r.notify && <span className="text-[11px] text-mute">{r.notify}</span>}
                      </div>
                    </td>
                    <td className={cn(td, "whitespace-nowrap text-right")}>
                      <div className="flex justify-end gap-2">
                        {role === "super" && <Button size="sm" variant="ghost" onClick={() => resend(r)}>Resend</Button>}
                        <Button size="sm" variant="danger" onClick={() => remove(r)}>Delete</Button>
                      </div>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr>
                      <td colSpan={6} className="border-t border-line bg-ink-2/60 px-4 py-4">
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {ppl.map((p, i) => (
                            <div key={i} className="rounded-xl border border-line bg-panel/70 px-3 py-2">
                              <p className="text-sm font-semibold text-white">{p.name} <span className="ml-1 text-[11px] uppercase tracking-wider text-sky">{p.role}</span></p>
                              <p className="text-xs text-mute">{[p.phone, p.email].filter(Boolean).join(" · ") || "—"}</p>
                            </div>
                          ))}
                        </div>
                        <p className="mt-3 text-xs text-mute">Registered {r.created_at}{r.dept_year ? ` · ${r.dept_year}` : ""}</p>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </Table>
      )}

      <Card className="mt-10 border-danger/40 bg-none bg-danger/[0.06]">
        <h3 className="font-display text-2xl uppercase tracking-wide text-danger">Clear entries</h3>
        <p className="mt-1 text-sm text-mute">Deletes registrations permanently (also removed from the Google Sheet on the next push). Download a backup first.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="Which entries">
            <Select value={clearEv} onChange={(e) => setClearEv(e.target.value)}>
              <option value="">All entries (every event)</option>
              {events.data?.map((e) => <option key={e.id} value={e.id}>Only {e.name}</option>)}
            </Select>
          </Field>
          <Field label="Type DELETE to confirm">
            <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="DELETE" />
          </Field>
          <Button variant="danger" disabled={confirm !== "DELETE"} loading={busy} onClick={clear}>Clear</Button>
        </div>
      </Card>
    </div>
  );
}
