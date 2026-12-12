import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...p }: ComponentProps<"div">) {
  return (
    <div
      {...p}
      className={cn(
        "relative rounded-2xl border border-line bg-gradient-to-b from-panel/90 to-ink-2/90 p-5 shadow-[0_20px_60px_-30px_rgba(0,0,0,0.8)] backdrop-blur-sm sm:p-6",
        className,
      )}
    />
  );
}

export function SectionHeading({ eyebrow, title, className, children }: { eyebrow?: string; title: React.ReactNode; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("mb-8 sm:mb-12", className)}>
      {eyebrow && (
        <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-sky">
          <span className="h-px w-8 bg-sky" /> {eyebrow}
        </p>
      )}
      <h2 className="font-display text-4xl uppercase leading-[0.95] tracking-wide text-white sm:text-6xl lg:text-7xl">{title}</h2>
      {children}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn("inline-block size-5 animate-spin rounded-full border-2 border-sky border-r-transparent", className)} />;
}

export function Empty({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-2xl border border-dashed border-white/10 px-6 py-10 text-center text-sm text-mute", className)}>{children}</div>;
}
