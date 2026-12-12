import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";

/** Standard inner page: navbar, glow backdrop, centred content, footer. */
export function PageShell({ children, className, wide = false }: { children: ReactNode; className?: string; wide?: boolean }) {
  return (
    <>
      <Navbar />
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden" aria-hidden>
        <div className="absolute -top-40 left-1/2 h-[36rem] w-[60rem] -translate-x-1/2 rounded-full bg-blue/25 blur-[120px]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
      </div>
      <main className={cn("mx-auto w-full flex-1 px-4 pb-10 pt-28 sm:px-6 sm:pt-32 lg:px-8", wide ? "max-w-7xl" : "max-w-5xl", className)}>{children}</main>
      <Footer />
    </>
  );
}

export function PageTitle({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-8 animate-fade-up sm:mb-10">
      {eyebrow && <p className="mb-2 text-xs font-semibold uppercase tracking-[0.3em] text-sky">{eyebrow}</p>}
      <h1 className="font-display text-5xl uppercase leading-[0.9] tracking-wide text-white sm:text-7xl">{title}</h1>
      {children && <div className="mt-4 max-w-2xl text-base text-mute">{children}</div>}
    </div>
  );
}
