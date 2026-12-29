import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATEGORIES, DIFFICULTIES, LANGUAGES } from "./types";
import { isSameWord } from "./words";

const SQL = readFileSync(new URL("../../supabase/seed_undercover.sql", import.meta.url), "utf8");
const ROW = /^\s*\('(\w+)', '(\w+)', '(\w+)', '([^']*)', '([^']*)'\)/gm;
const SHARED = /^\s*\('(\w+)', '(\w+)', '([^']*)', '([^']*)', '([^']*)', '([^']*)', '([^']*)'\)/gm;
const shared = [...SQL.matchAll(SHARED)];
const pairs = [
  ...[...SQL.matchAll(ROW)].flatMap(([, language, category, difficulty, gender, list]) =>
    list.split(",").map((pair) => ({ language, category, difficulty, gender, words: pair.trim().split("/") })),
  ),
  ...shared.flatMap(([, category, difficulty, en, frGender, fr, esGender, es]) => [
    { language: "en", category, difficulty, gender: "-", words: en.split("/") },
    { language: "fr", category, difficulty, gender: frGender, words: fr.split("/") },
    { language: "es", category, difficulty, gender: esGender, words: es.split("/") },
  ]),
];

describe("built-in word bank", () => {
  it.each(LANGUAGES)("has 120+ distinct %s pairs, 5+ for every category and difficulty", (language) => {
    const mine = pairs.filter((p) => p.language === language);
    const keys = mine.map((p) => [...p.words].sort().join("/").toLowerCase());
    expect(mine.length).toBeGreaterThanOrEqual(120);
    expect(new Set(keys).size).toBe(mine.length);
    for (const category of CATEGORIES) {
      for (const difficulty of DIFFICULTIES) {
        const cell = mine.filter((p) => p.category === category && p.difficulty === difficulty);
        expect(cell.length, `${category} ${difficulty}`).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it("shares 100+ pairs between the three languages", () => {
    expect(shared.length).toBeGreaterThanOrEqual(100);
  });

  it("holds two clean, different words per pair, none accepted as the other", () => {
    for (const { words } of pairs) {
      expect(words, words.join("/")).toHaveLength(2);
      for (const word of words) expect(word).toMatch(/^\p{Lu}[\p{L}\p{N}’ -]{1,39}$/u);
      expect(isSameWord(words[0], words[1]), words.join("/")).toBe(false);
    }
  });

  it("files every French and Spanish pair under one gender", () => {
    for (const p of pairs) {
      if (p.language !== "en") expect(["m", "f"], p.words.join("/")).toContain(p.gender);
    }
  });
});
