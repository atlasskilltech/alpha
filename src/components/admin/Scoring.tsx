"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Registration } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Card, Empty, Spinner } from "@/components/ui/Card";
import { LiveBadge } from "@/components/ui/Badge";
import { Input, Select } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { TabTitle, errMsg, useLoad } from "./shared";

function ScoreRow({ r, onSaved }: { r: Registration; onSaved: () => void }) {
  const toast = useToast();
  const [v, setV] = useState(r.points === null ? "" : String(r.points));
  const [busy, setBusy] = useState(false);
  const dirty = v !== (r.points === null ? "" : String(r.points));
  const save = async () => {
    setBusy(true);
    try { await api.admin.score(r.id, v.trim() === "" ? null : v.trim()); toast(`Saved ${r.team_name || r.name}`, "success"); onSaved(); }
    catch (e) { toast(errMsg(e), "error"); } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-3 border-t border-line px-4 py-3 first:border-t-0 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-white">{r.team_name || r.name}</p>
        <p className="truncate text-xs text-mute"><span className="font-mono text-sky">{r.ref}</span> · {r.college}</p>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="flex items-center gap-2">
        <Input type="number" step="any" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} placeholder="Points" className="w-28 text-right font-mono" />
        <Button type="submit" size="sm" variant={dirty ? "primary" : "ghost"} loading={busy}>Save</Button>
      </form>
    </div>
  );
}

export function Scoring() {
  const toast = useToast();
  const events = useLoad(() => api.admin.events());
  const [evId, setEvId] = useState<string>("");
  useEffect(() => { if (!evId && events.data?.length) setEvId(String(events.data[0].id)); }, [events.data, evId]);
  const regs = useLoad(() => (evId ? api.admin.registrations({ event_id: evId }) : Promise.resolve([] as Registration[])), [evId]);
  const ev = events.data?.find((e) => String(e.id) === evId);

  const setPlay = async (status: string) => {
    if (!ev) return;
    try { await api.admin.updateEvent(ev.id, { status }); toast(`${ev.name}: ${status}`, "success"); events.reload(); } catch (e) { toast(errMsg(e), "error"); }
  };
  const sorted = [...(regs.data || [])].sort((a, b) => (b.points ?? -Infinity) - (a.points ?? -Infinity));

  return (
    <div>
      <TabTitle title="Scoring">Pick the event, enter points, press Save or Enter. Set the event to Live to show the LIVE badge on the leaderboard.</TabTitle>
      <Card>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <Select value={evId} onChange={(e) => setEvId(e.target.value)} className="lg:max-w-xs">
            {events.data?.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
          {ev && (
            <div className="flex flex-wrap items-center gap-3">
              {ev.status === "live" && <LiveBadge />}
              <Segmented value={(ev.status as string) || "upcoming"} onChange={setPlay}
                options={[{ value: "upcoming", label: "Upcoming" }, { value: "live", label: "Live" }, { value: "done", label: "Done" }]} />
            </div>
          )}
        </div>
      </Card>
      <Card className="mt-4 p-0 sm:p-0">
        {regs.loading && !regs.data ? <div className="p-6"><Spinner /></div> : sorted.length === 0 ? <Empty className="m-4">No entries in this event yet.</Empty> :
          sorted.map((r) => <ScoreRow key={`${r.id}-${r.points}`} r={r} onSaved={regs.reload} />)}
      </Card>
    </div>
  );
}
