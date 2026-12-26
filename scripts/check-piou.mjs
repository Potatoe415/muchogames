// Self-check of Piou's rules: node scripts/check-piou.mjs
import assert from "node:assert/strict";
import { createEngine, GROUND, LEVELS } from "../public/games/piou/engine.js";
import { decodeMatch, encodeMatch } from "../public/games/piou/save.js";

const STEP = 1 / 60;

// Flaps whenever the character sinks under the middle of the next gap.
function autoplay(seconds) {
  const engine = createEngine({ width: 60, level: "kids" });
  engine.flap();
  for (let t = 0; t < seconds; t += STEP) {
    const s = engine.state;
    const next = s.pipes.find((pipe) => pipe.x + 14 > 16);
    if (s.y > (next?.gap ?? 45) + 5) engine.flap();
    engine.tick(STEP);
    if (s.phase === "over") break;
  }
  return engine.state;
}

// Every random course of the kids level can be flown.
for (let run = 0; run < 200; run += 1) {
  const { phase, score } = autoplay(60);
  assert.equal(phase, "play");
  assert.ok(score > 10);
}

// No flap after the first: the ground ends a normal match, carries a kid.
const drop = (level) => {
  const engine = createEngine({ width: 200, level });
  engine.flap();
  for (let i = 0; i < 180; i += 1) engine.tick(STEP);
  return engine.state;
};
assert.equal(drop("normal").phase, "over");
assert.equal(drop("kids").phase, "play");
assert.equal(drop("kids").y, GROUND - LEVELS.kids.radius);

// Flapping without a stop never takes a kid's character off the screen.
const high = createEngine({ width: 200, level: "kids" });
for (let i = 0; i < 120; i += 1) {
  high.flap();
  high.tick(STEP);
}
assert.equal(high.state.y, LEVELS.kids.drawn);

// Saves: the level comes back, an old save is normal, a bad level is refused.
const kids = createEngine({ width: 60, level: "kids" }).snapshot();
assert.equal(decodeMatch(encodeMatch(kids)).level, "kids");
const old = JSON.parse(encodeMatch(kids));
delete old.level;
assert.equal(decodeMatch(JSON.stringify(old)).level, "normal");
assert.equal(decodeMatch(JSON.stringify({ ...old, level: "toString" })), null);

console.log("piou: ok");
