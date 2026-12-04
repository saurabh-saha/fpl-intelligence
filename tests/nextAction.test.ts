import { describe, expect, it } from "vitest";
import { nextAction, type NextActionInput } from "@/lib/season/nextAction";

const base: NextActionInput = { gw: 14, actualGw: 14, fplNextGw: 14, deadline: "2026-12-05T16:30:00Z", now: Date.parse("2026-12-04T15:00:00Z"), hasTeamId: true, planTransfers: [], planValid: true, hitCost: 0, freeTransfers: 1, locked: false };

describe("nextAction", () => {
  it("deadline passed", () => expect(nextAction({ ...base, now: Date.parse("2026-12-06T00:00:00Z") }).tone).toBe("late"));
  it("stale squad asks to re-sync", () => { const r = nextAction({ ...base, actualGw: 13 }); expect(r.tone).toBe("warn"); expect(r.resync).toBe(true); });
  it("pending plan is shown as not confirmed on FPL", () => {
    const r = nextAction({ ...base, planTransfers: [{ out: "A", in: "B" }], hitCost: 4 });
    expect(r.tone).toBe("todo");
    expect(r.status).toContain("PENDING");
    expect(r.steps.join(" ")).toContain("−4");
  });
  it("illegal pending plan warns", () => expect(nextAction({ ...base, planTransfers: [{ out: "A", in: "B" }], planValid: false }).tone).toBe("warn"));
  it("recommendation with moves", () => expect(nextAction({ ...base, rec: { action: "transfer", headline: "h", moves: [{ out: "A", in: "B" }] } }).status).toContain("Recommended"));
  it("save recommendation = no change needed", () => expect(nextAction({ ...base, rec: { action: "save", headline: "Roll", moves: [] } }).tone).toBe("ok"));
});

describe("lineup checklist", () => {
  const lineup = { captain: "C", vice: "V", bench: ["X"], flagged: ["Z"] };
  it("not shown while moves are only recommended (squad not final)", () => {
    const r = nextAction({ ...base, lineup, rec: { action: "transfer", headline: "h", moves: [{ out: "A", in: "B" }] } });
    expect(r.steps.join(" ")).not.toContain("captain C");
  });
  it("shown once the plan is accepted", () => {
    expect(nextAction({ ...base, lineup, planTransfers: [{ out: "A", in: "B" }] }).steps.join(" ")).toContain("captain C");
  });
  it("shown when no change is needed", () => {
    expect(nextAction({ ...base, lineup, rec: { action: "save", headline: "Roll", moves: [] } }).steps.join(" ")).toContain("Check the news flags on: Z");
  });
});
