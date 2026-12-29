import { handLeft, isPictureRound } from "./pictures";
import { isHostAway, members } from "./room";
import { countAlive, tallyVotes } from "./rules";
import type {
  Language,
  Notice,
  Phase,
  Role,
  RoundEvent,
  Settings,
  Snapshot,
  VoteRow,
  WinnerTeam,
} from "./types";

export interface PlayerView {
  id: string;
  name: string;
  avatar: string;
  color: string;
  score: number;
  isSpectator: boolean;
  isHost: boolean;
}

export interface SeatView {
  id: string;
  name: string;
  avatar: string;
  color: string;
  score: number;
  alive: boolean;
  ready: boolean;
  hasVoted: boolean;
  /** Only once eliminated, or for everyone in the summary. */
  role: Role | null;
  eliminatedTurn: number | null;
  points: number;
}

export interface VoteResultView {
  totals: { playerId: string; count: number }[];
  /** Null when the room votes anonymously. */
  ballots: { voterId: string; targetId: string }[] | null;
}

export interface RoundView {
  id: string;
  number: number;
  phase: Phase;
  /** Picture round: the clues are ids of cards played. */
  pictures: boolean;
  /** The word of a picture round, once it is told to the whole table. */
  publicWord: string | null;
  turn: number;
  endsAt: string | null;
  activePlayerId: string | null;
  tiedIds: string[];
  order: string[];
  /** The split stays null in Mystery Mode. */
  impostors: { total: number; undercover: number | null; mrWhite: number | null };
  seats: SeatView[];
  clues: { turn: number; playerId: string; text: string }[];
  event: RoundEvent | null;
  lastVote: VoteResultView | null;
  guess: { playerId: string; text: string | null; needsReview: boolean } | null;
  me: {
    /** All an alive player may ever learn about their own card. */
    card: { word: string | null; isMrWhite: boolean };
    /** Picture round: the cards not played yet. */
    hand: string[];
    alive: boolean;
    ready: boolean;
    votedFor: string | null;
  } | null;
  summary: {
    winner: WinnerTeam;
    winnerIds: string[];
    civilWord: string;
    undercoverWord: string | null;
  } | null;
}

export interface RoomView {
  version: number;
  serverNow: string;
  me: { playerId: string; isHost: boolean; isSpectator: boolean };
  room: {
    id: string;
    code: string;
    status: "lobby" | "playing";
    wordLanguage: Language;
    settings: Settings;
    notice: Notice | null;
    roundId: string | null;
    hostAway: boolean;
  };
  players: PlayerView[];
  round: RoundView | null;
}

/** The only shape that leaves the server. Null for someone not in the room. */
export function viewFor(s: Snapshot, userId: string, now: Date): RoomView | null {
  const me = members(s).find((p) => p.user_id === userId);
  if (!me) return null;
  const isHost = s.room.host_user_id === userId;
  return {
    version: s.room.version,
    serverNow: now.toISOString(),
    me: { playerId: me.id, isHost, isSpectator: me.is_spectator },
    room: {
      id: s.room.id,
      code: s.room.code,
      status: s.room.status,
      wordLanguage: s.room.word_language,
      settings: visibleSettings(s, isHost),
      notice: s.room.notice,
      roundId: s.room.current_round_id,
      hostAway: isHostAway(s, now),
    },
    players: members(s).map((p) => ({
      id: p.id,
      name: p.display_name,
      avatar: p.avatar,
      color: p.color,
      score: p.score,
      isSpectator: p.is_spectator,
      isHost: p.user_id === s.room.host_user_id,
    })),
    round: s.room.status === "playing" ? roundView(s, me.id) : null,
  };
}

/** Mystery Mode: a custom split is only shown to the host who set it. */
function visibleSettings(s: Snapshot, isHost: boolean): Settings {
  if (isHost || !s.room.settings.mystery) return s.room.settings;
  return { ...s.room.settings, customUndercover: 0, customMrWhite: 0 };
}

function votesOf(s: Snapshot, turn: number, tiebreak: boolean): VoteRow[] {
  return s.votes.filter((v) => v.turn_number === turn && v.is_tiebreak === tiebreak);
}

