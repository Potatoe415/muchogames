import { firstTurnOrder, dealRoles, nextTurnOrder, splitFor } from "./roles";
import { evaluateVictory, POINTS, tallyVotes, winnersOf } from "./rules";
import { guessOptions, isPicture } from "./pictures";
import { isSameWord, type Draw } from "./words";
import {
  GameError,
  MIN_PLAYERS,
  type Ctx,
  type PlayerRow,
  type RoundEvent,
  type RoundPlayerRow,
  type RoundRow,
  type Snapshot,
  type WinnerTeam,
} from "./types";
import { activePlayers, playerOf, promoteSpectators, requireHost, resetInvalidPreset } from "./room";

/** State machine of one round. Every function edits the snapshot it is given
 *  (freshly loaded for each attempt) and throws `GameError` on a refused move.
 *  The caller persists the result atomically, or drops it on a conflict. */

/** Extra time before the first clue timer, while the vote result is on screen. */
const RESULT_GRACE_SECONDS = 6;
/** Votes without an elimination before a tie is settled at random. */
const MAX_BLANK_TURNS = 2;

export function requireRound(s: Snapshot): RoundRow {
  if (s.room.status !== "playing" || !s.round) throw new GameError("no_active_round");
  return s.round;
}

function requirePhase(s: Snapshot, ...phases: RoundRow["phase"][]): RoundRow {
  const round = requireRound(s);
  if (!phases.includes(round.phase)) throw new GameError("wrong_phase");
  return round;
}

function seatOf(s: Snapshot, playerId: string): RoundPlayerRow {
  const seat = s.round_players.find((p) => p.room_player_id === playerId);
  if (!seat) throw new GameError("not_in_round");
  return seat;
}

function aliveSeat(s: Snapshot, userId: string): RoundPlayerRow {
  const seat = seatOf(s, playerOf(s, userId).id);
  if (!seat.is_alive) throw new GameError("eliminated");
  return seat;
}

function aliveIds(s: Snapshot): Set<string> {
  return new Set(s.round_players.filter((p) => p.is_alive).map((p) => p.room_player_id));
}

function deadline(ctx: Ctx, seconds: number, extra = 0): string | null {
  return seconds > 0 ? new Date(ctx.now.getTime() + (seconds + extra) * 1000).toISOString() : null;
}

function announce(
  s: Snapshot,
  ctx: Ctx,
  kind: RoundEvent["kind"],
  playerId: string | null,
  tiebreak = false,
): void {
  const round = requireRound(s);
  round.last_event = { id: ctx.newId(), kind, turn: round.turn_number, tiebreak, playerId };
}

// ---------------------------------------------------------------- start

export function canStart(s: Snapshot): boolean {
  return s.room.status === "lobby" || s.round?.phase === "summary";
}

/** `redraw` throws the current round away and deals a new one. */
export function startRound(s: Snapshot, userId: string, draw: Draw, ctx: Ctx, redraw = false): void {
  requireHost(s, userId);
  if (redraw ? s.room.status !== "playing" : !canStart(s)) throw new GameError("wrong_phase");
  promoteSpectators(s);
  resetInvalidPreset(s, ctx);
  const seated = activePlayers(s);
  if (seated.length < MIN_PLAYERS) throw new GameError("not_enough_players");
  const roles = dealRoles(seated.length, splitFor(seated.length, s.room.settings), ctx.random);
  const number = (s.round?.round_number ?? 0) + (redraw ? 0 : 1);
  const roundId = ctx.newId();
  s.round_players = seated.map((p, i) => newSeat(roundId, p, roles[i], draw, ctx));
  s.round = newRound(s, roundId, number, draw, ctx);
  s.clues = [];
  s.votes = [];
  s.room.status = "playing";
  s.room.current_round_id = roundId;
  if (draw.reset) s.room.notice = { id: ctx.newId(), code: "words_reset" };
}

function newSeat(
  roundId: string,
  player: PlayerRow,
  role: RoundPlayerRow["role"],
  draw: Draw,
  ctx: Ctx,
): RoundPlayerRow {
  const words = { civil: draw.civilWord, undercover: draw.undercoverWord, mr_white: null };
  return {
    id: ctx.newId(),
    round_id: roundId,
    room_player_id: player.id,
    user_id: player.user_id,
    role,
    assigned_word: words[role],
    is_alive: true,
    is_ready: false,
    eliminated_at_turn: null,
    points_awarded: 0,
  };
}

