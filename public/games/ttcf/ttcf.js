// Game logic for TTCF: Game Dashboard (teams, resume), board, card dialog,
// win screen. The whole match lives in page.match and is saved after every
// step (store.js), so leaving by any route brings it back from the dashboard.
import './compat.js';
import { isRightAnswer } from './answer.js';
import { play, setMuted, unlock } from './audio.js';
import { LAST, THEMES, TOKEN_ART, medallionArt, picture, renderBoard, spaceTheme, themeClass, walkToken } from './board.js';
import { CURSED_BACK, CURSED_WINS, QUICK_SECONDS, RULES, SETBACK, newRun, openLevels, roundsOf, settle } from './bonus.js';
import { cardChoices, recallQuestion } from './choices.js';
import { COPY, LANGS, THEME_LABELS, translate } from './i18n.js';
import { bindKeyboard } from './keyboard.js';
import { ranking, record, titles } from './stats.js';
import { clearMatch, hasMatch, loadMatch, previousTurn, readMode, readMuted, readSubtitles, readTeams, snapshot, storeMatch, storeMode, storeMuted, storeSubtitles, storeTeams } from './store.js';
import { createWheel } from './wheel.js';

const GAME_ID = 'ttcf';
const LANG_KEY = 'bergamots-lang';
const MAX_TEAMS = 8;
const TIMER_SECONDS = 30;
// The timer waits while the question is read aloud: about 15 characters a second.
const READ_SPEED = 15;
const READ_SECONDS = { min: 3, max: 20 };
// The last seconds of the timer are heard.
const TICK_SECONDS = 5;
// Typed answers: a miss shows the right answer this long, then the turn passes.
const PASS_SECONDS = 6;
// The card stays open this long for the sound of its verdict (audio.js).
const VERDICT_MS = { right: 900, wrong: 450 };
// Extension packs: deck file ids, the globe on the card header, the label key.
const PACKS = [
  { id: 'latino', icon: '🌎', label: 'packLatino' },
  { id: 'afrique', icon: '🌍', label: 'packAfrique' },
  { id: 'asie', icon: '🌏', label: 'packAsie' }
];

// A team's level, picked beside its name. A children's level is a deck of its
// own: those teams draw from it alone, and the other teams never do. Children do
// not rate themselves from 1 to 10: they pick easy, medium or hard (`bets`: the
// question's level, also the spaces it wins); a card without levels wins `points`.
const LEVELS = [
  { id: 'adulte', icon: '🎓', label: 'levelAdult' },
  { id: 'enfants6', icon: '🎒', label: 'levelKids6', bets: { 1: 'betEasy', 3: 'betMedium', 9: 'betHard' }, points: 5 },
  { id: 'enfants3', icon: '🧸', label: 'levelKids3', points: 5 }
];
const KID_LEVELS = LEVELS.slice(1);
// The malus cards: a deck of their own, after all the others (saved card indexes never move).
const MALUS_PACK = { id: 'malus' };
// Picture cards (a question's `set`, and `pic`: the numbers that are right): the
// badges of assets/<set>/<number>.webp, named as printed on them
// (by language when no name is printed).
const PICTURE_SETS = {
  patrol: ['Chase', 'Marcus', 'Stella', 'Ruben', 'Rocky', 'Zuma', 'Everest', 'Tracker', 'Ryder', 'Maire Goodway', 'Liberty', 'Robo-Chien'],
  vehicles: ['Pompiers', 'Police', 'Ambulance', 'Pelleteuse', 'Camion-benne', 'Bétonnière', 'Bulldozer', 'Grue', 'Rouleau compresseur', 'Camion poubelle', 'Hélicoptère', 'Dépanneuse'],
  potter: {
    fr: ['Choixpeau', 'Vif d’or', 'Hagrid', 'Dobby', 'Voie 9 ¾', 'Dumbledore', 'Hedwige', 'Voiture volante', 'Mandragore', 'Touffu', 'Chocogrenouille', 'Rogue'],
    en: ['Sorting Hat', 'Golden Snitch', 'Hagrid', 'Dobby', 'Platform 9 ¾', 'Dumbledore', 'Hedwig', 'Flying car', 'Mandrake', 'Fluffy', 'Chocolate Frog', 'Snape'],
    es: ['Sombrero Seleccionador', 'Snitch dorada', 'Hagrid', 'Dobby', 'Andén 9 ¾', 'Dumbledore', 'Hedwig', 'Coche volador', 'Mandrágora', 'Fluffy', 'Rana de chocolate', 'Snape']
  }
};
const pictureArt = (set, number) => `./assets/${set}/${number}.webp`;

const SPECIAL_THEMES = ['Challenge', 'Débuter', 'Gagner', 'Superbe', 'Malus'];
// The cards that are a rule to play another card under.
const RULE_THEMES = ['Superbe', 'Malus'];

const $ = (id) => document.querySelector(`[data-id="${id}"]`);

const page = {
  lang: readLang(),
  // cards = the whole deck (base, then each pack that loaded), so indexes never
  // move; `packs` = the ids ticked on the dashboard (a match keeps its own).
  cards: [],
  packs: [],
  // Subtitles: the language chosen in Options ('' for none) and its deck.
  subLang: readSubtitles(),
  subCards: [],
  // Hide the base cards flagged `frOnly` (very French-specific). Like the packs, unticked at every visit.
  hideFr: false,
  // Dashboard option: the answers are typed and checked (a match keeps its own).
  typing: false,
  // The card whose Superbe or Malus rule is unfolded.
  ruleOpen: null,
  names: [],
  levels: [],
  count: 2,
  match: null,
  // { teams, winner } of the match just won, for the win screen.
  results: null,
  timer: null,
  // { id, pos, to, stop() }: the token on its way; page.match already holds
  // the arrival (saved), this is display only.
  walk: null,
  starting: false,
  // 'board' or 'wheel', chosen on the dashboard; a match keeps its own.
  mode: readMode(),
  wheel: null,
  spinning: false,
  turning: false,
  // Answer shown, card turned back to its question side (display only: not
  // saved, the timer goes on).
  peek: false,
  // The card side last drawn: a new side starts scrolled to its top.
  face: null
};

const t = (key, vars) => translate(page.lang, key, vars);

function readLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    return LANGS.includes(saved) ? saved : 'fr';
  } catch {
    return 'fr';
  }
}

async function setLanguage(lang) {
  page.lang = lang;
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Storage unavailable: the choice lasts for this visit.
  }
  applyLanguage();
  await loadCards(lang);
  if (page.lang !== lang) return;
  if (!$('ttcf-board-screen').hidden && page.match) renderMatch();
  else renderDashboard();
  if (page.results) renderResults();
}

function applyLanguage() {
  const copy = COPY[page.lang];
  document.documentElement.lang = page.lang;
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = copy[node.dataset.i18n];
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((node) => {
    node.setAttribute('aria-label', copy[node.dataset.i18nAria]);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    node.placeholder = copy[node.dataset.i18nPlaceholder];
  });
  document.querySelectorAll('[data-i18n-html]').forEach((node) => {
    node.innerHTML = copy[node.dataset.i18nHtml];
  });
  $('ttcf-lang-flag').src = `./assets/flags/${page.lang}.svg`;
  // In the header menu and under the card: only the flags of the other languages.
  document.querySelectorAll('[data-lang]').forEach((button) => {
    button.hidden = button.dataset.lang === page.lang;
  });
  renderSubtitleChoice();
  renderTeamInputs();
  if (page.match) renderMatch();
}

// --- Subtitles ---

// None in the game's own language: a card switched to it keeps the choice for later.
const subtitlesOn = () => (page.subLang === page.lang ? '' : page.subLang);

function renderSubtitleChoice() {
  document.querySelectorAll('[data-subtitles]').forEach((chip) => {
    const on = chip.dataset.subtitles === subtitlesOn();
    chip.hidden = chip.dataset.subtitles === page.lang;
    chip.classList.toggle('active', on);
    chip.setAttribute('aria-pressed', String(on));
  });
}

async function setSubtitles(lang) {
  page.subLang = lang;
  storeSubtitles(lang);
  renderSubtitleChoice();
  await loadSubtitles();
  if (page.match) renderCard();
}

async function loadSubtitles() {
  const lang = page.subLang;
  page.subCards = [];
  if (!LANGS.includes(lang)) return;
  try {
    const cards = await fetchCards(lang);
    if (page.subLang === lang) page.subCards = cards;
  } catch (error) {
    console.warn('[ttcf] subtitles not loaded', error);
  }
}

