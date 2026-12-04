import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import React, { createElement } from "react";
(globalThis as any).React = React; // vitest compiles JSX with the classic runtime
import { ChipHint } from "@/components/season/ChipHint";

const adv = (chip: string, verdict: string, available = true) => ({ chip, label: chip.toUpperCase(), verdict, available, text: `${chip} text`, options: [] });
const render = (advice: any[], planChip: string | null = null) =>
  renderToStaticMarkup(createElement(ChipHint, { data: { advice } as any, gw: 14, planChip, busy: false, onPlay: () => {}, onCancel: () => {} }));

describe("ChipHint", () => {
  it("renders nothing when every chip should be saved or is unavailable", () => {
    expect(render([adv("wildcard", "save"), adv("bboost", "unavailable", false)])).toBe("");
  });
  it("shows only the chips worth playing", () => {
    const html = render([adv("wildcard", "save"), adv("3xc", "use-now"), adv("freehit", "use-soon")]);
    expect(html).toContain("chip-3xc");
    expect(html).toContain("chip-freehit");
    expect(html).not.toContain("chip-wildcard");
  });
  it("shows a planned chip with a cancel button", () => {
    const html = render([adv("wildcard", "save")], "freehit");
    expect(html).toContain("planned for GW14");
    expect(html).toContain("cancel-chip");
  });
});
