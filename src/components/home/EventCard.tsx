import Link from "next/link";
import { StatusPill } from "@/components/ui/Badge";
import type { AlphaEvent } from "@/lib/types";
import { cn, kindLabel } from "@/lib/utils";
import { Spotlight } from "./fx";

/** Cassette-style event card. */
export function EventCard({ ev, index = 0 }: { ev: AlphaEvent; index?: number }) {
  const open = ev.reg_status === "open";
  return (
    <Spotlight
      style={{ animationDelay: `${index * 60}ms` }}
      className="flex animate-rise flex-col p-0 transition duration-300 hover:-translate-y-1 hover:border-sky/40 hover:shadow-[0_20px_60px_-20px_rgba(47,107,255,0.7)]"
    >
      {/* cassette window */}
      <div className="relative m-3 mb-0 overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-panel-2 to-ink-2 p-4">
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.25em] text-mute">
          <span>{ev.group_name || ev.category}</span>
          <span className="font-mono">A · {String(ev.sort + 1).padStart(2, "0")}</span>
        </div>
        <div className="mt-3 flex items-center justify-center gap-6 rounded-lg border border-white/10 bg-ink/70 py-3">
          {[0, 1].map((i) => (
            <span key={i} className="relative grid size-11 place-items-center rounded-full border-2 border-sky/60 bg-ink group-hover/spot:animate-spin-slow">
              <span className="absolute inset-1.5 rounded-full border border-dashed border-white/30" />
              <span className="size-3 rounded-full bg-sky/80" />
            </span>
          ))}
        </div>
        <span className={cn("absolute inset-x-0 bottom-0 h-1", open ? "bg-volt" : ev.reg_status === "closed" ? "bg-danger" : "bg-blue")} />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-3xl uppercase leading-none tracking-wide text-white">{ev.name}</h3>
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky">{kindLabel(ev.kind, ev.team_min, ev.team_max)}</p>
        {ev.description && <p className="text-sm leading-relaxed text-mute">{ev.description}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
          <StatusPill status={ev.reg_status} />
          {open && (
            <Link href={`/rep?event=${ev.slug}`} className="text-sm font-semibold text-sky underline-offset-4 hover:text-white hover:underline">
              Register →
            </Link>
          )}
        </div>
      </div>
    </Spotlight>
  );
}
