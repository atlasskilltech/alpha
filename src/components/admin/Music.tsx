"use client";
import { useRef, useState } from "react";
import { api, mediaUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, Empty, Spinner } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { TabTitle, errMsg, useLoad } from "./shared";

const MAX = 80 * 1024 * 1024;

export function Music() {
  const toast = useToast();
  const tracks = useLoad(() => api.admin.music());
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const upload = async (f: File) => {
    if (!/\.(mp3|ogg|wav|m4a)$/i.test(f.name)) { toast("Only mp3, ogg, wav or m4a files are allowed", "error"); return; }
    if (f.size > MAX) { toast("The file is larger than 80 MB", "error"); return; }
    setBusy(true);
    try { const r = await api.admin.uploadMusic(f); toast(`Uploaded ${r.name}`, "success"); tracks.reload(); } catch (e) { toast(errMsg(e), "error"); } finally { setBusy(false); }
  };
  const use = async (name: string) => { try { await api.admin.setMusic(name); toast(name ? "Now playing on the first page" : "Music turned off", "success"); tracks.reload(); } catch (e) { toast(errMsg(e), "error"); } };
  const del = async (name: string) => {
    if (!window.confirm(`Delete ${name}?`)) return;
    try { await api.admin.deleteMusic(name); tracks.reload(); } catch (e) { toast(errMsg(e), "error"); }
  };
  return (
    <div className="space-y-6">
      <TabTitle title="Music">The track marked &ldquo;On site&rdquo; plays on the first page and stops when visitors press Enter the Arena. Only use music you have the rights to.</TabTitle>
      <Card>
        <button onClick={() => file.current?.click()} disabled={busy}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-blue-2/40 bg-blue/5 px-6 py-10 text-center transition hover:border-sky hover:bg-blue/10">
          {busy ? <Spinner /> : <span className="text-3xl">♪</span>}
          <span className="font-semibold text-white">{busy ? "Uploading…" : "Upload a track"}</span>
          <span className="text-xs text-mute">mp3, ogg, wav or m4a · up to 80 MB</span>
        </button>
        <input ref={file} type="file" accept=".mp3,.ogg,.wav,.m4a,audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
      </Card>
      {!tracks.data ? <Spinner /> : tracks.data.length === 0 ? <Empty>No tracks uploaded. The site works without music.</Empty> : (
        <div className="space-y-3">
          {tracks.data.map((t) => (
            <Card key={t.name} className={cn("flex flex-col gap-3 p-4 sm:p-4 lg:flex-row lg:items-center", t.active && "border-volt/50")}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">{t.name}</p>
                {t.active && <Badge tone="green" className="mt-1">On site</Badge>}
              </div>
              <audio controls preload="none" src={mediaUrl(t.url)} className="h-10 w-full lg:w-80" />
              <div className="flex gap-2">
                {t.active ? <Button size="sm" variant="ghost" onClick={() => use("")}>Turn off</Button> : <Button size="sm" variant="volt" onClick={() => use(t.name)}>Use on site</Button>}
                <Button size="sm" variant="danger" onClick={() => del(t.name)}>Delete</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
