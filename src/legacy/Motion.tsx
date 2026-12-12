"use client";
/**
 * Port of static/motion.js: the ALPHA curtain between pages and a ripple on every button press.
 * The original did full page loads; here the curtain covers, the app navigates, and the curtain lifts.
 */
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

export function Motion() {
  const router = useRouter();
  const path = usePathname();
  const curtain = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  // lift the curtain once the new page is rendered
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const c = curtain.current;
    if (!c || !c.classList.contains("cover")) return;
    requestAnimationFrame(() => requestAnimationFrame(() => c.classList.remove("cover")));
  }, [path]);

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onClick = (e: MouseEvent) => {
      if (reduce || e.defaultPrevented) return;
      const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target || a.hasAttribute("download") || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/static/")) return;
      e.preventDefault();
      curtain.current?.classList.add("cover");
      setTimeout(() => router.push(url.pathname + url.search + url.hash), 520);
    };
    const onDown = (e: PointerEvent) => {
      const b = (e.target as Element).closest?.(".btn") as HTMLElement | null;
      if (!b || reduce) return;
      const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
      const s = document.createElement("span");
      s.className = "ripple";
      s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
      b.appendChild(s);
      setTimeout(() => s.remove(), 650);
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [router]);

  return (
    <div ref={curtain} className="curtain" aria-hidden="true">
      <div className="curtain-logo">ALPHA</div>
      <div className="curtain-line" />
    </div>
  );
}
