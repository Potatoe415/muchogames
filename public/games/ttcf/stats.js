// What each team did in the match, for the win screen: its ranking and titles.
// Kept in `team.stats` (saved, and undone with the turn). Pure functions,
// self-check: check-ttcf-answer.mjs.

// A title needs enough to stand on: ratings chosen, right answers on one theme, level missed.
const MIN_RATED = 2;
const MIN_EXPERT = 2;
const MIN_FLOP = 5;

const newStats = () => ({ asked: 0, right: 0, rated: 0, sum: 0, flop: null, themes: {} });

// note: the level the team chose, null when it chose none (set by a rule, card without levels).
export function record(stats, { right, theme, note, index }) {
  const next = structuredClone(stats ?? newStats());
  next.asked++;
  if (right) {
    next.right++;
    next.themes[theme] = (next.themes[theme] ?? 0) + 1;
  }
  if (note == null) return next;
  next.rated++;
  next.sum += note;
  if (!right && note > (next.flop?.note ?? 0)) next.flop = { note, index };
  return next;
}

// The winner, then the others by place on the board (the same rank for the same
// place), then the eliminated teams.
export function ranking(teams, winnerId) {
  const order = (team) => (team.id === winnerId ? 2 : team.out ? 0 : 1);
  const sorted = [...teams].sort((a, b) => order(b) - order(a) || b.pos - a.pos);
  const ranks = [];
  sorted.forEach((team, i) => {
    const before = sorted[i - 1];
    ranks.push(before && order(before) === order(team) && before.pos === team.pos ? ranks[i - 1] : i + 1);
  });
  return sorted.map((team, i) => ({ team, rank: ranks[i] }));
}

// The entry with the highest score (the first one on a tie), if it reaches min.
const best = (entries, min) => entries.reduce((top, entry) => (entry.score >= min && entry.score > (top?.score ?? -1) ? entry : top), null);

// themes: those that count for the expert's title. Alone, a team has no title to win.
export function titles(teams, themes) {
  if (teams.length < 2) return [];
  const played = teams.filter((team) => team.stats);
  const boldest = best(played.filter(({ stats }) => stats.rated >= MIN_RATED).map((team) => ({ id: 'bold', team, score: team.stats.sum / team.stats.rated })), 0);
  const expert = best(played.flatMap((team) => themes.map((theme) => ({ id: 'expert', team, theme, score: team.stats.themes[theme] ?? 0 }))), MIN_EXPERT);
  const flop = best(played.filter(({ stats }) => stats.flop).map((team) => ({ id: 'flop', team, index: team.stats.flop.index, score: team.stats.flop.note })), MIN_FLOP);
  return [boldest, expert, flop].filter(Boolean);
}
