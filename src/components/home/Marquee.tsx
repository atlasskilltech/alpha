import type { AlphaEvent } from "@/lib/types";

/** Scrolling strip with the live event names. */
export function Marquee({ events }: { events: AlphaEvent[] }) {
  const names = events.map((e) => e.name);
  if (!names.length) return null;
  const row = [...names, ...names];
  return (
    <div className="relative mt-16 -rotate-2 overflow-hidden border-y border-sky/20 bg-blue py-4 sm:mt-24" aria-hidden>
      <div className="flex w-max animate-marquee gap-10 whitespace-nowrap">
        {row.map((n, i) => (
          <span key={i} className="flex items-center gap-10 font-display text-3xl uppercase tracking-wider text-white sm:text-5xl">
            {n} <span className="text-sky">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}
