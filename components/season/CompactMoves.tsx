"use client";
import { fmtGbp, signed } from "@/lib/client";
import type { TransfersResp } from "@/lib/seasonClient";
import type { TransferDetail } from "@/lib/season/transfers";

type St = "pending" | "accepted" | "rejected";

/** Short version of the recommended transfers for the right-hand column: one line per move. Full reasoning stays below. */
export function CompactMoves({ moves, players, stateOf, onAccept, onUndo, onAcceptAll, hit, freeLeft, loading, headline, pendingOnFpl }: {
  moves: TransferDetail[]; players: TransfersResp["players"]; stateOf: (t: TransferDetail) => St;
  onAccept: (t: TransferDetail) => void; onUndo: (t: TransferDetail) => void; onAcceptAll: () => void; hit: number; freeLeft: number; loading: boolean; headline?: string; pendingOnFpl?: boolean;
}) {
  return (
    <div className="card p-4" data-testid="compact-moves">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-fpl-purple">Recommended moves</h2>
        {moves.length > 0 && <button onClick={onAcceptAll} className="rounded-full bg-fpl-purple px-3 py-1 text-xs font-bold text-white" data-testid="accept-all">Accept all</button>}
      </div>
      {loading && <p className="py-2 text-sm text-slate-500">Analysing every legal swap…</p>}
      {!loading && moves.length === 0 && <p className="rounded-lg bg-sky-50 px-2 py-2 text-sm font-semibold text-sky-900" data-testid="recommendation" data-action="save">{headline ?? "No transfer needed"}. Keep your free transfer.</p>}
      <ul className="space-y-1.5">
        {moves.map((t) => {
          const o = players[t.out], i = players[t.in], st = stateOf(t);
          if (!o || !i) return null;
          return (
            <li key={`${t.out}>${t.in}`} className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 ${st === "accepted" ? "bg-emerald-50" : "bg-fpl-bg"}`} data-testid="compact-move" data-state={st}>
              <div className="min-w-0 text-sm">
                <div className="truncate font-bold text-fpl-purple">{o.name} → {i.name}</div>
                <div className="text-[11px] text-slate-500">{fmtGbp(o.cost)} → {fmtGbp(i.cost)} · {signed(t.net)} net</div>
              </div>
              {st === "accepted"
                ? <button onClick={() => onUndo(t)} className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-emerald-700">✓ Undo</button>
                : <button onClick={() => onAccept(t)} className="shrink-0 rounded-full bg-fpl-green px-2.5 py-1 text-xs font-extrabold text-fpl-purple">Accept</button>}
            </li>
          );
        })}
      </ul>
      {pendingOnFpl && <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 text-xs font-semibold text-amber-900" data-testid="pending-note">Accepted here, not on FPL yet. Make these moves on the FPL site before the deadline, then Re-sync.</p>}
      {!loading && moves.length > 0 && <p className="mt-2 text-[11px] text-slate-500" data-testid="recommendation" data-action="transfer">{hit > 0 ? `Costs −${hit} pts` : "No points hit"} · {freeLeft} free transfer{freeLeft === 1 ? "" : "s"}</p>}
    </div>
  );
}
