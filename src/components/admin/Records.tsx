"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Empty, Spinner } from "@/components/ui/Card";
import { TabTitle, useLoad } from "./shared";

export function Records() {
  const recs = useLoad(() => api.admin.collegeRecords());
  const [open, setOpen] = useState<number | null>(null);
  if (!recs.data) return recs.loading ? <Spinner /> : <p className="text-danger">{recs.error}</p>;
  return (
    <div>
      <TabTitle title="College Records">Open a college to see its CL and ACL, every event, every team with all participants, and the totals.</TabTitle>
      {recs.data.length === 0 ? <Empty>No colleges yet.</Empty> : (
        <div className="space-y-3">
          {recs.data.map((c) => {
            const isOpen = open === c.id;
            return (
              <div key={c.id} className={cn("overflow-hidden rounded-2xl border bg-panel/70 transition", isOpen ? "border-blue-2/50" : "border-line")}>
                <button onClick={() => setOpen(isOpen ? null : c.id)} className="flex w-full flex-col gap-3 px-5 py-4 text-left sm:flex-row sm:items-center sm:justify-between" aria-expanded={isOpen}>
                  <span className="flex items-center gap-3">
                    <span className={cn("grid size-7 place-items-center rounded-full bg-white/5 text-sky transition", isOpen && "rotate-90")}>›</span>
                    <span className="text-lg font-semibold text-white">{c.name}</span>
                    {!c.active && <Badge tone="red">Inactive</Badge>}
                  </span>
                  <span className="flex flex-wrap gap-2 pl-10 sm:pl-0">
                    <Badge tone="blue">{c.events_count} events</Badge>
                    <Badge>{c.teams_count} entries</Badge>
                    <Badge tone="green">{c.participants_total} participants</Badge>
                  </span>
                </button>
                {isOpen && (
                  <div className="animate-fade-in space-y-5 border-t border-line px-5 py-5">
                    <div className="grid gap-3 sm:grid-cols-2">
                      {([["CL", c.cl], ["ACL", c.acl]] as const).map(([k, p]) => (
                        <div key={k} className="rounded-xl border border-line bg-ink-2/60 px-4 py-3">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sky">{k}</p>
                          <p className="font-semibold text-white">{p.name || "Not signed up"}</p>
                          <p className="text-xs text-mute">{[p.email, p.phone].filter(Boolean).join(" · ")}</p>
                        </div>
                      ))}
                    </div>
                    {c.events.length === 0 ? <Empty>No registrations yet.</Empty> : c.events.map((e) => (
                      <div key={e.event}>
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <h4 className="font-display text-xl uppercase tracking-wide text-white">{e.event}</h4>
                          <span className="text-xs text-mute">{e.group}</span>
                          <Badge tone="blue">{e.teams} {e.kind === "team" ? "teams" : "entries"}</Badge>
                          <Badge tone="green">{e.participants} participants</Badge>
                        </div>
                        <div className="grid gap-3 md:grid-cols-2">
                          {e.entries.map((x) => (
                            <div key={x.ref} className="rounded-xl border border-line bg-ink-2/50 p-3">
                              <div className="flex items-center justify-between gap-2">
                                <p className="font-semibold text-white">{x.team_name || x.captain}</p>
                                <span className="flex items-center gap-2"><span className="font-mono text-xs text-sky">{x.ref}</span>{x.checked_in && <Badge tone="green">In</Badge>}</span>
                              </div>
                              <ul className="mt-2 space-y-0.5 text-sm">
                                {x.people.map((p, i) => (
                                  <li key={i} className="flex justify-between gap-2 text-white/85">
                                    <span>{p.name} <span className="text-[10px] uppercase tracking-wider text-sky">{p.role}</span></span>
                                    <span className="text-xs text-mute">{p.phone}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
