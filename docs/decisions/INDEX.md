# DECISIONS INDEX

One line per decision. Read this file, then open only the relevant decision.
Decision files are append-only. To change a decision, add a new one that supersedes it.
Template: `docs/_templates/DECISION.md`.

| # | Date | Title | Status |
|---|---|---|---|
| 0001 | 2026-08-15 | Adopt agent-agnostic context architecture, retire sync-flow tooling | Accepted |
| 0002 | 2026-08-15 | Migrate Yatzy multiplayer + hub hosting from Firebase to Vercel + Supabase | Accepted |
| 0003 | 2026-08-16 | Reuse coinchapp's Supabase project (renamed `multigames-db`) instead of a dedicated one | Accepted |
| 0004 | 2026-08-16 | Confirm Firebase project can be fully decommissioned | Accepted |
| 0005 | 2026-08-16 | Reintroduce Sync-Push/Pull tooling (reverses the 2026-08-15 retirement) | Accepted |
| 0006 | 2026-08-16 | Add `category` field to `HubGameEntry`, redesign the hub with tabs + language switcher | Accepted |
| 0007 | 2026-08-17 | Standardize on "splash screen: back top-left, settings top-right" across every game | Accepted |
| 0008 | 2026-08-30 | Add a password-protected admin stats page, backed by a new Supabase events table | Accepted |
| 0009 | 2026-08-30 | Require a seat token on every mutating Yatzy endpoint, remove client-triggered bulk purge | Accepted |
| 0010 | 2026-08-30 | Add security headers, throttle public endpoints, swap the stored admin password for a signed token | Accepted |
| 0011 | 2026-08-30 | Minimal serverless observability: redact 5xx detail, log it, guard every handler | Accepted |
| 0012 | 2026-08-30 | Make CI a real gate: fix the ESLint globs, format only the maintained surface | Accepted |
| 0013 | 2026-08-30 | Drop the stale dark-theme tokens in base.css instead of "fixing" the `::root` typo | Accepted |
| 0014 | 2026-08-30 | Model /admin on nodali's analytics page, hand-rolled in SVG and scoped to the data actually stored | Accepted |
| 0015 | 2026-09-01 | Host GameBoy Web in-repo as a custom hub game | Accepted |
| 0016 | 2026-09-01 | Ship porklike.gb only as a test cartridge | Accepted |
| 0017 | 2026-09-01 | Launch GameBoy Web from its Vercel app, drop the in-repo copy | Accepted |
| 0018 | 2026-09-04 | Yatzy GIF reactions via Giphy, same pattern as Coinchapp | Accepted |
| 0019 | 2026-09-05 | Google Sign-In status widget on the hub, client-only | Accepted |
| 0020 | 2026-09-05 | Show the signed-in email and add a placeholder profile page | Accepted |
| 0021 | 2026-09-05 | Editable "Nom" field on the profile page, not yet wired into games | Accepted |
| 0022 | 2026-09-05 | Pre-fill the profile "Nom" from the Google display name | Accepted |
| 0023 | 2026-09-06 | Avatar on the profile page, and the "Nom" wired into games at last | Accepted |
| 0024 | 2026-09-06 | Profile launch count and top-five favorites stay client-only | Accepted |
| 0025 | 2026-09-06 | Tiny avatar thumb in online games (reverses Bergamots-only avatar) | Accepted |
| 0026 | 2026-09-09 | Delete previously-flagged dead weight; start splitting `yatsy/app.js` via `storage.js` | Accepted |
| 0027 | 2026-09-09 | Split `yatsy/app.js` rendering and online-sync/session blocks into `render.js`/`session.js` | Accepted |
| 0028 | 2026-09-17 | Deduplicate `engine.js`; add `shared/CONTRACT.md` | Accepted |
| 0029 | 2026-09-17 | Add `docs/GAMES_MAP.md` and a game-scoped-context rule in `AGENTS.md` | Accepted |
| 0030 | 2026-09-17 | Add `docs/NEW_GAME.md`, wired into `AGENTS.md` Startup Protocol | Accepted |
| 0031 | 2026-09-17 | Colocate `coinchapp` and `tranquil` into this repo via `git subtree` (V2 of the earlier "refonte") | Accepted |
| 0032 | 2026-09-17 | Adopt Turborepo (npm workspaces, not pnpm) for local build/lint orchestration | Accepted |
| 0033 | 2026-09-17 | Complete the `coinchapp` Vercel repoint: domain moved to `coinchapp-monorepo`, live in production | Accepted |
| 0034 | 2026-09-17 | Post-migration cleanup: delete (not archive) the old `coinchapp` GitHub repo; delete the old Vercel project; rename `coinchapp-monorepo` → `coinchapp` | Accepted |
| 0035 | 2026-09-17 | Remove `diceduel` from the catalog | Accepted |
| 0036 | 2026-09-17 | Add a wins/losses counter to Yatzy, kept client-only and per-app (not synced to coinchapp/tranquil) | Accepted |
| 0037 | 2026-09-22 | Bootstrap v10.1 context architecture alignment | Accepted |
| 0038 | 2026-09-25 | Match Coinchapp's floating back/settings button style hub-wide | Accepted |
| 0039 | 2026-09-25 | Consolidate `/api/profile/*` into one Serverless Function | Accepted |
| 0040 | 2026-10-02 | Admin access by allowlisted Google account (replaces the shared password) | Accepted |
| 0041 | 2026-10-02 | Anonymous in-app feedback inbox (`muchogames_feedback`) | Accepted |
| 0042 | 2026-10-02 | Per-game results: one row per profile and game (`muchogames_game_stats`) | Accepted |
| 0043 | 2026-10-02 | Hub settings overlay served by a cached function (`muchogames_hub_settings`) | Accepted |
| 0044 | 2026-10-02 | Self-service data export and account deletion, admin moderation | Accepted |
| 0045 | 2026-10-02 | One Serverless Function for Yatzy rooms (URLs kept via rewrites) | Accepted |
| 0046 | 2026-10-02 | Daily play coins (10/day, one per hub launch) | Accepted |
| 0047 | 2026-10-03 | Platform common rules enforced by check; one coin per match started (supersedes 0046's launch charge) | Accepted |
| 0048 | 2026-10-25 | Chip's Challenge: original CHIPS.DAT levels simulated by the vendored Lexy's Labyrinth engine (MIT, Lynx ruleset) under our Win 3.1 UI | Accepted |
| 0049 | 2026-10-25 | Space Cadet uses alula's prebuilt Emscripten WASM (no in-repo compile) | Accepted |
| 0050 | 2026-10-25 | Rules are the last section of every options panel (supersedes 0047's panel order) | Accepted |
| 0051 | 2026-10-25 | Online rooms shared by Yatzy and Memory (`api/rooms/*`, `game_id`, `online-room.js`) | Accepted |
| 0052 | 2026-10-28 | Hub sort by catalog date and a public match-count ranking | Accepted |
| 0053 | 2026-10-29 | Platform rules: mobile first, both orientations, system bars, touch/mouse/keyboard, resume after reload, collapsed rules | Accepted |
| 0054 | 2026-10-29 | Leaving never loses the match: exact resume, quit is not an end, online seat kept (Space Cadet exempt) | Accepted |
| 0055 | 2026-10-31 | Daily play allowance is 20 coins (supersedes the "10 per day" in 0046) | Accepted |
| 0056 | 2026-11-01 | Each card game lets the player pick its card back (per game, per device) | Accepted |
| 0057 | 2026-11-01 | Scrabble French definitions ship with the game (Wiktionary extract, CC BY-SA), live lookup only for missing words | Accepted |
| 0058 | 2026-11-02 | Hub: Home rows + filtered library with URL state; flat tags (type / time / players) replace categories | Accepted |
| 0059 | 2026-11-02 | New games adapt to TV browsers (1080p/4K, remote only); existing games done one by one by the owner | Accepted |
| 0060 | 2026-11-03 | Full-height layouts use dvh, not vh (tightens the system-bar rule in 0053) | Accepted |
| 0061 | 2026-11-05 | Game rules rewrite: Game Dashboard, solo best, 40px bottom margin, tested boilerplate; old games one by one | Accepted |
| 0062 | 2026-11-05 | Hub Home opens on "Most played" (newest as fallback); `cartes` is card games only, Yams moves to `reflexion` | Accepted |
| 0063 | 2026-11-06 | Party quiz renamed "Tu te crois fort ?", game id `ttcf` (old saves and stats not carried over) | Accepted |
| 0064 | 2026-11-06 | Play area 99% of the phone's width in portrait (leaves the 24px side strips; JezzBall, Chip's Challenge free zoom) | Accepted |
| 0065 | 2026-11-19 | One GitHub script `push-to-github.ps1` (commit, pull --rebase, push, verify) replaces Sync-*, ship.* (supersedes 0005) | Accepted |
| 0066 | 2026-11-20 | SEO generated from `hub-config.json` at build (`scripts/seo.mjs`): per-game description, meta/OG/JSON-LD, sitemap, llms.txt, robots.txt, crawlable hub footer | Accepted |
| 0067 | 2026-11-21 | Mascot avatars (126, random by default, picked on `/profile`) replace photo upload; sent to games as `?mascot=` | Accepted |
| 0068 | 2026-12-26 | The first arrow key on an Android device turns the TV remote on in every game with `tv-remote.js` (TV Bro poses as a tablet) | Accepted |
| 0069 | 2026-12-29 | Undercover joins the catalog as part of `apps/coinchapp`, on the shared Supabase project | Accepted |

## When to log a decision
Any of:
- Locks in a technology, library, or vendor.
- Changes the data model, data ownership, or access model.
- Changes module boundaries or dependency directions.
- Cannot be reversed in under 30 minutes.
- Contradicts or supersedes an earlier decision.

If unsure, add an Open_Question to `STATE.md` instead.
