"use client";
import { useState, type FormEvent } from "react";
import { repChanged } from "@/components/site/useRep";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError, PREVIEW_MODE } from "@/lib/api";
import { cn } from "@/lib/utils";

export function RepAuth() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
      <Card className="animate-fade-up">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[{ value: "login", label: "Log in" }, { value: "signup", label: "New CL / ACL sign-up" }]}
          className="mb-6 w-full [&>button]:flex-1"
        />
        {mode === "login" ? <LoginForm /> : <SignupForm onDone={() => setMode("login")} />}
      </Card>
      <div className="space-y-4">
        <Card className="animate-fade-up [animation-delay:100ms]">
          <h3 className="font-display text-xl uppercase tracking-wide text-white">How it works</h3>
          <ol className="mt-3 space-y-2 text-sm text-mute">
            <li><span className="font-semibold text-sky">1.</span> The CL or ACL signs up with the college name.</li>
            <li><span className="font-semibold text-sky">2.</span> The fest office sends one PIN for the college.</li>
            <li><span className="font-semibold text-sky">3.</span> Both CL and ACL log in with their own email and that PIN.</li>
            <li><span className="font-semibold text-sky">4.</span> Register participants. Each gets a QR entry pass.</li>
          </ol>
        </Card>
        {PREVIEW_MODE && (
          <Card className="animate-fade-up border-amber/30 [animation-delay:200ms]">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber">Preview logins</p>
            <ul className="mt-3 space-y-2 font-mono text-xs text-white/85">
              <li>cl@atlas.demo · PIN 246810</li>
              <li>acl@northpoint.demo · PIN 135790</li>
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}

function LoginForm() {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await api.rep.login(email.trim(), pin);
      toast(`Logged in as ${r.role}`, "success");
      repChanged();
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : "Could not log in. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const forgot = async () => {
    try { setInfo((await api.rep.forgotPin()).message || ""); } catch { /* ignore */ }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Email">
        <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@college.edu" />
      </Field>
      <Field label="College PIN" hint="Your PIN is issued by the fest office. The CL and ACL use the same PIN.">
        <Input
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="••••••"
          className="font-mono text-lg tracking-[0.6em]"
        />
      </Field>
      {err && <p className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-2.5 text-sm text-red-200">{err}</p>}
      {info && <p className="rounded-xl border border-blue-2/40 bg-blue/10 px-4 py-2.5 text-sm text-sky">{info}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button type="button" onClick={forgot} className="text-sm text-mute underline-offset-4 hover:text-white hover:underline">Forgot PIN?</button>
        <Button type="submit" size="lg" loading={busy} disabled={pin.length !== 6}>Log in</Button>
      </div>
    </form>
  );
}

function SignupForm({ onDone }: { onDone: () => void }) {
  const [role, setRole] = useState<"CL" | "ACL">("CL");
  const [f, setF] = useState({ college_name: "", name: "", email: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(""); setMsg("");
    try {
      const r = await api.rep.signup({ role, ...f });
      setMsg(r.message || "Registered.");
      setF({ college_name: "", name: "", email: "", phone: "" });
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : "Could not sign up. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (msg)
    return (
      <div className="space-y-5 text-center">
        <div className="mx-auto grid size-16 animate-pop place-items-center rounded-full bg-volt/15 text-3xl text-volt">✓</div>
        <p className="text-white">{msg}</p>
        <Button variant="outline" onClick={onDone}>Go to log in</Button>
      </div>
    );

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="I am the">
        <div className="grid grid-cols-2 gap-3" role="radiogroup">
          {(["CL", "ACL"] as const).map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={role === r}
              onClick={() => setRole(r)}
              className={cn(
                "rounded-xl border px-4 py-3 text-left transition",
                role === r ? "border-sky bg-blue/20 text-white shadow-[0_0_24px_-6px_rgba(90,209,255,0.8)]" : "border-white/10 bg-ink-2 text-mute hover:border-white/25",
              )}
            >
              <span className="block font-display text-2xl tracking-wide">{r}</span>
              <span className="text-xs">{r === "CL" ? "Captain Lead" : "Assistant Captain Lead"}</span>
            </button>
          ))}
        </div>
      </Field>
      <Field label="College name" hint="The CL and ACL must use the same college name.">
        <Input required value={f.college_name} onChange={set("college_name")} placeholder="e.g. Atlas SkillTech University" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name"><Input required value={f.name} onChange={set("name")} autoComplete="name" /></Field>
        <Field label="Phone"><Input required type="tel" inputMode="tel" value={f.phone} onChange={set("phone")} placeholder="10-digit mobile" autoComplete="tel" /></Field>
      </div>
      <Field label="Email"><Input required type="email" value={f.email} onChange={set("email")} autoComplete="email" /></Field>
      {err && <p className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-2.5 text-sm text-red-200">{err}</p>}
      <div className="flex justify-end pt-1">
        <Button type="submit" size="lg" loading={busy}>Sign up as {role}</Button>
      </div>
    </form>
  );
}
