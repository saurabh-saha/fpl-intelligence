"use client";
import Link from "next/link";
import { useState } from "react";
import { fmtGbp, type PlayerView } from "@/lib/client";
import { Photo } from "@/components/Photo";
import { Fixtures } from "@/components/FixtureDifficulty";

export const SORTS = [["ep", "xPts"], ["goals", "Goals"], ["assists", "Assists"], ["xG", "xG"], ["xA", "xA"], ["minutes", "Minutes"], ["form", "Form"], ["cost", "Price"], ["ownership", "Owned"], ["totalPoints", "Points"]] as const;

const value = (p: PlayerView, key: string): number => {
  switch (key) {
    case "ep": return p.ep;
    case "cost": return p.cost;
    case "goals": return p.goals;
    case "assists": return p.assists;
    case "xG": return p.xG;
    case "xA": return p.xA;
    case "minutes": return p.minutes;
    case "form": return p.form;
    case "ownership": return p.ownership;
    case "totalPoints": return p.totalPoints;
    default: return 0;
  }
};
const show = (key: string, v: number) => (key === "cost" ? fmtGbp(v) : key === "ownership" ? `${v}%` : key === "ep" || key === "xG" || key === "xA" || key === "form" ? v.toFixed(1) : String(v));

/**
 * Phone layout for the player table. Instead of a 760px-wide table you pan around, every player is a card:
 * the metric you are sorting by is the big number (with a bar showing how it compares to the top of the list),
 * and one tap reveals the rest of the stats. Hidden from the sm breakpoint up, where the real table is used.
 */
export function PlayerList({ rows, sort, gw, picked, onToggle, pageSize = 20 }: { rows: PlayerView[]; sort: string; gw: number; picked: PlayerView[]; onToggle: (p: PlayerView) => void; pageSize?: number }) {
  const [open, setOpen] = useState<number | null>(null);
  const [shown, setShown] = useState(pageSize);
  const label = SORTS.find(([k]) => k === sort)?.[1] ?? "xPts";
  const max = Math.max(...rows.map((p) => Math.abs(value(p, sort))), 0.0001);
  return (
    <div className="space-y-2 sm:hidden" data-testid="players-cards">
      {rows.slice(0, shown).map((p, i) => {
        const v = value(p, sort);
        const isOpen = open === p.id;
        const on = picked.some((x) => x.id === p.id);
        return (
          <div key={p.id} className={`overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ${on ? "ring-2 ring-fpl-purple" : "ring-black/5"}`} data-testid="player-card-row">
            <div className="flex items-center gap-2.5 p-2.5">
              <button onClick={() => onToggle(p)} aria-pressed={on} aria-label={`Compare ${p.name}`} className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 text-xs font-black ${on ? "border-fpl-purple bg-fpl-purple text-white" : "border-slate-300 text-transparent"}`}>✓</button>
              <button onClick={() => setOpen(isOpen ? null : p.id)} aria-expanded={isOpen} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                <span className="w-4 shrink-0 text-center text-[11px] font-bold text-slate-400">{i + 1}</span>
                <Photo src={p.photoUrl} name={p.name} pos={p.pos} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold text-fpl-purple">{p.name}{p.availability < 1 ? " ⚠" : ""}</span>
                  <span className="block truncate text-[11px] text-slate-500">{p.team} · {p.pos} · {fmtGbp(p.cost)}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-xl font-black leading-none tabular-nums text-fpl-purple">{show(sort, v)}</span>
                  <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</span>
                </span>
                <span className={`shrink-0 text-slate-300 transition ${isOpen ? "rotate-90" : ""}`} aria-hidden>›</span>
              </button>
            </div>
            <div className="h-1 bg-fpl-bg"><div className="h-full rounded-r bg-fpl-green" style={{ width: `${Math.max(2, (Math.abs(v) / max) * 100)}%` }} /></div>
            {isOpen && (
              <div className="space-y-2 p-3" data-testid="player-card-detail">
                <div className="grid grid-cols-4 gap-1.5 text-center">
                  {([["Goals", p.goals, "goals"], ["Assists", p.assists, "assists"], ["xG", p.xG, "xG"], ["xA", p.xA, "xA"], ["Mins", p.minutes, "minutes"], ["Form", p.form, "form"], ["Owned", `${p.ownership}%`, "ownership"], ["Points", p.totalPoints, "totalPoints"]] as const).map(([l, val, k]) => (
                    <div key={l} className={`rounded-lg px-1 py-1.5 ${k === sort ? "bg-fpl-purple text-white" : "bg-fpl-bg"}`}>
                      <div className="text-sm font-black tabular-nums">{val}</div>
                      <div className={`text-[10px] font-bold uppercase ${k === sort ? "text-fpl-green" : "text-slate-500"}`}>{l}</div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <Fixtures fixtures={p.fixtures} />
                  <Link href={`/player/${p.id}?gw=${gw}`} className="shrink-0 rounded-full bg-fpl-purple px-3 py-1.5 text-xs font-bold text-white">Full profile →</Link>
                </div>
              </div>
            )}
          </div>
        );
      })}
      {rows.length > shown && <button onClick={() => setShown((n) => n + pageSize)} className="w-full rounded-xl bg-white py-2.5 text-sm font-bold text-fpl-purple shadow-sm" data-testid="players-more">Show {Math.min(pageSize, rows.length - shown)} more</button>}
    </div>
  );
}