function newRound(s: Snapshot, id: string, number: number, draw: Draw, ctx: Ctx): RoundRow {
  const now = ctx.now.toISOString();
  const hasUndercover = s.round_players.some((p) => p.role === "undercover");
  return {
    id,
    room_id: s.room.id,
    round_number: number,
    phase: "reveal",
    turn_number: 1,
    consecutive_blank_turns: 0,
    turn_order: firstTurnOrder(s.round_players, s.room.settings.mrWhiteNotFirst, ctx.random),
    active_player_id: null,
    tied_player_ids: null,
    phase_ends_at: null,
    word_pair_id: draw.pairId,
    civil_word: draw.civilWord,
    undercover_word: hasUndercover ? draw.undercoverWord : null,
    mr_white_pending_player_id: null,
    mr_white_guess_text: null,
    mr_white_needs_host_review: false,
    winner_team: null,
    winner_player_ids: null,
    last_event: null,
    created_at: now,
    updated_at: now,
  };
}

// ---------------------------------------------------------------- reveal

export function markReady(s: Snapshot, userId: string, ctx: Ctx): void {
  requirePhase(s, "reveal");
  aliveSeat(s, userId).is_ready = true;
  startCluesWhenReady(s, ctx);
}

function startCluesWhenReady(s: Snapshot, ctx: Ctx): void {
  if (s.round_players.every((p) => !p.is_alive || p.is_ready)) beginClues(s, ctx);
}

// ---------------------------------------------------------------- clues

function beginClues(s: Snapshot, ctx: Ctx, grace = 0): void {
  const round = requireRound(s);
  const alive = aliveIds(s);
  round.phase = "clues";
  round.turn_order = round.turn_order.filter((id) => alive.has(id));
  round.active_player_id = round.turn_order[0];
  round.tied_player_ids = null;
  round.phase_ends_at = deadline(ctx, s.room.settings.clueSeconds, grace);
}

function nextSpeaker(s: Snapshot, ctx: Ctx): void {
  const round = requireRound(s);
  const alive = aliveIds(s);
  const from = round.turn_order.indexOf(round.active_player_id ?? "");
  const next = round.turn_order.slice(from + 1).find((id) => alive.has(id));
  if (!next) return endLap(s, ctx);
  round.active_player_id = next;
  round.phase_ends_at = deadline(ctx, s.room.settings.clueSeconds);
}

/** `turn_number` counts laps of the table and settings are locked during a round,
 *  so with two clues per vote every odd turn is followed by another lap. */
function endLap(s: Snapshot, ctx: Ctx): void {
  const round = requireRound(s);
  if (round.turn_number % s.room.settings.cluesPerVote === 0) return beginDebate(s, ctx);
  round.turn_number += 1;
  beginClues(s, ctx);
}

export function submitClue(s: Snapshot, userId: string, text: string, ctx: Ctx): void {
  const round = requirePhase(s, "clues");
  if (s.room.settings.clueMode !== "written") throw new GameError("wrong_phase");
  const seat = aliveSeat(s, userId);
  if (round.active_player_id !== seat.room_player_id) throw new GameError("not_your_turn");
  const clue = text.trim().replace(/\s+/g, " ");
  const words = clue === "" ? 0 : clue.split(" ").length;
  if (words < 1 || words > 3) throw new GameError("invalid_clue");
  s.clues.push({
    id: ctx.newId(),
    round_id: round.id,
    turn_number: round.turn_number,
    room_player_id: seat.room_player_id,
    clue_text: clue,
    created_at: ctx.now.toISOString(),
  });
  nextSpeaker(s, ctx);
}

/** "Done / next player" (speaker or host) and "Start voting" (host). */
export function advance(s: Snapshot, userId: string, ctx: Ctx): void {
  const round = requirePhase(s, "clues", "debate");
  const isSpeaker = round.phase === "clues" && round.active_player_id === playerOf(s, userId).id;
  // In written mode the speaker sends a clue; only the host may skip them.
  if (!isSpeaker || s.room.settings.clueMode === "written") requireHost(s, userId);
  if (round.phase === "clues") nextSpeaker(s, ctx);
  else beginVoting(s);
}

// ---------------------------------------------------------------- debate + votes

function beginDebate(s: Snapshot, ctx: Ctx): void {
  const round = requireRound(s);
  round.phase = "debate";
  round.active_player_id = null;
  round.phase_ends_at = deadline(ctx, s.room.settings.debateSeconds);
}

function beginVoting(s: Snapshot): void {
  const round = requireRound(s);
  round.phase = "voting";
  round.active_player_id = null;
  round.phase_ends_at = null;
}

function currentVotes(s: Snapshot) {
  const round = requireRound(s);
  const tiebreak = round.phase === "tiebreak";
  return s.votes.filter((v) => v.turn_number === round.turn_number && v.is_tiebreak === tiebreak);
}

