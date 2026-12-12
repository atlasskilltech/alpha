"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

export const errMsg = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : "Something went wrong");

/** Load data once, again whenever `deps` change, and on demand via reload(). */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);
  useEffect(() => { fnRef.current = fn; });
  const key = JSON.stringify(deps);
  const reload = useCallback(async () => {
    setLoading(true);
    try { setData(await fnRef.current()); setError(""); } catch (e) { setError(errMsg(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { reload(); }, [reload, key]);
  return { data, error, loading, reload, setData };
}

export function TabTitle({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="font-display text-3xl uppercase tracking-wide text-white sm:text-4xl">{title}</h2>
        {children && <p className="mt-1 max-w-2xl text-sm text-mute">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("-mx-4 overflow-x-auto sm:mx-0 sm:rounded-2xl sm:border sm:border-line", className)}>
      <table className="w-full min-w-[640px] text-left text-sm">{children}</table>
    </div>
  );
}
export const th = "bg-ink-2/80 px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-mute whitespace-nowrap";
export const td = "border-t border-line px-4 py-3 align-top";

export function Stat({ label, value, tone = "blue" }: { label: string; value: ReactNode; tone?: "blue" | "green" | "sky" | "amber" }) {
  const tones = { blue: "from-blue/30", green: "from-volt/25", sky: "from-sky/25", amber: "from-amber/25" };
  return (
    <div className={cn("relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br to-panel p-5", tones[tone])}>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mute">{label}</p>
      <p className="mt-2 font-display text-4xl text-white sm:text-5xl">{value}</p>
    </div>
  );
}

export function Bar({ value, max, tone = "blue" }: { value: number; max: number; tone?: "blue" | "green" }) {
  const pct = max ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-white/5">
      <div className={cn("h-full rounded-full transition-all duration-700", tone === "blue" ? "bg-gradient-to-r from-blue to-sky" : "bg-volt")} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="inline-flex items-center gap-3 text-sm text-white/85">
      <span className={cn("relative h-6 w-11 rounded-full transition", checked ? "bg-volt" : "bg-white/15")}>
        <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", checked ? "left-[22px]" : "left-0.5")} />
      </span>
      {label}
    </button>
  );
}
