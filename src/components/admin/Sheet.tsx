"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { download } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, Spinner } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { TabTitle, errMsg, useLoad } from "./shared";

export const APPS_SCRIPT = `// ALPHA Sports Fest → Google Sheet sync
// Paste into Extensions → Apps Script, then Deploy → New deployment → Web app
// (Execute as: Me · Who has access: Anyone). Copy the Web App URL into the admin portal.
const HEADERS = ["Ref","Event","Type","Name","Email","Phone","College","Dept/Year","Team","Members",
                 "Registered At","Points","Checked In At","Token","Registered By"];

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName("Registrations") || ss.insertSheet("Registrations");
  if (sh.getLastRow() === 0) sh.appendRow(HEADERS);
  return sh;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const data = JSON.parse(e.postData.contents);
    const sh = sheet_();
    const header = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    const refCol = header.indexOf("Ref") + 1;
    const last = sh.getLastRow();
    const refs = last > 1 ? sh.getRange(2, refCol, last - 1, 1).getValues().map(r => String(r[0])) : [];

    if (data.action === "upsert") {
      (data.rows || []).forEach(row => {
        const values = header.map(h => (h in row ? row[h] : ""));
        const i = refs.indexOf(String(row.Ref));
        if (i >= 0) sh.getRange(i + 2, 1, 1, values.length).setValues([values]);
        else { sh.appendRow(values); refs.push(String(row.Ref)); }
      });
    } else if (data.action === "delete") {
      const drop = new Set((data.refs || []).map(String));
      for (let i = refs.length - 1; i >= 0; i--) if (drop.has(refs[i])) sh.deleteRow(i + 2);
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}`;

export function Sheet() {
  const toast = useToast();
  const stats = useLoad(() => api.admin.stats());
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => { if (stats.data) setUrl(stats.data.sheet_webhook); }, [stats.data]);

  const run = async (k: string, fn: () => Promise<void>) => {
    setBusy(k);
    try { await fn(); } catch (e) { toast(errMsg(e), "error"); } finally { setBusy(""); }
  };
  const save = () => run("save", async () => { await api.admin.saveSheet(url.trim()); toast("Sheet URL saved", "success"); stats.reload(); });
  const sync = () => run("sync", async () => { const r = await api.admin.syncSheet(); toast(`Sending ${r.sent} rows. ${r.note || ""}`, "success"); setTimeout(stats.reload, 3000); });
  const csv = () => run("csv", async () => download("alpha-registrations.csv", await api.admin.exportCsv(), "text/csv"));
  const json = () => run("json", async () => download("alpha-backup.json", await api.admin.backupJson(), "application/json"));

  return (
    <div className="space-y-6">
      <TabTitle title="Google Sheet & Backup">Every new registration, score, check-in and delete is pushed to your sheet. Rows are matched by Ref, so re-syncing updates instead of duplicating.</TabTitle>
      <Card>
        <ol className="mb-5 list-decimal space-y-1 pl-5 text-sm text-mute">
          <li>Create a Google Sheet named &ldquo;ALPHA Registrations&rdquo;.</li>
          <li>Extensions → Apps Script. Paste the script below. Save.</li>
          <li>Deploy → New deployment → Web app. Execute as <b className="text-white">Me</b>, access <b className="text-white">Anyone</b>. Authorise it.</li>
          <li>Paste the Web App URL here, press <b className="text-white">Save URL</b>, then <b className="text-white">Sync all now</b>.</li>
        </ol>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <Field label="Apps Script Web App URL"><Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" /></Field>
          <Button onClick={save} loading={busy === "save"}>Save URL</Button>
          <Button variant="outline" onClick={sync} loading={busy === "sync"}>Sync all now</Button>
        </div>
        <p className="mt-3 text-xs text-mute">Last status: {stats.data ? stats.data.sheet_last_status : <Spinner className="size-3" />}</p>
      </Card>
      <Card>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="font-display text-xl uppercase text-white">Apps Script</h3>
          <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard?.writeText(APPS_SCRIPT); toast("Script copied", "success"); }}>Copy</Button>
        </div>
        <pre className="max-h-96 overflow-auto rounded-xl border border-line bg-ink p-4 font-mono text-xs leading-relaxed text-sky/90">{APPS_SCRIPT}</pre>
      </Card>
      <Card>
        <h3 className="font-display text-xl uppercase text-white">Manual backup</h3>
        <p className="mt-1 text-sm text-mute">Download at any time. Always download before clearing entries.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="ghost" onClick={csv} loading={busy === "csv"}>Download CSV</Button>
          <Button variant="ghost" onClick={json} loading={busy === "json"}>Download full JSON backup</Button>
        </div>
      </Card>
    </div>
  );
}
