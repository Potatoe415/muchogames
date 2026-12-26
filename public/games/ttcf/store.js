// The match in progress under one key, so leaving by any route and coming
// back resumes it (docs/PLATFORM_RULES.md section 5). Everything read back is
// validated against the loaded cards and the board: a bad save is dropped.
import { CURSED_WINS, CURSES } from './bonus.js';

const SAVE_KEY = 'muchogames_ttcf_save';
const MODE_KEY = 'muchogames_ttcf_mode';
const SOUND_KEY = 'muchogames_ttcf_sound';
const SUBTITLES_KEY = 'muchogames_ttcf_subtitles';
const TEAMS_KEY = 'muchogames_ttcf_teams';
const VERSION = 1;
const MODES = ['board', 'wheel'];
const STEPS = ['bonus', 'eval', 'question', 'answer'];
const MAX_TEAMS = 8;
const RULE_THEMES = ['Superbe', 'Malus'];

const isInt = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

// What Superbe and Malus cards left on a team: the card it owes, its curses, eliminated.
function validPenalties({ owed, curses, wins, out }) {
  return (owed == null || RULE_THEMES.includes(owed)) && (curses == null || (Array.isArray(curses) && curses.every((curse) => CURSES.includes(curse)))) && (wins == null || isInt(wins, 0, CURSED_WINS)) && (out == null || typeof out === 'boolean');
}

// The team's record for the win screen (stats.js).
function validStats(stats) {
  if (stats == null) return true;
  const counts = [stats.asked, stats.right, stats.rated, stats.sum, ...Object.values(stats.themes ?? {})];
  return Boolean(stats.themes) && counts.every((n) => isInt(n, 0, Infinity)) && (stats.flop == null || (isInt(stats.flop.note, 1, 10) && isInt(stats.flop.index, 0, Infinity)));
}

function validTeam(team, i, last) {
  return team?.id === i && typeof team.name === 'string' && team.name.length <= 40 && isInt(team.pos, 0, last) && (team.level == null || typeof team.level === 'string') && validPenalties(team) && validStats(team.stats);
}

// How far a card played under a Superbe rule got (bonus.js).
function validRun(run) {
  return run == null || (Array.isArray(run.used) && run.used.length <= 10 && run.used.every((level) => isInt(level, 1, 10)) && isInt(run.won, -6, 100) && (run.lost == null || isInt(run.lost, 0, 40)) && (run.malus == null || typeof run.malus === 'boolean') && ['quick', 'swapped', 'missed'].every((key) => typeof run[key] === 'boolean'));
}

// cards null: the deck is not loaded yet, the card index is not checked.
function validCard(card, cards, last) {
  if (card === null) return true;
  return (
    isInt(card?.index, 0, cards ? cards.length - 1 : Infinity) &&
    typeof card.theme === 'string' &&
    STEPS.includes(card.step) &&
    (card.note === null || isInt(card.note, 1, 10)) &&
    typeof card.opening === 'boolean' &&
    isInt(card.timeLeft, 0, 30) &&
    (card.reading == null || isInt(card.reading, 0, 30)) &&
    isInt(card.move, -last, last) &&
    // A typed answer and its verdict.
    (card.typed == null || (typeof card.typed === 'string' && card.typed.length <= 120)) &&
    (card.right == null || typeof card.right === 'boolean') &&
    (card.special == null || typeof card.special === 'boolean') &&
    validRun(card.run) &&
    // A card played under a Superbe or Malus card's rule: that card's index.
    (card.bonus == null || (isInt(card.bonus, 0, cards ? cards.length - 1 : Infinity) && (!cards || RULE_THEMES.includes(cards[card.bonus].theme))))
  );
}

// The match as a turn finds it: what « replay the previous team » goes back to.
export const snapshot = ({ teams, cur }) => structuredClone({ teams, cur });

// One turn back, once: nothing is left to undo until another turn ends. The cards
// drawn stay in `seen`, so the team that plays again gets a new one.
export const previousTurn = (match) => ({ ...match, ...match.undo, card: null, turn: null, undo: null });

