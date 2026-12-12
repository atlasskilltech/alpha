"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/** ALPHA curtain that slides away whenever a new page opens. */
export function Curtain() {
  const path = usePathname();
  const [key, setKey] = useState(0);
  const [first, setFirst] = useState(true);
  useEffect(() => {
    if (first) { setFirst(false); return; }
    setKey((k) => k + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  if (key === 0) return null;
  return (
    <div key={key} className="pointer-events-none fixed inset-0 z-[150] print:hidden grid animate-curtain-out place-items-center bg-gradient-to-b from-blue to-ink [animation-delay:120ms]" aria-hidden>
      <span className="font-metal text-6xl tracking-[0.2em] text-white/90 sm:text-8xl">ALPHA</span>
    </div>
  );
}
