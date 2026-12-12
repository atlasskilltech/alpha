"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PageTitle } from "@/components/site/PageShell";
import { StatusPill } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { api } from "@/lib/api";
import type { AlphaEvent } from "@/lib/types";
import { kindLabel } from "@/lib/utils";

export function RegisterInfo() {
  const slug = useSearchParams().get("event") || "";
  const [ev, setEv] = useState<AlphaEvent | null>(null);
  useEffect(() => {
    if (!slug) return;
    api.events().then((list) => setEv(list.find((e) => e.slug === slug) || null)).catch(() => {});
  }, [slug]);
  const repHref = slug ? `/rep?event=${encodeURIComponent(slug)}` : "/rep";

  return (
    <>
      <PageTitle eyebrow="Registration" title={<>Registered by your <span className="text-sky">college</span></>}>
        Participants do not register themselves. Your college&apos;s CL (Captain Lead) or ACL (Assistant Captain Lead) registers you, and you get a QR entry pass for each event.
      </PageTitle>

      {ev && (
        <Card className="mb-6 animate-fade-up">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-sky">{ev.is_clmeet ? "Pre-Fest" : ev.group_name}</p>
              <h2 className="font-display text-4xl uppercase tracking-wide text-white">{ev.name}</h2>
              <p className="mt-1 text-sm text-mute">{kindLabel(ev.kind, ev.team_min, ev.team_max)}</p>
            </div>
            <StatusPill status={ev.reg_status} />
          </div>
          {ev.description && <p className="mt-4 text-white/80">{ev.description}</p>}
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="animate-fade-up [animation-delay:80ms]">
          <p className="font-display text-5xl text-blue-2">01</p>
          <h3 className="mt-2 font-display text-2xl uppercase tracking-wide text-white">I&apos;m a participant</h3>
          <p className="mt-2 text-sm text-mute">Ask your college CL or ACL to register you. Then find your events and passes here.</p>
          <LinkButton href="/my-events" variant="ghost" className="mt-5">My Events</LinkButton>
        </Card>
        <Card className="animate-fade-up [animation-delay:160ms]">
          <p className="font-display text-5xl text-blue-2">02</p>
          <h3 className="mt-2 font-display text-2xl uppercase tracking-wide text-white">I&apos;m a CL / ACL</h3>
          <p className="mt-2 text-sm text-mute">Log in with your email and college PIN to register participants{ev ? ` for ${ev.name}` : ""}.</p>
          <LinkButton href={repHref} className="mt-5">CL / ACL Login</LinkButton>
        </Card>
      </div>
    </>
  );
}
