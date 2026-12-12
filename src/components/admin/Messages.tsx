"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card, Empty, Spinner } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { TabTitle, Table, errMsg, td, th, useLoad } from "./shared";

const tone = (s: string) => (s === "sent" ? "green" : s === "queued" ? "blue" : s.startsWith("failed") ? "red" : "amber") as "green" | "blue" | "red" | "amber";

export function Messages() {
  const toast = useToast();
  const n = useLoad(() => api.admin.notify());
  const out = useLoad(() => api.admin.outbox());
  const [ch, setCh] = useState<string[]>([]);
  useEffect(() => { if (n.data) setCh(n.data.channels); }, [n.data]);
  const save = async () => {
    try { await api.admin.setNotify(ch); toast("Channels saved", "success"); n.reload(); } catch (e) { toast(errMsg(e), "error"); }
  };
  if (!n.data) return <Spinner />;
  const box = (k: "email" | "whatsapp", label: string, ok: boolean) => (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-ink-2/60 p-4">
      <input type="checkbox" className="mt-1 size-4 accent-blue" checked={ch.includes(k)} onChange={(e) => setCh(e.target.checked ? [...ch, k] : ch.filter((x) => x !== k))} />
      <span>
        <span className="font-semibold text-white">{label}</span>
        <span className="mt-1 block">{ok ? <Badge tone="green">Configured</Badge> : <Badge tone="amber">Not configured on server</Badge>}</span>
      </span>
    </label>
  );
  return (
    <div className="space-y-8">
      <div>
        <TabTitle title="Messages">Each new registration sends a confirmation with the reference ID and ticket link on the chosen channels.</TabTitle>
        <Card>
          <div className="grid gap-3 sm:grid-cols-2">
            {box("email", "Email (SMTP)", n.data.email_configured)}
            {box("whatsapp", `WhatsApp Cloud API · template ${n.data.wa_template}`, n.data.whatsapp_configured)}
          </div>
          <p className="mt-3 text-xs text-mute">Links in messages use {n.data.public_base || "the site address"}. Server settings: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, WA_TOKEN, WA_PHONE_ID, WA_TEMPLATE, PUBLIC_BASE_URL.</p>
          <Button className="mt-4" onClick={save}>Save channels</Button>
        </Card>
      </div>
      <div>
        <div className="mb-3 flex items-center justify-between"><h3 className="font-display text-2xl uppercase text-white">Message log</h3><button onClick={out.reload} className="text-sm text-sky hover:underline">Refresh</button></div>
        {!out.data ? <Spinner /> : out.data.length === 0 ? <Empty>No messages yet.</Empty> : (
          <Table>
            <thead><tr><th className={th}>Time</th><th className={th}>Ref</th><th className={th}>Name</th><th className={th}>Channel</th><th className={th}>To</th><th className={th}>Status</th></tr></thead>
            <tbody>
              {out.data.map((o) => (
                <tr key={o.id}>
                  <td className={`${td} whitespace-nowrap text-mute`}>{o.created_at}</td>
                  <td className={`${td} font-mono text-sky`}>{o.ref || "—"}</td>
                  <td className={td}>{o.name || "—"}</td>
                  <td className={td}>{o.channel === "whatsapp" ? "WhatsApp" : "Email"}</td>
                  <td className={`${td} text-mute`}>{o.to_addr}</td>
                  <td className={td}><Badge tone={tone(o.status)}>{o.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </div>
  );
}
