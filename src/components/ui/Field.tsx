import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const inputCls =
  "w-full rounded-xl border border-white/10 bg-ink-2/80 px-4 py-2.5 text-sm text-white placeholder:text-mute/60 outline-none transition focus:border-blue-2 focus:bg-ink-2 focus:ring-4 focus:ring-blue/20 disabled:opacity-60";

export function Input({ className, ...p }: ComponentProps<"input">) {
  return <input {...p} className={cn(inputCls, className)} />;
}
export function Textarea({ className, ...p }: ComponentProps<"textarea">) {
  return <textarea {...p} className={cn(inputCls, "min-h-24 resize-y", className)} />;
}
export function Select({ className, children, ...p }: ComponentProps<"select">) {
  return (
    <span className={cn("relative block", className)}>
      <select {...p} className={cn(inputCls, "cursor-pointer appearance-none pr-10")}>
        {children}
      </select>
      <svg viewBox="0 0 20 20" aria-hidden className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 fill-mute">
        <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4Z" />
      </svg>
    </span>
  );
}

export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-mute">{label}</span>
      {children}
      {hint && <span className="text-xs text-mute/80">{hint}</span>}
    </label>
  );
}