// The same card in the subtitles' language, if they are on. A deck with a pack
// missing has other indexes: no subtitle rather than another card's.
const subCard = (index) => (subtitlesOn() && page.subCards.length === page.cards.length ? page.subCards[index] : undefined);

function addSubtitle(el, text) {
  // A name or a number, the same in both languages, is not repeated.
  if (!text || text === el.textContent) return;
  const sub = document.createElement('span');
  sub.className = 'card-sub';
  sub.lang = page.subLang;
  sub.textContent = text;
  el.append(sub);
}

function setText(el, text, subtitle) {
  el.textContent = text;
  addSubtitle(el, subtitle);
}

// --- Game Dashboard -------------------------------------------------------

// The teams of the last visit come back on the dashboard.
function restoreTeams() {
  const saved = readTeams();
  if (!saved) return;
  page.count = saved.count;
  page.names = saved.names;
  page.levels = saved.levels.map((id) => (LEVELS.some((level) => level.id === id) ? id : undefined));
}

function renderTeamInputs() {
  const list = $('ttcf-teams-list');
  list.replaceChildren(
    ...Array.from({ length: page.count }, (_, i) => {
      const row = document.createElement('div');
      row.className = 'team-input-row';
      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 40;
      input.dataset.id = `ttcf-team-name-${i + 1}`;
      input.placeholder = t('teamN', { n: i + 1 });
      input.setAttribute('aria-label', t('teamName', { n: i + 1 }));
      input.value = page.names[i] ?? '';
      input.addEventListener('input', () => {
        page.names[i] = input.value;
        storeTeams(page);
      });
      input.addEventListener('keydown', leaveInputWithArrows);
      row.append(picture(TOKEN_ART[i], 'team-avatar'), input, levelSelect(i));
      return row;
    })
  );
  // Past 4 teams the list goes to two columns (1-4, then 5-8).
  list.classList.toggle('is-two-columns', page.count > 4);
  $('ttcf-add-team-btn').hidden = page.count >= MAX_TEAMS;
  $('ttcf-remove-team-btn').hidden = page.count <= 1;
}

function levelSelect(i) {
  const select = document.createElement('select');
  select.className = 'team-level';
  select.dataset.id = `ttcf-team-level-${i + 1}`;
  select.setAttribute('aria-label', t('teamLevel', { n: i + 1 }));
  select.append(...LEVELS.map(({ id, icon, label }) => new Option(`${icon} ${t(label)}`, id)));
  select.value = page.levels[i] ?? LEVELS[0].id;
  select.addEventListener('change', () => {
    page.levels[i] = select.value;
    storeTeams(page);
  });
  return select;
}

// A text field keeps the arrows for itself (tv-remote.js too): Up / Down
// still move to the previous / next control of the dashboard or the card.
function leaveInputWithArrows(event) {
  const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
  if (!step) return;
  const controls = [...event.target.closest('[data-tv-screen]').querySelectorAll('button, input, select')].filter(
    (el) => !el.disabled && !el.closest('[hidden]')
  );
  const next = controls[controls.indexOf(event.target) + step];
  if (!next) return;
  event.preventDefault();
  next.focus();
}

function renderModes() {
  document.querySelectorAll('[data-mode]').forEach((chip) => {
    const on = chip.dataset.mode === page.mode;
    chip.classList.toggle('active', on);
    chip.setAttribute('aria-pressed', String(on));
  });
}

function packsOn() {
  return page.packs.filter((id) => page.cards.some((card) => card.pack === id));
}

function renderHideFr() {
  const row = $('ttcf-hide-fr-row');
  row.hidden = !page.cards.some((card) => card.frOnly);
  $('ttcf-hide-fr-check').checked = page.hideFr;
  return !row.hidden;
}

function renderPacks() {
  const hasHideFr = renderHideFr();
  const list = $('ttcf-pack-list');
  const present = PACKS.filter((pack) => page.cards.some((card) => card.pack === pack.id));
  list.hidden = !present.length;
  $('ttcf-extensions').hidden = !present.length && !hasHideFr;
  list.replaceChildren(
    ...present.map((pack) => {
      const row = document.createElement('label');
      row.className = 'pack-row';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.dataset.id = `ttcf-pack-${pack.id}`;
      box.checked = page.packs.includes(pack.id);
      box.addEventListener('change', () => setPack(pack.id, box.checked));
      const text = document.createElement('span');
      text.textContent = t(pack.label);
      row.append(box, text);
      return row;
    })
  );
}

function setPack(id, on) {
  page.packs = on ? [...new Set([...page.packs, id])] : page.packs.filter((p) => p !== id);
}

function setMode(mode) {
  page.mode = mode;
  storeMode(mode);
  renderModes();
}

function renderDashboard() {
  renderModes();
  renderPacks();
  $('ttcf-typing-check').checked = page.typing;
  const ready = page.cards.length > 0;
  $('ttcf-start-btn').disabled = !ready;
  $('ttcf-load-status').hidden = ready;
  // Resume shows (disabled) while the deck loads, so the acorn row, which
  // makes room for it, never flashes in and out (see index.html).
  const resume = $('ttcf-resume-button');
  resume.hidden = !(ready ? loadMatch(page.cards, LAST) : hasMatch(LAST));
  resume.disabled = !ready;
  $('ttcf-setup-hero').hidden = false;
}

function showScreen(name) {
  stopTimer();
  stopWalk(false);
  $('ttcf-turn-call').hidden = true;
  if (name !== 'win') page.results = null;
  $('ttcf-setup-screen').hidden = name !== 'dashboard';
  $('ttcf-board-screen').hidden = name !== 'board';
  $('ttcf-win-screen').hidden = name !== 'win';
  $('game-back-button').hidden = name === 'board';
  $('ttcf-quit-button').hidden = name !== 'board';
  if (name !== 'board') $('ttcf-card-modal').hidden = true;
  $('ttcf-options-match').hidden = name === 'board';
  $('ttcf-options-turn').hidden = name !== 'board';
  if (name !== 'board') renderDashboard();
}

// --- Match ----------------------------------------------------------------

function teamNames() {
  return Array.from({ length: page.count }, (_, i) =>
    (page.names[i] ?? '').trim().slice(0, 40) || t('teamN', { n: i + 1 })
  );
}

async function startMatch(names) {
  if (page.starting || !page.cards.length) return;
  window.MuchogamesTv?.play();
  page.starting = true;
  const started = await window.MuchogamesMatch.start(GAME_ID);
  page.starting = false;
  if (!started) return;
  // Every team starts on D; the Débuter card says which team plays first.
  page.match = { mode: page.mode, packs: packsOn(), hideFr: page.hideFr, typing: page.typing, teams: names.map((name, id) => ({ id, name, level: page.levels[id] ?? LEVELS[0].id, pos: 0 })), cur: 0, card: null };
  showScreen('board');
  // The new match's board, not the last one's tokens, under the Débuter card.
  renderMatch();
  // Alone, there is no first team to pick.
  if (names.length > 1) drawCard('Débuter', true);
  else save();
}

function resumeMatch() {
  const saved = loadMatch(page.cards, LAST);
  if (!saved) return renderDashboard();
  window.MuchogamesTv?.play();
  window.MuchogamesMatch.resume(GAME_ID);
  page.match = saved;
  page.mode = saved.mode;
  page.peek = false;
  $('ttcf-answer-input').value = '';
  showScreen('board');
  renderMatch();
  if (timed(saved.card)) startTimer();
}

function save() {
  if (page.match) storeMatch(page.match);
}

// Runs once game-session.js's "Leave match?" dialog is confirmed.
function quitMatch() {
  save();
  page.match = null;
  showScreen('dashboard');
}

// A card under a malus rule, its own face or the one played under it.
const isMalus = (card) => card.theme === 'Malus' || (card.bonus != null && page.cards[card.bonus].theme === 'Malus');

function renderTurnBanner() {
  const { teams, cur } = page.match;
  // While a token walks, the banner still shows the team that moves.
  const turn = page.walk?.id ?? cur;
  // This turn is a malus one: owed, or the open card is one.
  const { card } = page.match;
  const malus = !page.walk && !card?.opening && (teams[turn].owed === 'Malus' || Boolean(card && isMalus(card)));
  // On the board, and above the card that covers it.
  for (const id of ['ttcf-turn-indicator', 'ttcf-card-turn']) {
    const label = document.createElement('span');
    label.textContent = t('turnOf', { name: teams[turn].name });
    $(id).replaceChildren(picture(TOKEN_ART[turn], 'turn-avatar'), label);
    if (!malus) continue;
    const icon = picture('./assets/medallions/malus.webp', 'turn-avatar');
    icon.alt = THEME_LABELS[page.lang].Malus;
    icon.dataset.id = `${id}-malus`;
    $(id).append(icon);
  }
}

