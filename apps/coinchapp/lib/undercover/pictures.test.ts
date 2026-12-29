import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { advance, castVote, forceNext, markReady, submitClue } from "./engine";
import { DECK, startPictureRound, submitWord } from "./pictures";
import { removePlayer, playerOf } from "./room";
import { idOf, roomWith, seededCtx, user } from "./test-utils";
import type { Ctx, Snapshot } from "./types";
import { viewFor } from "./view";

const nOf = (s: Snapshot, id: string | null) => Number(s.players.find((p) => p.id === id)!.user_id.slice(5));
const active = (s: Snapshot) => nOf(s, s.round!.active_player_id);
const whiteOf = (s: Snapshot) => nOf(s, s.round_players.find((p) => p.role === "mr_white")!.room_player_id);
const view = (s: Snapshot, n: number, ctx: Ctx) => viewFor(s, user(n), ctx.now)!.round!;

function open(players: number, seed: number) {
  const ctx = seededCtx(seed);
  const s = roomWith(players, ctx, { cards: "pictures" });
  startPictureRound(s, user(0), ctx);
  return { s, ctx };
}
function written(players = 5, seed = 1) {
  const { s, ctx } = open(players, seed);
  const writer = active(s);
  submitWord(s, user(writer), "Voyage", ctx);
  return { s, ctx, writer, white: whiteOf(s) };
}
function playAll(s: Snapshot, ctx: Ctx) {
  for (const p of s.round_players) if (!p.is_ready) markReady(s, p.user_id, ctx);
  while (s.round!.phase === "clues") {
    const n = active(s);
    submitClue(s, user(n), view(s, n, ctx).me!.hand[0], ctx);
  }
}
function toVote(players = 5, seed = 1) {
  const game = written(players, seed);
  playAll(game.s, game.ctx);
  while (game.s.round!.phase === "explain") advance(game.s, user(active(game.s)), game.ctx);
  expect(game.s.round!.phase).toBe("voting");
  return game;
}

describe("picture deck", () => {
  it("matches the picture files", () => {
    expect(readdirSync(new URL("../../public/undercover/", import.meta.url)).sort()).toEqual(DECK.map((id) => `${id}.webp`));
  });

  it("deals six different cards each, none seen again the round after", () => {
    const { s, ctx } = open(8, 3);
    const first = s.round_players.flatMap((p) => p.hand!);
    expect(new Set(first).size).toBe(48);
    startPictureRound(s, user(0), ctx, true);
    const second = s.round_players.flatMap((p) => p.hand!);
    expect(new Set([...first, ...second]).size).toBe(96);
  });
});

describe("the word", () => {
  it("reaches everyone but one, who is never the writer", () => {
    const whites = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      const { s, ctx, writer, white } = written(5, seed);
      expect(white).not.toBe(writer);
      whites.add(white);
      for (let n = 0; n < 5; n++) {
        const { card } = view(s, n, ctx).me!;
        expect(card).toEqual(n === white ? { word: null, isMrWhite: true } : { word: "Voyage", isMrWhite: false });
        // Neither the word for Mr. White, nor who he is for the others.
        const seen = JSON.stringify(viewFor(s, user(n), ctx.now));
        if (n === white) expect(seen).not.toContain("Voyage");
        else expect(seen).not.toContain('"mr_white"');
      }
    }
    expect(whites.size).toBe(5);
  });

  it("is only taken from the writer, a different one each round, the same after a redraw", () => {
    const { s, ctx } = open(3, 2);
    const first = active(s);
    expect(() => submitWord(s, user((first + 1) % 3), "Mer", ctx)).toThrow("not_your_turn");
    startPictureRound(s, user(0), ctx, true);
    expect(active(s)).toBe(first);
    s.round!.phase = "summary";
    startPictureRound(s, user(0), ctx);
    expect(active(s)).toBe((first + 1) % 3);
  });

  it("is written by the next player when the writer is skipped or leaves", () => {
    const { s, ctx } = open(5, 4);
    const first = active(s);
    forceNext(s, user(0), ctx);
    expect(active(s)).toBe((first + 1) % 5);
    removePlayer(s, playerOf(s, user(active(s))), ctx);
    expect(active(s)).toBe((first + 2) % 5);
    expect(s.round!.phase).toBe("writing");
  });

  it("calls the round off when too few players are left to write for", () => {
    const { s, ctx } = open(3, 5);
    removePlayer(s, playerOf(s, user(1)), ctx);
    expect(s.room.status).toBe("lobby");
    expect(s.round!.winner_team).toBeNull();
  });
});

