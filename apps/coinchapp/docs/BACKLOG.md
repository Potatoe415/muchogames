# BACKLOG

Status: Living document. Always reflects current state.
`Done` section dropped and `Later` merged into `Next` on 2026-09-22 (bootstrap v10.1 upgrade — see `docs/decisions/INDEX.md`).

---

## Now
- [ ] **User**: play Undercover with 3 to 8 phones: spoken and written clues, tie, Mr. White's guess, a phone locked mid-round, a late joiner, host leaving. Proof-read `supabase/seed_undercover.sql` (EN and ES above all).
- [ ] No rate limit on `app/api/undercover/` nor on the Server Actions: an account can create rooms in a loop. Add one if abuse shows up.
- [ ] Optional: set `CRON_SECRET` on the `coinchapp` Vercel project to open `/api/undercover/cron/cleanup`. The database already cleans itself every hour.
- [ ] Provision Supabase project, run `supabase/migrations/0001_init.sql`, enable anonymous sign-ins. (Skip if already done in this environment — verify via `docs/RUNBOOK.md` Troubleshooting first.)
- [ ] Push to GitHub and deploy on Vercel with the 4 env vars; verify a full game in prod. (Already deployed per `STATE.md` — re-verify only if this item looks stale.)
- [ ] Ask the user to try the new duel mode (la Bataille Corse, face-to-face) on a real phone (2 people, one on each side) — confirm the rotated corner is comfortable to read and the top/bottom slap zones feel natural.
- [ ] Ask the user to confirm the `docs/PRODUCT.md` Out_Of_Scope wording edit before touching it (see `STATE.md` Focus).
- [ ] Ask the user to sanity-check wins/losses: each of the 4 games still increments `HomeTopBar`, and a hub launch with `?profileCode=` also increments the hub `/profile` (needs `0003_profiles.sql` applied).
- [ ] Fix the unrelated pre-existing `lib/client/useMatchStats.ts:220` `react-hooks/set-state-in-effect` lint error (flagged, not fixed — out of scope) if a future pass touches that file.
- [ ] Real-device test (2 phones, actual network) of la Bataille Corse online + ad-hoc: confirm the pile-fly sweep reaches each deck at the slower pace, both reaction readouts sit correctly for 5s, the winner's deck fire glow reads well, and the tribute banner is clear.
- [ ] Real-device test of Président (solo, online, ad-hoc): closing a square should play-enter the last combo then fly the pile toward that seat; winning the pile by passes should fly the cards toward the leader — not vanish.
- [ ] Real 2-device test of Président online — confirm the instant combo-play feedback feels right with real network latency, now that online bots actually work.
- [ ] Ask the user to play Solitaire on a real phone (draw 1 and draw 3): card size, tap-to-move with several destinations, a full solved game recorded as a win, and the win cascade's speed and smoothness.
- [ ] Ask the user to confirm the `docs/PRODUCT.md` / `docs/ARCHITECTURE.md` edits for Solitaire (five games, `lib/solitaire` in the module map) before touching them.
- [ ] Ask the user to open Solitaire and one trick game on the 4K TV browser (decisions 0076, 0078): board fills the screen, long columns stay on screen, remote arrows/OK/Back play a whole deal.

## Next
- [ ] Bataille Corse on the remote: direct keys for flip and slap (arrows + OK are too slow for slap races) — owner deferred it on 2026-11-01.
- [ ] Solitaire: undo, slide animation for moves, Windows-style timer + score, hint / "no more moves" message, Solitaire-only stats (proposed 2026-10-23, not picked yet).
- [ ] Manual Belote/Rebelote announcement during play (currently auto-detected).
- [ ] Smarter bot bidding/play (currently a greedy heuristic).
- [ ] Ad-hoc P2P: real-device pairing test (Chrome mDNS `.local` risk), client reconnection, emoji/GIF over the data channel.
- [ ] Generalize `useP2PHost.ts`/`useP2PBouillaHost.ts`/`useP2PPresidentHost.ts`/`useP2PBataillecorseHost.ts` (now 4 parallel host files, never generalized even at N=3 — accepted trade-off, see `docs/decisions/INDEX.md`).
- [ ] La Bataille Corse: real 2-device online/ad-hoc reflex-race test (only smoke-tested solo via one browser so far).
- [ ] Optional accounts + stats/leaderboard.
- [ ] Rule variants and table chat.
- [ ] Add a single combined `check` script to `package.json` (test + typecheck + lint + build) — see `docs/DEBUGGING.md`.
- [ ] No secret-scanning tool or dependency-audit step configured — see `docs/SECURITY.md`.

## Blocked
- [ ] Prod verification blocked on user's Supabase + Vercel + GitHub setup (re-verify whether still true — much of this shipped since the item was written).