// The next team's turn, in large over the board for a moment (it takes no press;
// a card drawn meanwhile covers it). Alone, there is nobody to call.
function callTurn() {
  if (!page.match || page.match.teams.length === 1) return;
  const team = playingTeam();
  const call = $('ttcf-turn-call');
  const label = document.createElement('span');
  label.textContent = t('turnCall', { name: team.name });
  call.replaceChildren(picture(TOKEN_ART[team.id], 'turn-call-token'), label);
  // Hidden then measured: the animation starts over when a call is still on.
  call.hidden = true;
  void call.offsetWidth;
  call.hidden = false;
}

function renderMatch() {
  $('ttcf-undo-btn').disabled = !page.match.undo;
  renderTurnBanner();
  const wheel = page.match.mode === 'wheel';
  $('ttcf-board-screen').classList.toggle('is-wheel', wheel);
  $('ttcf-board-area').hidden = wheel;
  $('ttcf-wheel-area').hidden = !wheel;
  if (wheel) {
    page.wheel ??= createWheel($('ttcf-wheel'), themeClass, {
      canSpin: () => Boolean(page.match && !cardOwed() && !page.match.card && !page.walk && !page.spinning),
      onFling: (landing) => playSpin(landing),
      onPick: (theme) => drawCard(turnTheme(theme))
    });
  }
  renderPlaces();
  renderTeamMoves();
  renderCard();
}

// Where every team is: the board's tokens, or the scores beside the wheel.
function renderPlaces() {
  if (page.match.mode === 'wheel') renderScores();
  else renderBoard({ match: page.match, walk: page.walk, t, labels: THEME_LABELS[page.lang] });
}

// Options: each team's place, with − and + to correct it by hand.
function renderTeamMoves() {
  const list = $('ttcf-team-moves-list');
  // A walk may end while the panel is open: the button in use keeps the focus.
  const focused = list.contains(document.activeElement) && document.activeElement.dataset.id;
  list.replaceChildren(
    ...page.match.teams
      .filter((team) => !team.out)
      .map((team) => {
        const row = document.createElement('li');
        row.className = 'team-moves-row';
        const name = document.createElement('span');
        name.className = 'team-moves-name';
        name.textContent = team.name;
        const pos = document.createElement('output');
        pos.className = 'team-moves-pos';
        pos.dataset.id = `ttcf-team-pos-${team.id + 1}`;
        pos.textContent = `${team.pos}/${LAST}`;
        const button = (sign, step, label, id) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn secondary';
          btn.dataset.id = `ttcf-team-${id}-${team.id + 1}`;
          btn.textContent = sign;
          btn.setAttribute('aria-label', t(label, { name: team.name }));
          btn.addEventListener('click', () => moveTeam(team.id, step));
          return btn;
        };
        row.append(picture(TOKEN_ART[team.id], 'starter-token'), name, button('−', -1, 'moveTeamBack', 'back'), pos, button('+', 1, 'moveTeamOn', 'on'));
        return row;
      })
  );
  if (focused) $(focused)?.focus();
}

// By hand, outside any turn: the turn goes on, its card too.
function moveTeam(id, step) {
  stopWalk(true);
  const { teams, turn } = page.match;
  const pos = Math.min(LAST, Math.max(0, teams[id].pos + step));
  // Also in the start of the turn being played, or replaying it later would lose the correction.
  if (turn) turn.teams[id].pos = Math.min(LAST, Math.max(0, turn.teams[id].pos + pos - teams[id].pos));
  teams[id].pos = pos;
  save();
  renderPlaces();
  $(`ttcf-team-pos-${id + 1}`).textContent = `${pos}/${LAST}`;
}

// Wheel mode: each team's acorn and how far it got (the same 42 steps).
function renderScores() {
  const { teams, cur } = page.match;
  $('ttcf-wheel-scores').replaceChildren(
    ...teams.map((team) => {
      const row = document.createElement('li');
      row.className = team.id === cur ? 'wheel-score is-current' : 'wheel-score';
      row.classList.toggle('is-out', Boolean(team.out));
      row.dataset.id = `ttcf-wheel-score-${team.id + 1}`;
      const name = document.createElement('span');
      name.className = 'wheel-score-name';
      name.textContent = team.name;
      const bar = document.createElement('span');
      bar.className = 'wheel-score-bar';
      bar.style.setProperty('--progress', String(team.pos / LAST));
      const pos = document.createElement('span');
      pos.className = 'wheel-score-pos';
      pos.textContent = `${team.pos}/${LAST}`;
      row.append(picture(TOKEN_ART[team.id], 'wheel-score-token'), name, bar, pos);
      return row;
    })
  );
}

// Spins, then draws a card of the theme it lands on (the Gagner card once
// the team reached the end). Not saved until it lands: a reload mid-spin
// just shows the wheel again.
function spinWheel() {
  if (!page.match || cardOwed() || page.match.card || page.walk || page.spinning || page.wheel.isBusy()) return;
  playSpin(page.wheel.spin(reducedMotion()));
}

// landing: the wheel's promise (button or swipe), resolving with a theme.
async function playSpin(landing) {
  const match = page.match;
  page.spinning = true;
  $('ttcf-spin-btn').disabled = true;
  const theme = await landing;
  page.spinning = false;
  $('ttcf-spin-btn').disabled = false;
  if (page.match !== match || match.card) return;
  drawCard(turnTheme(theme));
}

const playingTeam = () => page.match.teams[page.match.cur];
const cursed = (curse) => Boolean(playingTeam().curses?.includes(curse));

// After a miss under some rules, or another team's « Don de soi »: this turn
// starts with a Superbe or Malus card, even on the last space.
const cardOwed = () => playingTeam().owed;

// What the team draws on a space (or wheel slice) of this theme. On Superbe, the
// card falls on either side: bonus or malus (adults only: children have no malus).
function turnTheme(theme) {
  if (cardOwed()) return cardOwed();
  if (playingTeam().pos >= LAST) return 'Gagner';
  if (theme === 'Superbe' && !kidDeck(false) && page.cards.some((card) => card.pack === MALUS_PACK.id) && Math.random() < 0.5) return 'Malus';
  return THEMES.includes(theme) && cursed('mature') ? 'Mature' : theme;
}

// The children's deck this card comes from, if any. The Débuter card is read by
// everyone: one children's team is enough to take it from their deck.
function kidDeck(opening) {
  const { teams, cur } = page.match;
  const playing = opening ? teams : [teams[cur]];
  return KID_LEVELS.findLast(({ id }) => playing.some((team) => team.level === id) && page.cards.some((card) => card.pack === id))?.id;
}

// Spaces won by a right answer: the rating, or the fixed count of a children's card without levels.
function pointsOf(card) {
  return cardQuestion(card)?.always ?? card.note ?? KID_LEVELS.find(({ id }) => id === page.cards[card.index].pack)?.points ?? 1;
}

// bonus: the Superbe or Malus card whose rule this card is played under.
function drawCard(theme = turnTheme(spaceTheme(playingTeam().pos)), opening = false, bonus = null) {
  // The turn's first card: later ones (skipped, under a rule) keep that start.
  if (!opening) page.match.turn ??= snapshot(page.match);
  // Base cards, plus the packs of this match (a match keeps the packs it started with).
  // A children's team draws from its own deck only.
  const kids = kidDeck(opening);
  const packs = kids ? [kids] : ['base', MALUS_PACK.id, ...(page.match.packs || [])];
  const active = page.cards.map((card, index) => ({ card, index })).filter(({ card }) => packs.includes(card.pack) && !(page.match.hideFr && card.frOnly) && !(RULES[card.questions[0].rule]?.versus && page.match.teams.length === 1));
  const same = active.filter(({ card }) => card.theme.toLowerCase() === theme.toLowerCase());
  // No card twice in a match (`seen`, skipped ones too), until a theme runs out: its pile is then reshuffled.
  const seen = new Set(page.match.seen);
  let pool = same.filter(({ index }) => !seen.has(index));
  if (!pool.length) {
    same.forEach(({ index }) => seen.delete(index));
    pool = same.length > 1 ? same.filter(({ index }) => index !== page.match.card?.index) : same;
  }
  const index = pool.length
    ? pool[Math.floor(Math.random() * pool.length)].index
    : active[Math.floor(Math.random() * active.length)].index;
  page.match.seen = [...seen.add(index)];
  const isRule = RULE_THEMES.includes(page.cards[index].theme);
  const direct = opening || (SPECIAL_THEMES.includes(theme) && !isRule) || !page.cards[index].questions[0].level;
  // Some rules set the questions: no rating.
  const { order, together } = ruleOf({ bonus });
  const step = isRule ? 'bonus' : direct || order || together ? 'question' : 'eval';
  page.match.card = { index, theme, step, note: order?.[0] ?? null, opening, timeLeft: timeFor({ bonus }), reading: 0, move: 0, bonus, run: null, typed: null, right: null, special: false };
  page.peek = false;
  $('ttcf-answer-input').value = '';
  $('ttcf-turn-call').hidden = true;
  save();
  renderTurnBanner();
  renderCard();
  // The Débuter card has no 30 s timer.
  if (step === 'question' && !opening) startQuestion();
}