export function castVote(s: Snapshot, userId: string, targetId: string, ctx: Ctx): void {
  const round = requirePhase(s, "voting", "tiebreak");
  const voter = aliveSeat(s, userId).room_player_id;
  if (currentVotes(s).some((v) => v.voter_player_id === voter)) return; // Double tap.
  if (targetId === voter) throw new GameError("self_vote");
  if (!aliveIds(s).has(targetId)) throw new GameError("invalid_target");
  if (round.phase === "tiebreak" && !round.tied_player_ids?.includes(targetId)) {
    throw new GameError("invalid_target");
  }
  s.votes.push({
    id: ctx.newId(),
    round_id: round.id,
    turn_number: round.turn_number,
    is_tiebreak: round.phase === "tiebreak",
    voter_player_id: voter,
    target_player_id: targetId,
    created_at: ctx.now.toISOString(),
  });
  closeVoteWhenComplete(s, ctx);
}

function closeVoteWhenComplete(s: Snapshot, ctx: Ctx): void {
  if (currentVotes(s).length >= aliveIds(s).size) closeVote(s, ctx);
}

/** Missing votes count as abstentions. */
function closeVote(s: Snapshot, ctx: Ctx): void {
  const round = requireRound(s);
  const { leaders } = tallyVotes(currentVotes(s));
  const tiebreak = round.phase === "tiebreak";
  if (leaders.length === 1) return eliminate(s, leaders[0], "eliminated", ctx);
  if (tiebreak) return settleTiebreak(s, leaders.length ? leaders : round.tied_player_ids!, ctx);
  if (leaders.length === 0) {
    announce(s, ctx, "blank", null);
    round.consecutive_blank_turns += 1;
    return beginNextTurn(s, ctx);
  }
  announce(s, ctx, "tie", null);
  round.phase = "tiebreak";
  round.tied_player_ids = leaders;
}

function settleTiebreak(s: Snapshot, tied: string[], ctx: Ctx): void {
  const round = requireRound(s);
  round.consecutive_blank_turns += 1;
  if (round.consecutive_blank_turns >= MAX_BLANK_TURNS) {
    return eliminate(s, tied[ctx.random(tied.length)], "random", ctx);
  }
  announce(s, ctx, "blank", null, true);
  beginNextTurn(s, ctx);
}

function beginNextTurn(s: Snapshot, ctx: Ctx): void {
  const round = requireRound(s);
  round.turn_number += 1;
  round.turn_order = nextTurnOrder(round.turn_order, aliveIds(s));
  beginClues(s, ctx, RESULT_GRACE_SECONDS);
}

function eliminate(s: Snapshot, playerId: string, kind: "eliminated" | "random", ctx: Ctx): void {
  const round = requireRound(s);
  const seat = seatOf(s, playerId);
  announce(s, ctx, kind, playerId, round.phase === "tiebreak");
  seat.is_alive = false;
  seat.eliminated_at_turn = round.turn_number;
  round.consecutive_blank_turns = 0;
  round.tied_player_ids = null;
  if (seat.role !== "mr_white") return endOrContinue(s, ctx);
  round.phase = "mr_white_guess";
  round.mr_white_pending_player_id = playerId;
  round.mr_white_guess_text = null;
  round.mr_white_needs_host_review = false;
  round.phase_ends_at = deadline(ctx, s.room.settings.guessSeconds, RESULT_GRACE_SECONDS);
}

function endOrContinue(s: Snapshot, ctx: Ctx): void {
  const team = evaluateVictory(s.round_players);
  if (team) finish(s, team);
  else beginNextTurn(s, ctx);
}

// ---------------------------------------------------------------- Mr. White's guess

export function submitGuess(s: Snapshot, userId: string, text: string, ctx: Ctx): void {
  const round = requirePhase(s, "mr_white_guess");
  if (round.mr_white_pending_player_id !== playerOf(s, userId).id) throw new GameError("not_your_turn");
  if (round.mr_white_needs_host_review) return; // Double tap.
  if (isPicture(round.civil_word)) {
    const seat = seatOf(s, round.mr_white_pending_player_id);
    if (!guessOptions(round, seat.id).includes(text)) throw new GameError("invalid_target");
    // Picked from a list: right or wrong, nothing for the host to judge.
    return text === round.civil_word ? finish(s, "mr_white") : rejectGuess(s, ctx);
  }
  round.mr_white_guess_text = text.trim();
  round.phase_ends_at = null;
  if (isSameWord(text, round.civil_word)) finish(s, "mr_white");
  else round.mr_white_needs_host_review = true;
}

