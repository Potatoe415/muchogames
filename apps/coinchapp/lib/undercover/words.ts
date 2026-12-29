import { GameError, type Ctx, type WordPair } from "./types";

export interface Draw {
  pairId: string;
  civilWord: string;
  undercoverWord: string;
  /** Every matching pair had been played: forget them and start over. */
  reset: boolean;
}

/** `used` is oldest first. After a reset the very last pair is still avoided. */
export function drawPair(candidates: WordPair[], used: string[], random: Ctx["random"]): Draw {
  if (candidates.length === 0) throw new GameError("no_words");
  const seen = new Set(used);
  let pool = candidates.filter((pair) => !seen.has(pair.id));
  const reset = pool.length === 0;
  if (reset) {
    const last = used.filter((id) => candidates.some((pair) => pair.id === id)).at(-1);
    pool = candidates.length > 1 ? candidates.filter((pair) => pair.id !== last) : candidates;
  }
  const pair = pool[random(pool.length)];
  const [civilWord, undercoverWord] =
    random(2) === 0 ? [pair.word_a, pair.word_b] : [pair.word_b, pair.word_a];
  return { pairId: pair.id, civilWord, undercoverWord, reset };
}

const ARTICLES = /^(?:the|an|a|les|le|la|un|une|des|el|los|las|una|unos|unas|l) (?=.)/;

export function normalizeWord(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(ARTICLES, "");
}

/** The word itself plus its forms without a simple plural ending. */
function forms(text: string): string[] {
  const base = normalizeWord(text);
  const out = [base];
  if (base.length > 3 && base.endsWith("s")) out.push(base.slice(0, -1));
  if (base.length > 4 && base.endsWith("es")) out.push(base.slice(0, -2));
  return out;
}

export function isSameWord(guess: string, word: string): boolean {
  const wanted = new Set(forms(word));
  return normalizeWord(guess) !== "" && forms(guess).some((form) => wanted.has(form));
}
