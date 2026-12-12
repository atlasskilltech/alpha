"use client";
import { api } from "@/lib/api";
import { Card, Spinner } from "@/components/ui/Card";
import { LiveBadge } from "@/components/ui/Badge";
import { Bar, Stat, TabTitle, Table, td, th, useLoad } from "./shared";

export function Dashboard() {
  const { data, error, loading, reload } = useLoad(() => api.admin.stats());
  if (!data) return loading ? <Spinner /> : <p className="text-danger">{error}</p>;
  const max = Math.max(1, ...data.events.map((e) => e.registered));
  return (
    <div>
      <TabTitle title="Dashboard" actions={<button onClick={reload} className="text-sm text-sky hover:underline">Refresh</button>}>
        Live totals across every event and college.
      </TabTitle>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Registrations" value={data.total_registrations} />
        <Stat label="Unique people" value={data.unique_people} tone="sky" />
        <Stat label="Checked in" value={data.checked_in} tone="green" />
        <Stat label="Colleges" value={data.colleges} tone="amber" />
      </div>
      <Card className="mt-6 p-0 sm:p-0">
        <Table className="sm:border-0">
          <thead>
            <tr><th className={th}>Event</th><th className={th}>Registered</th><th className={th}>Checked in</th><th className={th}>Window</th></tr>
          </thead>
          <tbody>
            {data.events.map((e) => (
              <tr key={e.id} className="hover:bg-white/[0.02]">
                <td className={td}>
                  <span className="font-semibold text-white">{e.name}</span> {e.status === "live" && <LiveBadge className="ml-2" />}
                </td>
                <td className={td}>
                  <div className="flex items-center gap-3"><span className="w-8 font-mono text-white">{e.registered}</span><Bar value={e.registered} max={max} /></div>
                </td>
                <td className={td}>
                  <div className="flex items-center gap-3"><span className="w-8 font-mono text-volt">{e.checked_in}</span><Bar value={e.checked_in} max={Math.max(1, e.registered)} tone="green" /></div>
                </td>
                <td className={td}>{e.reg_open ? <span className="text-volt">Open</span> : <span className="text-mute">Closed</span>}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      <p className="mt-4 text-xs text-mute">Google Sheet: {data.sheet_webhook ? data.sheet_last_status : "not connected"}</p>
    </div>
  );
}