function validSnapshot(turn, count, last) {
  return turn == null || (Array.isArray(turn.teams) && turn.teams.length === count && turn.teams.every((team, i) => validTeam(team, i, last)) && isInt(turn.cur, 0, count - 1) && !turn.teams[turn.cur].out);
}

function isValidMatch(match, cards, last) {
  const teams = match?.teams;
  return (
    Array.isArray(teams) &&
    teams.length >= 1 &&
    teams.length <= MAX_TEAMS &&
    MODES.includes(match.mode) &&
    (match.hideFr == null || typeof match.hideFr === 'boolean') &&
    (match.typing == null || typeof match.typing === 'boolean') &&
    (match.packs == null || (Array.isArray(match.packs) && match.packs.every((id) => typeof id === 'string'))) &&
    // The cards already drawn in this match.
    (match.seen == null || (Array.isArray(match.seen) && match.seen.every((index) => isInt(index, 0, Infinity)))) &&
    teams.every((team, i) => validTeam(team, i, last)) &&
    isInt(match.cur, 0, teams.length - 1) &&
    !teams[match.cur].out &&
    [match.turn, match.undo].every((turn) => validSnapshot(turn, teams.length, last)) &&
    validCard(match.card, cards, last)
  );
}

export function loadMatch(cards, last) {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!data) return null;
    // A save from before the wheel mode is a board match.
    const match = data.match && { mode: 'board', ...data.match };
    if (data.v === VERSION && isValidMatch(match, cards, last)) return match;
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Unreadable save or storage unavailable: no match to resume.
  }
  return null;
}

// Before the deck is loaded: whether a save is there to resume, so the
// dashboard shows its final layout at once (loadMatch checks it in full).
export function hasMatch(last) {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY));
    return data?.v === VERSION && isValidMatch({ mode: 'board', ...data.match }, null, last);
  } catch {
    return false;
  }
}

export function storeMatch(match) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ v: VERSION, match }));
  } catch {
    // Storage full or unavailable: the match only lasts for this visit.
  }
}

export function readMode() {
  try {
    const mode = localStorage.getItem(MODE_KEY);
    return MODES.includes(mode) ? mode : 'board';
  } catch {
    return 'board';
  }
}

export function storeMode(mode) {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Storage unavailable: the choice lasts for this visit.
  }
}

export function readMuted() {
  try {
    return localStorage.getItem(SOUND_KEY) === 'off';
  } catch {
    return false;
  }
}

export function storeMuted(muted) {
  try {
    localStorage.setItem(SOUND_KEY, muted ? 'off' : 'on');
  } catch {
    // Storage unavailable: the choice lasts for this visit.
  }
}

// The dashboard's teams: how many, their names and levels ('' / null: not set).
export function readTeams() {
  try {
    const { count, names, levels } = JSON.parse(localStorage.getItem(TEAMS_KEY));
    if (!isInt(count, 1, MAX_TEAMS) || !Array.isArray(names) || !Array.isArray(levels)) return null;
    const texts = (list) => list.slice(0, MAX_TEAMS).map((text) => (typeof text === 'string' ? text.slice(0, 40) : undefined));
    return { count, names: texts(names), levels: texts(levels) };
  } catch {
    // Nothing saved, unreadable, or storage unavailable.
    return null;
  }
}

export function storeTeams({ count, names, levels }) {
  try {
    localStorage.setItem(TEAMS_KEY, JSON.stringify({ count, names, levels }));
  } catch {
    // Storage unavailable: the teams last for this visit.
  }
}

// A language, or '' for none.
export function readSubtitles() {
  try {
    return localStorage.getItem(SUBTITLES_KEY) ?? '';
  } catch {
    return '';
  }
}

export function storeSubtitles(lang) {
  try {
    localStorage.setItem(SUBTITLES_KEY, lang);
  } catch {
    // Storage unavailable: the choice lasts for this visit.
  }
}

export function clearMatch() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Storage unavailable: nothing was saved.
  }
}
