import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { forceNext, castVote, submitGuess } from "./engine";
import { guessOptions, isPicture, PICTURE_PAIRS } from "./pictures";
import { idOf, roundWith, seatNo, seededCtx, user } from "./test-utils";
import { viewFor } from "./view";

const FOLDER = new URL("../../public/undercover/", import.meta.url);
const SQL = readFileSync(new URL("../../supabase/seed_undercover_pictures.sql", import.meta.url), "utf8");

/** Mr. White (user 4) voted out of a round played with one pair of the deck. */
function caught(seed: number) {
  const ctx = seededCtx(seed);
  const s = roundWith(["civil", "civil", "civil", "undercover", "mr_white"], ctx);
  const [civil, undercover] = PICTURE_PAIRS[seed % PICTURE_PAIRS.length];
  Object.assign(s.round!, { civil_word: civil, undercover_word: undercover });
  while (s.round!.phase !== "voting") forceNext(s, user(0), ctx);
  [4, 4, 4, 4, 0].forEach((target, n) => castVote(s, user(n), idOf(s, target), ctx));
  expect(s.round!.phase).toBe("mr_white_guess");
  return { s, ctx, civil, undercover };
}

describe("picture deck", () => {
  it("uses every picture file, in pairs of two different ones, each pair once", () => {
    const used = new Set(PICTURE_PAIRS.flat());
    for (const id of used) expect(existsSync(new URL(`${id}.webp`, FOLDER)), id).toBe(true);
    expect(used.size).toBe(readdirSync(FOLDER).length);
    expect(PICTURE_PAIRS.every(([a, b]) => isPicture(a) && isPicture(b) && a < b)).toBe(true);
    expect(new Set(PICTURE_PAIRS.map(String)).size).toBe(PICTURE_PAIRS.length);
  });

  it("is the list the database is seeded with", () => {
    const seeded = [...SQL.matchAll(/\b(\d{3})\/(\d{3})\b/g)].map(([, a, b]) => [`img-${a}`, `img-${b}`]);
    expect(seeded).toEqual(PICTURE_PAIRS);
  });
});

describe("Mr. White's guess with pictures", () => {
  it("offers six pictures, three pairs, the real one included, to him alone", () => {
    for (let seed = 1; seed <= PICTURE_PAIRS.length; seed++) {
      const { s, civil, undercover, ctx } = caught(seed);
      const options = viewFor(s, user(4), ctx.now)!.round!.guess!.options!;
      expect(new Set(options).size).toBe(6);
      expect(options).toEqual(expect.arrayContaining([civil, undercover]));
      expect(PICTURE_PAIRS.filter((p) => p.every((id) => options.includes(id))).length).toBeGreaterThanOrEqual(3);
      expect(viewFor(s, user(0), ctx.now)!.round!.guess!.options).toBeNull();
      expect(JSON.stringify(viewFor(s, user(4), ctx.now))).not.toContain(seatNo(s, 4).id);
    }
  });

  it("does not always put the real pair first", () => {
    const places = Array.from({ length: 40 }, (_, i) => {
      const { s, civil } = caught(i + 1);
      return guessOptions(s.round!, seatNo(s, 4).id).indexOf(civil);
    });
    expect(new Set(places).size).toBe(6);
  });

  it("wins on the right picture, loses on another, refuses one that was not offered", () => {
    const { s, ctx, civil } = caught(3);
    const outside = PICTURE_PAIRS.flat().find((id) => !guessOptions(s.round!, seatNo(s, 4).id).includes(id))!;
    expect(() => submitGuess(s, user(4), outside, ctx)).toThrow("invalid_target");
    submitGuess(s, user(4), civil, ctx);
    expect(s.round).toMatchObject({ phase: "summary", winner_team: "mr_white" });

    const wrong = caught(3);
    submitGuess(wrong.s, user(4), wrong.undercover, wrong.ctx);
    expect(wrong.s.round).toMatchObject({ phase: "clues", turn_number: 2, mr_white_needs_host_review: false });
  });
});
