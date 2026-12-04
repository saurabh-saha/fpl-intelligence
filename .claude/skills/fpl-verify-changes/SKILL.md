---
name: fpl-verify-changes
description: How to build, run and verify changes in the FPL Intelligence app, including browser-pane quirks and known test failures. Use before reporting any change as done.
---

# Verifying changes in FPL Intelligence

## 1. Static checks
```bash
rm -rf .next/types && npm run typecheck
npx vitest run
```
Expect exactly 4 known failures (Balanced Plus ×3, Season Long ×1, data-dependent). Anything else is yours. Tests only match `tests/**/*.test.ts` (use `createElement`, not JSX, for render tests; set `globalThis.React`).

## 2. Run the app
`npm run dev` (port 3000, run it in the background). A dev server running during `typecheck` leaves stale `.next/types`; delete that folder first. The preview tool's `preview_start` needs `.claude/launch.json` in the *session working directory*; if it can't find it, run the server from the shell and `navigate` to `http://localhost:3000`.

## 3. Check in the browser pane
- Test at phone width (`resize_window` 375–390) and desktop (1280). Reset to `desktop` after.
- **Gotcha:** if `document.visibilityState` is `"hidden"`, screenshots are STALE. Open a new foreground tab (`tabs_create` with `foreground: true`), resize it, navigate, and screenshot that tab. Prefer DOM checks (`javascript_exec`) for logic, screenshots for layout.
- To load a real team, import via `/api/import/<teamId>` and store the result under `localStorage["fpl-intelligence:season:v1"]` (the owner's test team ID is in their messages; don't hardcode it in the repo).
- Clean up after tests: undo accepted plans (`Restore original squad`), remove any state you set.
- Never click through to anything that would lock in or modify the owner's real data; this app has no server-side state, but keep test actions reversible.

## 4. Report honestly
State what was verified (and at which widths), what was not, the known test failures, and that browser e2e scripts in `scripts/` are stale (see `CLAUDE.md`). Don't commit or push to `main` unless asked.
