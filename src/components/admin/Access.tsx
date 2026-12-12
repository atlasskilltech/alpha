"use client";
import { useState } from "react";
import { PREVIEW_MODE, api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { TabTitle, errMsg } from "./shared";

export function Access() {
  const toast = useToast();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (pw !== pw2) { toast("The two passwords do not match", "error"); return; }
    setBusy(true);
    try { const r = await api.admin.setDeptPassword(pw); toast(r.note || "Changed", "success"); setPw(""); setPw2(""); } catch (e) { toast(errMsg(e), "error"); } finally { setBusy(false); }
  };
  const reset = async () => {
    if (!window.confirm("Reset all preview data to the demo set? Your test entries are removed.")) return;
    const { resetPreviewData } = await import("@/lib/mock/server");
    resetPreviewData();
    location.reload();
  };
  return (
    <div className="space-y-6">
      <TabTitle title="Access">Two admin levels. Super Admin: everything. Admin Department: registrations, check-in, scoring, colleges, events.</TabTitle>
      <Card className="max-w-xl space-y-4">
        <h3 className="font-display text-xl uppercase text-white">Admin Department password</h3>
        <Field label="New password" hint="At least 6 characters"><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
        <Field label="Repeat password"><Input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></Field>
        <Button onClick={save} loading={busy} disabled={pw.length < 6}>Change password</Button>
        <p className="text-xs text-mute">The Super Admin password is set on the server (ALPHA_ADMIN_PASSWORD).</p>
      </Card>
      {PREVIEW_MODE && (
        <Card className="max-w-xl border-amber/40">
          <h3 className="font-display text-xl uppercase text-amber">Preview data</h3>
          <p className="mt-1 text-sm text-mute">This site runs on demo data saved in this browser until the backend is connected.</p>
          <Button className="mt-4" variant="ghost" onClick={reset}>Reset demo data</Button>
        </Card>
      )}
    </div>
  );
}
