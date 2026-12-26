# Shared code contract

Read this before writing a new game. It documents every shared module's
public API so you rarely need to open its source. If what you need isn't
here, extend the module (see `AGENTS.md` DRY rule) instead of duplicating —
then update this file.

Two physical locations, one reason: Vite build vs. verbatim serving.

- `shared/js/` (repo root) — bundled by Vite, reachable only from
  `wordplayer.js`/`hub.js` (the two entries in `vite.config.js`). Empty
  since 2026-10-03 (its only file, the launch tracker, was removed). **Do
  not duplicate a file that already exists under `public/shared/js/`
  here** — import that one instead (a relative disk path into `public/`
  bundles fine; see `docs/BACKLOG.md` 2026-09-17 for why this is safe with
  Vite).
- `public/shared/js/` and `public/shared/css/` — served verbatim, no build
  step. Every unbundled game under `public/games/<id>/` includes these via
  a plain `<script src="/shared/js/...">` tag.

---

## `public/shared/js/engine.js` (ES module, `import { ... } from ".../engine.js"`)

Word-guessing engine used by the wordpack shell (`wordplayer.js`) and by
opt-in custom games (Pictionary, Olé Mains).

- `loadGameData(jsonPath)` → `Promise<GameData>`. Fetches + validates a
  words/cards JSON file. Throws (and shows a French error screen) if the
  fetch fails or the schema is invalid — callers don't need their own
  try/catch for malformed data.
- `pullRandomWord(wordsArray)` → next word object, **removes it from the
  array** (no repeats within a session). `null` once empty.
- `renderWordToScreen(targetElementId, wordText)` — sets `textContent` on
  that element. Throws if the element doesn't exist (fail loud, not silent).
- `getWordText(wordObject, language)` — localized label with FR fallback.
- `getTabooWords(wordObject, language)` — `meta.taboo` list for that
  language, FR/EN fallback, always returns an array (never throws).
- `applyCategoryColorToElement(element, rawCategory)` — sets
  background/text color from a fixed 7-color palette; clears styles for an
  unknown category instead of throwing.
- `loadRulesIfExists(gameId, languageCode)` → `Promise<string|null>`.
  Fetches `/data/<gameId>/rules_<lang>.html`; `null` on 404 or any error
  (never throws — rules are optional).

## `public/shared/js/player-profile.js` (global script → `window.PlayerProfile`)

Canonical reader/writer for the player's name/avatar/launch stats. Include
via `<script src="/shared/js/player-profile.js">`.

- `getName(fallback)` / `setName(name)` — `bergamots-player-name`.
- `getMascot()` / `setMascot(id)` — `muchogames-player-mascot`. The avatar
  is always a mascot from `MASCOTS` (126 ids, `public/mascots/<id>.webp`);
  the first read picks one at random. `getAvatar()` returns its image path,
  `mascotSrc(id)` / `mascotFromAvatarUrl(url)` convert. External games get
  the id as `?mascot=` (decision 0067).
