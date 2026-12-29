import { firstTurnOrder, dealRoles, nextTurnOrder, splitFor } from "./roles";
import {
  isPictureRound,
  leaveWhileWriting,
  passWriting,
  playCard,
  settlePictureVote,
} from "./pictures";
import { evaluateVictory, POINTS, tallyVotes, winnersOf } from "./rules";
import { isSameWord, type Draw } from "./words";
import {
  CARDS_TO_PLAY,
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

export function requirePhase(s: Snapshot, ...phases: RoundRow["phase"][]): RoundRow {
  const round = requireRound(s);
  if (!phases.includes(round.phase)) throw new GameError("wrong_phase");
  return round;
}

export function seatOf(s: Snapshot, playerId: string): RoundPlayerRow {
  const seat = s.round_players.find((p) => p.room_player_id === playerId);
  if (!seat) throw new GameError("not_in_round");
  return seat;
}

export function aliveSeat(s: Snapshot, userId: string): RoundPlayerRow {
  const seat = seatOf(s, playerOf(s, userId).id);
  if (!seat.is_alive) throw new GameError("eliminated");
  return seat;
}

export function aliveIds(s: Snapshot): Set<string> {
  return new Set(s.round_players.filter((p) => p.is_alive).map((p) => p.room_player_id));
}

function deadline(ctx: Ctx, seconds: number, extra = 0): string | null {
  return seconds > 0 ? new Date(ctx.now.getTime() + (seconds + extra) * 1000).toISOString() : null;
}

export function announce(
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

/** Who plays the round about to start. */
export function seatPlayers(s: Snapshot, userId: string, redraw: boolean): PlayerRow[] {
  requireHost(s, userId);
  if (redraw ? s.room.status !== "playing" : !canStart(s)) throw new GameError("wrong_phase");
  promoteSpectators(s);
  const seated = activePlayers(s);
  if (seated.length < MIN_PLAYERS) throw new GameError("not_enough_players");
  return seated;
}

/** `redraw` throws the current round away and deals a new one. */
export function startRound(s: Snapshot, userId: string, draw: Draw, ctx: Ctx, redraw = false): void {
  const seated = seatPlayers(s, userId, redraw);
  resetInvalidPreset(s, ctx);
  const roles = dealRoles(seated.length, splitFor(seated.length, s.room.settings), ctx.random);
  const words = { civil: draw.civilWord, undercover: draw.undercoverWord, mr_white: null };
  const round = newRound(s, ctx, redraw);
  const seats = seated.map((p, i) => newSeat(round.id, p, roles[i], words[roles[i]], ctx));
  round.turn_order = firstTurnOrder(seats, s.room.settings.mrWhiteNotFirst, ctx.random);
  round.word_pair_id = draw.pairId;
  round.civil_word = draw.civilWord;
  round.undercover_word = roles.includes("undercover") ? draw.undercoverWord : null;
  openRound(s, round, seats);
  if (draw.reset) s.room.notice = { id: ctx.newId(), code: "words_reset" };
}

export function openRound(s: Snapshot, round: RoundRow, seats: RoundPlayerRow[]): void {
  s.round = round;
  s.round_players = seats;
  s.clues = [];
  s.votes = [];
  s.room.status = "playing";
  s.room.current_round_id = round.id;
}

export function newSeat(
  roundId: string,
  player: PlayerRow,
  role: RoundPlayerRow["role"],
  word: string | null,
  ctx: Ctx,
): RoundPlayerRow {
  return {
    id: ctx.newId(),
    round_id: roundId,
    room_player_id: player.id,
    user_id: player.user_id,
    role,
    assigned_word: word,
    hand: null,
    is_alive: true,
    is_ready: false,
    eliminated_at_turn: null,
    points_awarded: 0,
  };
}

/** Without its words and its order of play: the caller sets them. */
export function newRound(s: Snapshot, ctx: Ctx, redraw: boolean): RoundRow {
  const now = ctx.now.toISOString();
  return {
    id: ctx.newId(),
    room_id: s.room.id,
    round_number: (s.round?.round_number ?? 0) + (redraw ? 0 : 1),
    phase: "reveal",
    turn_number: 1,
    consecutive_blank_turns: 0,
    turn_order: [],
    active_player_id: null,
    tied_player_ids: null,
    phase_ends_at: null,
    word_pair_id: null,
    civil_word: "",
    undercover_word: null,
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

export function nextSpeaker(s: Snapshot, ctx: Ctx): void {
  const round = requireRound(s);
  const alive = aliveIds(s);
  const from = round.turn_order.indexOf(round.active_player_id ?? "");
  const next = round.turn_order.slice(from + 1).find((id) => alive.has(id));
  if (!next) return endLap(s, ctx);
  round.active_player_id = next;
  const { clueSeconds, debateSeconds } = s.room.settings;
  round.phase_ends_at = deadline(ctx, round.phase === "explain" ? debateSeconds : clueSeconds);
}

/** `turn_number` counts laps of the table and settings are locked during a round,
 *  so with two clues per vote every odd turn is followed by another lap. */
function endLap(s: Snapshot, ctx: Ctx): void {
  const round = requireRound(s);
  if (round.phase === "explain") return beginVoting(s);
  const pictures = isPictureRound(s);
  const laps = pictures ? CARDS_TO_PLAY : s.room.settings.cluesPerVote;
  if (round.turn_number % laps !== 0) {
    round.turn_number += 1;
    return beginClues(s, ctx);
  }
  if (pictures) beginExplain(s, ctx);
  else beginDebate(s, ctx);
}

/** The word is out: each player in turn explains their two cards. */
function beginExplain(s: Snapshot, ctx: Ctx): void {
  const round = requireRound(s);
  const alive = aliveIds(s);
  round.phase = "explain";
  round.active_player_id = round.turn_order.find((id) => alive.has(id)) ?? null;
  round.phase_ends_at = deadline(ctx, s.room.settings.debateSeconds);
}

export function submitClue(s: Snapshot, userId: string, text: string, ctx: Ctx): void {
  const round = requirePhase(s, "clues");
  const pictures = isPictureRound(s);
  if (!pictures && s.room.settings.clueMode !== "written") throw new GameError("wrong_phase");
  const seat = aliveSeat(s, userId);
  if (round.active_player_id !== seat.room_player_id) throw new GameError("not_your_turn");
  if (pictures) return playCard(s, seat, text, ctx);
  const clue = text.trim().replace(/\s+/g, " ");
  const words = clue === "" ? 0 : clue.split(" ").length;
  if (words < 1 || words > 3) throw new GameError("invalid_clue");
  addClue(s, seat, clue, ctx);
}

/** Records it and passes the turn. */
export function addClue(s: Snapshot, seat: RoundPlayerRow, text: string, ctx: Ctx): void {
  const round = requireRound(s);
  s.clues.push({
    id: ctx.newId(),
    round_id: round.id,
    turn_number: round.turn_number,
    room_player_id: seat.room_player_id,
    clue_text: text,
    created_at: ctx.now.toISOString(),
  });
  nextSpeaker(s, ctx);
}

/** "Done / next player" (speaker or host) and "Start voting" (host). */
export function advance(s: Snapshot, userId: string, ctx: Ctx): void {
  const round = requirePhase(s, "clues", "explain", "debate");
  const isSpeaker = round.active_player_id === playerOf(s, userId).id;
  // A speaker who has a clue to write or a card to play: only the host may skip them.
  const owesClue = round.phase === "clues" && (isPictureRound(s) || s.room.settings.clueMode === "written");
  if (!isSpeaker || owesClue) requireHost(s, userId);
  if (round.phase === "debate") beginVoting(s);
  else nextSpeaker(s, ctx);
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
  if (isPictureRound(s) && (tiebreak || leaders.length < 2)) {
    return settlePictureVote(s, leaders.length === 1 ? leaders[0] : null, ctx);
  }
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

export function submitGuess(s: Snapshot, userId: string, text: string): void {
  const round = requirePhase(s, "mr_white_guess");
  if (round.mr_white_pending_player_id !== playerOf(s, userId).id) throw new GameError("not_your_turn");
  if (round.mr_white_needs_host_review) return; // Double tap.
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

export function finish(s: Snapshot, team: WinnerTeam): void {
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
  const round = requireRound(s);
  if (round.phase === "summary") throw new GameError("wrong_phase");
  if (round.phase === "writing") passWriting(s);
  else if (round.phase === "reveal") beginClues(s, ctx);
  else if (round.phase === "clues" || round.phase === "explain") nextSpeaker(s, ctx);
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
  if (round.phase === "clues" || round.phase === "explain") nextSpeaker(s, ctx);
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
  if (round.phase === "writing") return leaveWhileWriting(s, playerId);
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
  const speaking = round.phase === "clues" || round.phase === "explain";
  if (speaking && round.active_player_id === playerId) return nextSpeaker(s, ctx);
  if (round.phase === "tiebreak" && round.tied_player_ids?.includes(playerId)) {
    round.tied_player_ids = round.tied_player_ids.filter((id) => id !== playerId);
    if (round.tied_player_ids.length < 2) {
      // One suspect left is no longer a tie: they are it, or play another turn.
      return isPictureRound(s) ? settlePictureVote(s, round.tied_player_ids[0], ctx) : beginNextTurn(s, ctx);
    }
  }
  if (round.phase === "voting" || round.phase === "tiebreak") closeVoteWhenComplete(s, ctx);
}
