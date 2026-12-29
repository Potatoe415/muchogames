import { describe, expect, it } from "vitest";
import {
  advance,
  applyTimeout,
  castVote,
  forceNext,
  markReady,
  reviewGuess,
  startRound,
  submitClue,
  submitGuess,
} from "./engine";
import { backToLobby, claimHost, joinRoom, kickPlayer, removePlayer, updateSettings, playerOf } from "./room";
import { addPlayer, DRAW, idOf, roomWith, roundWith, seatNo, seededCtx, user } from "./test-utils";
import type { Ctx, Role, Settings, Snapshot } from "./types";
import { viewFor } from "./view";

const C: Role = "civil";
const U: Role = "undercover";
const W: Role = "mr_white";

function toVoting(s: Snapshot, ctx: Ctx) {
  while (s.round!.phase !== "voting") forceNext(s, user(0), ctx);
}

/** `ballots[n]` is who user n votes for; null abstains (the host then closes). */
function vote(s: Snapshot, ctx: Ctx, ballots: (number | null)[]) {
  const { id, turn_number: turn, phase } = s.round!;
  ballots.forEach((target, n) => target !== null && castVote(s, user(n), idOf(s, target), ctx));
  const stillOpen = s.round!.id === id && s.round!.turn_number === turn && s.round!.phase === phase;
  if (stillOpen) forceNext(s, s.room.host_user_id, ctx);
}

function play(roles: Role[], settings: Partial<Settings> = {}) {
  const ctx = seededCtx(roles.length);
  const s = roundWith(roles, ctx, settings);
  toVoting(s, ctx);
  return { s, ctx };
}

describe("phases", () => {
  it("goes reveal -> clues -> debate -> voting, each player speaking once", () => {
    const ctx = seededCtx(2);
    const s = roundWith([C, C, C, U], ctx);
    [0, 1, 2].forEach((n) => markReady(s, user(n), ctx));
    expect(s.round!.phase).toBe("reveal");
    markReady(s, user(3), ctx);
    expect(s.round!.phase).toBe("clues");
    const spoken: string[] = [];
    while (s.round!.phase === "clues") {
      const speaker = s.players.find((p) => p.id === s.round!.active_player_id)!;
      spoken.push(speaker.id);
      advance(s, speaker.user_id, ctx);
    }
    expect(spoken).toEqual(s.round!.turn_order);
    expect(s.round!.phase).toBe("debate");
    expect(() => advance(s, user(1), ctx)).toThrow("host_only");
    advance(s, user(0), ctx);
    expect(s.round!.phase).toBe("voting");
  });

  it("only takes a 1 to 3 word clue from the active speaker in written mode", () => {
    const ctx = seededCtx(3);
    const s = roundWith([C, C, U], ctx, { clueMode: "written" });
    forceNext(s, user(0), ctx);
    const active = s.players.find((p) => p.id === s.round!.active_player_id)!.user_id;
    const other = s.players.find((p) => p.user_id !== active)!.user_id;
    expect(() => submitClue(s, other, "hot", ctx)).toThrow("not_your_turn");
    expect(() => submitClue(s, active, "one two three four", ctx)).toThrow("invalid_clue");
    expect(() => submitClue(s, active, "   ", ctx)).toThrow("invalid_clue");
    submitClue(s, active, "  very   hot ", ctx);
    expect(s.clues[0].clue_text).toBe("very hot");
    expect(s.round!.active_player_id).not.toBe(idOf(s, Number(active.slice(5))));
  });

  it("goes round the table twice before each vote when players give two clues", () => {
    const ctx = seededCtx(5);
    const s = roundWith([C, C, C, C, U], ctx, { clueMode: "written", cluesPerVote: 2 });
    const lap = () => {
      const { turn_number: turn } = s.round!;
      const spoken: string[] = [];
      while (s.round!.phase === "clues" && s.round!.turn_number === turn) {
        const speaker = s.players.find((p) => p.id === s.round!.active_player_id)!;
        spoken.push(speaker.id);
        submitClue(s, speaker.user_id, `clue ${turn}`, ctx);
      }
      return spoken;
    };
    forceNext(s, user(0), ctx);
    const first = lap();
    expect(s.round).toMatchObject({ phase: "clues", turn_number: 2 });
    expect(lap()).toEqual(first);
    expect(first).toHaveLength(5);
    expect(s.round).toMatchObject({ phase: "debate", turn_number: 2 });

    toVoting(s, ctx);
    vote(s, ctx, [1, 2, 1, 1, 1]);
    expect(s.round).toMatchObject({ phase: "clues", turn_number: 3 });
    // The last speaker of a first lap leaves on their turn: the second lap still happens.
    s.round!.turn_order = [0, 3, 4, 2].map((n) => idOf(s, n));
    s.round!.active_player_id = idOf(s, 2);
    kickPlayer(s, user(0), idOf(s, 2), ctx);
    expect(s.round).toMatchObject({ phase: "clues", turn_number: 4 });
    expect(lap()).toEqual([0, 3, 4].map((n) => idOf(s, n)));
    expect(s.round).toMatchObject({ phase: "debate", turn_number: 4 });
  });

  it("moves on when a timer has run out, not before", () => {
    const ctx = seededCtx(4);
    const s = roundWith([C, C, U], ctx, { clueSeconds: 15, debateSeconds: 60 });
    forceNext(s, user(0), ctx);
    const first = s.round!.active_player_id;
    expect(applyTimeout(s, ctx)).toBe(false);
    let now = ctx.now;
    const later = (seconds: number) => ({ ...ctx, now: (now = new Date(now.getTime() + seconds * 1000)) });
    expect(applyTimeout(s, later(15))).toBe(true);
    expect(s.round!.active_player_id).not.toBe(first);
    applyTimeout(s, later(15));
    applyTimeout(s, later(15));
    expect(s.round!.phase).toBe("debate");
    applyTimeout(s, later(60));
    expect(s.round!.phase).toBe("voting");
    expect(s.round!.phase_ends_at).toBeNull();
  });
});

