// Page shell: language, options panel, start screen, overlays and the match
// lifecycle (docs/PLATFORM_RULES.md). The match itself lives in game.js and
// is destroyed whenever the page is left or a new match starts.
import { createAudio } from "./audio.js";
import { CHARACTERS, characterButton } from "./characters.js";
import { LEVELS } from "./engine.js";
import { createGame } from "./game.js";
import { LANGS, rulesHtml, translate, translateCount } from "./i18n.js";
import * as prefs from "./prefs.js";
import { clearMatch, loadMatch, storeMatch } from "./save.js";

const GAME_ID = "piou";
const OVERLAYS = { paused: "piou-paused", end: "piou-end" };

const $ = (id) => document.querySelector(`[data-id="${id}"]`);

const stored = prefs.loadPrefs();
const page = {
  ...stored,
  lang: LANGS.includes(stored.lang) ? stored.lang : "fr",
  level: Object.hasOwn(LEVELS, stored.level) ? stored.level : "normal",
  character: CHARACTERS.some(({ id }) => id === stored.character)
    ? stored.character
    : "piou",
  audio: createAudio(),
  game: null,
  hud: null,
  resumed: false,
  saved: loadMatch(),
  summary: null,
  overlay: null,
  newBest: false,
  starting: false
};
page.audio.setMuted(page.muted);

const t = (key, vars) => translate(page.lang, key, vars);
const tn = (key, n, vars) => translateCount(page.lang, key, n, vars);

// The normal level is always played with Piou.
const characterOf = (level) => (level === "kids" ? page.character : "piou");
const characterName = () =>
  CHARACTERS.find(({ id }) => id === characterOf(page.level)).name;

function markPressed(selector, isChosen) {
  document.querySelectorAll(selector).forEach((button) => {
    const chosen = isChosen(button.dataset);
    button.classList.toggle("active", chosen);
    button.setAttribute("aria-pressed", String(chosen));
  });
}

function renderStart() {
  const best = page.best[page.level];
  $("piou-start-best").textContent = tn("startBest", best, { best });
  $("piou-start-screen").dataset.startLevel = page.level;
  $("piou-character-select").hidden = page.level !== "kids";
  markPressed("[data-level]", (d) => d.level === page.level);
  markPressed("[data-character]", (d) => d.character === page.character);
  const resume = $("piou-resume-button");
  resume.hidden = !page.saved;
  if (!page.saved) return;
  const { score } = page.saved;
  resume.querySelector("[data-resume-info]").textContent = tn(
    "resumeInfo",
    score,
    { score }
  );
}

function renderEnd() {
  const s = page.summary;
  if (!s) return;
  $("piou-end-score").textContent = tn("endScore", s.score, s);
  $("piou-end-best").textContent = page.newBest
    ? t("newBest")
    : tn("bestLine", s.best, s);
}

// "Tap to play" while the bird waits for its first flap (or after a pause).
function renderHud() {
  if (!page.hud) return;
  const { score, phase } = page.hud;
  $("piou-score-value").textContent = String(score);
  const hint = $("piou-hint");
  hint.hidden = phase !== "ready";
  $("piou-hint-title").textContent = t(page.resumed ? "tapToFly" : "tapToPlay");
}

function applyLanguage() {
  document.documentElement.lang = page.lang;
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    node.textContent = t(node.dataset.i18n, { name: characterName() });
  });
  document.querySelectorAll("[data-i18n-aria]").forEach((node) => {
    node.setAttribute("aria-label", t(node.dataset.i18nAria));
  });
  markPressed("[data-lang]", (d) => d.lang === page.lang);
  $("piou-rules-content").innerHTML = rulesHtml(page.lang);
  const sound = $("piou-sound-toggle");
  sound.textContent = t(page.muted ? "off" : "on");
  sound.setAttribute("aria-pressed", String(!page.muted));
  renderStart();
  renderEnd();
  renderHud();
}

const canPlay = () => page.overlay === null && $("game-options-panel").hidden;

function showOverlay(name) {
  page.overlay = name;
  Object.entries(OVERLAYS).forEach(([key, id]) => {
    $(id).hidden = key !== name;
  });
  renderEnd();
}

function showScreen(playing) {
  $("piou-start-screen").hidden = playing;
  $("piou-stage").hidden = !playing;
}

const focusArea = () => $("piou-play-area").focus({ preventScroll: true });

// A finished match has no snapshot, so this only ever stores one in play.
function saveMatch() {
  const match = page.game?.snapshot();
  if (match) storeMatch(match);
}

