"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { LiveBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, Empty, Spinner } from "@/components/ui/Card";
import { Input } from "@/components/ui/Field";
import { Paragraphs } from "@/components/home/fx";
import { api } from "@/lib/api";
import type { Board, ContentMap, Leaderboard } from "@/lib/types";
import { cn, fmtPoints, ordinal } from "@/lib/utils";

const MEDAL = ["from-[#ffd76a] to-[#b8860b] text-ink", "from-[#e8eefc] to-[#8b96b3] text-ink", "from-[#f0a46b] to-[#8a4b1f] text-ink"];

function RankChip({ rank }: { rank: number }) {
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full font-mono text-sm font-bold", rank <= 3 ? `bg-gradient-to-br ${MEDAL[rank - 1]}` : "bg-white/5 text-white/80")}>
      {rank}
    </span>
  );
}

function BoardTable({ board, highlight }: { board: Board; highlight?: string }) {
  if (!board.rows.length) return <Empty>No scores yet for {board.name}.</Empty>;
  return (
    <ol className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
      {board.rows.map((r) => (
        <li
          key={r.ref}
          className={cn(
            "flex items-center gap-3 bg-panel/60 px-4 py-3 transition sm:gap-4 sm:px-5",
            highlight === r.ref && "bg-blue/25 ring-1 ring-inset ring-sky",
          )}
        >
          <RankChip rank={r.rank} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-white">{r.name}</p>
            <p className="truncate text-xs text-mute">{r.college}</p>
          </div>
          <span className="hidden font-mono text-xs text-mute sm:inline">{r.ref}</span>
          <span className="w-14 text-right font-display text-2xl text-white">{fmtPoints(r.points)}</span>
        </li>
      ))}
    </ol>
  );
}