- `getMatchTotal()` / `getMostPlayed(limit = 5)` — read-only aggregates
  over `muchogames-match-counts` (matches started in this browser, written
  by `game-session.js`'s `start()`).
- `getWins()` / `getLosses()` / `recordGameResult(won)` — combined
  win/loss counter (`bergamots-game-results`), read on `/profile`. Only
  Yatzy calls `recordGameResult` today, and only when there is an
  unambiguous local player (online seat, or solo vs robot) — never for a
  same-device 2-player local match. Not propagated cross-origin; the
  `coinchapp`/`tranquil` apps keep their own separate local counters.

Cross-origin games (`kind: "external"`, e.g. Coinche/Bouilla/Tranquil)
cannot reach this `localStorage` at all — the hub instead forwards the name
as a `?name=` query param (and the mascot as `?mascot=`) (see `hub.js` `appendLaunchParams()`). Only
pre-fill an existing input from that param; never require it.

## `public/shared/js/game-header.js` (global script → `window.GameHeader`)

- `initOptionsPanel(triggerEl, panelEl)` — wires a gear-button-opens-panel
  pattern: click-to-toggle, `Escape` to close, any `[data-options-close]`
  element inside the panel closes it. Returns `{ open, close, toggle }`.
  Sets `aria-expanded` on the trigger. Also appends a "Report a problem"
  entry (`data-id="options-feedback-button"`, FR/EN/ES from
  `bergamots-lang`) to the panel's `.options-panel-body` when it has one,
  and lazy-loads `feedback.js` on click — a game gets it for free.

## `public/shared/js/game-session.js` (global script → `window.MuchogamesMatch`)

Match lifecycle required by `docs/PLATFORM_RULES.md` for every in-repo game.
Include via `<script src="/shared/js/game-session.js">`.

- `start(gameId?)` → `Promise<boolean>`. Call when the player starts a
  match, including "play again". Spends one daily coin through
  `POST /api/match` (Google token if signed in, else the browser's
  `muchogames-device-id`) and counts the match. `false` = out of coins: the
  shared dialog is already shown, keep the player on the start screen.
  Network/server failure resolves `true` (never blocks play). Concurrent
  calls share one spend. `gameId` defaults to the `/games/<id>/` segment,
  else `?game=`.
- `resume(gameId?)` — a match restored after a reload or an online
  reconnect: marks it in progress (back button confirms) without spending
  a coin or counting it again.
- `finish({ won, score }?)` — call when the match ends. Pass `won` only
  when there is one unambiguous local player; it then records the result
  locally (`PlayerProfile.recordGameResult`) and on the shared profile. The
  game guards against calling it twice for the same match.
- `isInProgress()` → `boolean`.
- `showOutOfCoins()` — the shared "no coins left" dialog.
- `deviceId()` → the browser's anonymous `muchogames-device-id` (created on
  first use, `""` if storage is unavailable). The hub forwards it as
  `?mgDevice=` to colocated apps (entries with `source`) only.