describe("voting", () => {
  it("blocks self votes, dead voters and dead targets, and ignores a second ballot", () => {
    const { s, ctx } = play([C, C, C, C, U]);
    expect(() => castVote(s, user(1), idOf(s, 1), ctx)).toThrow("self_vote");
    castVote(s, user(1), idOf(s, 2), ctx);
    castVote(s, user(1), idOf(s, 3), ctx);
    expect(s.votes).toHaveLength(1);
    vote(s, ctx, [2, null, null, 2, 2]);
    expect(seatNo(s, 2).is_alive).toBe(false);
    toVoting(s, ctx);
    expect(() => castVote(s, user(2), idOf(s, 1), ctx)).toThrow("eliminated");
    expect(() => castVote(s, user(1), idOf(s, 2), ctx)).toThrow("invalid_target");
  });

  it("starts a new turn without elimination when nobody votes", () => {
    const { s, ctx } = play([C, C, C, U]);
    vote(s, ctx, [null, null, null, null]);
    expect(s.round).toMatchObject({ phase: "clues", turn_number: 2 });
    expect(s.round_players.every((p) => p.is_alive)).toBe(true);
  });

  it("runs off a tie among the tied only, and eliminates the runoff leader", () => {
    const { s, ctx } = play([C, C, C, U]);
    vote(s, ctx, [1, 0, 1, 0]);
    expect(s.round!.phase).toBe("tiebreak");
    expect(() => castVote(s, user(2), idOf(s, 3), ctx)).toThrow("invalid_target");
    expect(() => castVote(s, user(0), idOf(s, 0), ctx)).toThrow("self_vote");
    vote(s, ctx, [1, 0, 1, 1]);
    expect(seatNo(s, 1)).toMatchObject({ is_alive: false, eliminated_at_turn: 1 });
  });

  it("never deadlocks: the second turn in a row still tied eliminates a tied suspect", () => {
    const { s, ctx } = play([C, C, C, C, C, U]);
    const tie = [1, 0, 1, 0, null, null];
    vote(s, ctx, tie);
    vote(s, ctx, tie);
    expect(s.round).toMatchObject({ phase: "clues", turn_number: 2, consecutive_blank_turns: 1 });
    toVoting(s, ctx);
    vote(s, ctx, tie);
    vote(s, ctx, tie);
    expect([seatNo(s, 0).is_alive, seatNo(s, 1).is_alive].filter(Boolean)).toHaveLength(1);
    expect(s.round).toMatchObject({ consecutive_blank_turns: 0, turn_number: 3 });
    expect(s.round!.last_event!.kind).toBe("random");
  });
});