export function LeaderboardClient() {
  const [data, setData] = useState<Leaderboard | null>(null);
  const [content, setContent] = useState<ContentMap>({});
  const [active, setActive] = useState<number | "overall">("overall");
  const [ref, setRef] = useState("");
  const [query, setQuery] = useState("");
  const [err, setErr] = useState("");
  const [updated, setUpdated] = useState<Date | null>(null);

  const load = useCallback(async (r = query) => {
    try {
      const d = await api.leaderboard(r || undefined);
      setData(d);
      setUpdated(new Date());
      setErr(r && !d.me ? "No registration found with that Ref ID." : "");
    } catch {
      setErr("Could not load the leaderboard. Retrying…");
    }
  }, [query]);

  useEffect(() => {
    load();
    const t = setInterval(() => load(), 15_000);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => { api.content().then(setContent).catch(() => {}); }, []);

  const boards = useMemo(() => (data?.events || []).filter((b) => b.slug !== "cl-meet"), [data]);
  const board = typeof active === "number" ? boards.find((b) => b.id === active) : undefined;

  const find = (e: React.FormEvent) => {
    e.preventDefault();
    const r = ref.trim().toUpperCase();
    setQuery(r);
    load(r);
  };

  useEffect(() => {
    if (data?.me) {
      const b = boards.find((x) => x.name === data.me!.event);
      if (b) setActive(b.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.me?.ref]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="min-w-0">
        <div className="-mx-4 mb-5 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:px-0">
          <div className="flex w-max gap-2">
            <button
              onClick={() => setActive("overall")}
              className={cn("rounded-full border px-4 py-2 text-sm font-semibold transition", active === "overall" ? "border-sky bg-blue text-white" : "border-white/10 bg-white/5 text-mute hover:text-white")}
            >
              Overall
            </button>
            {boards.map((b) => (
              <button
                key={b.id}
                onClick={() => setActive(b.id)}
                className={cn("inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition", active === b.id ? "border-sky bg-blue text-white" : "border-white/10 bg-white/5 text-mute hover:text-white")}
              >
                {b.name}
                {b.status === "live" && <span className="size-1.5 animate-pulse-dot rounded-full bg-danger" />}
              </button>
            ))}
          </div>
        </div>

        {!data ? (
          <div className="grid h-64 place-items-center"><Spinner className="size-8" /></div>
        ) : active === "overall" ? (
          data.overall.length ? (
            <>
              {/* podium */}
              <div className="mb-6 grid grid-cols-3 items-end gap-2 sm:gap-4">
                {[1, 0, 2].map((i) => {
                  const r = data.overall[i];
                  if (!r) return <div key={i} />;
                  const h = ["h-40 sm:h-52", "h-32 sm:h-40", "h-24 sm:h-32"][i];
                  return (
                    <div key={i} className="flex animate-rise flex-col items-center text-center" style={{ animationDelay: `${i * 120}ms` }}>
                      <p className="line-clamp-1 text-sm font-semibold text-white sm:text-base">{r.name}</p>
                      <p className="mb-2 line-clamp-1 text-[11px] text-mute">{r.college}</p>
                      <div className={cn("flex w-full flex-col items-center justify-start rounded-t-2xl bg-gradient-to-b pt-3", h, MEDAL[i])}>
                        <span className="font-display text-3xl sm:text-5xl">{i + 1}</span>
                        <span className="font-mono text-xs font-bold sm:text-sm">{fmtPoints(r.points)} pts</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <ol className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
                {data.overall.map((r, i) => (
                  <li key={i} className="flex items-center gap-3 bg-panel/60 px-4 py-3 sm:gap-4 sm:px-5">
                    <RankChip rank={r.rank} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-white">{r.name}</p>
                      <p className="truncate text-xs text-mute">{r.college} · {r.events} event{r.events === 1 ? "" : "s"}</p>
                    </div>
                    <span className="w-14 text-right font-display text-2xl text-white">{fmtPoints(r.points)}</span>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <Empty>No scores yet. The board fills up as events are played.</Empty>
          )
        ) : board ? (
          <>
            <div className="mb-4 flex items-center gap-3">
              <h2 className="font-display text-3xl uppercase tracking-wide text-white sm:text-4xl">{board.name}</h2>
              {board.status === "live" && <LiveBadge />}
              {board.status === "done" && <span className="text-xs font-semibold uppercase tracking-widest text-mute">Final</span>}
            </div>
            <BoardTable board={board} highlight={data.me?.ref} />
          </>
        ) : null}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
        <Card>
          <h3 className="font-display text-2xl uppercase tracking-wide text-white">Find my position</h3>
          <p className="mt-1 text-sm text-mute">Enter the Ref ID from your entry pass.</p>
          <form onSubmit={find} className="mt-4 flex gap-2">
            <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="ALP-XXXXXX" className="font-mono uppercase" aria-label="Ref ID" />
            <Button type="submit">Find</Button>
          </form>
          {err && <p className="mt-3 text-sm text-danger">{err}</p>}
          {data?.me && (
            <div className="mt-5 animate-fade-up rounded-xl border border-sky/30 bg-blue/10 p-4">
              <p className="font-semibold text-white">{data.me.name}</p>
              <p className="font-mono text-xs text-sky">{data.me.ref} · {data.me.event}</p>
              <div className="mt-3 grid grid-cols-2 gap-3 text-center">
                <div className="rounded-lg bg-ink/60 p-3">
                  <p className="font-display text-3xl text-white">{data.me.event_rank ? ordinal(data.me.event_rank) : "–"}</p>
                  <p className="text-[11px] uppercase tracking-wider text-mute">{data.me.event_total ? `of ${data.me.event_total}` : "Not ranked yet"}</p>
                </div>
                <div className="rounded-lg bg-ink/60 p-3">
                  <p className="font-display text-3xl text-white">{fmtPoints(data.me.points)}</p>
                  <p className="text-[11px] uppercase tracking-wider text-mute">Points</p>
                </div>
              </div>
              {data.me.registrations.length > 1 && (
                <ul className="mt-3 space-y-1 text-sm">
                  {data.me.registrations.map((r, i) => (
                    <li key={i} className="flex justify-between text-white/80"><span>{r.event}</span><span className="font-mono">{fmtPoints(r.points)}</span></li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Card>
        <p className="flex items-center gap-2 text-xs text-mute">
          <span className="size-1.5 animate-pulse-dot rounded-full bg-volt" />
          Refreshes every 15 seconds{updated && ` · updated ${updated.toLocaleTimeString()}`}
        </p>
        <Paragraphs items={content.leaderboard} className="text-sm text-mute" />
      </aside>
    </div>
  );
}
