/** Badge colours, given in this order. All readable with dark text on top. */
export const PLAYER_COLORS = [
  "#ff8a5c",
  "#ffd05c",
  "#7ddc8c",
  "#5ccfe6",
  "#8fb3ff",
  "#d59bff",
  "#ff94c2",
  "#d8c7a3",
] as const;

/** First colour nobody at the table has yet. */
export function pickColor(taken: string[]): string {
  return PLAYER_COLORS.find((c) => !taken.includes(c)) ?? PLAYER_COLORS[taken.length % PLAYER_COLORS.length];
}
