import {
  addClue,
  aliveIds,
  announce,
  finish,
  newRound,
  newSeat,
  openRound,
  requirePhase,
  requireRound,
  seatOf,
  seatPlayers,
} from "./engine";
import { playerOf } from "./room";
import { shuffle } from "./roles";
import { GameError, MIN_PLAYERS, type Ctx, type RoundPlayerRow, type Snapshot } from "./types";

/** The picture variant. A player writes a word, everyone gets it but one (Mr.
 *  White). Twice round the table, each plays the card of their hand that suits
 *  the word best. Then the word is told, each explains their cards, and a single
 *  vote decides. The phases it shares with a word round are in `engine.ts`. */

const HAND_SIZE = 6;
/** `public/undercover/img-000.webp` to `img-098.webp`. */
export const DECK = Array.from({ length: 99 }, (_, n) => `img-${String(n).padStart(3, "0")}`);

export function isPictureRound(s: Snapshot): boolean {
  return s.round_players.some((p) => p.hand);
}

export function startPictureRound(s: Snapshot, userId: string, ctx: Ctx, redraw = false): void {
  const seated = seatPlayers(s, userId, redraw);
  const round = newRound(s, ctx, redraw);
  // Fresh hands every round. Twice 8 hands fit in the deck: none comes back at once.
  const before = new Set(s.round_players.flatMap((p) => p.hand ?? []));
  const cards = shuffle(DECK.filter((id) => !before.has(id)), ctx.random);
  const seats = seated.map((player, i) => ({
    ...newSeat(round.id, player, "civil", null, ctx),
    hand: cards.slice(i * HAND_SIZE, (i + 1) * HAND_SIZE),
  }));
  const ids = seated.map((p) => p.id);
  const last = s.round ? ids.indexOf(s.round.turn_order[0]) : ctx.random(ids.length);
  const first = redraw && last >= 0 ? last : (last + 1) % ids.length;
  round.phase = "writing";
  round.turn_order = [...ids.slice(first), ...ids.slice(0, first)];
  round.active_player_id = ids[first]; // Writes the word, then plays first.
  openRound(s, round, seats);
}

/** Mr. White is only drawn now, so the writer can never be the one. */
export function submitWord(s: Snapshot, userId: string, word: string, ctx: Ctx): void {
  const round = requirePhase(s, "writing");
  const writer = seatOf(s, playerOf(s, userId).id);
  if (round.active_player_id !== writer.room_player_id) throw new GameError("not_your_turn");
  const alive = s.round_players.filter((p) => p.is_alive);
  for (const seat of alive) seat.assigned_word = word;
  const others = alive.filter((p) => p !== writer);
  const mrWhite = others[ctx.random(others.length)];
  mrWhite.role = "mr_white";
  mrWhite.assigned_word = null;
  writer.is_ready = true;
  round.civil_word = word;
  round.phase = "reveal";
  round.active_player_id = null;
}

/** The next player writes the word instead. */
export function passWriting(s: Snapshot): void {
  const round = requireRound(s);
  const alive = aliveIds(s);
  const [writer, ...others] = round.turn_order;
  round.turn_order = [...others, writer].filter((id) => alive.has(id));
  round.active_player_id = round.turn_order[0];
}

/** Nobody has a role yet: the round goes on, or is called off. */
export function leaveWhileWriting(s: Snapshot, playerId: string): void {
  if (aliveIds(s).size < MIN_PLAYERS) s.room.status = "lobby";
  else if (requireRound(s).active_player_id === playerId) passWriting(s);
}

export function handLeft(s: Snapshot, seat: RoundPlayerRow): string[] {
  const played = s.clues.filter((c) => c.room_player_id === seat.room_player_id).map((c) => c.clue_text);
  return (seat.hand ?? []).filter((id) => !played.includes(id));
}

export function playCard(s: Snapshot, seat: RoundPlayerRow, card: string, ctx: Ctx): void {
  if (!handLeft(s, seat).includes(card)) throw new GameError("invalid_target");
  addClue(s, seat, card, ctx);
}

/** Null: nobody was singled out, Mr. White gets away. */
export function settlePictureVote(s: Snapshot, suspectId: string | null, ctx: Ctx): void {
  const round = requireRound(s);
  announce(s, ctx, suspectId ? "eliminated" : "blank", suspectId, round.phase === "tiebreak");
  if (!suspectId) return finish(s, "impostors");
  const suspect = seatOf(s, suspectId);
  suspect.is_alive = false;
  suspect.eliminated_at_turn = round.turn_number;
  finish(s, suspect.role === "mr_white" ? "civilians" : "impostors");
}