const WORD_IS_OUT: Phase[] = ["explain", "voting", "tiebreak", "summary"];

function roundView(s: Snapshot, myId: string): RoundView | null {
  const round = s.round;
  if (!round) return null;
  const over = round.phase === "summary";
  const voting = round.phase === "voting" || round.phase === "tiebreak";
  const open = voting ? votesOf(s, round.turn_number, round.phase === "tiebreak") : [];
  const mine = s.round_players.find((p) => p.room_player_id === myId);
  return {
    id: round.id,
    number: round.round_number,
    phase: round.phase,
    pictures: isPictureRound(s),
    publicWord: isPictureRound(s) && WORD_IS_OUT.includes(round.phase) ? round.civil_word : null,
    turn: round.turn_number,
    endsAt: round.phase_ends_at,
    activePlayerId: round.active_player_id,
    tiedIds: round.tied_player_ids ?? [],
    order: round.turn_order,
    impostors: impostorsLeft(s),
    seats: seatViews(s, open),
    clues: s.clues.map((c) => ({ turn: c.turn_number, playerId: c.room_player_id, text: c.clue_text })),
    event: round.last_event,
    lastVote: lastVoteView(s),
    guess: guessView(s),
    me: mine
      ? {
          card: { word: mine.assigned_word, isMrWhite: mine.role === "mr_white" },
          hand: handLeft(s, mine),
          alive: mine.is_alive,
          ready: mine.is_ready,
          votedFor: open.find((v) => v.voter_player_id === myId)?.target_player_id ?? null,
        }
      : null,
    summary:
      over && round.winner_team
        ? {
            winner: round.winner_team,
            winnerIds: round.winner_player_ids ?? [],
            civilWord: round.civil_word,
            undercoverWord: round.undercover_word,
          }
        : null,
  };
}

function impostorsLeft(s: Snapshot): RoundView["impostors"] {
  // Always one, even while the word is being written and nobody has a role yet.
  if (isPictureRound(s)) return { total: 1, undercover: 0, mrWhite: 1 };
  const { undercover, mr_white: mrWhite } = countAlive(s.round_players);
  const hidden = s.room.settings.mystery && s.round?.phase !== "summary";
  return {
    total: undercover + mrWhite,
    undercover: hidden ? null : undercover,
    mrWhite: hidden ? null : mrWhite,
  };
}

function seatViews(s: Snapshot, openVotes: VoteRow[]): SeatView[] {
  const over = s.round?.phase === "summary";
  return s.round_players.flatMap((seat) => {
    const player = s.players.find((p) => p.id === seat.room_player_id);
    if (!player) return [];
    return [
      {
        id: player.id,
        name: player.display_name,
        avatar: player.avatar,
        color: player.color,
        score: player.score,
        alive: seat.is_alive,
        ready: seat.is_ready,
        hasVoted: openVotes.some((v) => v.voter_player_id === player.id),
        role: over || !seat.is_alive ? seat.role : null,
        eliminatedTurn: seat.eliminated_at_turn,
        points: over ? seat.points_awarded : 0,
      },
    ];
  });
}

/** The vote the last event talks about: always a closed one. */
function lastVoteView(s: Snapshot): VoteResultView | null {
  const event = s.round?.last_event;
  if (!event || event.kind === "left" || event.kind === "guess_failed") return null;
  const votes = votesOf(s, event.turn, event.tiebreak);
  const totals = [...tallyVotes(votes).counts].map(([playerId, count]) => ({ playerId, count }));
  totals.sort((a, b) => b.count - a.count);
  const transparent = s.room.settings.voteReveal === "transparent";
  return {
    totals,
    ballots: transparent
      ? votes.map((v) => ({ voterId: v.voter_player_id, targetId: v.target_player_id }))
      : null,
  };
}

function guessView(s: Snapshot): RoundView["guess"] {
  const round = s.round;
  if (!round?.mr_white_pending_player_id) return null;
  return {
    playerId: round.mr_white_pending_player_id,
    text: round.mr_white_guess_text,
    needsReview: round.mr_white_needs_host_review,
  };
}