describe("victory and scores", () => {
  it("ends a 3-player game for the impostor when a civilian goes on turn 1", () => {
    const { s, ctx } = play([C, C, U]);
    vote(s, ctx, [1, 0, 1]);
    expect(s.round).toMatchObject({ phase: "summary", winner_team: "impostors" });
    expect(s.players.map((p) => p.score)).toEqual([0, 0, 6]);
  });

  it("pays every civilian, eliminated ones included", () => {
    const { s, ctx } = play([C, C, C, C, U]);
    vote(s, ctx, [1, 0, 1, 1, 1]);
    toVoting(s, ctx);
    vote(s, ctx, [4, null, 4, 4, 0]);
    expect(s.round!.winner_team).toBe("civilians");
    expect(s.players.map((p) => p.score)).toEqual([2, 2, 2, 2, 0]);
  });

  it("pays nobody when scoring is off", () => {
    const { s, ctx } = play([C, C, U], { scoring: false });
    vote(s, ctx, [2, 0, 1]);
    vote(s, ctx, [2, 2, 1]);
    expect(s.round!.phase).toBe("summary");
    expect(s.players.every((p) => p.score === 0)).toBe(true);
  });

  it("gives a right guess to Mr. White alone, before any other victory", () => {
    const { s, ctx } = play([C, C, U, C, W]);
    vote(s, ctx, [4, 4, 4, 4, 0]);
    expect(s.round!.phase).toBe("mr_white_guess");
    expect(() => submitGuess(s, user(0), "café", ctx)).toThrow("not_your_turn");
    submitGuess(s, user(4), " CAFES ", ctx);
    expect(s.round).toMatchObject({ winner_team: "mr_white", winner_player_ids: [idOf(s, 4)] });
    expect(s.players.map((p) => p.score)).toEqual([0, 0, 0, 0, 8]);
  });

  it("asks the host about any other guess, and each Mr. White gets his own", () => {
    const { s, ctx } = play([C, C, C, C, W, W]);
    vote(s, ctx, [4, 4, 4, 4, 0, 4]);
    submitGuess(s, user(4), "expresso", ctx);
    expect(s.round!.mr_white_needs_host_review).toBe(true);
    expect(() => reviewGuess(s, user(1), true, ctx)).toThrow("host_only");
    reviewGuess(s, user(0), false, ctx);
    expect(s.round).toMatchObject({ phase: "clues", turn_number: 2, mr_white_pending_player_id: null });
    toVoting(s, ctx);
    vote(s, ctx, [5, 5, 5, 5, null, 0]);
    expect(s.round!.mr_white_pending_player_id).toBe(idOf(s, 5));
    submitGuess(s, user(5), "petit noir", ctx);
    reviewGuess(s, user(0), true, ctx);
    expect(s.round!.winner_player_ids).toEqual([idOf(s, 5)]);
  });

  it("rejects a guess that never came and then checks the other victories", () => {
    const { s, ctx } = play([C, C, C, W], { guessSeconds: 30 });
    vote(s, ctx, [3, 3, 3, 0]);
    applyTimeout(s, { ...ctx, now: new Date(ctx.now.getTime() + 60_000) });
    expect(s.round!.winner_team).toBe("civilians");
  });
});

describe("leaving and kicking", () => {
  it("reveals a kicked player, drops their vote and those against them", () => {
    const { s, ctx } = play([C, C, C, C, U]);
    castVote(s, user(3), idOf(s, 1), ctx);
    castVote(s, user(1), idOf(s, 3), ctx);
    castVote(s, user(2), idOf(s, 4), ctx);
    kickPlayer(s, user(0), idOf(s, 3), ctx);
    expect(s.votes.map((v) => v.voter_player_id)).toEqual([idOf(s, 2)]);
    expect(viewFor(s, user(0), ctx.now)!.round!.seats[3]).toMatchObject({ alive: false, role: "civil" });
    expect(s.round!.phase).toBe("voting");
  });

  it("ends the round when the last impostor is kicked, without a guess", () => {
    const { s, ctx } = play([C, C, C, W]);
    kickPlayer(s, user(0), idOf(s, 3), ctx);
    expect(s.round!.winner_team).toBe("civilians");
  });

  it("passes the turn when the active speaker leaves, and the host role with it", () => {
    const ctx = seededCtx(8);
    const s = roundWith([C, C, C, C, U], ctx);
    forceNext(s, user(0), ctx);
    while (s.round!.active_player_id !== idOf(s, 0)) forceNext(s, user(0), ctx);
    removePlayer(s, playerOf(s, user(0)), ctx);
    expect(s.round!.active_player_id).not.toBe(idOf(s, 0));
    expect(s.room.host_user_id).toBe(user(1));
  });

  it("plays a new turn when a kick leaves one tied suspect", () => {
    const { s, ctx } = play([C, C, C, C, U]);
    vote(s, ctx, [1, 0, 1, 0, null]);
    kickPlayer(s, user(0), idOf(s, 1), ctx);
    expect(s.round).toMatchObject({ phase: "clues", turn_number: 2 });
  });

  it("lets someone claim the host role only after 60 s of absence", () => {
    const ctx = seededCtx();
    const s = roomWith(3, ctx);
    expect(() => claimHost(s, user(1), ctx)).toThrow("host_present");
    claimHost(s, user(1), { ...ctx, now: new Date(ctx.now.getTime() + 61_000) });
    expect(s.room.host_user_id).toBe(user(1));
  });
});

