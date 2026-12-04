import { describe, expect, it } from "vitest";
import { teamIdFrom } from "@/components/season/Onboarding";

describe("teamIdFrom", () => {
  it("extracts the id from a pasted Points URL", () => expect(teamIdFrom("https://fantasy.premierleague.com/en/entry/11287481/event/13")).toBe("11287481"));
  it("keeps a bare number", () => expect(teamIdFrom("11287481")).toBe("11287481"));
  it("strips non-digits when typing", () => expect(teamIdFrom("12a3")).toBe("123"));
  it("empty stays empty", () => expect(teamIdFrom("")).toBe(""));
});
