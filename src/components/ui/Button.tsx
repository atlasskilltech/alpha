"use client";
import Link from "next/link";
import { useRef, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "ghost" | "outline" | "danger" | "volt" | "white";
type Size = "sm" | "md" | "lg" | "xl";

const base =
  "group/btn relative inline-flex select-none items-center justify-center gap-2 overflow-hidden rounded-full font-semibold tracking-wide transition-all duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky focus-visible:ring-offset-2 focus-visible:ring-offset-ink";

const variants: Record<Variant, string> = {
  primary: "bg-gradient-to-r from-blue to-blue-2 text-white shadow-[0_8px_30px_-6px_rgba(47,107,255,0.7)] hover:shadow-[0_10px_40px_-4px_rgba(79,139,255,0.9)] hover:-translate-y-0.5",
  ghost: "bg-white/5 text-white hover:bg-white/10 border border-white/10",
  outline: "border border-blue-2/60 text-sky hover:bg-blue/15 hover:border-sky",
  danger: "bg-danger/15 text-danger border border-danger/40 hover:bg-danger hover:text-white",
  volt: "bg-volt text-ink hover:brightness-110 shadow-[0_8px_30px_-8px_rgba(34,229,122,0.8)]",
  white: "bg-white text-ink hover:bg-sky",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3.5 text-xs",
  md: "h-10 px-5 text-sm",
  lg: "h-12 px-7 text-base",
  xl: "h-14 px-9 text-lg",
};

interface Common {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
  loading?: boolean;
}

function Inner({ children, loading, shine }: { children: ReactNode; loading?: boolean; shine: boolean }) {
  return (
    <>
      {shine && (
        <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -translate-x-[120%] bg-gradient-to-r from-transparent via-white/40 to-transparent group-hover/btn:animate-shine" />
      )}
      {loading && <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />}
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </>
  );
}

function useRipple() {
  const ref = useRef<HTMLElement | null>(null);
  const onDown = (e: MouseEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const s = document.createElement("span");
    const d = Math.max(r.width, r.height);
    s.className = "pointer-events-none absolute rounded-full bg-white/50 animate-ripple";
    Object.assign(s.style, { width: `${d}px`, height: `${d}px`, left: `${e.clientX - r.left - d / 2}px`, top: `${e.clientY - r.top - d / 2}px` });
    el.appendChild(s);
    setTimeout(() => s.remove(), 700);
  };
  return { ref, onDown };
}

export function Button({ variant = "primary", size = "md", className, children, loading, onMouseDown, ...rest }: Common & ComponentProps<"button">) {
  const { onDown } = useRipple();
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      onMouseDown={(e) => { onDown(e); onMouseDown?.(e); }}
      className={cn(base, variants[variant], sizes[size], className)}
    >
      <Inner loading={loading} shine={variant === "primary" || variant === "volt"}>{children}</Inner>
    </button>
  );
}

export function LinkButton({ variant = "primary", size = "md", className, children, href, ...rest }: Common & ComponentProps<typeof Link>) {
  const { onDown } = useRipple();
  return (
    <Link {...rest} href={href} onMouseDown={onDown} className={cn(base, variants[variant], sizes[size], className)}>
      <Inner shine={variant === "primary" || variant === "volt"}>{children}</Inner>
    </Link>
  );
}
