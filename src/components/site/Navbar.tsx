"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { useRep } from "./useRep";

const LINKS = [
  { href: "/#events", label: "Events" },
  { href: "/#clmeet", label: "CL Meet" },
  { href: "/#legacy", label: "Legacy" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/my-events", label: "My Events" },
];

/** Dynamic routes (e.g. /ticket/[token]) need the URL read inside Suspense. */
export function Navbar({ transparent = false }: { transparent?: boolean }) {
  return (
    <Suspense fallback={<NavbarView transparent={transparent} path={null} />}>
      <PathNavbar transparent={transparent} />
    </Suspense>
  );
}

function PathNavbar({ transparent }: { transparent: boolean }) {
  return <NavbarView transparent={transparent} path={usePathname()} />;
}

function NavbarView({ transparent, path }: { transparent: boolean; path: string | null }) {
  const { me } = useRep();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 24);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  useEffect(() => setOpen(false), [path]);

  const solid = !transparent || scrolled || open;
  const repLabel = me ? me.college : "CL / ACL Login";

  return (
    <header className={cn("fixed inset-x-0 top-0 z-50 print:hidden transition-all duration-300", solid ? "border-b border-line bg-ink/85 backdrop-blur-xl" : "bg-transparent")}>
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:h-20 sm:px-6 lg:px-8">
        <Logo />
        <ul className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className={cn(
                  "relative rounded-full px-4 py-2 text-sm font-medium text-white/75 transition hover:text-white",
                  path === l.href && "text-white after:absolute after:inset-x-4 after:-bottom-0.5 after:h-0.5 after:rounded after:bg-sky",
                )}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <Link
            href="/rep"
            title={repLabel}
            className="hidden max-w-[16rem] items-center gap-2 truncate rounded-full border border-blue-2/50 bg-blue/15 px-4 py-2 text-sm font-semibold text-sky transition hover:bg-blue hover:text-white sm:inline-flex"
          >
            {me && <span className="size-2 shrink-0 rounded-full bg-volt" />}
            <span className="truncate">{repLabel}</span>
          </Link>
          <button
            onClick={() => setOpen((o) => !o)}
            aria-label="Menu"
            aria-expanded={open}
            className="relative grid size-11 place-items-center rounded-full border border-white/10 bg-white/5 lg:hidden"
          >
            <span className={cn("absolute h-0.5 w-5 bg-white transition", open ? "rotate-45" : "-translate-y-1.5")} />
            <span className={cn("absolute h-0.5 w-5 bg-white transition", open && "opacity-0")} />
            <span className={cn("absolute h-0.5 w-5 bg-white transition", open ? "-rotate-45" : "translate-y-1.5")} />
          </button>
        </div>
      </nav>
      <div className={cn("overflow-hidden border-t border-line transition-[max-height] duration-500 lg:hidden", open ? "max-h-[28rem]" : "max-h-0 border-transparent")}>
        <ul className="space-y-1 px-4 py-4">
          {LINKS.map((l, i) => (
            <li key={l.href} style={{ animationDelay: `${i * 50}ms` }} className={cn(open && "animate-fade-up")}>
              <Link href={l.href} className="block rounded-xl px-4 py-3 font-display text-2xl uppercase tracking-wide text-white/90 hover:bg-white/5">
                {l.label}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/rep" className="mt-2 flex items-center gap-2 rounded-xl bg-blue px-4 py-3 font-semibold text-white">
              {me && <span className="size-2 rounded-full bg-volt" />} {repLabel}
            </Link>
          </li>
        </ul>
      </div>
    </header>
  );
}
