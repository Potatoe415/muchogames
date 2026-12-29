import type { RoundRow } from "./types";

/** The picture deck: `public/undercover/img-000.webp` to `img-098.webp`. In a
 *  picture round the "word" of a card is the id of its picture. */

/** Look-alike pictures. Same list in supabase/seed_undercover_pictures.sql,
 *  which is what a round draws from. */
export const PICTURE_PAIRS: [string, string][] = `
  000/080 001/066 003/078 004/085 005/087 006/072 045/063 007/009 008/019
  010/064 011/076 012/030 013/040 014/054 015/028 016/089 017/044 018/068
  019/079 020/055 021/070 022/062 061/077 023/088 024/069 025/056 031/057
  032/043 033/075 034/060 034/098 086/092 035/058 036/049 037/046 038/059
  039/071 041/096 042/074 027/051 047/089 002/048 002/095 050/097 052/090
  053/067 065/091 073/091 045/081 051/082 001/084 029/074 026/093 083/094
`
  .trim()
  .split(/\s+/)
  .map((pair) => pair.split("/").map((n) => `img-${n}`) as [string, string]);

const PAIRS_TO_GUESS_FROM = 3;

export function isPicture(word: string): boolean {
  return /^img-\d{3}$/.test(word);
}

function hash(text: string): number {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  // FNV leaves near-identical texts close together: mix the bits once more.
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** What an eliminated Mr. White picks from: the civilians' picture, its
 *  look-alike and two other look-alike pairs, so the pairing gives nothing away.
 *  Always the same for one `secret`, which must never reach a browser. */
export function guessOptions(round: RoundRow, secret: string): string[] {
  const { civil_word: civil, undercover_word: undercover } = round;
  const played =
    PICTURE_PAIRS.find((p) => p.includes(civil) && (!undercover || p.includes(undercover))) ?? [civil];
  const byHash = (a: string, b: string) => hash(secret + a) - hash(secret + b);
  const options = [...played];
  for (const pair of [...PICTURE_PAIRS].sort((a, b) => byHash(a.join(), b.join()))) {
    if (options.length >= PAIRS_TO_GUESS_FROM * 2) break;
    if (!pair.some((id) => options.includes(id))) options.push(...pair);
  }
  return options.sort(byHash);
}
