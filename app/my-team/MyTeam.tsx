"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, fmtGbp, signed, type Meta, type PlayerView } from "@/lib/client";
import type { ChipsResp, EvalResp, TransfersResp } from "@/lib/seasonClient";
import { editPlan } from "@/lib/season/squad";
import { NewsPanel } from "@/components/NewsPanel";
import { clearSeason, loadSeason, saveSeason, withActuals } from "@/lib/season/store";
import { commitLock, markResynced } from "@/lib/season/lockHistory";
import type { GwPlan, RecEntry, SeasonState, Snapshot } from "@/lib/season/types";
import type { ChipName } from "@/lib/fpl/types";
import type { TransferDetail, TransferOption } from "@/lib/season/transfers";
import { FootballPitch } from "@/components/FootballPitch";
import { PlayerPanel } from "@/components/AlternativeSelector";
import { ShareModal } from "@/components/ShareModal";
import { Countdown } from "@/components/Countdown";
import { DownloadReportButton } from "@/components/DownloadReportButton";
import { Photo } from "@/components/Photo";
import { Onboarding } from "@/components/season/Onboarding";
import { SeasonSummary, Tag } from "@/components/season/SeasonSummary";
import { CompactMoves } from "@/components/season/CompactMoves";
import { ChipHint } from "@/components/season/ChipHint";
import { useConfirm } from "@/components/ConfirmDialog";
import { InfoTip } from "@/components/InfoTip";
import { PastGw } from "@/components/season/PastGw";
import { TeamSettings } from "@/components/season/TeamSettings";
import { nextAction } from "@/lib/season/nextAction";

const emptyPlan = (): GwPlan => ({ transfers: [] });
const tkey = (t: { out: number; in: number }) => `${t.out}>${t.in}`;
const planIsEmpty = (p: GwPlan) => p.transfers.length === 0 && !p.chip && !p.freeHitIds;