// A rule card names its theme (`imposed`, set in every language's deck), a few
// (`themes`), or leaves it free: the themes the team may play. Under the `mature`
// curse the choice is Mature; a set theme stays.
function bonusThemes(index) {
  const { imposed, themes } = page.cards[index].questions[0];
  if (imposed) return [imposed];
  return cursed('mature') ? ['Mature'] : (themes ?? THEMES);
}

// The Superbe or Malus card's rule, then a card of the chosen theme under it,
// or the penalties to pick from (« Tu préfères »).
function renderBonus(card) {
  const themes = bonusThemes(card.index);
  const labels = THEME_LABELS[page.lang];
  const { q, a, options } = page.cards[card.index].questions[0];
  const sub = subCard(card.index)?.questions[0];
  $('ttcf-bonus-theme').textContent = options ? q : themes.length === 1 ? t('bonusImposed', { theme: labels[themes[0]] }) : t('bonusFree');
  if (options) addSubtitle($('ttcf-bonus-theme'), sub?.q);
  setText($('ttcf-bonus-text'), a || '', sub?.a);
  $('ttcf-bonus-choices').classList.toggle('is-penalties', Boolean(options));
  if (options) return $('ttcf-bonus-choices').replaceChildren(...options.map((text, i) => penaltyButton(text, i, sub?.options?.[i])));
  $('ttcf-bonus-choices').replaceChildren(
    ...themes.map((theme, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn bonus-choice ${themeClass(theme)}`;
      btn.dataset.id = `ttcf-bonus-play-${themeClass(theme)}`;
      if (i === 0) btn.dataset.tvFocus = '';
      btn.textContent = themes.length === 1 ? t('bonusPlay', { theme: labels[theme] }) : labels[theme];
      btn.addEventListener('click', () => playBonus(theme));
      return btn;
    })
  );
}

function penaltyButton(text, i, subtitle) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn secondary';
  btn.dataset.id = `ttcf-penalty-${i + 1}`;
  if (i === 0) btn.dataset.tvFocus = '';
  setText(btn, text, subtitle);
  btn.addEventListener('click', () => pickPenalty(i));
  return btn;
}

// The curse lasts until the end of the match; then the turn ends, or a last card is played.
function pickPenalty(i) {
  const card = page.match?.card;
  if (!card || card.step !== 'bonus') return;
  const rule = RULES[page.cards[card.index].questions[0].rule];
  const { curse, move } = rule.options[i];
  const team = playingTeam();
  if (curse) team.curses = [...new Set([...(team.curses ?? []), curse])];
  // Paid at once: skipping or closing the card that follows does not take it back.
  if (move) team.pos = Math.max(0, team.pos + move);
  if (!rule.then) return endTurn(rule.move);
  drawCard(rule.then, false, card.index);
  renderMatch();
}

function playBonus(theme) {
  const card = page.match?.card;
  if (!card || card.step !== 'bonus' || !bonusThemes(card.index).includes(theme)) return;
  drawCard(theme, false, card.index);
}

// The Superbe or Malus rule a card is played under ({} for none), and how far it got.
const ruleOf = ({ bonus }) => (bonus == null ? {} : RULES[page.cards[bonus].questions[0].rule] ?? {});
const runOf = (card) => card.run ?? newRun();
const timeFor = (card) => ruleOf(card).seconds ?? TIMER_SECONDS;

// What an answer brings. A question's own text may add to it (fields of the decks):
// `wins`, `always` (spaces won whatever the answer), `missMalus`, `count` (the team
// sets its move), `special` (an answer `a` worth `move` spaces, or a `malus`).
function outcome(card, right, isSpecial = card.special) {
  const q = cardQuestion(card);
  const special = isSpecial ? q?.special : null;
  const effect = { wins: q?.wins, always: q?.always, malus: special?.malus || (!right && q?.missMalus), lost: special && !right ? -special.move : 0 };
  return settle(ruleOf(card), runOf(card), { right, note: card.note, points: special && right ? special.move : pointsOf(card), curses: playingTeam().curses, effect });
}

function bonusStatus(card) {
  const rule = ruleOf(card);
  const run = runOf(card);
  if (roundsOf(rule) > 1) return t(rule.all ? 'bonusRoundAll' : 'bonusRound', { n: run.used.length + 1, total: roundsOf(rule), won: run.won - (run.lost ?? 0) });
  if (rule.retry && run.used.length) return t('bonusRetry');
  return run.missed ? t('bonusTryAgain') : '';
}

// On the card played under a rule: the rule shows on demand (ⓘ), closed again on
// the next card; how far it got and the team's own penalties stay in sight.
function renderBonusRule(card) {
  const curses = card.opening || card.step === 'bonus' ? [] : (playingTeam().curses ?? []);
  $('ttcf-curses').hidden = !curses.length;
  $('ttcf-curses').textContent = curses.map((curse) => t(`curse_${curse}`, { n: playingTeam().wins ?? 0, total: CURSED_WINS })).join(' · ');
  const rule = $('ttcf-bonus-rule');
  const info = $('ttcf-rule-info');
  const open = card.bonus != null && page.ruleOpen === card;
  info.hidden = card.bonus == null;
  info.setAttribute('aria-expanded', String(open));
  rule.hidden = !open;
  $('ttcf-bonus-status').textContent = card.bonus == null ? '' : bonusStatus(card);
  if (card.bonus == null) return;
  const bonus = page.cards[card.bonus];
  for (const el of [info, rule]) el.classList.toggle('is-malus', bonus.theme === 'Malus');
  const title = document.createElement('strong');
  title.textContent = t('bonusRule', { theme: THEME_LABELS[page.lang][bonus.theme], subject: bonus.subject });
  rule.replaceChildren(title, document.createTextNode(` ${bonus.questions[0].a || ''}`));
  addSubtitle(rule, subCard(card.bonus)?.questions[0].a);
}

function toggleRule() {
  const card = page.match?.card;
  if (!card) return;
  page.ruleOpen = page.ruleOpen === card ? null : card;
  renderBonusRule(card);
  fitCard();
}

function cardQuestion(card, { questions } = page.cards[card.index]) {
  const { together } = ruleOf(card);
  if (together) {
    const lines = (key) => together.map((level) => `${level}. ${questions[level - 1][key]}`).join('\n');
    return { q: lines('q'), a: lines('a') };
  }
  return card.note === null ? questions[0] : questions.find((q) => parseInt(q.level, 10) === card.note);
}

// The rating step: 1 to 10 (fewer under some Superbe rules), or a children's level's three difficulties.
function renderBets(bets, card) {
  const rule = ruleOf(card);
  const levels = openLevels(rule, runOf(card), playingTeam().curses);
  $('ttcf-eval-text').textContent = t(bets ? 'betPick' : rule.rounds || levels.length < 10 ? 'pickQuestion' : 'howMuch');
  const grid = $('ttcf-eval-grid');
  grid.classList.toggle('is-bets', Boolean(bets));
  [...grid.children].forEach((button, i) => {
    const note = i + 1;
    button.hidden = bets ? !bets[note] : !levels.includes(note);
    button.textContent = bets?.[note] ? t(bets[note], { n: note }) : note;
    button.toggleAttribute('data-tv-focus', note === (bets ? 1 : levels[0]));
  });
}

function renderCard() {
  const card = page.match.card;
  $('ttcf-card-modal').hidden = !card;
  const wheel = page.match.mode === 'wheel';
  // The mode picks the button; a card or a walk only turns it off, so the
  // row keeps its height and the tiles never resize.
  const off = Boolean(card || page.walk);
  const draw = $('ttcf-draw-card-btn');
  const spin = $('ttcf-spin-btn');
  // A Superbe or Malus card is owed: drawn at once, the wheel does not spin for it.
  const due = cardOwed();
  draw.textContent = due ? t(due === 'Malus' ? 'drawMalus' : 'drawOwed', { theme: THEME_LABELS[page.lang][due] }) : t('draw');
  draw.hidden = wheel && !due;
  spin.hidden = !wheel || due;
  draw.classList.toggle('is-off', off);
  spin.classList.toggle('is-off', off);
  draw.disabled = off;
  spin.disabled = off || Boolean(page.spinning);
  // During a walk the remote's focus waits on the board: with the button off it would land on Quit.
  $('ttcf-board-track').toggleAttribute('data-tv-focus', Boolean(page.walk));
  if (!card) {
    page.peek = false;
    page.face = null;
    return;
  }
  const data = page.cards[card.index];
  const theme = $('ttcf-card-theme');
  // An extension card is marked with a discreet globe, a children's one with its level's icon.
  const icon = [...PACKS, ...KID_LEVELS].find((pack) => pack.id === data.pack)?.icon;
  theme.textContent = (THEME_LABELS[page.lang][data.theme] || data.theme) + (icon ? ` ${icon}` : '');
  theme.className = `card-theme ${themeClass(data.theme)}`;
  $('ttcf-card-medallion').src = medallionArt(data.theme);
  $('ttcf-card-modal').dataset.theme = themeClass(data.theme);
  const subData = subCard(card.index);
  setText($('ttcf-card-subject'), data.subject || '', subData?.subject);
  const q = cardQuestion(card);
  const sub = subData && cardQuestion(card, subData);
  const bets = KID_LEVELS.find(({ id }) => id === data.pack)?.bets;
  renderBets(bets, card);
  $('ttcf-selected-note').textContent = card.note ? t(bets?.[card.note] ?? 'level', { n: card.note }) : THEME_LABELS[page.lang][card.theme] || card.theme;
  setText($('ttcf-card-question'), q ? q.q : t('noQuestion'), sub?.q);
  renderAnswerText(q, card.opening, sub);
  const photo = $('ttcf-card-picture');
  photo.hidden = !q?.pic;
  if (q?.pic) photo.src = pictureArt(q.set, q.pic[0]);
  // The Débuter card is an instruction, not a question: it shows with its
  // answer at once, and only the button to the board.
  const step = card.opening ? 'answer' : card.step;
  const flippable = step === 'answer' && !card.opening;
  // The side on show: the question again while the answer card is turned back.
  const face = flippable && page.peek ? 'question' : step;
  // A long question is scrolled down to reach its button: the other side
  // (the answer) must start at its top, or its first lines stay out of sight.
  const turned = face !== page.face;
  if (turned) $('ttcf-card-modal').querySelector('.modal-content').scrollTop = 0;
  page.face = face;
  $('ttcf-card-modal').classList.toggle('is-opening', card.opening);
  $('ttcf-bonus-step').hidden = face !== 'bonus';
  if (face === 'bonus') renderBonus(card);
  renderBonusRule(card);
  $('ttcf-eval-step').hidden = face !== 'eval';
  $('ttcf-question-step').hidden = face !== 'question' && !card.opening;
  $('ttcf-answer-step').hidden = face !== 'answer';
  const typing = canType(card);
  const choice = typing && q ? pictureChoices(q) ?? cardChoices(q.a, q.q) : null;
  $('ttcf-answer-form').hidden = !typing || Boolean(choice);
  renderChoices(choice);
  // Lettered choices are on the buttons, not twice on the card (the subtitle keeps them: the buttons have none).
  if (choice?.stem) setText($('ttcf-card-question'), choice.stem, sub?.q);
  // Several lines (lists, clue ladders): aligned left, the block still centred.
  // A list of names has room for more columns when the card is full (is-tight).
  for (const id of ['ttcf-card-question', 'ttcf-card-asked', 'ttcf-card-answer']) {
    const lines = $(id).textContent.split('\n');
    $(id).classList.toggle('is-lines', lines.length > 1);
    $(id).classList.toggle('is-names', lines.length > 8 && lines.every((line) => line.length <= 40));
  }
  $('ttcf-show-answer-btn').textContent = t(typing ? 'giveUp' : 'showAnswer');
  // Not on a touch screen: its keyboard would cover the question.
  if (typing && !choice && turned && window.matchMedia('(pointer: fine)').matches) $('ttcf-answer-input').focus({ preventScroll: true });
  $('ttcf-swap-btn').hidden = step !== 'question' || !canSwap(card);
  $('ttcf-card-flip').hidden = !flippable;
  $('ttcf-timer').hidden = !timed(card);
  paintTimer(card);
  if (face === 'answer') renderAnswerButtons(card);
  $('ttcf-card-close').hidden = !canCancel(card);
  $('ttcf-skip-btn').hidden = !canSkip(card);
  fitCard();
  // A new step: the focus moves to its main button (TV remote).
  // Not while the card turns: edge-on, its buttons have no width and the focus would land on Quit.
  setTimeout(() => page.turning || window.MuchogamesTv?.focusScreen(), 0);
}

// The answer side recalls the question, so the card needs no turning back; each
// line of a list comes with its answer.
function renderAnswerText(q, opening, sub) {
  const recall = (side) => (side && !opening ? recallQuestion(side.q, side.a) : { asked: '', pairs: null });
  const { asked, pairs } = recall(q);
  const subtitle = recall(sub);
  const subAnswer = subtitle.pairs?.map((pair) => `${pair.mark}. ${pair.question} → ${pair.answer}`).join('\n') ?? sub?.a;
  setText($('ttcf-card-asked'), asked, subtitle.asked);
  $('ttcf-card-asked').hidden = !asked;
  const answer = $('ttcf-card-answer');
  if (!pairs) {
    setText(answer, q ? q.a : t('noAnswer'), subAnswer);
    return;
  }
  answer.replaceChildren(
    ...pairs.flatMap((pair, i) => {
      const right = document.createElement('strong');
      right.textContent = pair.answer;
      return [`${i ? '\n' : ''}${pair.mark}. ${pair.question} → `, right];
    })
  );
  addSubtitle(answer, subAnswer);
}

// Desktop and TV (the only layout that reads --fit): the text shrinks until
// the whole card is in sight, then again in two columns. Past that, it scrolls.
function fitCard() {
  const el = $('ttcf-card-modal').querySelector('.modal-content');
  for (const [tight, min] of [[false, 55], [true, 20]]) {
    el.classList.toggle('is-tight', tight);
    for (let fit = 100; fit >= min; fit -= 5) {
      el.style.setProperty('--fit', fit / 100);
      if (el.scrollHeight <= el.clientHeight) return;
    }
  }
}

// Débuter card: the team that starts is picked under the instruction (the
// first team by default); it is saved, so Resume keeps the choice.
function renderStarterPicker(card) {
  const picker = $('ttcf-starter-picker');
  picker.hidden = !card.opening;
  if (!card.opening) return;
  picker.setAttribute('aria-label', t('starterPick'));
  picker.replaceChildren(
    ...page.match.teams.map((team) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'starter-btn';
      button.dataset.id = `ttcf-starter-${team.id}`;
      button.setAttribute('aria-pressed', String(team.id === page.match.cur));
      button.classList.toggle('active', team.id === page.match.cur);
      button.append(picture(TOKEN_ART[team.id], 'starter-token'));
      const name = document.createElement('span');
      name.textContent = team.name;
      button.append(name);
      button.addEventListener('click', () => {
        page.match.cur = team.id;
        save();
        renderTurnBanner();
        renderStarterPicker(card);
      });
      return button;
    })
  );
}

function renderAnswerButtons(card) {
  renderStarterPicker(card);
  // A Challenge moves by its own count: set with + and −.
  // A checked miss moves nobody, whatever the rule.
  const missed = card.right === false;
  const q = cardQuestion(card);
  const manual = !missed && !card.opening && ((SPECIAL_THEMES.includes(card.theme) && card.theme !== 'Gagner') || setsItsMove(card));
  $('ttcf-manual-move').hidden = !manual;
  document.getElementById('validationButtons').hidden = manual;
  $('ttcf-move-value').textContent = String(card.move);
  const fail = $('ttcf-fail-btn');
  const success = $('ttcf-success-btn');
  renderVerdict(card);
  fail.hidden = card.opening || card.right === true || Boolean(q?.always);
  success.hidden = missed;
  fail.toggleAttribute('data-tv-focus', missed);
  if (card.opening) success.textContent = t(page.match.mode === 'wheel' ? 'toWheel' : 'toBoard');
  else {
    const miss = outcome(card, false);
    const nothing = card.bonus == null && !miss.move && !miss.redraw;
    fail.textContent = nothing && missed ? t('nextTurn') : nothing && card.theme === 'Gagner' ? t('failStay') : bonusFail(miss);
    success.textContent = card.theme === 'Gagner' ? winLabel() : bonusSuccess(outcome(card, true));
  }
  renderSpecial(card, q?.special);
}

// The answer the card's text sets apart: its own button, beside Raté / Trouvé.
// Once an answer was checked, only a bonus on top of the right one can still be claimed.
function renderSpecial(card, special) {
  const button = $('ttcf-special-btn');
  button.hidden = card.opening || !special || card.special || card.right === false || (card.right === true && special.move <= pointsOf(card));
  if (button.hidden) return;
  const right = special.move > 0;
  const result = outcome(card, right, true);
  button.textContent = t('special', { a: special.a, result: right ? bonusSuccess(result) : bonusFail(result) });
}

function pickSpecial() {
  const card = page.match?.card;
  const special = card && cardQuestion(card)?.special;
  if (!special || card.step !== 'answer') return;
  card.special = true;
  finishQuestion(special.move > 0);
}

// « Une case de moins par … »: set with + and −, as on a Challenge (not under a rule, which counts by itself).
const setsItsMove = (card) => Boolean(cardQuestion(card)?.count) && card.bonus == null;

// Under the `wins` curse, a winning answer is only one of those needed.
function winLabel() {
  const n = (playingTeam().wins ?? 0) + 1;
  return cursed('wins') && n < CURSED_WINS ? t('successStep', { n, total: CURSED_WINS }) : t('successWin');
}

function bonusFail({ run, redraw, move, out }) {
  if (run) return t(cursed('back') ? 'failNextBack' : 'failNext', { n: CURSED_BACK });
  if (out) return t('failOut');
  if (redraw) return t(move < 0 ? 'failOwedBack' : 'failOwed', { theme: THEME_LABELS[page.lang][redraw], n: -move });
  if (move < 0) return t(move === -1 ? 'failBackOne' : 'failBack', { n: -move });
  return move ? t('failTotal', { n: move }) : t('fail');
}

function bonusSuccess({ win, others, gives, gain, run, move }) {
  if (win) return winLabel();
  if (move < 0) return t('successBack', { n: -move });
  if (run && ruleOf(page.match.card).all) return t('successNext');
  const alone = page.match.teams.length === 1;
  return t(gives && !alone ? 'successGive' : others && !alone ? 'successPush' : 'success', { n: gain, back: SETBACK });
}

// --- Typed answer ---

// Not on a Challenge: its answers are counted by the team, one by one.
// Nor on a question that counts whatever the answer, or by the team.
// A picture card is always answered by a tap, whatever the dashboard's option.
function canType(card) {
  const q = cardQuestion(card);
  return Boolean((page.match.typing || q?.pic) && !card.opening && card.step === 'question' && page.cards[card.index].theme !== 'Challenge' && !ruleOf(card).together && !q?.always && !setsItsMove(card));
}

function submitAnswer(event) {
  event.preventDefault();
  checkTyped();
}

function checkTyped() {
  const card = page.match?.card;
  const input = $('ttcf-answer-input');
  const typed = input.value.trim().slice(0, input.maxLength);
  if (!card || !canType(card) || !typed) return;
  const q = cardQuestion(card);
  input.blur();
  const right = Boolean(q) && isRightAnswer(typed, q.a, q.q);
  card.special = !right && Boolean(q?.special) && isRightAnswer(typed, q.special.a, q.q);
  judge(card, typed, right || (card.special && q.special.move > 0));
}

// The 5 or 10 seconds of a malus are over: what is typed is the answer, nothing is a miss.
function timeUp(card) {
  if (!$('ttcf-answer-form').hidden && $('ttcf-answer-input').value.trim()) checkTyped();
  else judge(card, null, false);
}

const pictureChoices = ({ set, pic }) => pic && { options: (PICTURE_SETS[set][page.lang] ?? PICTURE_SETS[set]).map((name, i) => ({ label: `${i + 1}. ${name}`, pic: pictureArt(set, i + 1), right: pic.includes(i + 1) })) };

// One button per choice: true / false, yes / no, the choices of the question, or pictures.
function renderChoices(choice) {
  const box = $('ttcf-answer-choice');
  box.hidden = !choice;
  const options = (choice?.options ?? []).map(({ key, label, pic, right }) => ({ key, pic, right, text: key ? t(key) : label }));
  box.classList.toggle('is-pictures', options.some(({ pic }) => pic));
  // Long choices take a line each.
  box.classList.toggle('is-list', options.some(({ text }) => text.length > 18));
  box.replaceChildren(
    ...options.map(({ key, pic, right, text }, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = pic ? 'picture-choice' : 'btn primary';
      button.dataset.id = key ? `ttcf-answer-${i === 0 ? 'true' : 'false'}` : `ttcf-answer-choice-${i + 1}`;
      if (i === 0) button.dataset.tvFocus = '';
      if (pic) {
        button.setAttribute('aria-label', text);
        button.append(picture(pic));
      } else button.textContent = text;
      button.addEventListener('click', () => {
        const card = page.match?.card;
        if (card && canType(card)) judge(card, text, right);
      });
      return button;
    })
  );
}

// « Voir la réponse », or « Je ne sais pas » when the answers are checked: a miss.
function askAnswer() {
  const card = page.match?.card;
  if (card && canType(card)) judge(card, null, false);
  else showAnswer();
}

function judge(card, typed, right) {
  play(right ? 'right' : 'wrong');
  // "Deuxième chance": the first wrong answer only says so.
  if (!right && typed && ruleOf(card).secondAnswer && !runOf(card).missed) {
    card.run = { ...runOf(card), missed: true };
    $('ttcf-answer-input').value = '';
    page.face = null;
    save();
    return renderCard();
  }
  Object.assign(card, { typed, right });
  if (!right) card.timeLeft = PASS_SECONDS;
  showAnswer();
  if (!right) startTimer();
}

function renderVerdict(card) {
  const verdict = $('ttcf-verdict');
  verdict.hidden = card.right == null;
  if (card.right == null) return;
  verdict.classList.toggle('is-right', card.right);
  verdict.textContent = t(card.right ? 'verdictRight' : card.typed ? 'verdictWrong' : 'verdictNone', { typed: card.typed });
}

function selectNote(note) {
  const card = page.match?.card;
  if (!card || card.step !== 'eval') return;
  Object.assign(card, { note, step: 'question', timeLeft: timeFor(card) });
  save();
  renderCard();
  startQuestion();
}

// Under a "less than 10 s" rule, still in time.
const isQuick = (card) => Boolean(ruleOf(card).quick) && card.timeLeft > TIMER_SECONDS - QUICK_SECONDS;

function paintTimer(card) {
  const asked = card.step === 'question';
  const note = $('ttcf-timer-note');
  const text = asked && card.reading ? t('timeReading') : asked && !card.timeLeft ? t('timeOver') : '';
  // Said once by a screen reader, not every second.
  if (note.textContent !== text) note.textContent = text;
  note.hidden = !text;
  note.classList.toggle('is-over', !card.reading);
  document.getElementById('timerFill').classList.toggle('is-reading', asked && card.reading > 0);
  document.getElementById('timerFill').classList.toggle('is-quick', asked && isQuick(card));
  const total = card.right === false ? PASS_SECONDS : timeFor(card);
  document.getElementById('timerFill').style.width = card.opening ? '100%' : `${Math.min(1, card.timeLeft / total) * 100}%`;
}

// The 30 s run from the question on, through the answer and any turn of the
// card, until the turn ends (not on Débuter, nor on a Superbe rule or a rating).
const timed = (card) => Boolean(card && !card.opening && (card.step === 'question' || card.step === 'answer'));

// A question just shown: time to read it, then its timer.
function startQuestion() {
  const card = page.match.card;
  const { length } = cardQuestion(card)?.q ?? '';
  card.reading = Math.min(READ_SECONDS.max, Math.max(READ_SECONDS.min, Math.ceil(length / READ_SPEED)));
  paintTimer(card);
  startTimer();
}

function startTimer() {
  stopTimer();
  page.timer = setInterval(() => {
    const card = page.match?.card;
    if (!timed(card) || card.timeLeft <= 0) return stopTimer();
    if (card.reading) card.reading--;
    else card.timeLeft--;
    paintTimer(card);
    if (card.right === false && card.timeLeft === 0) return finishQuestion(false);
    if (card.timeLeft === 0 && ruleOf(card).seconds && canType(card)) return timeUp(card);
    // Silent once the answer shows: the bar goes on, nobody is searching any more.
    if (card.step === 'question' && !card.reading && card.timeLeft <= TICK_SECONDS) play(card.timeLeft ? 'tick' : 'gong', card.timeLeft);
    save();
  }, 1000);
}

function stopTimer() {
  clearInterval(page.timer);
  page.timer = null;
}

// ✕: no card any more, the same team draws (or spins) again. Not once a first
// question of the card was played: no way out of what it cost, or may cost.
const canCancel = (card) => !card.opening && card.step !== 'answer' && !card.run?.used.length;

function cancelCard() {
  const card = page.match?.card;
  if (!card || !canCancel(card)) return;
  stopTimer();
  // No way around a malus: the next card is one too.
  if (isMalus(card)) playingTeam().owed = 'Malus';
  page.match.card = null;
  save();
  renderMatch();
}

// "Passer la question": another card of the same theme, same team.
// Also on a card turned back from its answer, unless a checked answer already settled it.
// Not once a Superbe rule moved on to another question of the card.
const canSkip = (card) => !card.opening && !card.run?.used.length && (card.step !== 'answer' || (page.peek && card.right == null));

function skipCard() {
  const card = page.match?.card;
  if (!card || !canSkip(card)) return;
  stopTimer();
  drawCard(card.theme, false, card.bonus ?? null);
}

// "Encore une fois": another question on the same subject, once.
const canSwap = (card) => Boolean(ruleOf(card).swap) && !runOf(card).swapped;

function swapQuestion() {
  const card = page.match?.card;
  if (!card || card.step !== 'question' || !canSwap(card)) return;
  nextQuestion(card, { ...runOf(card), used: [card.note], swapped: true });
}

// The same card goes on with another question: rated again, or the next one in order.
function nextQuestion(card, run) {
  const { order } = ruleOf(card);
  stopTimer();
  Object.assign(card, { run, note: order?.[run.used.length] ?? null, step: order ? 'question' : 'eval', timeLeft: timeFor(card), typed: null, right: null, special: false });
  page.peek = false;
  $('ttcf-answer-input').value = '';
  save();
  renderCard();
  if (order) startQuestion();
}

function showAnswer() {
  const card = page.match?.card;
  if (page.peek) return flipBack();
  if (!card || card.step !== 'question') return;
  if (isQuick(card)) card.run = { ...runOf(card), quick: true };
  card.step = 'answer';
  card.reading = 0;
  save();
  turnCard(renderCard);
}

// The ↺ button on the answer side: the card turns back to its question, and
// again to its answer. The timer goes on.
function flipBack() {
  const card = page.match?.card;
  if (!card || card.opening || card.step !== 'answer' || page.turning) return;
  page.peek = !page.peek;
  turnCard(renderCard);
}

// The card turns over (a quarter turn, the new side drawn edge-on, then the
// last quarter); with reduced motion it just changes side.
function turnCard(paint) {
  const el = $('ttcf-card-modal').querySelector('.modal-content');
  if (reducedMotion() || !el.animate) return paint();
  page.turning = true;
  const half = (from, to, easing) =>
    el.animate([{ transform: `perspective(1200px) rotateY(${from}deg)` }, { transform: `perspective(1200px) rotateY(${to}deg)` }], { duration: 200, easing }).finished;
  half(0, 90, 'ease-in')
    .then(() => {
      paint();
      return half(-90, 0, 'ease-out');
    })
    .catch(paint)
    .finally(() => {
      page.turning = false;
      // Edge-on, the card's buttons have no width: the remote's focus missed them.
      window.MuchogamesTv?.focusScreen();
    });
}

function changeMove(step) {
  const card = page.match?.card;
  if (!card) return;
  card.move = Math.max(-LAST, Math.min(LAST, card.move + step));
  $('ttcf-move-value').textContent = String(card.move);
  save();
}

// A right or wrong answer: its sound first, on the open card, then what it
// brings. The card takes no press meanwhile. Sound off: no wait.
function afterSound(name, next) {
  const modal = $('ttcf-card-modal');
  if (modal.inert) return;
  if (!play(name)) return next();
  const { card } = page.match;
  stopTimer();
  modal.inert = true;
  setTimeout(() => {
    modal.inert = false;
    // Unless the match was left, or the turn replayed, in between.
    if (page.match?.card === card) next();
  }, VERDICT_MS[name]);
}

// Raté / Trouvé: the end of the turn, or the card's next question under a Superbe or Malus rule.
function finishQuestion(right) {
  const card = page.match?.card;
  if (!card) return;
  // A checked answer already played its sound.
  if (!card.opening && card.right == null) afterSound(right ? 'right' : 'wrong', () => settleQuestion(card, right));
  else settleQuestion(card, right);
}

function settleQuestion(card, right) {
  const result = outcome(card, right);
  if (!card.opening) {
    const team = playingTeam();
    // Under a Superbe or malus rule the level is not a free choice.
    team.stats = record(team.stats, { right, theme: page.cards[card.index].theme, note: card.bonus == null ? card.note : null, index: card.index });
  }
  if (result.run) return nextQuestion(card, result.run);
  endTurn(result.move, result);
}

// others: spaces the other teams move (back). gives: the theme of the card they owe
// next turn (not children: they have no malus). redraw: the theme of the card owed next turn. out: eliminated.
// win: the answer wins the match, as a right Gagner card does.
function endTurn(moveBy, { others = 0, gives = null, redraw = null, out = false, win = false } = {}) {
  const match = page.match;
  if (!match?.card) return;
  const { opening, theme } = match.card;
  stopTimer();
  match.card = null;
  match.undo = match.turn ?? null;
  match.turn = null;
  const team = match.teams[match.cur];
  const from = team.pos;
  // Just dismissed the Débuter card: the first team now plays.
  if (win || (theme === 'Gagner' && moveBy > 0)) {
    team.wins = (team.wins ?? 0) + 1;
    if (!team.curses?.includes('wins') || team.wins >= CURSED_WINS) return winMatch(team);
  }
  if (!opening && (team.pos < LAST || moveBy < 0)) team.pos = Math.min(LAST, Math.max(0, team.pos + moveBy));
  if (!opening) {
    team.owed = redraw;
    team.out = out;
    for (const other of match.teams) {
      if (other === team) continue;
      other.pos = Math.max(0, other.pos + others);
      if (gives && !KID_LEVELS.some(({ id }) => id === other.level)) other.owed = gives;
    }
  }
  // The last team standing wins.
  const left = match.teams.filter((other) => !other.out);
  if (out && left.length === 1) return winMatch(left[0]);
  if (!opening) do match.cur = (match.cur + 1) % match.teams.length; while (match.teams[match.cur].out);
  save();
  if (team.pos !== from && !reducedMotion() && match.mode !== 'wheel') {
    // The arrival is saved; the walk is display only, then the next team's turn shows.
    walkToken(team.id, from, team.pos, {
      onStart: (walk) => {
        page.walk = walk;
        renderMatch();
      },
      onStep: (n) => play('move', n),
      onEnd: () => {
        stopWalk(true);
        callTurn();
      }
    });
    return;
  }
  renderMatch();
  callTurn();
}

// Options: the previous team plays again from where it was; its card, and the one
// that may be open since, are cancelled.
function undoTurn() {
  if (!page.match?.undo) return;
  stopTimer();
  stopWalk(false);
  // A new object: a wheel still turning then draws nothing (playSpin).
  page.match = previousTurn(page.match);
  save();
  renderMatch();
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function stopWalk(render) {
  if (!page.walk) return;
  page.walk.stop();
  page.walk = null;
  if (render && page.match) renderMatch();
  if (document.activeElement === $('ttcf-board-track')) window.MuchogamesTv?.focusScreen();
}

// A party game with several teams on one device: "started" only, no won
// or lost (docs/PLATFORM_RULES.md section 4.4).
function winMatch(team) {
  const { teams } = page.match;
  // A team without a name of its own leaves its field empty.
  page.names = teams.map(({ name }, i) => (name === t('teamN', { n: i + 1 }) ? '' : name));
  page.levels = teams.map(({ level }) => level);
  page.count = teams.length;
  storeTeams(page);
  page.match = null;
  clearMatch();
  window.MuchogamesMatch.finish();
  $('ttcf-winner-name').textContent = team.name;
  $('ttcf-winner-token').src = TOKEN_ART[team.id];
  page.results = { teams, winner: team.id };
  showScreen('win');
  renderResults();
  renderTeamInputs();
  play('win');
}

// Win screen: every team's place, then the titles won along the match.
function renderResults() {
  const { teams, winner } = page.results;
  const el = (tag, className, text = '') => {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  };
  $('ttcf-win-ranking').replaceChildren(
    ...ranking(teams, winner).map(({ team, rank }) => {
      const row = el('li', 'win-row');
      row.dataset.id = `ttcf-win-team-${team.id + 1}`;
      row.classList.toggle('is-winner', team.id === winner);
      const { right = 0, asked = 0 } = team.stats ?? {};
      row.append(
        el('span', 'win-rank', rank),
        picture(TOKEN_ART[team.id], 'win-row-token'),
        el('span', 'win-row-name', team.name),
        el('span', 'win-row-pos', team.out ? t('eliminated') : `${team.pos}/${LAST}`),
        el('span', 'win-row-why', t('rightCount', { n: right, total: asked }))
      );
      return row;
    })
  );
  const labels = THEME_LABELS[page.lang];
  const texts = {
    bold: ({ team, score }) => [t('titleBold'), t('titleBoldWhy', { name: team.name, n: score.toLocaleString(page.lang, { maximumFractionDigits: 1 }) })],
    expert: ({ team, theme, score }) => [t('titleExpert', { theme: labels[theme] }), t('titleExpertWhy', { name: team.name, n: score })],
    flop: ({ team, index, score }) => [t('titleFlop'), t('titleFlopWhy', { name: team.name, n: score, subject: page.cards[index]?.subject ?? '' })]
  };
  $('ttcf-win-titles').replaceChildren(
    ...titles(teams, THEMES).map((title) => {
      const [name, why] = texts[title.id](title);
      const item = el('li', 'win-title');
      item.dataset.id = `ttcf-win-title-${title.id}`;
      item.append(picture(TOKEN_ART[title.team.id], 'win-row-token'), el('strong', '', name), el('span', 'win-row-why', why));
      return item;
    })
  );
}

// --- Wiring ---------------------------------------------------------------

function toggleLangMenu(open) {
  const button = $('ttcf-lang-button');
  $('ttcf-lang-menu').hidden = !open;
  button.setAttribute('aria-expanded', String(open));
  // On a TV, Back closes the menu instead of leaving.
  button.toggleAttribute('data-tv-back', open);
}

function bindLangMenu() {
  const button = $('ttcf-lang-button');
  const menu = $('ttcf-lang-menu');
  button.addEventListener('click', () => toggleLangMenu(menu.hidden));
  menu.addEventListener('click', () => {
    toggleLangMenu(false);
    button.focus();
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.lang-switch')) toggleLangMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') toggleLangMenu(false);
  });
}

function bindControls() {
  document.querySelectorAll('[data-lang]').forEach((button) => {
    button.addEventListener('click', () => setLanguage(button.dataset.lang));
  });
  const evalGrid = $('ttcf-eval-grid');
  for (let i = 1; i <= 10; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'eval-btn';
    btn.dataset.id = `ttcf-eval-${i}`;
    btn.addEventListener('click', () => selectNote(i));
    evalGrid.appendChild(btn);
  }
  const actions = {
    'ttcf-add-team-btn': () => {
      page.count = Math.min(MAX_TEAMS, page.count + 1);
      storeTeams(page);
      renderTeamInputs();
      $(`ttcf-team-name-${page.count}`)?.focus();
    },
    'ttcf-remove-team-btn': () => {
      page.count = Math.max(1, page.count - 1);
      storeTeams(page);
      renderTeamInputs();
    },
    'ttcf-start-btn': () => startMatch(teamNames()),
    'ttcf-resume-button': resumeMatch,
    'ttcf-quit-button': quitMatch,
    'ttcf-undo-btn': undoTurn,
    'ttcf-draw-card-btn': () => page.match && !page.match.card && !page.walk && drawCard(),
    'ttcf-spin-btn': spinWheel,
    'ttcf-mode-board': () => setMode('board'),
    'ttcf-mode-wheel': () => setMode('wheel'),
    'ttcf-show-answer-btn': askAnswer,
    'ttcf-card-close': cancelCard,
    'ttcf-card-flip': flipBack,
    'ttcf-skip-btn': skipCard,
    'ttcf-rule-info': toggleRule,
    'ttcf-swap-btn': swapQuestion,
    'ttcf-fail-btn': () => finishQuestion(false),
    'ttcf-success-btn': () => finishQuestion(true),
    'ttcf-special-btn': pickSpecial,
    'ttcf-move-less': () => changeMove(-1),
    'ttcf-move-more': () => changeMove(1),
    'ttcf-move-confirm': () => {
      const move = page.match?.card?.move ?? 0;
      if (move > 0) afterSound('right', () => endTurn(move));
      else endTurn(move);
    },
    'ttcf-restart-btn': () => startMatch(teamNames()),
    'ttcf-menu-button': () => showScreen('dashboard')
  };
  document.querySelectorAll('[data-subtitles]').forEach((chip) => {
    chip.addEventListener('click', () => setSubtitles(chip.dataset.subtitles));
  });
  const mute = $('ttcf-mute-check');
  mute.checked = readMuted();
  setMuted(mute.checked);
  mute.addEventListener('change', () => {
    setMuted(mute.checked);
    storeMuted(mute.checked);
  });
  // Capture: before the button's own action, which may play a sound.
  document.addEventListener('click', unlock, true);
  $('ttcf-hide-fr-check').addEventListener('change', (event) => {
    page.hideFr = event.target.checked;
  });
  $('ttcf-typing-check').addEventListener('change', (event) => {
    page.typing = event.target.checked;
  });
  $('ttcf-turn-call').addEventListener('animationend', (event) => (event.currentTarget.hidden = true));
  $('ttcf-answer-form').addEventListener('submit', submitAnswer);
  $('ttcf-answer-input').addEventListener('keydown', leaveInputWithArrows);
  Object.entries(actions).forEach(([id, fn]) => $(id).addEventListener('click', fn));
}

// One deck per language, same card order in each (a save's card index works in all).
async function fetchDeck(file, pack) {
  const res = await fetch(file);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return (data.cards || [])
    .filter((card) => typeof card?.theme === 'string' && Array.isArray(card.questions) && card.questions.length)
    .map((card) => ({ ...card, pack }));
}

async function fetchCards(lang) {
  const [base, ...extras] = await Promise.all([
    fetchDeck(`/data/ttcf/ttcf_data_${lang}.json`, 'base'),
    // Packs are optional: a missing file just hides its box.
    ...[...PACKS, ...KID_LEVELS, MALUS_PACK].map((pack) => fetchDeck(`/data/ttcf/ttcf_data_${pack.id}_${lang}.json`, pack.id).catch(() => []))
  ]);
  return [base, ...extras].flat();
}

async function loadCards(lang) {
  try {
    const cards = await fetchCards(lang);
    // Base cards that only a French player can answer (same card order in every language).
    const frOnly = await fetch('/data/ttcf/ttcf_french_only.json')
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => []);
    if (Array.isArray(frOnly)) frOnly.forEach((i) => cards[i]?.pack === 'base' && (cards[i].frOnly = true));
    if (page.lang === lang) page.cards = cards;
  } catch (error) {
    console.warn('[ttcf] cards not loaded', error);
  }
}

async function init() {
  window.GameHeader?.initOptionsPanel(document.getElementById('settingsButton'), document.getElementById('settingsPanel'));
  restoreTeams();
  bindControls();
  bindKeyboard(() => page.turning);
  bindLangMenu();
  window.addEventListener('pagehide', save);
  window.addEventListener('resize', fitCard);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') save();
  });
  applyLanguage();
  showScreen('dashboard');
  await loadCards(page.lang);
  renderDashboard();
  // After the game's own cards, so the dashboard does not wait for them.
  loadSubtitles().then(() => page.match && renderCard());
  // The start button was disabled while loading: the remote focus moves to
  // it (or to Resume) now, instead of staying on the back button.
  if (!$('ttcf-setup-screen').hidden) window.MuchogamesTv?.focusScreen();
}

init();
