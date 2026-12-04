import { NextResponse } from "next/server";
import { fetchBootstrap, getDataset, getLive } from "@/lib/fpl/client";
import { fail, HttpError } from "@/lib/api";

export const dynamic = "force-dynamic";
const BASE = "https://fantasy.premierleague.com/api";

async function getJson(url: string) {
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; fpl-intelligence/1.0)" }, signal: AbortSignal.timeout(20000), cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new HttpError(502, `FPL API returned ${res.status}.`);
  try { return JSON.parse(await res.text()); } catch { throw new HttpError(503, "FPL is updating right now. Try again in a few minutes."); }
}

/**
 * GET /api/history/{teamId}/{gw}: what your squad ACTUALLY did in a finished gameweek (public FPL data only):
 * the XI and bench you had, each player's real points, captain, auto-subs, chip, transfers, rank.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ teamId: string; gw: string }> }) {
  try {
    const { teamId, gw: gwRaw } = await params;
    const id = Number(teamId), gw = Number(gwRaw);
    if (!Number.isInteger(id) || id < 1) throw new HttpError(400, "Team ID must be a positive number.");
    if (!Number.isInteger(gw) || gw < 1 || gw > 38) throw new HttpError(400, "Gameweek must be 1-38.");
    const ds = await getDataset();
    const [picks, live, boot] = await Promise.all([getJson(`${BASE}/entry/${id}/event/${gw}/picks/`), getLive(gw), fetchBootstrap().catch(() => null)]);
    if (!picks?.picks) throw new HttpError(404, `No squad is available for GW${gw} (it may not have been played yet).`);
    const pts = new Map<number, { points: number; minutes: number }>((live?.elements ?? []).map((e: any) => [e.id, { points: e.stats?.total_points ?? 0, minutes: e.stats?.minutes ?? 0 }]));
    const byId = new Map(ds.players.map((p) => [p.id, p]));
    const subsIn = new Set<number>((picks.automatic_subs ?? []).map((s: any) => s.element_in));
    const subsOut = new Set<number>((picks.automatic_subs ?? []).map((s: any) => s.element_out));
    const row = (pk: any) => {
      const p = byId.get(pk.element);
      const l = pts.get(pk.element) ?? { points: 0, minutes: 0 };
      return {
        id: pk.element, name: p?.webName ?? `#${pk.element}`, pos: p?.pos ?? "MID", team: p ? ds.teams[p.teamId]?.short ?? "" : "", photoUrl: p?.photoUrl ?? "",
        points: l.points, minutes: l.minutes, multiplier: pk.multiplier, captain: !!pk.is_captain, vice: !!pk.is_vice_captain, subbedIn: subsIn.has(pk.element), subbedOut: subsOut.has(pk.element),
      };
    };
    const all = [...picks.picks].sort((a: any, b: any) => a.position - b.position).map(row);
    const eh = picks.entry_history ?? {};
    const avg = boot?.events?.find((e: any) => e.id === gw)?.average_entry_score ?? null;
    return NextResponse.json({
      gw, chip: picks.active_chip ?? null,
      points: eh.points ?? null, hitCost: eh.event_transfers_cost ?? 0, net: (eh.points ?? 0) - (eh.event_transfers_cost ?? 0),
      average: avg, rank: eh.rank ?? null, transfers: eh.event_transfers ?? 0, benchPoints: eh.points_on_bench ?? null,
      starting: all.slice(0, 11), bench: all.slice(11),
    });
  } catch (e) {
    return fail(e);
  }
}
