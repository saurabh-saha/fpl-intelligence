# FPL Intelligence: notes for Claude

Next.js (App Router, TypeScript, Tailwind) app that gives Fantasy Premier League advice. A deterministic solver
picks squads and transfers (never an LLM). No database: the season lives in the browser (`localStorage`).
Deployed on Vercel. Owner prefers short, plain-English UI and quick iteration.

## Commands
- `npm run dev` (port 3000), `npm run typecheck`, `npx vitest run` (unit tests in `tests/**/*.test.ts` only, not `.tsx`).
- Before `typecheck`, run `rm -rf .next/types`: a running dev server leaves stale generated types that cause false errors.
- **Known failures:** 4 tests fail on a clean checkout (2 in `balancedPlus.test.ts`, 1 in `seasonLong.test.ts`, all data-dependent on live FPL data). Don't treat them as regressions; do report any *new* failure.
- `scripts/*-e2e.mjs` are browser scripts that are STALE after the My Team redesign (they expect the old lock-in flow, the old tables, `window.confirm`). Don't trust them until updated.

## Product decisions (don't undo without asking)
- **My Team is the home page** (`/` redirects to `/my-team`). Nav: My Team · News · Players · New team. `/team-builder` (from-scratch builder) is only for first-time users, Wildcard or Free Hit. Balanced Plus and Dashboard pages exist but are not in the nav.
- **Team ID import** is the only sign-in: public FPL data only, never ask for an FPL password. Onboarding shows steps and accepts a pasted Points URL.
- **Recommended moves** appear once, in the compact card at the right of the pitch (`CompactMoves`). Single horizon: next 5 gameweeks. Do not re-add the options table, "rest of season" toggle or the full-width recommendation section.
- **Chips** show only when worth playing (`ChipHint`), otherwise nothing.
- **Free transfers are derived** from history (FPL does not publish them). Re-sync recomputes them; there is no manual override for imported teams.
- **Saving before the deadline** (`applySoftLock`) keeps you on the same gameweek; only after the deadline does "Move on to GW+1" advance. Labels: "Save team changes" / "✓ Team changes saved" / "No changes made". Avoid the word "lock" in the UI.
- **Past gameweeks**: tabs GW-3..GW-1 show the real squad and points (`/api/history/[teamId]/[gw]`, `PastGw`), read-only.
- The status banner shows only for real problems (illegal plan, squad behind FPL, deadline passed). The "pending on FPL" note lives in the moves card.
- This app never makes transfers on FPL; say so wherever a user might assume it does.

## Code map
- `app/my-team/MyTeam.tsx` is the main screen; pure logic lives in `lib/season/*` (`nextAction.ts`, `lockHistory.ts`, `transfers.ts`).
- API routes under `app/api/**`; FPL access in `lib/fpl/client.ts`.
- Shared UI: `components/InfoTip.tsx` (ⓘ popover), `components/ConfirmDialog.tsx` (`useConfirm`), `components/PlayerList.tsx` (mobile cards), `components/season/*`.

## Git workflow
- `main` is deployed. Work on a branch, keep commits focused, push to `main` only when the owner says so.
- `feat/login` (Google sign-in via Firebase, per-user sync, reminder emails via `/api/cron/reminders`) is intentionally NOT merged or pushed. It needs a rebase onto `main`. Needs env vars from `.env.example` before it can be tested.

## Skills in `.claude/skills/`
- `fpl-ui-conventions`: how to design/word UI here (read before any UI change).
- `fpl-verify-changes`: how to run, check in the browser pane, and what "done" means.
