"use client";
import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export function Modal({ open, onClose, title, children, className }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; className?: string }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 animate-fade-in bg-ink/80 backdrop-blur-sm" />
      <div className={cn("relative max-h-[92vh] w-full max-w-lg animate-fade-up overflow-y-auto rounded-t-3xl border border-line bg-panel p-6 shadow-2xl sm:rounded-3xl", className)}>
        <div className="mb-4 flex items-start justify-between gap-4">
          {title && <h3 className="font-display text-2xl uppercase tracking-wide text-white">{title}</h3>}
          <button onClick={onClose} aria-label="Close" className="-mr-2 -mt-1 grid size-9 shrink-0 place-items-center rounded-full text-mute hover:bg-white/10 hover:text-white">✕</button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