export function MyTeam() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [state, setState] = useState<SeasonState | null | undefined>(undefined);
  const [gw, setGw] = useState(0);
  const [ev, setEv] = useState<EvalResp | null>(null);
  const [tr, setTr] = useState<TransfersResp | null>(null);
  const [chips, setChips] = useState<ChipsResp | null>(null);
  const [undo, setUndo] = useState<GwPlan[]>([]);
  const [rejected, setRejected] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<PlayerView | null>(null);
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [viewPast, setViewPast] = useState<number | null>(null);
  const [dialog, ask] = useConfirm();
  const seq = useRef(0);
  const seqAnalysis = useRef(0);

  /* ---------- load + persist ---------- */
  useEffect(() => {
    api<Meta>("/api/bootstrap").then(setMeta).catch((e) => setErr(e.message));
    const s = loadSeason();
    setState(s);
    if (s) setGw(s.actual.gw);
  }, []);
  useEffect(() => {
    if (state) saveSeason(state);
  }, [state]);

  const say = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2400); };
  const plan = (state && state.plans[gw]) || emptyPlan();

  const body = useCallback((extra: object = {}) => ({ season: { source: state!.source, actual: state!.actual, plans: state!.plans }, gw, ...extra }), [state, gw]);

  /* ---------- evaluation: BASE vs PROPOSED, always from the deterministic engine ---------- */
  useEffect(() => {
    if (!state || !gw) return;
    const id = ++seq.current;
    api<EvalResp>("/api/season/evaluate", body())
      .then((r) => { if (id === seq.current) { setEv(r); setErr(null); } })
      .catch((e) => id === seq.current && setErr(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.actual, state?.plans, gw]);

  /* ---------- analysis of the BASE squad (does not depend on this gameweek's plan) ---------- */
  const analysisKey = useMemo(() => {
    if (!state) return "";
    const earlier = Object.fromEntries(Object.entries(state.plans).filter(([g]) => Number(g) < gw));
    return JSON.stringify([state.actual, earlier, gw]);
  }, [state, gw]);
  useEffect(() => {
    if (!state || !gw) return;
    setTr(null);
    setChips(null);
    setRejected(new Set());
    const id = ++seqAnalysis.current;
    const b = { season: { source: state.source, actual: state.actual, plans: state.plans }, gw };
    api<TransfersResp>("/api/season/transfers", b).then((r) => id === seqAnalysis.current && setTr(r)).catch((e) => setErr(e.message));
    api<ChipsResp>("/api/season/chips", b).then((r) => id === seqAnalysis.current && setChips(r)).catch(() => null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysisKey]);

  /* log each new recommendation once (historical recommendations) */
  useEffect(() => {
    if (!tr || !state) return;
    const best = tr.options[tr.recommendedN];
    const entry: RecEntry = { gw: tr.gw, at: new Date().toISOString(), label: tr.headline, transfers: best.transfers.map((t) => ({ out: t.out, in: t.in, net: t.net })), net: best.net, predictedEp: ev?.base.expectedPoints ?? 0, decision: "pending" };
    const last = state.recs.find((r) => r.gw === tr.gw);
    if (last && last.label === entry.label && JSON.stringify(last.transfers) === JSON.stringify(entry.transfers)) return;
    setState((s) => (s ? { ...s, recs: [entry, ...s.recs].slice(0, 60) } : s));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tr]);

  const markRec = (decision: RecEntry["decision"]) =>
    setState((s) => {
      if (!s) return s;
      const i = s.recs.findIndex((r) => r.gw === gw);
      if (i < 0) return s;
      const recs = [...s.recs];
      recs[i] = { ...recs[i], decision };
      return { ...s, recs };
    });

  /* ---------- plan editing (never touches state.actual) ---------- */
  const setPlan = (next: GwPlan) => {
    setUndo((u) => [...u.slice(-30), plan]);
    setState((s) => {
      if (!s) return s;
      const plans = { ...s.plans };
      if (planIsEmpty(next)) delete plans[gw];
      else plans[gw] = next;
      return { ...s, plans };
    });
  };
  const baseIds = ev?.base.holdings.map((h) => h.id) ?? [];
  const guardFh = () => {
    if (plan.chip === "freehit") { setErr("Cancel the Free Hit first: under a Free Hit you edit the temporary squad directly."); return true; }
    return false;
  };
  const accept = (t: { out: number; in: number }) => {
    if (guardFh()) return;
    try { setPlan(editPlan(plan, baseIds, t.out, t.in)); markRec("accepted"); } catch (e) { setErr((e as Error).message); }
  };
  const unaccept = (t: { out: number; in: number }) => setPlan({ ...plan, transfers: plan.transfers.filter((x) => tkey(x) !== tkey(t)) });
  const applyOption = (o: TransferOption) => {
    if (guardFh()) return;
    setPlan({ ...plan, transfers: o.transfers.map((t) => ({ out: t.out, in: t.in })) });
    markRec(o.n === 0 ? "rejected" : "accepted");
  };

  const play = async (c: ChipName) => {
    if (!state) return;
    setBusy(true);
    try {
      if (c === "wildcard") {
        const r = await api<{ transfers: { out: number; in: number }[] }>("/api/season/wildcard", body());
        setPlan({ chip: "wildcard", transfers: r.transfers });
      } else if (c === "freehit") {
        const r = await api<{ ids: number[] }>("/api/season/freehit", body());
        setPlan({ chip: "freehit", transfers: [], freeHitIds: r.ids });
      } else setPlan({ ...plan, chip: c });
      setErr(null);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const cancelChip = () => {
    if (plan.chip === "wildcard") setPlan({ transfers: [] });
    else if (plan.chip === "freehit") setPlan({ transfers: [] });
    else setPlan({ ...plan, chip: null });
  };

  const replace = (outId: number, inId: number) => {
    if (plan.chip === "freehit") {
      const ids = (plan.freeHitIds ?? []).map((id) => (id === outId ? inId : id));
      setPlan({ ...plan, freeHitIds: ids });
    } else {
      try { setPlan(editPlan(plan, baseIds, outId, inId)); } catch (e) { setErr((e as Error).message); return; }
    }
    setSelected(null);
    say("Squad updated: recalculated");
  };
  const loadAlts = useCallback(
    async (playerId: number) => {
      const r = await api<{ alternatives: any[] }>("/api/season/alternatives", body({ playerId }));
      return r.alternatives.map((a) => ({ ...a, deltaEp: a.deltaEpGw, deltaCostTenths: a.buyTenths - a.sellTenths, remainingTenths: a.bankAfterTenths }));
    },
    [body],
  );

  const doUndo = () => {
    const prev = undo[undo.length - 1];
    if (!prev) return;
    setUndo((u) => u.slice(0, -1));
    setState((s) => { if (!s) return s; const plans = { ...s.plans }; if (planIsEmpty(prev)) delete plans[gw]; else plans[gw] = prev; return { ...s, plans }; });
  };
  const restore = () => {
    setUndo((u) => [...u.slice(-30), plan]);
    setState((s) => { if (!s) return s; const plans = { ...s.plans }; delete plans[gw]; return { ...s, plans }; });
    setRejected(new Set());
  };

  async function lockIn() {
    if (!state || !ev) return;
    const ok = await ask({
      title: started ? `Move on to GW${gw + 1}?` : `Save your GW${gw} team changes?`,
      lines: started
        ? [`Records your current plan as your actual squad here and moves on to GW${gw + 1}.`, "It does NOT make transfers on the official FPL site."]
        : [`GW${gw} hasn't started yet, so you stay on GW${gw}. This saves your changes here and you can keep editing.`, "It does NOT make transfers on the official FPL site. Do those yourself before the deadline.", `Re-sync after the deadline to move on to GW${gw + 1}.`],
      confirmLabel: started ? `Move on to GW${gw + 1}` : "Save changes",
    });
    if (!ok) return;
    setBusy(true);
    const r = await commitLock(state, gw, () => api<{ newActual: SeasonState["actual"]; snapshot: Snapshot }>("/api/season/commit", body({ soft: !started })), !started);
    if (r.error) setErr(r.error);
    else if (started) {
      setState(withActuals(r.state));
      setGw(r.state.actual.gw);
      setUndo([]);
      say(`GW${gw} locked in. Now planning GW${r.state.actual.gw}`);
    } else {
      setState(withActuals(r.state));
      say(`GW${gw} team changes saved`);
    }
    setBusy(false);
  }

  async function resync() {
    if (!state?.teamId) return;
    if (!(await ask({ title: "Re-sync from FPL?", lines: ["Replaces your actual squad with the real one from FPL and clears unsaved plans.", "Your history is kept."], confirmLabel: "Re-sync" }))) return;
    try {
      const r = await api<{ state: SeasonState }>(`/api/import/${state.teamId}`);
      setState(withActuals({ ...r.state, snapshots: state.snapshots, recs: state.recs, lockHistory: markResynced(state.lockHistory) }));
      setGw(r.state.actual.gw);
      setUndo([]);
      say("Re-synced from FPL");
    } catch (e) { setErr((e as Error).message); }
  }

  /* ---------- onboarding ---------- */
  if (state === undefined) return <div className="p-10 text-center text-slate-500">Loading…</div>;
  if (state === null)
    return <Onboarding nextGw={meta?.nextGw ?? 11} onState={(s, n) => { setState(withActuals(s)); setGw(s.actual.gw); setNotes(n ?? []); }} />;

  const nextGw = meta?.nextGw;
  const info = meta?.events.find((e) => e.id === gw);
  const pastGws = Array.from({ length: 3 }, (_, i) => state.actual.gw - 3 + i).filter((g) => g >= 1);
  const horizonGws = Array.from({ length: 6 }, (_, i) => state.actual.gw + i).filter((g) => g <= 38);
  const recommended = tr?.options[tr.recommendedN];
  const acceptedKeys = new Set(plan.transfers.map(tkey));
  const stateOf = (t: TransferDetail) => (acceptedKeys.has(tkey(t)) ? "accepted" : rejected.has(tkey(t)) ? "rejected" : "pending");
  const squadForPitch = ev?.proposed;
  const baseSet = new Set(ev?.base.holdings.map((h) => h.id));
  const changed = new Set((squadForPitch ? [...squadForPitch.starting, ...squadForPitch.bench] : []).filter((p) => !baseSet.has(p.id)).map((p) => p.id));
  const canLock = gw === state.actual.gw && ev?.plan.valid;
  const started = info ? new Date(info.deadline).getTime() <= Date.now() : false;
  const savedSnap = state.snapshots.find((x) => x.gw === gw);
  const planKey = plan.transfers.map(tkey).sort().join("|") + (plan.chip ?? "");
  const savedKey = savedSnap ? savedSnap.transfers.map((t) => `${t.out}>${t.in}`).sort().join("|") + (savedSnap.chip ?? "") : "";
  const unchanged = planKey === savedKey; // nothing new to save
  const lockLabel = started ? `Move on to GW${gw + 1} →` : !unchanged ? "Save team changes" : plan.transfers.length || plan.chip ? "✓ Team changes saved" : "No changes made";
  const ftDerived = state.source === "import";

  return (
    <div className="space-y-4" data-testid="my-team">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h1 className="text-xl font-black text-fpl-purple sm:text-2xl">{state.teamName ?? "My team"}</h1>
          {state.teamId && <span className="text-sm text-slate-500" data-testid="team-id-label">ID {state.teamId}</span>}
          {state.teamId && <button onClick={resync} title="Done a move on FPL? Re-sync to update this page." className="rounded-full bg-fpl-purple px-3 py-1 text-xs font-bold text-white" data-testid="na-resync">↻ Re-sync</button>}
          <button onClick={async () => { if (await ask({ title: "Switch team?", lines: ["Clears the saved season in this browser so you can import a different team."], confirmLabel: "Switch team", danger: true })) { clearSeason(); setState(null); setEv(null); setTr(null); } }} className="text-xs font-semibold text-slate-500 underline" data-testid="switch-team">Switch team</button>
        </div>
        {info && <p className="text-sm text-slate-600" data-testid="mt-deadline">GW{gw} deadline {new Date(info.deadline).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · <b className="text-fpl-purple"><Countdown to={info.deadline} /></b></p>}
      </div>

      {viewPast === null && (() => {
        const nm = (id: number) => ev?.players[id]?.name ?? tr?.players[id]?.name ?? `#${id}`;
        const na = nextAction({
          gw, actualGw: state.actual.gw, fplNextGw: nextGw, deadline: info?.deadline, now: Date.now(), hasTeamId: !!state.teamId,
          planTransfers: plan.transfers.map((t) => ({ out: nm(t.out), in: nm(t.in) })), planChip: plan.chip, planValid: ev?.plan.valid ?? true,
          hitCost: ev?.plan.hitCost ?? 0, freeTransfers: ev?.base.freeTransfers ?? 0,
          rec: tr && recommended ? { action: tr.action, headline: tr.headline, moves: recommended.transfers.map((t) => ({ out: nm(t.out), in: nm(t.in) })) } : null,
          locked: false,
          lineup: squadForPitch ? {
            captain: nm(squadForPitch.captain), vice: nm(squadForPitch.viceCaptain), bench: squadForPitch.bench.map((p) => p.name),
            flagged: [...squadForPitch.starting, ...squadForPitch.bench].filter((p) => p.status !== "a" || p.ep === 0).map((p) => p.name),
          } : undefined,
        });
        // recommendations and pending moves live in the right-hand card: the banner is only for real problems (illegal plan, behind FPL, deadline passed)
        if (na.tone === "ok" || na.tone === "todo") return null;
        const tone = { ok: "border-emerald-300 bg-emerald-50 text-emerald-900", todo: "border-fpl-purple bg-fpl-purple/5 text-fpl-purple", warn: "border-amber-300 bg-amber-50 text-amber-900", late: "border-rose-300 bg-rose-50 text-rose-800" }[na.tone];
        return (
          <div className={`rounded-xl border-2 p-3 sm:p-4 ${tone}`} data-testid="next-action" data-tone={na.tone}>
            <div className="text-[11px] font-bold uppercase tracking-wide opacity-70">Status · {new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</div>
            <p className="text-[15px] font-extrabold leading-snug sm:text-base">{na.status}</p>
            {na.steps[0] && <p className="mt-0.5 text-[13px] sm:text-sm">{na.steps[0]}</p>}
            {na.steps.length > 1 && (
              <details className="mt-1 text-[13px] sm:text-sm"><summary className="cursor-pointer text-xs font-bold opacity-80">More steps ({na.steps.length - 1})</summary>
                <ol className="mt-1 list-decimal space-y-0.5 pl-5">{na.steps.slice(1).map((s, i) => <li key={i}>{s}</li>)}</ol></details>
            )}
          </div>
        );
      })()}

      {(notes.length > 0 || state.warnings.length > 0) && (
        <details className="px-1 text-[11px] text-slate-500" data-testid="mt-notes"><summary className="cursor-pointer">ⓘ How prices and free transfers were worked out ({notes.length + state.warnings.length})</summary>
          <div className="mt-1 space-y-0.5">{[...notes, ...state.warnings].map((n, i) => <p key={i}>{n}</p>)}</div></details>
      )}
      {nextGw && state.actual.gw < nextGw && (
        <div className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900" data-testid="mt-stale">Your saved squad is for GW{state.actual.gw} but FPL is now on GW{nextGw}. {state.teamId ? "Re-sync from FPL (Team settings) to pick up your latest moves," : "Lock in the weeks you have played"} or keep planning from here.</div>
      )}
      {gw > state.actual.gw && <div className="rounded-xl bg-fpl-purple/5 p-3 text-sm text-fpl-purple" data-testid="mt-ahead">Planning ahead: this squad includes your accepted plans for GW{state.actual.gw}–GW{gw - 1}. Your actual squad is unchanged.</div>}
      {err && <div className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700" role="alert" data-testid="mt-error">{err}</div>}
      {ev && ev.rollErrors.length > 0 && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{ev.rollErrors.join(" ")}</div>}

      <div className="scroll-hide flex gap-2 overflow-x-auto py-1" role="tablist" aria-label="Gameweek">
        {state.teamId && pastGws.map((g) => (
          <button key={`p${g}`} role="tab" aria-selected={viewPast === g} data-testid={`mt-past-${g}`} onClick={() => setViewPast(g)} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-bold ${viewPast === g ? "border-slate-600 bg-slate-600 text-white" : "border-slate-300 bg-slate-100 text-slate-600"}`}>
            GW {g}<span className="ml-1.5 text-[10px] opacity-70">PAST</span>
          </button>
        ))}
        {horizonGws.map((g) => (
          <button key={g} role="tab" aria-selected={viewPast === null && g === gw} data-testid={`mt-gw-${g}`} onClick={() => { setViewPast(null); setGw(g); setUndo([]); }} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-bold ${viewPast === null && g === gw ? "border-fpl-purple bg-fpl-purple text-white" : "border-fpl-purple/20 bg-white text-fpl-purple"}`}>
            GW {g}{g === state.actual.gw && <span className={`ml-2 rounded-full px-1.5 py-0.5 text-[10px] ${viewPast === null && g === gw ? "bg-fpl-green text-fpl-purple" : "bg-fpl-purple/10"}`}>ACTUAL</span>}{state.plans[g] && g !== gw && <span className="ml-1 text-fpl-pink">●</span>}
          </button>
        ))}
      </div>

      {viewPast !== null && state.teamId ? <PastGw teamId={state.teamId} gw={viewPast} /> : (
      <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div>
          {squadForPitch ? (
            <>
              {plan.chip === "freehit" && <div className="mb-2 rounded-xl bg-fpl-pink px-3 py-2 text-sm font-bold text-white" data-testid="mt-fh-banner">Free Hit squad (temporary): your real squad returns after GW{gw}.</div>}
              <FootballPitch squad={squadForPitch} onSelect={setSelected} changedIds={changed} />
            </>
          ) : <div className="pitch grid min-h-[520px] place-items-center text-white"><span className="spinner" /></div>}
        </div>
        <div className="space-y-4">
          {gw === state.actual.gw && started ? (
            <div className="card p-4 text-sm text-slate-600" data-testid="gw-started-note">
              <p className="font-extrabold text-fpl-purple">GW{gw} has started</p>
              <p className="mt-1">No more transfers this gameweek. Re-sync to load your final squad, then plan GW{gw + 1}.</p>
            </div>
          ) : (
            <>
          <CompactMoves pendingOnFpl={plan.transfers.length > 0} loading={!tr} headline={tr?.headline} moves={recommended?.transfers ?? []} players={tr?.players ?? {}} stateOf={stateOf} onAccept={accept} onUndo={unaccept} onAcceptAll={() => recommended && applyOption(recommended)} hit={recommended?.hitCost ?? 0} freeLeft={tr?.freeTransfers ?? 0} />
          <ChipHint data={chips} gw={gw} planChip={plan.chip ?? null} busy={busy} onPlay={play} onCancel={cancelChip} />
            </>
          )}
          {ev && <SeasonSummary ev={ev} gw={gw} ftDerived={ftDerived} teamName={state.teamName} />}
          {ev && !ev.plan.valid && <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700" data-testid="plan-errors">{ev.plan.errors.map((e, i) => <p key={i}>⚠ {e}</p>)}</div>}
          <div className="card space-y-2 p-4">
            <div className="flex flex-wrap gap-2">
              <button onClick={doUndo} disabled={undo.length === 0} title={undo.length === 0 ? "Make a squad edit to enable Undo." : "Undo your last squad edit"} className="rounded-full bg-fpl-bg px-3 py-1.5 text-xs font-bold text-fpl-purple disabled:opacity-40" data-testid="mt-undo">↶ Undo</button>
              <button onClick={restore} disabled={planIsEmpty(plan)} title={planIsEmpty(plan) ? "No proposed changes to restore." : "Discard this gameweek's proposed changes"} className="rounded-full bg-fpl-bg px-3 py-1.5 text-xs font-bold text-fpl-purple disabled:opacity-40" data-testid="mt-restore">Restore original squad</button>
              <button onClick={() => setSharing(true)} disabled={!ev} className="rounded-full bg-fpl-purple px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40" data-testid="mt-share">Share plan</button>
              <span className="ml-auto"><InfoTip label="Proposed vs actual squad">Accepting a recommendation edits your <b>proposed</b> squad only. Your <b>actual</b> squad changes only when you lock in or re-sync from FPL.</InfoTip></span>
            </div>
            <button onClick={lockIn} disabled={!canLock || busy || (!started && unchanged)} className="w-full rounded-xl bg-fpl-green py-2 text-sm font-extrabold text-fpl-purple disabled:opacity-40" data-testid="lock-in" title={gw !== state.actual.gw ? "Only the current gameweek can be saved" : started ? "The deadline has passed: record your final squad and plan the next gameweek" : "Save your accepted transfers and chip in this app (it does not change your FPL team)"}>{lockLabel}</button>
            <DownloadReportButton
              gw={gw}
              buildBody={() => ev && { kind: "my-team", ...body(), starting: ev.proposed.starting.map((p) => p.id), bench: ev.proposed.bench.map((p) => p.id), captain: ev.proposed.captain, vice: ev.proposed.viceCaptain, teamName: state.teamName, ftDerived }}
            />
          </div>
        </div>
      </div>

      <NewsPanel ids={state.actual.holdings.map((h) => h.id)} gw={gw} />
      </>
      )}

      {state.source !== "import" && (
        <TeamSettings state={state} meta={meta} onChange={setState} onReset={() => { clearSeason(); setState(null); setEv(null); setTr(null); }} onResync={state.teamId ? resync : undefined} />
      )}

      {selected && squadForPitch && (
        <PlayerPanel
          player={[...squadForPitch.starting, ...squadForPitch.bench].find((p) => p.id === selected.id) ?? selected}
          gw={gw}
          squad={squadForPitch}
          prefs={{ mode: "balanced" }}
          isCaptain={squadForPitch.captain === selected.id}
          loadAlts={loadAlts}
          note={plan.chip === "freehit" ? "Free Hit: any legal swap within your total budget (selling prices + bank); nothing is permanent." : `Legal swaps only. Sale proceeds use your selling price (half of any profit); ${ev?.base.freeTransfers ?? 0} free transfer(s), each extra costs −4.`}
          onClose={() => setSelected(null)}
          onReplace={(inId) => replace(selected.id, inId)}
        />
      )}
      {sharing && squadForPitch && <ShareModal squad={squadForPitch} gw={gw} mode="balanced" name={`${state.teamName ?? "My team"}: GW${gw} plan`} onClose={() => setSharing(false)} />}
      {dialog}
      {toast && <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-fpl-purple px-5 py-2 text-sm font-bold text-white shadow-lg" role="status">{toast}</div>}
    </div>
  );
}
