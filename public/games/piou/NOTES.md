# Piou — notes for agents

Solo one-button arcade game (original take on the "flap between pipes" genre — own name, own canvas-drawn bird, own synthesized sounds; nothing taken from Flappy Bird). The bird falls, every press flaps, pipes scroll in with a random gap; 1 point per pipe passed, any touch of a pipe, the ground or the ceiling ends the match. Vanilla ES modules, canvas, Web Audio, no dependency, hand-made SVG hub tile. TV remote through the shared `/shared/js/tv-remote.js`. Read this before opening the sources.

## Files

| File | Role |
|---|---|
| `main.js` | Page shell: i18n, options panel (language, sound, collapsed rules), start screen (resume, play, best), pause / end overlays, "Tape pour jouer" hint, `MuchogamesMatch.start/resume/finish`, save, best score. |
| `game.js` | `createGame({ area, canvas, audio, saved, canPlay, onHud, onEnd })` → `{ hold, snapshot, destroy }`. rAF loop (dt capped at 50 ms), input, resize; HUD report on every event and at least once a second (that report is the ~1 s save throttle). |
| `engine.js` | Pure rules (no DOM, runs in Node): world 100 units tall, ground at 88, width = screen aspect ratio. `createEngine({ width, saved, rng })` → `{ state, flap, hold, setWidth, tick(dt), drain, snapshot }`. Phases `ready` (frozen, waits for a flap) → `play` → `over` (0.9 s fall, then the `end` event). Events: flap, point, hit, end. |
| `characters.js`, `assets/characters/` | Roster of the kids level: Piou (canvas), 8 Harry Potter and 8 PAW Patrol characters (the owner's AI-generated sheets of licensed characters, 512 px WebP, facing right), `drawCharacter`, picker button. Images are lazy: the normal level loads none. New sheet (4 x 2 on magenta): `python scripts/piou_slice.py <sheet> <8 names>`, then one `sprite(id, name)` line each. |
| `view.js`, `art.js` | Canvas drawing in world units (sky, parallax clouds, pipes, scrolling ground, bird tilted by its speed); DPR capped at 3. |
| `audio.js` | Flap chirp, point ding, hit thud (Web Audio, unlocked on the Play / Resume click). |
| `i18n.js`, `prefs.js`, `save.js` | FR/EN/ES copy + rules; language (`bergamots-lang`, shared), sound (`piou-sound`), best (`piou-best`, kids `muchogames_piou_best_kids`), level (`muchogames_piou_level`), character (`muchogames_piou_character`); match save. |
| `styles.css`, `stage.css` | Frame, cards, buttons, overlays, TV ring; start screen + play stage (canvas fills it, score on top, pause button top-right, hint). |

## Rules in code

- Difficulty copied from the original Flappy Bird (values of the FlapPyBird clone, 288×512 px, ground at 79 %), converted at 1 px = 88 / 404.5 u. Gravity 218 u/s², flap sets vy to −65 u/s, max fall 65 u/s (a flap rises 45 px in 0.3 s, as there). Pipes 11.3 u wide (52 px) scroll at 28 u/s (128 px/s), one every 32 u (~147 px), first one 41 u after the first flap (~3.4 s to reach the bird on a 288×512 screen); gap 21.8 u (100 px), centre random but ≥ 17.5 u from the sky and the ground (gap within 20–80 % of the playfield). Bird: circle r 2.6 (24 px tall) centred at x 16. No deadly ceiling, as in the original: the bird may rise above the screen, a flap does nothing once its top is above −10.4 u (−2 bird heights), the pipes still reach up there. Tilt = vy / 50. A wide screen shows more pipes ahead; the bird's x and the difficulty do not change with the screen.
- Levels (`LEVELS` in `engine.js`): `normal` = the values above, always with Piou. `kids` = character picker on the start screen, gap 38 u, 18 u/s, one pipe every 46 u, gravity 110, flap −44; drawn at r 4.4 but collides at r 4 (images are 2.7 r wide); the ground and the top of the screen stop the character without ending the match. Self-check: `node scripts/check-piou.mjs` (part of `npm run check:games`).
- Collision = circle vs. the two rectangles of each pipe, plus y + r ≥ 88 (ground).
- `finish({ score })` without `won` (no win in an endless runner). Best saved the moment the end card shows.
- Input: `pointerdown` on the play area (touch / mouse; `touch-action: none`, no click delay, no scroll / zoom), Space / ↑ / W anywhere except on another focused control, Enter / OK on the focused play area. TV: the play area takes the focus at match start and declares `data-tv-keys="up"` so ↑ flaps instead of moving the focus; Back = pause.
- Pause: ❚❚, opening the options, or the page going hidden. The bird freezes ("Tape pour repartir"); after Continue the next tap resumes.
- Margins (PLATFORM_RULES 6.2): start screen and overlays pad 40 px at the bottom and 24 px at the sides (or the safe areas); the ❚❚ sits 24 px from the right edge. The play area deliberately stays full-bleed: it is scenery plus a whole-screen tap surface (any point flaps), so a tap near an edge still works and no control or score sits in the bottom 40 px or side strips. Desktop / TV (`min-width: 960px` and `min-height: 500px`): header buttons `max(36px, 6dvh)`, edges 3vw / `max(40px, 4dvh)`. Start screen order: best, Resume, Play; short landscape puts it in two columns. Overlays only fade (a slide would scroll the page).

## Saved match (decision 0054)

- Key `piou-current`, JSON `v: 1`: `level` (absent in older saves = normal), `y`, `vy`, `pipes` (`x`, `gap`, `scored`), `nextIn`, `score`, `dist`. Every field is range-checked on load.
- Written at every HUD report (each flap / point, and ≥ once a second), on pause and on `pagehide`; deleted at the moment of the hit, before the end card and `finish()`.
- Start screen `piou-resume-button` restores it (comes back frozen, speed reset to 0) and calls `MuchogamesMatch.resume()`.
