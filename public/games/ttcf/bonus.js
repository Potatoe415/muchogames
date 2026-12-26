// The rules of the Superbe (bonus) and Malus cards. Such
// a card names its rule in the decks (`rule`, the same id in every language);
// the card played under it keeps a `run`: what happened so far on that card.
// Self-check: check-ttcf-answer.mjs.

// The boxed game sends teams back to the nearest malus space;
// here a setback is a fixed count (owner, 2026-12-26).
export const SETBACK = 5;
export const QUICK_SECONDS = 10;
// The levels left to a team under the `levels` curse.
const CURSED_LEVELS = [1, 2, 3, 8, 9, 10];

// gain(points, quick): spaces won by a right answer (default: its points).
// rounds: questions picked on the subject, or order: the levels asked one by
// one; their gains add up. none: the move when none was right.
// all: every round must be right, and only the lowest level counts.
// together: levels asked at once, answered as one question.
// first + retry: levels allowed first, then any other one after a miss.
// pushes(points): a right answer sends the other teams back.
// gives: a right answer makes the other teams draw a card of that theme next turn.
// redraw: a final miss draws a card of that theme next turn.
// options: the team picks its penalty (curse: until the end of the match, move);
// then it plays a card of theme `then`, or its turn ends.
// seconds: the time to answer. outOn: the level whose miss eliminates the team.
// versus: needs another team.
export const RULES = {
  again: { swap: true, redraw: 'Superbe' },
  double: { rounds: 2, none: -SETBACK },
  fast: { quick: true, gain: (points, quick) => (quick ? points * 2 : points), redraw: 'Superbe' },
  gift: { gives: 'Malus', redraw: 'Superbe' },
  total: { order: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], gain: () => 1 },
  strong: { gain: (points) => (points >= 6 ? points * 2 : points), redraw: 'Superbe' },
  hot: { first: [8, 9, 10], retry: true, redraw: 'Superbe' },
  correct: { pushes: (points) => points > 5, redraw: 'Superbe' },
  jackpot: { first: [10], retry: true, wins: true, redraw: 'Superbe' },
  // Malus.
  hurry: { seconds: 5, redraw: 'Malus' },
  quickly: { seconds: 10, redraw: 'Malus' },
  atOnce: { together: [2, 3], gain: () => 5, none: -3, versus: true },
  hotSeat: { order: [10, 9, 1], gain: () => 1, outOn: 1, versus: true },
  barrage: { together: [1, 2, 3], gain: () => 3, redraw: 'Malus' },
  elite: { order: [6, 7, 8, 9, 10], gain: () => 1, none: -2 },
  both: { rounds: 2, all: true, redraw: 'Malus' },
  preferLevels: { options: [{ curse: 'levels' }, { curse: 'wins' }], move: -2 },
  preferMature: { options: [{ curse: 'mature' }, { curse: 'back' }], then: 'Mature', order: [1] },
  preferSwap: { options: [{}, { move: -6 }], then: 'Improbable', order: [1], versus: true },
  // Children's decks.
  twice: { gain: (points) => points * 2 },
  faster: { quick: true, gain: (points, quick) => (quick ? points + 3 : points) },
  second: { secondAnswer: true },
  help: {}
};
export const CURSES = ['levels', 'wins', 'mature', 'back'];
// Right Gagner cards needed under the `wins` curse; spaces lost on a miss under `back`.
export const CURSED_WINS = 3;
export const CURSED_BACK = 2;

// used: levels already asked; won: spaces won so far; lost: spaces lost to the
// `back` curse, one miss after the other; quick: answered in time;
// swapped: the question was changed; missed: a first wrong answer was forgiven;
// malus: a card's own text promised one (`effect`).
export const newRun = () => ({ used: [], won: 0, lost: 0, quick: false, swapped: false, missed: false, malus: false });

export const roundsOf = (rule) => rule.order?.length ?? rule.rounds ?? 1;

export function openLevels(rule, run, curses = []) {
  if (rule.first && !run.used.length) return rule.first;
  return Array.from({ length: 10 }, (_, i) => i + 1).filter((level) => !run.used.includes(level) && (!curses.includes('levels') || CURSED_LEVELS.includes(level)));
}

// What an answer brings: `run` = another question on the same card, else the
// end of the turn (`win`, or `move` / `others` / `gives` / `redraw` / `out`). gain: this question alone.
// effect: what the question's own text adds: `wins` (a right answer wins the match), `always`
// (every answer moves: it cannot win the match), `malus` (one is owed), `lost` (spaces back).
export function settle(rule, run, { right, note, points, curses = [], effect = {} }) {
  const first = !run.used.length;
  const used = [...run.used, note];
  const gain = right ? (rule.gain?.(points, run.quick) ?? points) : 0;
  const won = run.won + gain;
  const lost = (run.lost ?? 0) + (!right && curses.includes('back') ? CURSED_BACK : 0) + (effect.lost || 0);
  const malus = Boolean(run.malus || effect.malus);
  const win = Boolean(right && (effect.wins || (first && rule.wins && !effect.always)));
  const more = !win && (rule.retry ? first && !right : used.length < roundsOf(rule) && (right || !rule.all));
  if (more) return { gain, run: { ...newRun(), used, won, lost, malus } };
  const lowest = right ? Math.min(...used) : 0;
  const move = rule.all ? lowest : won || rule.none || 0;
  return {
    gain: rule.all ? lowest : gain,
    win,
    move: move - lost,
    others: right && rule.pushes?.(points) ? -SETBACK : 0,
    gives: (right && rule.gives) || null,
    redraw: malus ? 'Malus' : (!right && rule.redraw) || null,
    out: !right && rule.outOn === note
  };
}