describe("the cards", () => {
  it("are played one by one, twice round, the writer first, then explained with the word told", () => {
    const { s, ctx, writer, white } = written();
    expect(view(s, white, ctx).publicWord).toBeNull();
    playAll(s, ctx);
    expect(s.clues.map((c) => c.turn_number)).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2]);
    expect(nOf(s, s.clues[0].room_player_id)).toBe(writer);
    expect(s.round).toMatchObject({ phase: "explain", turn_number: 2 });
    expect(active(s)).toBe(writer);
    expect(view(s, white, ctx).publicWord).toBe("Voyage");
    expect(view(s, white, ctx).me!.hand).toHaveLength(4);
    expect(JSON.stringify(viewFor(s, user(writer), ctx.now))).not.toContain('"mr_white"');
  });

  it("must come from the player's own hand, once, in turn", () => {
    const { s, ctx } = written();
    while (s.round!.phase === "reveal") forceNext(s, user(0), ctx);
    const n = active(s);
    const other = (n + 1) % 5;
    const mine = view(s, n, ctx).me!.hand[0];
    expect(() => submitClue(s, user(other), view(s, other, ctx).me!.hand[0], ctx)).toThrow("not_your_turn");
    expect(() => submitClue(s, user(n), view(s, other, ctx).me!.hand[0], ctx)).toThrow("invalid_target");
    if (n !== 0) expect(() => advance(s, user(n), ctx)).toThrow("host_only");
    submitClue(s, user(n), mine, ctx);
    while (active(s) !== n) forceNext(s, user(0), ctx);
    expect(() => submitClue(s, user(n), mine, ctx)).toThrow("invalid_target");
  });
});

describe("the single vote", () => {
  const voteAll = (s: Snapshot, ctx: Ctx, target: (n: number) => number) => {
    for (let n = 0; n < s.round_players.length; n++) castVote(s, user(n), idOf(s, target(n)), ctx);
  };

  it("makes the civilians win when it catches Mr. White", () => {
    const { s, ctx, white, writer } = toVote();
    voteAll(s, ctx, (n) => (n === white ? writer : white));
    expect(s.round).toMatchObject({ phase: "summary", winner_team: "civilians" });
    expect(s.round!.winner_player_ids).toHaveLength(4);
  });

  it("makes Mr. White win when it hits someone else", () => {
    const { s, ctx, white, writer } = toVote();
    voteAll(s, ctx, (n) => (n === writer ? white : writer));
    expect(s.round).toMatchObject({ phase: "summary", winner_team: "impostors", winner_player_ids: [idOf(s, white)] });
  });

  it("is run again once after a tie, then lets Mr. White go", () => {
    const { s, ctx, white } = toVote(4);
    const [a, b] = [0, 1];
    const split = (n: number) => (n === a ? b : n === b ? a : n === 2 ? a : b);
    voteAll(s, ctx, split);
    expect(s.round!.phase).toBe("tiebreak");
    voteAll(s, ctx, split);
    expect(s.round).toMatchObject({ phase: "summary", winner_player_ids: [idOf(s, white)] });
  });

  it("singles out the last suspect when the other one leaves during the tie", () => {
    const { s, ctx } = toVote(5, 7);
    const white = whiteOf(s);
    const other = (white + 1) % 5;
    const rest = [0, 1, 2, 3, 4].filter((n) => n !== white && n !== other);
    castVote(s, user(rest[0]), idOf(s, white), ctx);
    castVote(s, user(rest[1]), idOf(s, other), ctx);
    forceNext(s, user(0), ctx);
    expect(s.round!.phase).toBe("tiebreak");
    removePlayer(s, playerOf(s, user(other)), ctx);
    expect(s.round).toMatchObject({ phase: "summary", winner_team: "civilians" });
  });
});

it("ends at once when Mr. White leaves", () => {
  const { s, ctx, white } = written();
  removePlayer(s, playerOf(s, user(white)), ctx);
  expect(s.round).toMatchObject({ phase: "summary", winner_team: "civilians" });
});
