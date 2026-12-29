import { DEFAULT_SETTINGS, type Ctx, type Role, type Settings, type Snapshot } from "./types";
import { joinRoom } from "./room";
import { startRound } from "./engine";

/** Small deterministic generator (mulberry32). */
export function seededCtx(seed = 1): Ctx {
  let state = seed;
  let ids = 0;
  return {
    now: new Date("2026-01-01T00:00:00Z"),
    random: (max) => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) % max;
    },
    newId: () => `id-${seed}-${++ids}`,
  };
}

export const user = (n: number) => `user-${n}`;
export const DRAW = { pairId: "pair", civilWord: "Café", undercoverWord: "Thé", reset: false };

export function roomWith(players: number, ctx: Ctx, settings: Partial<Settings> = {}): Snapshot {
  const at = ctx.now.toISOString();
  const s: Snapshot = {
    room: {
      id: "room",
      code: "ABCD",
      status: "lobby",
      host_user_id: user(0),
      word_language: "fr",
      settings: { ...DEFAULT_SETTINGS, ...settings },
      current_round_id: null,
      notice: null,
      version: 1,
      created_at: at,
      updated_at: at,
    },
    players: [],
    round: null,
    round_players: [],
    clues: [],
    votes: [],
  };
  for (let i = 0; i < players; i++) addPlayer(s, i, ctx);
  return s;
}

export function addPlayer(s: Snapshot, n: number, ctx: Ctx): void {
  const later = { ...ctx, now: new Date(ctx.now.getTime() + n) };
  joinRoom(s, { userId: user(n), name: `P${n}`, avatar: "fox" }, later);
}

/** A started round with chosen roles: `roles[n]` belongs to `user(n)`. */
export function roundWith(roles: Role[], ctx: Ctx, settings: Partial<Settings> = {}): Snapshot {
  const s = roomWith(roles.length, ctx, settings);
  startRound(s, user(0), DRAW, ctx);
  s.round_players.forEach((seat, i) => {
    seat.role = roles[i];
    seat.assigned_word = { civil: "Café", undercover: "Thé", mr_white: null }[roles[i]];
  });
  s.round!.undercover_word = roles.includes("undercover") ? "Thé" : null;
  return s;
}

export const idOf = (s: Snapshot, n: number) => s.players.find((p) => p.user_id === user(n))!.id;
export const seatNo = (s: Snapshot, n: number) =>
  s.round_players.find((p) => p.user_id === user(n))!;
