// The Superbe cards' rules. A Superbe card names its rule in the decks
// (`rule`, the same id in every language); the card played under it keeps a
// `run`: what happened so far on that card. Self-check: check-ttcf-answer.mjs.

// The boxed game sends teams back to the nearest "Ça va pas du tout" space;
// this board has none, so a setback is a fixed count.
export const SETBACK = 5;
export const QUICK_SECONDS = 10;

// gain(points, quick): spaces won by a right answer (default: its points).
// rounds: questions asked on the subject, their gains added up (inOrder: 1, 2, 3…).
// first + retry: levels allowed first, then any other one after a miss.
// pushes(points): a right answer sends the other teams back.
// redraw: a final miss draws a new Superbe card next turn.
export const RULES = {
  again: { swap: true, redraw: true },
  double: { rounds: 2, setback: true },
  fast: { quick: true, gain: (points, quick) => (quick ? points * 2 : points), redraw: true },
  gift: { pushes: () => true, redraw: true },
  total: { rounds: 10, inOrder: true, gain: () => 1 },
  strong: { gain: (points) => (points >= 6 ? points * 2 : points), redraw: true },
  hot: { first: [8, 9, 10], retry: true, redraw: true },
  correct: { pushes: (points) => points > 5, redraw: true },
  jackpot: { first: [10], retry: true, wins: true, redraw: true },
  // Children's decks.
  twice: { gain: (points) => points * 2 },
  faster: { quick: true, gain: (points, quick) => (quick ? points + 3 : points) },
  second: { secondAnswer: true },
  help: {}
};

// used: levels already asked; won: spaces won so far; quick: answered in time;
// swapped: the question was changed; missed: a first wrong answer was forgiven.
export const newRun = () => ({ used: [], won: 0, quick: false, swapped: false, missed: false });

export function openLevels(rule, run) {
  if (rule.first && !run.used.length) return rule.first;
  return Array.from({ length: 10 }, (_, i) => i + 1).filter((level) => !run.used.includes(level));
}

// What an answer brings: `run` = another question on the same card, else the
// end of the turn (`win`, or `move` / `others` / `redraw`). gain: this question alone.
export function settle(rule, run, { right, note, points }) {
  const first = !run.used.length;
  const used = [...run.used, note];
  const gain = right ? (rule.gain?.(points, run.quick) ?? points) : 0;
  const won = run.won + gain;
  if (rule.rounds ? used.length < rule.rounds : rule.retry && first && !right) return { gain, run: { ...newRun(), used, won } };
  return {
    gain,
    win: Boolean(right && first && rule.wins),
    move: rule.setback && !won ? -SETBACK : won,
    others: right && rule.pushes?.(points) ? -SETBACK : 0,
    redraw: Boolean(!right && rule.redraw)
  };
}
