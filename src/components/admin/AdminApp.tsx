"use client";
import Link from "next/link";
import { useEffect, useState, type ComponentType } from "react";
import { PREVIEW_MODE, api } from "@/lib/api";
import type { AdminRole } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, Spinner } from "@/components/ui/Card";
import { Field, Input, Select } from "@/components/ui/Field";
import { Logo } from "@/components/site/Logo";
import { useToast } from "@/components/ui/Toast";
import { Access } from "./Access";
import { Checkin } from "./Checkin";
import { Colleges } from "./Colleges";
import { CountdownTab } from "./CountdownTab";
import { Dashboard } from "./Dashboard";
import { Events } from "./Events";
import { Messages } from "./Messages";
import { Music } from "./Music";
import { PageText } from "./PageText";
import { Records } from "./Records";
import { Registrations } from "./Registrations";
import { Scoring } from "./Scoring";
import { Sheet } from "./Sheet";
import { errMsg } from "./shared";

type TabProps = { role: AdminRole };
const TABS: { key: string; label: string; icon: string; superOnly?: boolean; C: ComponentType<TabProps> }[] = [
  { key: "dashboard", label: "Dashboard", icon: "◧", C: Dashboard },
  { key: "registrations", label: "Registrations", icon: "☰", C: Registrations },
  { key: "scoring", label: "Scoring", icon: "★", C: Scoring },
  { key: "checkin", label: "Check-in / QR", icon: "⌗", C: Checkin },
  { key: "colleges", label: "Colleges & CL/ACL", icon: "⌂", C: Colleges },
  { key: "records", label: "College Records", icon: "▤", C: Records },
  { key: "events", label: "Events & Window", icon: "◷", C: Events },
  { key: "messages", label: "Messages", icon: "✉", superOnly: true, C: Messages },
  { key: "sheet", label: "Google Sheet & Backup", icon: "⇅", superOnly: true, C: Sheet },
  { key: "music", label: "Music", icon: "♪", superOnly: true, C: Music },
  { key: "countdown", label: "Countdown", icon: "⏱", superOnly: true, C: CountdownTab },
  { key: "text", label: "Page Text", icon: "¶", superOnly: true, C: PageText },
  { key: "access", label: "Access", icon: "⚿", superOnly: true, C: Access },
];

function Login({ onIn }: { onIn: (r: AdminRole) => void }) {
  const toast = useToast();
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async () => {
    setBusy(true); setErr("");
    try { const r = await api.admin.login(pw); toast(r.role === "super" ? "Welcome, Super Admin" : "Welcome, Admin Department", "success"); onIn(r.role); }
    catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden px-4 py-16">
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-[30rem] w-[30rem] -translate-x-1/2 -translate-y-1/2 animate-glow rounded-full bg-blue/40" />
      <Card className="relative w-full max-w-md animate-fade-up p-7 sm:p-9">
        <Logo />
        <h1 className="mt-6 font-display text-4xl uppercase tracking-wide text-white">Organiser portal</h1>
        <p className="mt-1 text-sm text-mute">Super Admin or Admin Department password.</p>
        <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="mt-6 space-y-4">
          <Field label="Password"><Input type="password" autoFocus autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          {err && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-red-300">{err}</p>}
          <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!pw}>Log in</Button>
        </form>
        {PREVIEW_MODE && (
          <p className="mt-5 rounded-xl border border-amber/30 bg-amber/5 px-3 py-2 text-xs text-amber">
            Preview: Super Admin <code className="font-mono">alpha@admin</code> · Admin Department <code className="font-mono">dept@alpha</code>
          </p>
        )}
      </Card>
    </div>
  );
}

export function AdminApp() {
  const toast = useToast();
  const [role, setRole] = useState<AdminRole | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState("dashboard");

  useEffect(() => {
    api.admin.me().then((m) => setRole(m.admin ? m.role : null)).catch(() => setRole(null)).finally(() => setChecking(false));
    const fromHash = () => setTab(location.hash.slice(1) || "dashboard");
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);
  // Each tab is a history step, so the browser Back button returns to the previous tab.
  const go = (k: string) => { if (location.hash.slice(1) !== k) location.hash = k; setTab(k); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const logout = async () => { try { await api.admin.logout(); } catch (e) { toast(errMsg(e), "error"); } setRole(null); };

  if (checking) return <div className="grid min-h-screen place-items-center"><Spinner className="size-8" /></div>;
  if (!role) return <Login onIn={setRole} />;

  const tabs = TABS.filter((t) => role === "super" || !t.superOnly);
  const active = tabs.find((t) => t.key === tab) || tabs[0];
  const Active = active.C;

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[17rem_1fr]">
      <aside className="sticky top-0 z-40 border-b border-line bg-ink/90 backdrop-blur-xl lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:flex-col lg:items-start lg:px-5 lg:py-6">
          <Logo />
          <div className="flex items-center gap-2 lg:mt-3">
            <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider", role === "super" ? "bg-blue text-white" : "bg-volt/15 text-volt")}>
              {role === "super" ? "Super Admin" : "Admin Department"}
            </span>
            <button onClick={logout} className="text-xs text-mute hover:text-white lg:hidden">Log out</button>
          </div>
        </div>
        <div className="px-4 pb-3 lg:hidden">
          <Select value={active.key} onChange={(e) => go(e.target.value)} aria-label="Section">
            {tabs.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
          </Select>
        </div>
        <nav className="hidden px-3 pb-6 lg:block">
          {tabs.map((t, i) => (
            <div key={t.key}>
              {t.superOnly && !tabs[i - 1]?.superOnly && <p className="mb-1 mt-5 px-3 text-[10px] font-semibold uppercase tracking-[0.25em] text-mute">Super Admin</p>}
              <button onClick={() => go(t.key)}
                className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition",
                  active.key === t.key ? "bg-blue/20 text-white shadow-[inset_3px_0_0_var(--color-sky)]" : "text-white/65 hover:bg-white/5 hover:text-white")}>
                <span className="w-5 text-center text-sky">{t.icon}</span>{t.label}
              </button>
            </div>
          ))}
          <div className="mt-6 space-y-1 border-t border-line pt-4">
            <Link href="/" className="block rounded-xl px-3 py-2 text-sm text-mute hover:text-white">← View site</Link>
            <Link href="/leaderboard" className="block rounded-xl px-3 py-2 text-sm text-mute hover:text-white">Leaderboard</Link>
            <button onClick={logout} className="w-full rounded-xl px-3 py-2 text-left text-sm text-mute hover:text-danger">Log out</button>
          </div>
        </nav>
      </aside>
      <main className="min-w-0 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
        <div key={active.key} className="mx-auto max-w-6xl animate-fade-up">
          <Active role={role} />
        </div>
      </main>
    </div>
  );
}