export function reviewGuess(s: Snapshot, userId: string, accept: boolean, ctx: Ctx): void {
  requireHost(s, userId);
  const round = requirePhase(s, "mr_white_guess");
  if (!round.mr_white_needs_host_review) throw new GameError("wrong_phase");
  if (accept) finish(s, "mr_white");
  else rejectGuess(s, ctx);
}

function rejectGuess(s: Snapshot, ctx: Ctx): void {
  const round = requireRound(s);
  announce(s, ctx, "guess_failed", round.mr_white_pending_player_id);
  round.mr_white_pending_player_id = null;
  round.mr_white_needs_host_review = false;
  endOrContinue(s, ctx);
}

// ---------------------------------------------------------------- end

function finish(s: Snapshot, team: WinnerTeam): void {
  const round = requireRound(s);
  const winners = winnersOf(team, s.round_players, round.mr_white_pending_player_id);
  round.phase = "summary";
  round.winner_team = team;
  round.winner_player_ids = winners;
  round.active_player_id = null;
  round.tied_player_ids = null;
  round.phase_ends_at = null;
  round.mr_white_needs_host_review = false;
  if (!s.room.settings.scoring) return;
  for (const seat of s.round_players) {
    if (!winners.includes(seat.room_player_id)) continue;
    seat.points_awarded = POINTS[team];
    const player = s.players.find((p) => p.id === seat.room_player_id);
    if (player) player.score += POINTS[team];
  }
}

// ---------------------------------------------------------------- host + clock

/** "Force next": moves any phase on, whoever is missing. */
export function forceNext(s: Snapshot, userId: string, ctx: Ctx): void {
  requireHost(s, userId);
  const round = requirePhase(s, "reveal", "clues", "debate", "voting", "tiebreak", "mr_white_guess");
  if (round.phase === "reveal") beginClues(s, ctx);
  else if (round.phase === "clues") nextSpeaker(s, ctx);
  else if (round.phase === "debate") beginVoting(s);
  else if (round.phase === "mr_white_guess") rejectGuess(s, ctx);
  else closeVote(s, ctx);
}

export function isExpired(s: Snapshot, now: Date): boolean {
  const endsAt = s.room.status === "playing" ? s.round?.phase_ends_at : null;
  return !!endsAt && new Date(endsAt).getTime() <= now.getTime();
}

/** Applies a deadline that has passed. False when there is none. */
export function applyTimeout(s: Snapshot, ctx: Ctx): boolean {
  if (!isExpired(s, ctx.now)) return false;
  const round = requireRound(s);
  round.phase_ends_at = null;
  if (round.phase === "clues") nextSpeaker(s, ctx);
  else if (round.phase === "debate") beginVoting(s);
  else if (round.phase === "mr_white_guess") rejectGuess(s, ctx);
  return true;
}

/** A player left or was kicked: out of the round, role shown, no guess. */
export function dropFromRound(s: Snapshot, playerId: string, ctx: Ctx): void {
  if (s.room.status !== "playing" || !s.round || s.round.phase === "summary") return;
  const round = s.round;
  if (round.phase === "mr_white_guess" && round.mr_white_pending_player_id === playerId) {
    return rejectGuess(s, ctx);
  }
  const seat = s.round_players.find((p) => p.room_player_id === playerId);
  if (!seat?.is_alive) return;
  const votesBefore = currentVotes(s);
  announce(s, ctx, "left", playerId);
  seat.is_alive = false;
  seat.eliminated_at_turn = round.turn_number;
  // Mr. White may still be guessing: the round is judged after his answer.
  if (round.phase === "mr_white_guess") return;
  const team = evaluateVictory(s.round_players);
  if (team) return finish(s, team);
  s.votes = s.votes.filter(
    (v) => !votesBefore.includes(v) || (v.voter_player_id !== playerId && v.target_player_id !== playerId),
  );
  resumePhaseWithout(s, playerId, ctx);
}

function resumePhaseWithout(s: Snapshot, playerId: string, ctx: Ctx): void {
  const round = requireRound(s);
  if (round.phase === "reveal") return startCluesWhenReady(s, ctx);
  if (round.phase === "clues" && round.active_player_id === playerId) return nextSpeaker(s, ctx);
  if (round.phase === "tiebreak" && round.tied_player_ids?.includes(playerId)) {
    round.tied_player_ids = round.tied_player_ids.filter((id) => id !== playerId);
    // One suspect left is no longer a tie: play another turn.
    if (round.tied_player_ids.length < 2) return beginNextTurn(s, ctx);
  }
  if (round.phase === "voting" || round.phase === "tiebreak") closeVoteWhenComplete(s, ctx);
}