function onEnd({ score }) {
  const { level } = page;
  page.newBest = score > page.best[level];
  if (page.newBest) {
    page.best[level] = score;
    prefs.saveBest(level, score);
  }
  page.summary = { score, best: page.best[level] };
  clearMatch();
  page.saved = null;
  window.MuchogamesMatch.finish({ score });
  showOverlay("end");
}

function onHud(state) {
  page.hud = state;
  renderHud();
  // A hit is final: the save goes now, not after the fall.
  if (state.phase === "over") clearMatch();
  else saveMatch();
}

function mountGame(saved) {
  unmountGame();
  page.summary = null;
  page.newBest = false;
  page.resumed = Boolean(saved);
  showScreen(true);
  showOverlay(null);
  page.game = createGame({
    area: $("piou-play-area"),
    canvas: $("piou-canvas"),
    audio: page.audio,
    level: page.level,
    character: characterOf(page.level),
    saved,
    canPlay,
    onHud,
    onEnd
  });
  focusArea();
}

async function startMatch() {
  if (page.starting) return;
  page.audio.unlock();
  window.MuchogamesTv?.play();
  page.starting = true;
  const allowed = await window.MuchogamesMatch.start(GAME_ID);
  page.starting = false;
  if (allowed) mountGame(null);
}

function resumeMatch() {
  if (page.starting) return;
  const saved = loadMatch();
  page.saved = saved;
  if (!saved) return renderStart();
  page.audio.unlock();
  window.MuchogamesTv?.play();
  window.MuchogamesMatch.resume(GAME_ID);
  setLevel(saved.level);
  mountGame(saved);
}

function unmountGame() {
  saveMatch();
  page.game?.destroy();
  page.game = null;
  page.overlay = null;
}

// Pausing freezes the bird; after Continue it waits for the next flap.
function pause() {
  if (!page.game || page.overlay !== null) return;
  if (page.hud?.phase === "over") return;
  page.game.hold();
  page.resumed = true;
  renderHud();
  saveMatch();
  showOverlay("paused");
}

function unpause() {
  showOverlay(null);
  focusArea();
}

// Quitting is not an end: no finish(), the save stays for the resume
// button.
function returnToStart() {
  unmountGame();
  page.hud = null;
  page.saved = loadMatch();
  Object.values(OVERLAYS).forEach((id) => ($(id).hidden = true));
  showScreen(false);
  applyLanguage();
}

function toggleSound() {
  page.muted = !page.muted;
  prefs.saveMuted(page.muted);
  page.audio.setMuted(page.muted);
  applyLanguage();
}

function setLanguage(lang) {
  page.lang = lang;
  prefs.saveLang(lang);
  applyLanguage();
}

// Both only on the start screen: a match keeps its level and character.
function setLevel(level) {
  page.level = level;
  prefs.saveLevel(level);
  applyLanguage();
}

function setCharacter(id) {
  page.character = id;
  prefs.saveCharacter(id);
  applyLanguage();
}

function bindStart() {
  $("piou-character-select").append(...CHARACTERS.map(characterButton));
  document.querySelectorAll("[data-level]").forEach((button) => {
    button.addEventListener("click", () => setLevel(button.dataset.level));
  });
  document.querySelectorAll("[data-character]").forEach((button) => {
    button.addEventListener("click", () =>
      setCharacter(button.dataset.character)
    );
  });
}

function bindControls() {
  document.querySelectorAll("[data-lang]").forEach((button) => {
    button.addEventListener("click", () => setLanguage(button.dataset.lang));
  });
  $("piou-sound-toggle").addEventListener("click", toggleSound);
  $("piou-play-button").addEventListener("click", startMatch);
  $("piou-resume-button").addEventListener("click", resumeMatch);
  $("piou-menu-button").addEventListener("click", pause);
  $("piou-continue-button").addEventListener("click", unpause);
  $("piou-paused-menu-button").addEventListener("click", returnToStart);
  $("piou-replay-button").addEventListener("click", startMatch);
  $("piou-end-menu-button").addEventListener("click", returnToStart);
}

function bindPage() {
  const panel = $("game-options-panel");
  window.GameHeader?.initOptionsPanel($("game-options-button"), panel);
  $("game-options-button").addEventListener("click", pause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  window.addEventListener("pagehide", saveMatch);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) returnToStart();
  });
}

bindStart();
bindControls();
bindPage();
applyLanguage();
