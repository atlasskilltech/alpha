"use client";
/**
 * Port of static/motion.js: the ALPHA curtain between pages and a ripple on every button press.
 * Like the original, a link click covers the page with the curtain and then loads the next page in
 * full, and the next page lifts the curtain. (The curtain markup and the script that covers it before
 * the first paint are in src/app/layout.tsx.)
 */
import { useEffect } from "react";

export function Motion() {
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const curtain = document.querySelector<HTMLElement>(".curtain");
    if (curtain && sessionStorage.getItem("alpha_wipe")) {
      sessionStorage.removeItem("alpha_wipe");
      curtain.classList.add("cover");
      if (!reduce) requestAnimationFrame(() => requestAnimationFrame(() => curtain.classList.remove("cover")));
      else curtain.classList.remove("cover");
    }

    const onClick = (e: MouseEvent) => {
      if (reduce || e.defaultPrevented) return;
      const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target || a.hasAttribute("download") || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      e.preventDefault();
      sessionStorage.setItem("alpha_wipe", "1");
      curtain?.classList.add("cover");
      setTimeout(() => { location.href = url.href; }, 520);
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
  }, []);
  return null;
}
