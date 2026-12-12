"use client";
import { useCallback, useEffect, useState } from "react";
import { repChanged } from "@/components/site/useRep";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import type { AlphaEvent, Registration, RepMe } from "@/lib/types";
import { Celebration, type CelebrationPass } from "./Celebration";
import { RegisterForm } from "./RegisterForm";
import { RegistrationsList } from "./RegistrationsList";

export function RepDashboard({ me, initialSlug }: { me: RepMe; initialSlug?: string }) {
  const toast = useToast();
  const [events, setEvents] = useState<AlphaEvent[]>([]);
  const [rows, setRows] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);
  const [pass, setPass] = useState<CelebrationPass | null>(null);

  const load = useCallback(async () => {
    try {
      const [e, r] = await Promise.all([api.events(), api.rep.registrations()]);
      setEvents(e); setRows(r);
    } catch (x) {
      if (x instanceof ApiError && x.status === 401) repChanged();
      else toast("Could not load your registrations", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => {
    let live = true;
    Promise.all([api.events(), api.rep.registrations()])
      .then(([e, r]) => { if (live) { setEvents(e); setRows(r); } })
      .catch((x) => { if (x instanceof ApiError && x.status === 401) repChanged(); })
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, []);

  const logout = async () => {
    await api.rep.logout().catch(() => {});
    repChanged();
    toast("Logged out", "info");
  };

  const teams = rows.length;
  const people = rows.reduce((n, r) => n + (r.kind === "pair" ? r.members.length : 1 + r.members.length), 0);

  return (
    <div className="space-y-6">
      <div className="flex animate-fade-up flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sky">College portal · {me.role}</p>
          <h1 className="mt-2 break-words font-display text-4xl uppercase leading-[0.95] tracking-wide text-white sm:text-6xl">{me.college}</h1>
        </div>
        <Button variant="ghost" onClick={logout} className="shrink-0 self-start sm:self-auto">Log out</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {(["cl", "acl"] as const).map((k) => (
          <Card key={k} className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky">{k.toUpperCase()}</p>
              {me.role.toLowerCase() === k && <Badge tone="green">You</Badge>}
            </div>
            {me[k].email ? (
              <>
                <p className="mt-2 truncate font-semibold text-white">{me[k].name}</p>
                <p className="truncate text-xs text-mute">{me[k].email}</p>
                <p className="text-xs text-mute">{me[k].phone}</p>
              </>
            ) : (
              <p className="mt-2 text-sm text-amber">Not signed up yet</p>
            )}
          </Card>
        ))}
        <Card className="p-4 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky">Registrations</p>
          <p className="mt-1 font-display text-5xl text-white">{teams}</p>
        </Card>
        <Card className="p-4 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky">Participants</p>
          <p className="mt-1 font-display text-5xl text-white">{people}</p>
        </Card>
      </div>

      {!loading && <RegisterForm events={events} me={me} initialSlug={initialSlug} onRegistered={(p) => { setPass(p); load(); }} />}
      <RegistrationsList rows={rows} loading={loading} onChanged={load} />

      {pass && <Celebration pass={pass} onClose={() => setPass(null)} />}
    </div>
  );
}
