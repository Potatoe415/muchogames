import { pickColor } from "./colors";
import { isValidSplit, splitFor } from "./roles";
import {
  GameError,
  MAX_PLAYERS,
  type Ctx,
  type Language,
  type PlayerRow,
  type Settings,
  type Snapshot,
} from "./types";
import { dropFromRound } from "./engine";

/** Who is in the room, who hosts it, its settings. */

/** How long the host must be gone before someone else may take over. */
export const HOST_AWAY_MS = 60_000;

export function members(s: Snapshot): PlayerRow[] {
  return s.players
    .filter((p) => !p.left_at)
    .sort((a, b) => a.joined_at.localeCompare(b.joined_at) || a.id.localeCompare(b.id));
}

export function activePlayers(s: Snapshot): PlayerRow[] {
  return members(s).filter((p) => !p.is_spectator);
}

export function playerOf(s: Snapshot, userId: string): PlayerRow {
  const player = s.players.find((p) => p.user_id === userId && !p.left_at);
  if (!player) throw new GameError("not_member");
  return player;
}

export function requireHost(s: Snapshot, userId: string): void {
  playerOf(s, userId);
  if (s.room.host_user_id !== userId) throw new GameError("host_only");
}

/** True while a round is being played: roles are out, settings are locked. */
export function isRoundRunning(s: Snapshot): boolean {
  return s.room.status === "playing" && s.round !== null && s.round.phase !== "summary";
}

/** Waiting spectators take the free seats, first come first served. */
export function promoteSpectators(s: Snapshot): void {
  let free = MAX_PLAYERS - activePlayers(s).length;
  for (const p of members(s)) {
    if (free <= 0) return;
    if (!p.is_spectator) continue;
    p.is_spectator = false;
    free -= 1;
  }
}

/** A custom split the remaining players cannot play falls back to Classic. */
export function resetInvalidPreset(s: Snapshot, ctx: Ctx): void {
  const players = activePlayers(s).length;
  if (isValidSplit(players, splitFor(players, s.room.settings))) return;
  s.room.settings = { ...s.room.settings, preset: "classic" };
  s.room.notice = { id: ctx.newId(), code: "preset_reset" };
}

export interface Joiner {
  userId: string;
  name: string;
  avatar: string;
}

export function joinRoom(s: Snapshot, joiner: Joiner, ctx: Ctx): void {
  const now = ctx.now.toISOString();
  const known = s.players.find((p) => p.user_id === joiner.userId);
  const seated = activePlayers(s).filter((p) => p !== known).length;
  if (known && !known.left_at) {
    known.display_name = joiner.name;
    return;
  }
  const isSpectator = s.room.status === "playing" || seated >= MAX_PLAYERS;
  const identity = {
    display_name: joiner.name,
    avatar: joiner.avatar,
    is_spectator: isSpectator,
    joined_at: now,
    left_at: null,
    last_seen_at: now,
  };
  if (known) {
    Object.assign(known, identity);
    return;
  }
  s.players.push({
    id: ctx.newId(),
    room_id: s.room.id,
    user_id: joiner.userId,
    color: pickColor(members(s).map((p) => p.color)),
    score: 0,
    ...identity,
  });
}

/** Leaving on purpose and being kicked end the same way. */
export function removePlayer(s: Snapshot, player: PlayerRow, ctx: Ctx): void {
  player.left_at = ctx.now.toISOString();
  if (s.room.host_user_id === player.user_id) {
    const heir = members(s)[0];
    if (heir) s.room.host_user_id = heir.user_id;
  }
  dropFromRound(s, player.id, ctx);
  if (isRoundRunning(s)) return;
  if (s.room.status === "lobby") promoteSpectators(s);
  resetInvalidPreset(s, ctx);
}

export function kickPlayer(s: Snapshot, userId: string, targetId: string, ctx: Ctx): void {
  requireHost(s, userId);
  const target = members(s).find((p) => p.id === targetId);
  if (!target) return; // Already gone (double tap).
  if (target.user_id === userId) throw new GameError("invalid_target");
  removePlayer(s, target, ctx);
}

export function transferHost(s: Snapshot, userId: string, targetId: string): void {
  requireHost(s, userId);
  const target = members(s).find((p) => p.id === targetId);
  if (!target) throw new GameError("invalid_target");
  s.room.host_user_id = target.user_id;
}

export function isHostAway(s: Snapshot, now: Date): boolean {
  const host = members(s).find((p) => p.user_id === s.room.host_user_id);
  return !host || now.getTime() - new Date(host.last_seen_at).getTime() > HOST_AWAY_MS;
}

export function claimHost(s: Snapshot, userId: string, ctx: Ctx): void {
  playerOf(s, userId);
  if (s.room.host_user_id === userId) return;
  if (!isHostAway(s, ctx.now)) throw new GameError("host_present");
  s.room.host_user_id = userId;
}

export function resetScores(s: Snapshot, userId: string): void {
  requireHost(s, userId);
  for (const p of s.players) p.score = 0;
}

export function backToLobby(s: Snapshot, userId: string, ctx: Ctx): void {
  requireHost(s, userId);
  s.room.status = "lobby";
  promoteSpectators(s);
  resetInvalidPreset(s, ctx);
}

export function updateSettings(
  s: Snapshot,
  userId: string,
  patch: Partial<Settings> & { wordLanguage?: Language },
): void {
  requireHost(s, userId);
  if (isRoundRunning(s)) throw new GameError("settings_locked");
  const { wordLanguage, ...changes } = patch;
  const settings = { ...s.room.settings, ...changes };
  const players = activePlayers(s).length;
  if (!isValidSplit(players, splitFor(players, settings))) throw new GameError("invalid_split");
  s.room.settings = settings;
  if (wordLanguage) s.room.word_language = wordLanguage;
}
