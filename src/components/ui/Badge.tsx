import { cn } from "@/lib/utils";
import type { RegStatus } from "@/lib/types";

export function Badge({ children, className, tone = "default" }: { children: React.ReactNode; className?: string; tone?: "default" | "blue" | "green" | "red" | "amber" }) {
  const tones = {
    default: "border-white/15 bg-white/5 text-white/80",
    blue: "border-blue-2/40 bg-blue/15 text-sky",
    green: "border-volt/40 bg-volt/10 text-volt",
    red: "border-danger/40 bg-danger/10 text-danger",
    amber: "border-amber/40 bg-amber/10 text-amber",
  };
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider", tones[tone], className)}>{children}</span>;
}

/** Coming Soon = white & blue, Registration Open = green, Registration Closed = red. */
export function StatusPill({ status, className }: { status: RegStatus | string; className?: string }) {
  if (status === "open")
    return (
      <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-volt/50 bg-volt/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-volt", className)}>
        <span className="size-1.5 animate-pulse-dot rounded-full bg-volt" /> Registration Open
      </span>
    );
  if (status === "closed")
    return <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-danger/50 bg-danger/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-danger", className)}>Registration Closed</span>;
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-blue-2/60 bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue", className)}>Coming Soon</span>;
}

export function LiveBadge({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-danger px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-white", className)}>
      <span className="size-1.5 animate-pulse-dot rounded-full bg-white" /> Live
    </span>
  );
}