describe("room", () => {
  it("seats 8, then spectators, who take freed seats", () => {
    const ctx = seededCtx();
    const s = roomWith(9, ctx);
    expect(playerOf(s, user(8)).is_spectator).toBe(true);
    kickPlayer(s, user(0), idOf(s, 2), ctx);
    expect(playerOf(s, user(8)).is_spectator).toBe(false);
  });

  it("makes late joiners watch, then play the next round", () => {
    const { s, ctx } = play([C, C, U]);
    addPlayer(s, 3, ctx);
    const watching = viewFor(s, user(3), ctx.now)!;
    expect(watching.me.isSpectator).toBe(true);
    expect(watching.round!.me).toBeNull();
    vote(s, ctx, [1, 0, 1]);
    startRound(s, user(0), DRAW, ctx);
    expect(s.round_players).toHaveLength(4);
    expect(s.round!.round_number).toBe(2);
  });

  it("keeps seat and score when someone comes back", () => {
    const ctx = seededCtx();
    const s = roomWith(3, ctx);
    playerOf(s, user(1)).score = 6;
    removePlayer(s, playerOf(s, user(1)), ctx);
    joinRoom(s, { userId: user(1), name: "Back", avatar: "fox" }, ctx);
    expect(s.players).toHaveLength(3);
    expect(playerOf(s, user(1))).toMatchObject({ score: 6, display_name: "Back" });
  });

  it("falls back to Classic when a departure breaks a custom split", () => {
    const ctx = seededCtx();
    const s = roomWith(5, ctx);
    updateSettings(s, user(0), { preset: "custom", customUndercover: 0, customMrWhite: 2 });
    kickPlayer(s, user(0), idOf(s, 4), ctx);
    expect(s.room.settings.preset).toBe("classic");
    expect(s.room.notice!.code).toBe("preset_reset");
  });

  it("locks settings during a round and needs 3 players to start", () => {
    const { s, ctx } = play([C, C, U]);
    expect(() => updateSettings(s, user(0), { wordLanguage: "en" })).toThrow("settings_locked");
    expect(() => startRound(s, user(0), DRAW, ctx)).toThrow("wrong_phase");
    backToLobby(s, user(0), ctx);
    updateSettings(s, user(0), { wordLanguage: "en" });
    kickPlayer(s, user(0), idOf(s, 1), ctx);
    expect(() => startRound(s, user(0), DRAW, ctx)).toThrow("not_enough_players");
  });
});

describe("secrets", () => {
  const roles = [C, C, C, U, W];

  it("shows a civilian and an undercover the same payload but for the word", () => {
    const { s, ctx } = play(roles);
    const civil = viewFor(s, user(1), ctx.now)!.round!;
    const undercover = viewFor(s, user(3), ctx.now)!.round!;
    expect(civil.me).toEqual({ ...undercover.me!, card: { word: "Café", isMrWhite: false } });
    expect(undercover.me!.card).toEqual({ word: "Thé", isMrWhite: false });
    expect({ ...civil, me: null }).toEqual({ ...undercover, me: null });
  });

  it("never leaks a word, a living role or an open ballot in any phase before the summary", () => {
    const { s, ctx } = play(roles, { mystery: true, preset: "custom", customUndercover: 1, customMrWhite: 1 });
    castVote(s, user(3), idOf(s, 1), ctx);
    for (let n = 0; n < roles.length; n++) {
      const view = viewFor(s, user(n), ctx.now)!;
      const json = JSON.stringify(view);
      if (n !== 3) expect(json).not.toContain("Thé");
      if (n > 2) expect(json).not.toContain("Café");
      expect(json).not.toMatch(/"role":"/);
      expect(view.round!.impostors).toEqual({ total: 2, undercover: null, mrWhite: null });
      expect(view.round!.lastVote).toBeNull();
      expect(view.round!.seats[3].hasVoted).toBe(true);
      expect(view.round!.me!.votedFor).toBe(n === 3 ? idOf(s, 1) : null);
      if (n > 0) expect(view.room.settings.customUndercover).toBe(0);
    }
  });

  it("hides ballots of a closed vote in an anonymous room, and shows words at the end", () => {
    const { s, ctx } = play([C, C, U], { voteReveal: "anonymous" });
    vote(s, ctx, [1, 0, 1]);
    const view = viewFor(s, user(0), ctx.now)!.round!;
    expect(view.lastVote).toEqual({ ballots: null, totals: expect.any(Array) });
    expect(view.summary).toMatchObject({ civilWord: "Café", undercoverWord: "Thé" });
    expect(view.seats.map((p) => p.role)).toEqual([C, C, U]);
  });

  it("shows nothing to someone who is not in the room", () => {
    const { s, ctx } = play([C, C, U]);
    expect(viewFor(s, user(7), ctx.now)).toBeNull();
  });
});
