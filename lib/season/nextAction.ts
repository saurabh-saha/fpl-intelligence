/**
 * "Where am I and what do I do next?" for the My Team page. Pure: no network, no clock (pass `now`).
 * FPL Intelligence can only see your OFFICIAL team when you import/re-sync it, so "made on FPL" is
 * never claimed: a change is either "planned here (pending)" or already reflected in the imported squad.
 */
export interface NextActionInput {
  gw: number; // gameweek being viewed
  actualGw: number; // gameweek of the saved actual squad
  fplNextGw?: number; // FPL's current "next" gameweek
  deadline?: string; // ISO deadline for `gw`
  now: number; // ms epoch
  hasTeamId: boolean;
  planTransfers: { out: string; in: string }[]; // player names
  planChip?: string | null;
  planValid: boolean;
  hitCost: number;
  freeTransfers: number;
  rec?: { action: "save" | "transfer" | "hit"; headline: string; moves: { out: string; in: string }[] } | null;
  locked: boolean; // this gameweek was already locked in locally
  /** the model's recommended lineup for the squad AFTER the plan; shown as a "set this on FPL" checklist */
  lineup?: { captain: string; vice: string; bench: string[]; flagged: string[] };
}

export type Tone = "ok" | "todo" | "warn" | "late";
export interface NextAction {
  tone: Tone;
  status: string;
  steps: string[];
  resync: boolean; // show a Re-sync button
}

const mv = (t: { out: string; in: string }) => `${t.out} → ${t.in}`;

export function nextAction(i: NextActionInput): NextAction {
  const steps: string[] = [];
  const stale = i.fplNextGw !== undefined && i.actualGw < i.fplNextGw;
  const late = i.deadline ? new Date(i.deadline).getTime() <= i.now : false;

  if (late) {
    return {
      tone: "late",
      status: `GW${i.gw} deadline has passed: no more changes for this gameweek.`,
      steps: [i.hasTeamId ? "Re-sync from FPL to load your final GW squad and start planning the next one." : "Lock in this gameweek, then plan the next one."],
      resync: i.hasTeamId,
    };
  }
  if (stale) {
    return {
      tone: "warn",
      status: `Your saved squad is for GW${i.actualGw}, but FPL is now on GW${i.fplNextGw}. Anything you changed on FPL since is not reflected here.`,
      steps: [i.hasTeamId ? "Re-sync from FPL first, so recommendations use your real current squad." : "Lock in the weeks you have played, or keep planning from here."],
      resync: i.hasTeamId,
    };
  }

  const lineupSteps = (): string[] => {
    if (!i.lineup) return [];
    const out = [`On FPL Pick Team set captain ${i.lineup.captain}, vice ${i.lineup.vice}, bench order ${i.lineup.bench.join(", ")}. (This app can't read the XI you've set on FPL before the deadline, so check it matches.)`];
    if (i.lineup.flagged.length) out.push(`Check the news flags on: ${i.lineup.flagged.join(", ")}.`);
    return out;
  };
  const pending = i.planTransfers.length > 0 || !!i.planChip;
  if (pending) {
    const what = [...i.planTransfers.map(mv), ...(i.planChip ? [`chip: ${i.planChip}`] : [])].join(" · ");
    if (!i.planValid) {
      return { tone: "warn", status: `Pending plan for GW${i.gw} is not legal: ${what}.`, steps: ["Fix the errors shown by the squad summary, or press Restore original squad."], resync: false };
    }
    steps.push(`Make these moves in the official FPL app/website before the deadline: ${what}.`);
    if (i.hitCost > 0) steps.push(`This costs a −${i.hitCost} points hit (${i.freeTransfers} free transfer${i.freeTransfers === 1 ? "" : "s"} available).`);
    steps.push(i.hasTeamId ? "Then Re-sync from FPL to confirm they went through, or press Lock in to record them here." : "Then press Lock in GW to record them here.");
    steps.push(...lineupSteps());
    return { tone: "todo", status: `Change PENDING for GW${i.gw}: planned here, not confirmed on FPL. ${what}.`, steps, resync: i.hasTeamId };
  }

  if (i.rec && i.rec.action !== "save" && i.rec.moves.length > 0) {
    return {
      tone: "todo",
      status: `No change made yet for GW${i.gw}. Recommended: ${i.rec.moves.map(mv).join(" · ")}.`,
      steps: ["Review Transfer recommendations below, then Accept (or ignore).", "If you accept, make the move on the official FPL site before the deadline.", "After accepting, the captain / bench checklist for the new squad appears here."],
      resync: false,
    };
  }
  return {
    tone: "ok",
    status: `No change needed for GW${i.gw}${i.rec ? `: ${i.rec.headline}` : ""}.`,
    steps: ["Check the News panel for late injuries before the deadline.", ...(i.lineup ? lineupSteps() : ["Confirm your captain and vice-captain on FPL."])],
    resync: false,
  };
}
