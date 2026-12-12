"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import type { AlphaEvent } from "@/lib/types";
import { kindLabel } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, Spinner } from "@/components/ui/Card";
import { StatusPill } from "@/components/ui/Badge";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Segmented } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { TabTitle, errMsg, useLoad } from "./shared";

function EditEvent({ ev, onSaved }: { ev: AlphaEvent; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: ev.name, kind: ev.kind, team_min: ev.team_min, team_max: ev.team_max, description: ev.description, capacity: ev.capacity, venue: ev.venue, event_date: ev.event_date, group_name: ev.group_name });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (f.kind === "team" && f.team_max < f.team_min) { toast("Maximum players must be at least the minimum", "error"); return; }
    setBusy(true);
    try {
      const d = f.kind === "individual" ? { ...f, team_min: 1, team_max: 1 } : f;
      await api.admin.updateEvent(ev.id, d); toast("Saved", "success"); onSaved();
    } catch (e) { toast(errMsg(e), "error"); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        {!ev.is_clmeet && (
          <Field label="Shelf">
            <Select value={f.group_name} onChange={(e) => setF({ ...f, group_name: e.target.value })}>
              <option>Indoor Sports</option><option>Outdoor Sports</option>
            </Select>
          </Field>
        )}
        {!ev.is_clmeet && (
          <Field label="Type">
            <Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as AlphaEvent["kind"] })}>
              <option value="individual">Solo</option><option value="team">Team</option>
            </Select>
          </Field>
        )}
        {f.kind === "team" && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Min players"><Input type="number" min={1} value={f.team_min} onChange={(e) => setF({ ...f, team_min: +e.target.value })} /></Field>
            <Field label="Max players"><Input type="number" min={1} value={f.team_max} onChange={(e) => setF({ ...f, team_max: +e.target.value })} /></Field>
          </div>
        )}
        <Field label="Capacity" hint="0 = no limit"><Input type="number" min={0} value={f.capacity} onChange={(e) => setF({ ...f, capacity: +e.target.value })} /></Field>
        <Field label="Venue"><Input value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} /></Field>
        <Field label="Date"><Input value={f.event_date} placeholder="e.g. 14 Feb, 10:00" onChange={(e) => setF({ ...f, event_date: e.target.value })} /></Field>
      </div>
      <Field label="Description"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      <Button onClick={save} loading={busy}>Save event</Button>
    </div>
  );
}

function AddSport({ onAdded }: { onAdded: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: "", category: "Indoor", kind: "solo", team_min: 2, team_max: 2, description: "" });
  const [busy, setBusy] = useState(false);
  const add = async () => {
    setBusy(true);
    try {
      const r = await api.admin.createEvent(f);
      toast(`Added to ${(r as unknown as { group: string }).group || "the shelf"}`, "success");
      setF({ ...f, name: "", description: "" }); onAdded();
    } catch (e) { toast(errMsg(e), "error"); } finally { setBusy(false); }
  };
  return (
    <Card>
      <h3 className="font-display text-2xl uppercase tracking-wide text-white">Add a sport</h3>
      <p className="mt-1 text-sm text-mute">It appears on its shelf straight away, as Coming Soon.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Sport name" className="lg:col-span-2"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Shelf"><Segmented value={f.category} onChange={(v) => setF({ ...f, category: v })} options={[{ value: "Indoor", label: "Indoor" }, { value: "Outdoor", label: "Outdoor" }]} /></Field>
        <Field label="Type"><Segmented value={f.kind} onChange={(v) => setF({ ...f, kind: v })} options={[{ value: "solo", label: "Solo" }, { value: "team", label: "Team" }]} /></Field>
        {f.kind === "team" && (
          <>
            <Field label="Min players (incl. captain)"><Input type="number" min={1} value={f.team_min} onChange={(e) => setF({ ...f, team_min: +e.target.value })} /></Field>
            <Field label="Max players"><Input type="number" min={1} value={f.team_max} onChange={(e) => setF({ ...f, team_max: +e.target.value })} /></Field>
          </>
        )}
        <Field label="Description" className="sm:col-span-2 lg:col-span-4"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      </div>
      <Button className="mt-5" onClick={add} loading={busy} disabled={!f.name.trim()}>Add sport</Button>
    </Card>
  );
}

export function Events() {
  const toast = useToast();
  const evs = useLoad(() => api.admin.events());
  const [editing, setEditing] = useState<AlphaEvent | null>(null);

  const setStatus = async (e: AlphaEvent, st: string) => {
    try { await api.admin.setRegStatus(e.id, st); evs.reload(); } catch (x) { toast(errMsg(x), "error"); }
  };
  const all = async (open: boolean) => {
    if (!window.confirm(open ? "Open registration for every event?" : "Close registration for every event?")) return;
    try { await api.admin.setWindow(open); toast(open ? "All registrations open" : "All registrations closed", "success"); evs.reload(); } catch (x) { toast(errMsg(x), "error"); }
  };
  const remove = async (e: AlphaEvent) => {
    if (!window.confirm(`Delete ${e.name}? Its ${e.registered} registrations are deleted too.`)) return;
    try { await api.admin.deleteEvent(e.id); toast("Event deleted", "success"); evs.reload(); } catch (x) { toast(errMsg(x), "error"); }
  };

  const groups = new Map<string, AlphaEvent[]>();
  evs.data?.forEach((e) => groups.set(e.group_name || "Other", [...(groups.get(e.group_name || "Other") || []), e]));

  return (
    <div className="space-y-8">
      <div>
        <TabTitle title="Events & Window" actions={<><Button size="sm" variant="volt" onClick={() => all(true)}>Open all</Button><Button size="sm" variant="danger" onClick={() => all(false)}>Close all</Button></>}>
          Only &ldquo;Registration Open&rdquo; lets CL/ACL register participants. The public site shows the status of each event.
        </TabTitle>
        {!evs.data ? <Spinner /> : [...groups.entries()].map(([g, list]) => (
          <div key={g} className="mb-6">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-sky">{g}</p>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {list.map((e) => (
                <Card key={e.id} className="flex flex-col gap-3 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-semibold text-white">{e.name}</p>
                      <p className="text-xs text-mute">{kindLabel(e.kind, e.team_min, e.team_max)} · {e.registered} registered{e.capacity ? ` / ${e.capacity}` : ""}</p>
                    </div>
                    <StatusPill status={e.reg_status} className="shrink-0 scale-90" />
                  </div>
                  {e.description && <p className="line-clamp-2 text-sm text-mute">{e.description}</p>}
                  <Select value={e.reg_status} onChange={(x) => setStatus(e, x.target.value)} aria-label={`${e.name} status`}>
                    <option value="coming_soon">Coming Soon</option>
                    <option value="open">Registration Open</option>
                    <option value="closed">Registration Closed</option>
                  </Select>
                  <div className="mt-auto flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setEditing(e)}>Edit</Button>
                    {!e.is_clmeet && <Button size="sm" variant="danger" onClick={() => remove(e)}>Delete</Button>}
                  </div>
                </Card>
              ))}
            </div>
          </div>
        ))}
      </div>
      <AddSport onAdded={evs.reload} />
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing ? `Edit ${editing.name}` : ""} className="max-w-2xl">
        {editing && <EditEvent key={editing.id} ev={editing} onSaved={() => { setEditing(null); evs.reload(); }} />}
      </Modal>
    </div>
  );
}
