import type { Role, RoundPlayerRow, VoteRow, WinnerTeam } from "./types";

export interface Tally {
  counts: Map<string, number>;
  /** Everyone sharing the highest count. Empty when nobody voted. */
  leaders: string[];
}

export function tallyVotes(votes: Pick<VoteRow, "target_player_id">[]): Tally {
  const counts = new Map<string, number>();
  for (const { target_player_id: id } of votes) counts.set(id, (counts.get(id) ?? 0) + 1);
  const top = Math.max(0, ...counts.values());
  return { counts, leaders: [...counts].filter(([, n]) => n === top).map(([id]) => id) };
}

export function countAlive(players: Pick<RoundPlayerRow, "role" | "is_alive">[]): Record<Role, number> {
  const alive: Record<Role, number> = { civil: 0, undercover: 0, mr_white: 0 };
  for (const p of players) if (p.is_alive) alive[p.role] += 1;
  return alive;
}

/** Mr. White's solo win is decided before this, by his guess. */
export function evaluateVictory(
  players: Pick<RoundPlayerRow, "role" | "is_alive">[],
): Exclude<WinnerTeam, "mr_white"> | null {
  const alive = countAlive(players);
  if (alive.undercover === 0 && alive.mr_white === 0) return "civilians";
  if (alive.civil <= 1) return "impostors";
  return null;
}

export function winnersOf(
  team: WinnerTeam,
  players: RoundPlayerRow[],
  soloPlayerId: string | null,
): string[] {
  return players
    .filter((p) => {
      if (team === "mr_white") return p.room_player_id === soloPlayerId;
      if (team === "civilians") return p.role === "civil";
      return p.role !== "civil" && p.is_alive;
    })
    .map((p) => p.room_player_id);
}

export const POINTS: Record<WinnerTeam, number> = { civilians: 2, impostors: 6, mr_white: 8 };
