/** Shared types of Undercover / Mr. White. Rows mirror the `undercover_*`
 *  tables (snake_case), views are what a browser may see (camelCase). */

export const LANGUAGES = ["en", "fr", "es"] as const;
export type Language = (typeof LANGUAGES)[number];

export const CATEGORIES = [
  "general",
  "food",
  "places",
  "pop_culture",
  "daily_life",
  "nature",
  "spicy",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const PRESETS = ["classic", "mr_white", "undercover", "custom"] as const;
export type Preset = (typeof PRESETS)[number];

export const CLUES_PER_VOTE = [1, 2] as const;
/** Picture round: cards each player plays, one per lap of the table. */
export const CARDS_TO_PLAY = 2;
export const CLUE_SECONDS = [0, 15, 30, 45] as const;
export const DEBATE_SECONDS = [0, 60, 120, 180] as const;
export const GUESS_SECONDS = [0, 30, 45, 60] as const;

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;

export type Role = "civil" | "undercover" | "mr_white";
export type WinnerTeam = "civilians" | "impostors" | "mr_white";
export type Phase =
  | "writing" // Picture rounds only.
  | "reveal"
  | "clues"
  | "explain" // Picture rounds only.
  | "debate"
  | "voting"
  | "tiebreak"
  | "mr_white_guess"
  | "summary";

export interface Settings {
  preset: Preset;
  customUndercover: number;
  customMrWhite: number;
  mystery: boolean;
  /** "pictures": another game on the same table, see `pictures.ts`. Only the
   *  vote, timer and score settings apply to it. */
  cards: "words" | "pictures";
  clueMode: "verbal" | "written";
  /** Times the table goes round, one clue each, before a vote. */
  cluesPerVote: (typeof CLUES_PER_VOTE)[number];
  voteReveal: "transparent" | "anonymous";
  categories: Category[];
  difficulty: "mixed" | Difficulty;
  clueSeconds: (typeof CLUE_SECONDS)[number];
  debateSeconds: (typeof DEBATE_SECONDS)[number];
  guessSeconds: (typeof GUESS_SECONDS)[number];
  mrWhiteNotFirst: boolean;
  scoring: boolean;
  customWords: "mix" | "only";
}

export const DEFAULT_SETTINGS: Settings = {
  preset: "classic",
  customUndercover: 1,
  customMrWhite: 0,
  mystery: false,
  cards: "words",
  clueMode: "verbal",
  cluesPerVote: 1,
  voteReveal: "transparent",
  categories: ["general", "food", "places", "pop_culture", "daily_life", "nature"],
  difficulty: "mixed",
  clueSeconds: 0,
  debateSeconds: 0,
  guessSeconds: 0,
  mrWhiteNotFirst: true,
  scoring: true,
  customWords: "mix",
};

export interface Notice {
  id: string;
  code: "preset_reset" | "words_reset";
}

/** The last thing the whole table should be told about (vote result, kick). */
export interface RoundEvent {
  id: string;
  kind: "eliminated" | "random" | "tie" | "blank" | "left" | "guess_failed";
  turn: number;
  tiebreak: boolean;
  playerId: string | null;
}

export interface RoomRow {
  id: string;
  code: string;
  status: "lobby" | "playing";
  host_user_id: string;
  word_language: Language;
  settings: Settings;
  current_round_id: string | null;
  notice: Notice | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface PlayerRow {
  id: string;
  room_id: string;
  user_id: string;
  display_name: string;
  avatar: string;
  color: string;
  score: number;
  is_spectator: boolean;
  joined_at: string;
  /** Set when the player left or was kicked. The row stays: the round still
   *  has to show their name and revealed role. */
  left_at: string | null;
  last_seen_at: string;
}

export interface RoundRow {
  id: string;
  room_id: string;
  round_number: number;
  phase: Phase;
  turn_number: number;
  consecutive_blank_turns: number;
  turn_order: string[];
  active_player_id: string | null;
  tied_player_ids: string[] | null;
  phase_ends_at: string | null;
  word_pair_id: string | null;
  civil_word: string;
  undercover_word: string | null;
  mr_white_pending_player_id: string | null;
  mr_white_guess_text: string | null;
  mr_white_needs_host_review: boolean;
  winner_team: WinnerTeam | null;
  winner_player_ids: string[] | null;
  last_event: RoundEvent | null;
  created_at: string;
  updated_at: string;
}

export interface RoundPlayerRow {
  id: string;
  round_id: string;
  room_player_id: string;
  user_id: string;
  role: Role;
  assigned_word: string | null;
  /** Pictures dealt to this player. Null in a word round. */
  hand: string[] | null;
  is_alive: boolean;
  is_ready: boolean;
  eliminated_at_turn: number | null;
  points_awarded: number;
}

export interface ClueRow {
  id: string;
  round_id: string;
  turn_number: number;
  room_player_id: string;
  /** In a picture round, the id of the card played. */
  clue_text: string;
  created_at: string;
}

export interface VoteRow {
  id: string;
  round_id: string;
  turn_number: number;
  is_tiebreak: boolean;
  voter_player_id: string;
  target_player_id: string;
  created_at: string;
}

/** Everything the server knows about a room. Never sent to a browser. */
export interface Snapshot {
  room: RoomRow;
  players: PlayerRow[];
  round: RoundRow | null;
  round_players: RoundPlayerRow[];
  clues: ClueRow[];
  votes: VoteRow[];
}

export interface WordPair {
  id: string;
  word_a: string;
  word_b: string;
}

/** Clock, randomness and ids are injected so the engine stays testable. */
export interface Ctx {
  now: Date;
  /** Uniform integer in [0, max). */
  random: (max: number) => number;
  newId: () => string;
}

/** Stable error code, shown translated by the client (`err_<code>`). */
export class GameError extends Error {
  constructor(public code: string) {
    super(code);
  }
}
