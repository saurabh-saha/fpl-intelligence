"use client";
import type { ChipsResp } from "@/lib/seasonClient";
import type { ChipName } from "@/lib/fpl/types";
import { CHIP_LABEL } from "@/lib/season/types";

/** Shows up only when a chip is worth playing now (or one is already planned). Otherwise the page says nothing about chips. */
export function ChipHint({ data, gw, planChip, busy, onPlay, onCancel }: { data: ChipsResp | null; gw: number; planChip: string | null; busy: boolean; onPlay: (c: ChipName) => void; onCancel: () => void }) {
  if (planChip)
    return (
      <div className="card flex items-center justify-between gap-2 border-2 border-fpl-pink p-4" data-testid="chip-planned">
        <div><div className="text-sm font-extrabold text-fpl-purple">{CHIP_LABEL[planChip as ChipName] ?? planChip} planned for GW{gw}</div><div className="text-[11px] text-slate-500">Play it on FPL before the deadline.</div></div>
        <button onClick={onCancel} className="shrink-0 rounded-full bg-fpl-bg px-3 py-1 text-xs font-bold text-fpl-purple" data-testid="cancel-chip">Cancel</button>
      </div>
    );
  const due = data?.advice.filter((a) => a.available && (a.verdict === "use-now" || a.verdict === "use-soon")) ?? [];
  if (!due.length) return null;
  return (
    <div className="card space-y-2 p-4" data-testid="chip-hint">
      <h2 className="text-sm font-extrabold text-fpl-purple">Chip worth playing</h2>
      {due.map((a) => (
        <div key={a.chip} className="rounded-lg bg-emerald-50 p-2" data-testid={`chip-${a.chip}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-emerald-900">{a.label}: {a.verdict === "use-now" ? "use now" : "use before it expires"}</span>
            <button disabled={busy} onClick={() => onPlay(a.chip)} className="shrink-0 rounded-full bg-fpl-purple px-3 py-1 text-xs font-bold text-white disabled:opacity-40" data-testid={`play-${a.chip}`}>Plan in GW{gw}</button>
          </div>
          <p className="mt-1 text-[11px] text-emerald-900/80">{a.text}</p>
        </div>
      ))}
    </div>
  );
}
