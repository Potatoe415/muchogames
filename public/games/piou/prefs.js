// localStorage preferences: language, sound, level, character, best score of
// each level. Every access
// tolerates unavailable storage.
const KEYS = {
  lang: "bergamots-lang",
  sound: "piou-sound",
  level: "muchogames_piou_level",
  character: "muchogames_piou_character",
  best: { normal: "piou-best", kids: "muchogames_piou_best_kids" }
};

function read(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage unavailable: the setting only lasts for this visit.
  }
}

const readBest = (level) =>
  Math.max(0, Number.parseInt(read(KEYS.best[level], "0"), 10) || 0);

export function loadPrefs() {
  return {
    lang: read(KEYS.lang, "fr"),
    muted: read(KEYS.sound, "on") === "off",
    level: read(KEYS.level, "normal"),
    character: read(KEYS.character, "piou"),
    best: { normal: readBest("normal"), kids: readBest("kids") }
  };
}

export const saveLang = (lang) => write(KEYS.lang, lang);
export const saveMuted = (muted) => write(KEYS.sound, muted ? "off" : "on");
export const saveLevel = (level) => write(KEYS.level, level);
export const saveCharacter = (id) => write(KEYS.character, id);
export const saveBest = (level, score) =>
  write(KEYS.best[level], String(score));
