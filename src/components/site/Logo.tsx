import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5", className)} aria-label="ALPHA home">
      <span className="relative grid size-9 place-items-center rounded-xl bg-gradient-to-br from-blue to-sky font-metal text-lg text-white shadow-[0_0_24px_-4px_rgba(47,107,255,0.9)] transition group-hover:rotate-[-8deg]">
        A
      </span>
      <span className="font-metal text-2xl tracking-[0.12em] text-white">ALPHA</span>
    </Link>
  );
}
