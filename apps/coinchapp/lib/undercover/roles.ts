import {
  GameError,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type Ctx,
  type Preset,
  type Role,
  type RoundPlayerRow,
  type Settings,
} from "./types";

export interface Split {
  undercover: number;
  mrWhite: number;
}

const split = (undercover: number, mrWhite: number): Split => ({ undercover, mrWhite });

const TABLE: Record<number, Record<Exclude<Preset, "custom">, Split> & { maxImpostors: number }> = {
  3: { classic: split(1, 0), mr_white: split(0, 1), undercover: split(1, 0), maxImpostors: 1 },
  4: { classic: split(1, 0), mr_white: split(0, 1), undercover: split(1, 0), maxImpostors: 1 },
  5: { classic: split(1, 1), mr_white: split(0, 1), undercover: split(2, 0), maxImpostors: 2 },
  6: { classic: split(1, 1), mr_white: split(0, 2), undercover: split(2, 0), maxImpostors: 2 },
  7: { classic: split(1, 1), mr_white: split(0, 2), undercover: split(2, 0), maxImpostors: 3 },
  8: { classic: split(2, 1), mr_white: split(0, 2), undercover: split(3, 0), maxImpostors: 3 },
};

/** The table is only defined for 3 to 8: a lobby that is still filling up
 *  previews the closest size. */
function clampPlayers(players: number): number {
  return Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, players));
}

export function maxImpostors(players: number): number {
  return TABLE[clampPlayers(players)].maxImpostors;
}

export function isValidSplit(players: number, { undercover, mrWhite }: Split): boolean {
  const impostors = undercover + mrWhite;
  return (
    undercover >= 0 &&
    mrWhite >= 0 &&
    impostors >= 1 &&
    impostors <= maxImpostors(players) &&
    clampPlayers(players) - impostors > impostors
  );
}

export function splitFor(players: number, settings: Settings): Split {
  if (settings.preset !== "custom") return TABLE[clampPlayers(players)][settings.preset];
  return split(settings.customUndercover, settings.customMrWhite);
}

export function shuffle<T>(items: readonly T[], random: Ctx["random"]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function dealRoles(players: number, wanted: Split, random: Ctx["random"]): Role[] {
  if (players < MIN_PLAYERS || players > MAX_PLAYERS || !isValidSplit(players, wanted)) {
    throw new GameError("invalid_split");
  }
  const civilians = players - wanted.undercover - wanted.mrWhite;
  return shuffle(
    [
      ...Array<Role>(civilians).fill("civil"),
      ...Array<Role>(wanted.undercover).fill("undercover"),
      ...Array<Role>(wanted.mrWhite).fill("mr_white"),
    ],
    random,
  );
}

/** Random order for turn 1. With `protect`, Mr. White never opens: he swaps
 *  places with a random player who has a word. */
export function firstTurnOrder(
  players: Pick<RoundPlayerRow, "room_player_id" | "role">[],
  protect: boolean,
  random: Ctx["random"],
): string[] {
  const order = shuffle(players, random);
  if (protect && order[0].role === "mr_white") {
    const others = order.flatMap((p, i) => (p.role === "mr_white" ? [] : [i]));
    const swap = others[random(others.length)];
    [order[0], order[swap]] = [order[swap], order[0]];
  }
  return order.map((p) => p.room_player_id);
}

/** Same circle, next starter, survivors only. */
export function nextTurnOrder(previous: string[], alive: Set<string>): string[] {
  return [...previous.slice(1), ...previous.slice(0, 1)].filter((id) => alive.has(id));
}
