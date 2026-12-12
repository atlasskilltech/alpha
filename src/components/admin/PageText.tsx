"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import type { Paragraph } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Card, Spinner } from "@/components/ui/Card";
import { Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { TabTitle, errMsg, useLoad } from "./shared";

function Para({ p, onChange }: { p: Paragraph; onChange: () => void }) {
  const toast = useToast();
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(p.body);
  const save = async () => { try { await api.admin.editParagraph(p.id, v); setEdit(false); toast("Saved", "success"); onChange(); } catch (e) { toast(errMsg(e), "error"); } };
  const del = async () => { if (!window.confirm("Delete this paragraph?")) return; try { await api.admin.deleteParagraph(p.id); onChange(); } catch (e) { toast(errMsg(e), "error"); } };
  return (
    <div className="rounded-xl border border-line bg-ink-2/60 p-3">
      {edit ? (
        <>
          <Textarea value={v} onChange={(e) => setV(e.target.value)} maxLength={2000} />
          <div className="mt-2 flex gap-2"><Button size="sm" onClick={save}>Save</Button><Button size="sm" variant="ghost" onClick={() => { setV(p.body); setEdit(false); }}>Cancel</Button></div>
        </>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <p className="flex-1 whitespace-pre-line text-sm text-white/85">{p.body}</p>
          <div className="flex shrink-0 gap-2"><Button size="sm" variant="ghost" onClick={() => setEdit(true)}>Edit</Button><Button size="sm" variant="danger" onClick={del}>Delete</Button></div>
        </div>
      )}
    </div>
  );
}

function AddPara({ section, onAdded }: { section: string; onAdded: () => void }) {
  const toast = useToast();
  const [v, setV] = useState("");
  const add = async () => { try { await api.admin.addParagraph(section, v); setV(""); onAdded(); toast("Paragraph added", "success"); } catch (e) { toast(errMsg(e), "error"); } };
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <Textarea value={v} onChange={(e) => setV(e.target.value)} placeholder="Write a new paragraph…" maxLength={2000} className="min-h-16" />
      <Button size="sm" onClick={add} disabled={!v.trim()}>Add</Button>
    </div>
  );
}

export function PageText() {
  const c = useLoad(() => api.admin.content());
  if (!c.data) return <Spinner />;
  return (
    <div>
      <TabTitle title="Page Text">Add, edit and delete paragraphs under each heading. A heading with no paragraphs shows nothing.</TabTitle>
      <div className="space-y-4">
        {c.data.sections.map((s) => (
          <Card key={s.key} className="space-y-3">
            <h3 className="font-display text-xl uppercase tracking-wide text-white">{s.label}</h3>
            {s.items.map((p) => <Para key={p.id} p={p} onChange={c.reload} />)}
            <AddPara section={s.key} onAdded={c.reload} />
          </Card>
        ))}
      </div>
    </div>
  );
}
