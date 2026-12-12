import { PREVIEW_MODE } from "@/lib/api";
import { cn } from "@/lib/utils";

/** Shown only while the site runs on the built-in demo data (no backend connected yet). */
export function PreviewBadge({ className }: { className?: string }) {
  if (!PREVIEW_MODE) return null;
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full border border-amber/40 bg-amber/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-amber", className)}>
      <span className="size-1.5 rounded-full bg-amber" /> Preview · demo data
    </span>
  );
}
