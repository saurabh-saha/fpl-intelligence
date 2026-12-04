---
name: fpl-ui-conventions
description: UI and copy conventions for the FPL Intelligence app. Use before adding or changing any page, component, label, dialog, table, or helper text in this repo, especially for mobile.
---

# FPL Intelligence UI conventions

These come from repeated feedback from the owner. Follow them by default.

## Principles
1. **Less text.** Every screen should be understandable at a glance. If a sentence repeats something already on screen (e.g. the recommended moves), delete it. Long explanations go behind an ⓘ (`InfoTip`) or a "Details" `<details>`, never inline.
2. **One place per fact.** Recommendation, status, and team info each appear once. Don't mirror them in a banner, a table and a card.
3. **Plain words.** Say what the button does: "Save team changes", "No changes made", "Move on to GW15". No jargon like "lock in", "advance", "horizon", "derived" in primary UI.
4. **Mobile first** (check 375–390px wide). Never ship a wide table on mobile: use cards (see `components/PlayerList.tsx`), horizontal scroll rows for chips/tabs (`scroll-hide overflow-x-auto`), and fold secondary data. Default to the user's own data (e.g. News opens on "My squad").
5. **Show only when relevant.** Chips, banners and warnings render only when they apply (render `null` otherwise).
6. **No browser pop-ups.** Use `useConfirm()` from `components/ConfirmDialog.tsx` instead of `confirm()`/`alert()`: short title, 1–3 bullets, a clear confirm label, `danger` for destructive actions.
7. **Don't hide real caveats.** Keep honest notes (e.g. "Accepted here, not on FPL yet", "this app never makes transfers") but make them short and put them where they matter.

## Patterns to reuse
- Long helper text: `<InfoTip>` (`components/InfoTip.tsx`).
- Long lists: show ~12–20, then a "Show more" button.
- Long tables on phones: card list where the sorted metric is the big number plus a comparison bar; tap to expand the rest.
- Sorting on mobile: chips, not `<select>`.
- Colours/classes: Tailwind with `fpl-purple`, `fpl-green`, `fpl-bg`; cards are `.card`.

## Before you finish a UI change
Follow the `fpl-verify-changes` skill (typecheck, tests, check in the preview at phone width AND desktop).
