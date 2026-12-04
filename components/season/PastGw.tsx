"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Photo } from "@/components/Photo";
import type { Pos } from "@/lib/fpl/types";

export interface PastRow { id: number; name: string; pos: Pos; team: string; photoUrl: string; points: number; minutes: number; multiplier: number; captain: boolean; vice: boolean; subbedIn: boolean; subbedOut: boolean }
export interface PastResp { gw: number; chip: string | null; points: number | null; hitCost: number; net: number; average: number | null; rank: number | null; transfers: number; benchPoints: number | null; starting: PastRow[]; bench: PastRow[] }

const CHIP: Record<string, string> = { wildcard: "Wildcard", freehit: "Free Hit", bboost: "Bench Boost", "3xc": "Triple Captain" };

function Token({ p, bench }: { p: PastRow; bench?: boolean }) {
  const shown = p.points * (bench ? 1 : Math.max(p.multiplier, 1));
  const hot = p.points >= 8, cold = p.minutes === 0;
  return (
    <div className="flex w-[74px] flex-col items-center text-center sm:w-[104px]" data-testid={`past-${p.id}`}>
      <span className="relative">
        <Photo src={p.photoUrl} name={p.name} pos={p.pos} size={48} />
        {(p.captain || p.vice) && <span className={`absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full border border-white text-[11px] font-black shadow ${p.captain ? "bg-fpl-purple text-fpl-green" : "bg-white text-fpl-purple"}`}>{p.captain ? "C" : "V"}</span>}
        {p.subbedIn && <span className="absolute -bottom-0.5 -left-1 rounded-full bg-emerald-500 px-1 text-[10px] font-black text-white shadow" title="Auto-subbed in">↑</span>}
        {p.subbedOut && <span className="absolute -bottom-0.5 -left-1 rounded-full bg-rose-500 px-1 text-[10px] font-black text-white shadow" title="Auto-subbed out">↓</span>}
      </span>
      <span className="mt-1 w-full truncate rounded bg-white px-1 text-[11px] font-bold text-fpl-purple sm:text-xs">{p.name}</span>
      <span className={`w-full rounded-b px-1 text-[11px] font-extrabold sm:text-xs ${hot ? "bg-fpl-green text-fpl-purple" : cold ? "bg-slate-300 text-slate-600" : "bg-fpl-purple text-white"}`}>
        {shown}{!bench && p.multiplier > 1 ? ` (×${p.multiplier})` : ""}
      </span>
    </div>
  );
}

/** A finished gameweek as it actually happened: your XI and bench with real points. Read-only. */
export function PastGw({ teamId, gw }: { teamId: number; gw: number }) {
  const [d, setD] = useState<PastResp | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    setD(null); setErr(null);
    let live = true;
    api<PastResp>(`/api/history/${teamId}/${gw}`).then((r) => live && setD(r)).catch((e) => live && setErr(e.message));
    return () => { live = false; };
  }, [teamId, gw]);

  if (err) return <div className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700" role="alert">{err}</div>;
  if (!d) return <div className="pitch grid min-h-[320px] place-items-center text-white"><span className="spinner" /></div>;

  const rows = (["GKP", "DEF", "MID", "FWD"] as const).map((pos) => d.starting.filter((p) => p.pos === pos));
  const diff = d.average !== null ? d.net - d.average : null;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]" data-testid="past-gw">
      <div>
        <div className="pitch px-2 py-5 sm:px-6">
          <div className="pitch-mid" /><div className="pitch-circle" />
          <div className="relative z-10 flex min-h-[420px] flex-col justify-between gap-3 sm:min-h-[560px]">
            {rows.map((row, i) => <div key={i} className="flex items-start justify-around gap-1">{row.map((p) => <Token key={p.id} p={p} />)}</div>)}
          </div>
        </div>
        <div className="mt-3 rounded-2xl bg-gradient-to-b from-fpl-purple to-fpl-purple-2 px-2 py-3">
          <div className="mb-1 px-2 text-xs font-bold uppercase tracking-wide text-fpl-green">Substitutes</div>
          <div className="flex items-start justify-around">{d.bench.map((p) => <Token key={p.id} p={p} bench />)}</div>
        </div>
      </div>
      <div className="card h-fit space-y-3 p-4">
        <div className="text-xs font-bold uppercase tracking-wide text-slate-500">GW{d.gw} · what actually happened</div>
        <div className="flex items-baseline gap-2">
          <span className="text-5xl font-black text-fpl-purple" data-testid="past-points">{d.net}</span>
          <span className="text-sm text-slate-500">pts{d.hitCost > 0 ? ` (${d.points} − ${d.hitCost} hit)` : ""}</span>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <div><dt className="text-slate-500">Average</dt><dd className="font-bold">{d.average ?? "?"}{diff !== null && <span className={`ml-1 text-xs ${diff >= 0 ? "text-emerald-700" : "text-rose-700"}`}>({diff >= 0 ? "+" : ""}{diff})</span>}</dd></div>
          <div><dt className="text-slate-500">Rank</dt><dd className="font-bold">{d.rank?.toLocaleString() ?? "?"}</dd></div>
          <div><dt className="text-slate-500">Transfers</dt><dd className="font-bold">{d.transfers}{d.chip ? ` · ${CHIP[d.chip] ?? d.chip}` : ""}</dd></div>
        </dl>
      </div>
    </div>
  );
}
