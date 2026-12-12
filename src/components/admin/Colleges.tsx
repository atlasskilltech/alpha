"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import type { AdminRole, College } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Card, Empty, Spinner } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { ManualRegister } from "./ManualRegister";
import { TabTitle, Table, Toggle, errMsg, td, th, useLoad } from "./shared";

const EMPTY = { name: "", cl_name: "", cl_email: "", cl_phone: "", acl_name: "", acl_email: "", acl_phone: "" };
type Form = typeof EMPTY;

function CollegeForm({ initial, onSubmit, busy, submitLabel }: { initial: Form; onSubmit: (f: Form) => void; busy: boolean; submitLabel: string }) {
  const [f, setF] = useState(initial);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(f); }} className="space-y-4">
      <Field label="College name"><Input value={f.name} onChange={set("name")} required /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 rounded-2xl border border-line p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky">CL (Captain Lead)</p>
          <Input placeholder="Name" value={f.cl_name} onChange={set("cl_name")} />
          <Input placeholder="Email" type="email" value={f.cl_email} onChange={set("cl_email")} />
          <Input placeholder="Phone" inputMode="tel" value={f.cl_phone} onChange={set("cl_phone")} />
        </div>
        <div className="space-y-2 rounded-2xl border border-line p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky">ACL (Assistant Captain Lead)</p>
          <Input placeholder="Name" value={f.acl_name} onChange={set("acl_name")} />
          <Input placeholder="Email" type="email" value={f.acl_email} onChange={set("acl_email")} />
          <Input placeholder="Phone" inputMode="tel" value={f.acl_phone} onChange={set("acl_phone")} />
        </div>
      </div>
      <Button type="submit" loading={busy}>{submitLabel}</Button>
    </form>
  );
}

export function Colleges({ role }: { role: AdminRole }) {
  const toast = useToast();
  const cols = useLoad(() => api.admin.colleges());
  const events = useLoad(() => api.admin.events());
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<College | null>(null);
  const [pin, setPin] = useState<{ college: string; pin: string; emailed: string[] } | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async (f: Form) => {
    setBusy(true);
    try { await api.admin.createCollege(f); toast("College added", "success"); setAdding(false); cols.reload(); } catch (e) { toast(errMsg(e), "error"); } finally { setBusy(false); }
  };
  const update = async (f: Form) => {
    if (!editing) return;
    setBusy(true);
    try { await api.admin.updateCollege(editing.id, f); toast("Saved", "success"); setEditing(null); cols.reload(); } catch (e) { toast(errMsg(e), "error"); } finally { setBusy(false); }
  };
  const toggle = async (c: College) => {
    try { await api.admin.updateCollege(c.id, { active: !c.active }); cols.reload(); } catch (e) { toast(errMsg(e), "error"); }
  };
  const newPin = async (c: College) => {
    if (!window.confirm(`Create a new PIN for ${c.name}? The old PIN stops working.`)) return;
    try { const r = await api.admin.resetPin(c.id); setPin({ college: c.name, pin: r.pin, emailed: r.emailed_to }); cols.reload(); } catch (e) { toast(errMsg(e), "error"); }
  };
  const remove = async (c: College) => {
    if (!window.confirm(`Delete ${c.name}?`)) return;
    try { await api.admin.deleteCollege(c.id); toast("College deleted", "success"); cols.reload(); } catch (e) { toast(errMsg(e), "error"); }
  };
  const contact = (n: string, e: string, p: string) =>
    n || e ? (<><span className="text-white">{n || "—"}</span><span className="block text-xs text-mute">{e}</span><span className="block text-xs text-mute">{p}</span></>) : <span className="text-mute">Not signed up</span>;

  return (
    <div className="space-y-8">
      <div>
        <TabTitle title="Colleges & CL/ACL" actions={<Button size="sm" onClick={() => setAdding(true)}>+ Add college</Button>}>
          Each college has one PIN, shared by its CL and ACL. It is created automatically at sign-up. {role === "super" ? "Use New PIN to replace it." : "Only the Super Admin sees PINs."}
        </TabTitle>
        {cols.loading && !cols.data ? <Spinner /> : !cols.data?.length ? <Empty>No colleges yet.</Empty> : (
          <Table>
            <thead><tr><th className={th}>College</th><th className={th}>CL</th><th className={th}>ACL</th><th className={th}>PIN</th><th className={th}>Active</th><th className={th}></th></tr></thead>
            <tbody>
              {cols.data.map((c) => (
                <tr key={c.id} className="hover:bg-white/[0.02]">
                  <td className={td}><span className="font-semibold text-white">{c.name}</span><span className="block text-xs text-mute">{c.registrations} registrations</span></td>
                  <td className={td}>{contact(c.cl_name, c.cl_email, c.cl_phone)}</td>
                  <td className={td}>{contact(c.acl_name, c.acl_email, c.acl_phone)}</td>
                  <td className={td}>
                    {role === "super" ? (
                      <div className="space-y-1.5">
                        <span className="font-mono text-lg tracking-[0.2em] text-sky">{c.pin || "—"}</span>
                        <Button size="sm" variant="outline" onClick={() => newPin(c)}>New PIN</Button>
                      </div>
                    ) : c.pin_set ? <Badge tone="green">PIN set</Badge> : <Badge>No PIN</Badge>}
                  </td>
                  <td className={td}><Toggle checked={c.active} onChange={() => toggle(c)} /></td>
                  <td className={`${td} whitespace-nowrap text-right`}>
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setEditing(c)}>Edit</Button>
                      {role === "super" && <Button size="sm" variant="danger" onClick={() => remove(c)}>Delete</Button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>

      {cols.data && events.data && <ManualRegister colleges={cols.data} events={events.data} onDone={cols.reload} />}

      <Modal open={adding} onClose={() => setAdding(false)} title="Add college" className="max-w-2xl">
        <CollegeForm initial={EMPTY} onSubmit={create} busy={busy} submitLabel="Save" />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit college" className="max-w-2xl">
        {editing && <CollegeForm key={editing.id} initial={{ name: editing.name, cl_name: editing.cl_name, cl_email: editing.cl_email, cl_phone: editing.cl_phone, acl_name: editing.acl_name, acl_email: editing.acl_email, acl_phone: editing.acl_phone }} onSubmit={update} busy={busy} submitLabel="Save changes" />}
      </Modal>
      <Modal open={!!pin} onClose={() => setPin(null)} title="New college PIN">
        {pin && (
          <div className="text-center">
            <p className="text-sm text-mute">{pin.college}</p>
            <Card className="my-4"><p className="font-mono text-5xl tracking-[0.3em] text-sky">{pin.pin}</p></Card>
            <p className="text-sm text-mute">Share this PIN now. The same PIN works for the CL and the ACL. The old PIN no longer works.</p>
            {pin.emailed.length > 0 && <p className="mt-2 text-sm text-volt">Emailed to {pin.emailed.join(", ")}</p>}
            <Button className="mt-5" onClick={() => { navigator.clipboard?.writeText(pin.pin); toast("PIN copied", "success"); }}>Copy PIN</Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
