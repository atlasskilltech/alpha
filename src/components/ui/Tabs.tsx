"use client";
import { cn } from "@/lib/utils";

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[]; className?: string }) {
  return (
    <div className={cn("inline-flex rounded-full border border-white/10 bg-ink-2 p-1", className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-full px-4 py-1.5 text-sm font-semibold transition",
            value === o.value ? "bg-blue text-white shadow-[0_0_20px_-4px_rgba(47,107,255,0.9)]" : "text-mute hover:text-white",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