- Any element with `data-id="game-back-button"` asks "Quitter la partie ?"
  while a match is in progress; no game code needed. So does any element
  with a `data-match-quit` attribute (an in-match ✖ that returns to the
  game's own start screen); its handler keeps the save and does not call
  `finish()` (quitting is not an end). With `data-match-saved` on `<body>`
  the dialog says the match is saved and can be resumed.
  Injects `/shared/css/game-session.css` and loads `profile-results.js`
  itself.

## `public/shared/js/online-room.js` (global script → `window.MuchogamesRoom`)

Two-seat online rooms (3-letter code, creator + joiner) on `api/rooms/*`,
used by Yatzy and Memory. The room stores one opaque JSON `gameState`
(≤ 64 KB); each game owns its shape and must validate what it receives.
A new game also needs its id in `ROOM_GAMES` (`api/_lib/rooms.js`).

- `create(gameId)` → room client (one per page):
  - `createGame(callbacks)`, `joinGame(code, callbacks, seat?)`,
    `resumeGame(code, role, resumeToken, callbacks)` → `{ code, role,
    localPlayerIndex, resumeToken }` (resume: `{ code, status, gameState }`).
    `seat` = saved `{ role, resumeToken }` to reclaim a seat in a full room.
  - callbacks: `stateChangeCallback(record)` on every fresh read (`{ code,
    status: "waiting"|"playing", version, gameState }`, stale versions
    dropped), `startGameCallback(record)` once when both seats are filled,
    `gameClosedCallback({ reason: "missing"|"expired"|"replaced" })`,
    `emojiReceivedCallback`, `noticeReceivedCallback`.
  - `publish(code, readState)` — chained state write; `readState()` runs at
    send time. Failures are dropped (the listener stays authoritative).
    `pendingWrites()` → count in flight (skip applying remote state while
    > 0). `flush()` → promise of the current chain.
  - `leaveGame({ deleteCurrent })` — stops listening; deletes the room if
    it is still waiting or `deleteCurrent`.
  - `sendEmoji`, `sendReaction`, `sendNotice` — ephemeral broadcasts.
- Seat storage (`localStorage`, JSON `{ gameCode, role, resumeToken,
  localPlayerIndex }`): `readSeat(key)`, `writeSeat(key, seat)`,
  `clearSeat(key)`, `seatFor(key, code)`.
- Link: `linkedCode()` (the `?game=` code or `""`), `shareUrl(code)`,
  `setLinkedCode(code)`, `clearLinkedCode()`, `share({ title, text, url })`
  → `"shared"|"copied"|"prompted"|"aborted"`, rejects on failure.
- `chargeOnce(gameId, code, key?)` → `Promise<boolean>`: one
  `MuchogamesMatch.start` per room code, `resume` on a code already paid.
- `normalizeCode(raw)`, `CODE_LENGTH`, `GAME_TTL_MS`.

## `public/shared/js/tv-remote.js` (global script → `window.MuchogamesTv`)

TV remote for `docs/PLATFORM_RULES.md` section 7 "TV". Include in `<head>`
via `<script src="/shared/js/tv-remote.js">` so `html.tv` is set before the
first paint. On from `?tv=1` (remembered as `<gameId>-tv`, `?tv=0` turns
it off), a TV user agent, or the first real arrow key outside a field on an
Android device (TV Bro and others pose as a tablet, decision 0068), so
`html.tv` can appear after load: read `isOn()` when needed, never once at
startup. While on, arrows move the focus to the nearest
shown control, OK is the native Enter click, Back closes the topmost
dialog (shared match dialog, feedback, options panel, then the last shown
`[data-tv-overlay]`) or presses the last shown `[data-tv-back]`.

- Markup: `[data-tv-overlay]` game dialog (focus stays inside),
  `[data-tv-screen]` screen (focus moves in when it appears),
  `[data-tv-back]` what Back presses, `[data-tv-focus]` where the focus
  lands, `[data-tv-keys="left right down"]` directions the focused
  element handles itself (a board moving its own cursor).
- `isOn()` → `boolean`.
- `focusScreen()` — focus the topmost dialog's or the page's
  `[data-tv-focus]`.
- `play()` — call from the click that starts or resumes a match:
  fullscreen + screen wake lock when TV is on (refusals ignored).
- Used by every in-repo game since the 2026-11-05 platform pass. Millionaire keeps only
  its zoomed 1920x1080 layout in `tv.js`.

## `public/shared/js/feedback.js` (global script → `window.MuchogamesFeedback`)

- `open({ gameId })` — shows the report dialog (bug / idea + message),
  posting to `POST /api/feedback`. `gameId` defaults to the `/games/<id>/`
  segment of the current URL, else its `?game=` param (wordplayer).
  Injects `/shared/css/feedback.css` itself.
- Games on other origins (coinchapp, Tranquil) link to the hub with
  `?feedback=<gameId>`; `hub.js` opens the dialog pre-filled and strips the
  param. No cross-origin call to `/api/feedback`.
- `close()`.
  Loaded directly by the hub (`index.html`); games get it through
  `game-header.js`, so don't add a `<script>` tag for it in a game.

## `public/shared/css/`

- `base.css` — design tokens (`--font-sans`) + resets, hub and wordplayer.
- `game-header.css` — visuals for the header pattern `game-header.js` wires,
  including the collapsible rules section (`details.options-panel-section` +
  `summary.options-panel-section-title`). Header and options sheet pad with
  the `env(safe-area-inset-*)` system bars.
- `feedback.css` — the report dialog; loaded by `feedback.js`, not linked by pages.
- `game-session.css` — out-of-coins / leave-match dialog; loaded by `game-session.js`, not linked by pages.
- `wordplayer.css` — wordpack shell only.

No JS API to document — include the stylesheet, use its existing classes.
