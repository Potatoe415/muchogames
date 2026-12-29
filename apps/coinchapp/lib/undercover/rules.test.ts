import { describe, expect, it } from "vitest";
import { dealRoles, firstTurnOrder, isValidSplit, nextTurnOrder, splitFor } from "./roles";
import { evaluateVictory, tallyVotes } from "./rules";
import { drawPair, isSameWord } from "./words";
import { seededCtx } from "./test-utils";
import { DEFAULT_SETTINGS, PRESETS, type Role } from "./types";

const seat = (role: Role, is_alive = true) => ({ role, is_alive });

describe("role split", () => {
  it("matches the table and keeps civilians in the majority for every size and preset", () => {
    for (let n = 3; n <= 8; n++) {
      for (const preset of PRESETS.filter((p) => p !== "custom")) {
        const wanted = splitFor(n, { ...DEFAULT_SETTINGS, preset });
        expect(isValidSplit(n, wanted)).toBe(true);
        const roles = dealRoles(n, wanted, seededCtx(n).random);
        const civilians = roles.filter((r) => r === "civil").length;
        expect(roles).toHaveLength(n);
        expect(civilians).toBeGreaterThan(n - civilians);
      }
    }
    expect(splitFor(8, DEFAULT_SETTINGS)).toEqual({ undercover: 2, mrWhite: 1 });
    expect(splitFor(5, { ...DEFAULT_SETTINGS, preset: "mr_white" })).toEqual({ undercover: 0, mrWhite: 1 });
  });

  it("refuses custom splits out of bounds", () => {
    expect(isValidSplit(4, { undercover: 1, mrWhite: 1 })).toBe(false);
    expect(isValidSplit(5, { undercover: 0, mrWhite: 0 })).toBe(false);
    expect(isValidSplit(6, { undercover: 2, mrWhite: 1 })).toBe(false);
    expect(isValidSplit(7, { undercover: 2, mrWhite: 1 })).toBe(true);
    expect(() => dealRoles(3, { undercover: 1, mrWhite: 1 }, seededCtx().random)).toThrow("invalid_split");
  });
});

describe("speaking order", () => {
  const seats = (["mr_white", "mr_white", "civil", "civil", "civil", "civil"] as const).map((role, i) => ({
    role,
    room_player_id: `p${i}`,
  }));

  it("never lets Mr. White open turn 1 when protected, and may otherwise", () => {
    let opened = 0;
    for (let seed = 0; seed < 300; seed++) {
      const { random } = seededCtx(seed);
      const order = firstTurnOrder(seats, true, random);
      expect(["p0", "p1"]).not.toContain(order[0]);
      expect([...order].sort()).toEqual(seats.map((s) => s.room_player_id));
      if (["p0", "p1"].includes(firstTurnOrder(seats, false, random)[0])) opened++;
    }
    expect(opened).toBeGreaterThan(0);
  });

  it("rotates the starter among survivors", () => {
    expect(nextTurnOrder(["a", "b", "c", "d"], new Set(["a", "c", "d"]))).toEqual(["c", "d", "a"]);
    expect(nextTurnOrder(["a", "b", "c"], new Set(["b", "c"]))).toEqual(["b", "c"]);
  });
});

describe("votes and victory", () => {
  it("finds a leader, a tie, or nobody", () => {
    const votes = (...ids: string[]) => ids.map((target_player_id) => ({ target_player_id }));
    expect(tallyVotes(votes("a", "a", "b")).leaders).toEqual(["a"]);
    expect(tallyVotes(votes("a", "b")).leaders).toEqual(["a", "b"]);
    expect(tallyVotes([]).leaders).toEqual([]);
  });

  it("puts the civilians' win before the impostors' one", () => {
    expect(evaluateVictory([seat("civil"), seat("undercover", false)])).toBe("civilians");
    expect(evaluateVictory([seat("civil"), seat("civil", false), seat("undercover")])).toBe("impostors");
    expect(evaluateVictory([seat("civil"), seat("civil"), seat("mr_white")])).toBeNull();
  });
});

describe("guess matching", () => {
  it.each([
    ["  CAFE ", "Café"],
    ["le café", "Café"],
    ["cerises", "Cerise"],
    ["Cerise", "Cerises"],
    ["tomatoes", "Tomato"],
    ["ice-cream", "Ice  cream"],
    ["l’avion", "Avion"],
    ["ANOS", "Años"],
  ])("accepts %j for %j", (guess, word) => expect(isSameWord(guess, word)).toBe(true));

  it.each([
    ["", "Café"],
    ["!!", "Café"],
    ["thé", "Café"],
    ["bu", "Bus"],
  ])("leaves %j for %j to the host", (guess, word) => expect(isSameWord(guess, word)).toBe(false));
});

describe("word draw", () => {
  const pairs = ["1", "2", "3"].map((id) => ({ id, word_a: `a${id}`, word_b: `b${id}` }));

  it("plays every pair once, then resets without repeating the last one", () => {
    const { random } = seededCtx(5);
    const used: string[] = [];
    for (let i = 0; i < 3; i++) {
      const draw = drawPair(pairs, used, random);
      expect(draw.reset).toBe(false);
      expect(used).not.toContain(draw.pairId);
      used.push(draw.pairId);
    }
    const again = drawPair(pairs, used, random);
    expect(again.reset).toBe(true);
    expect(again.pairId).not.toBe(used.at(-1));
  });

  it("gives either word of a pair to the civilians", () => {
    const { random } = seededCtx(9);
    const civil = new Set(Array.from({ length: 40 }, () => drawPair([pairs[0]], [], random).civilWord));
    expect(civil).toEqual(new Set(["a1", "b1"]));
  });

  it("refuses an empty pool", () => {
    expect(() => drawPair([], [], seededCtx().random)).toThrow("no_words");
  });
});
