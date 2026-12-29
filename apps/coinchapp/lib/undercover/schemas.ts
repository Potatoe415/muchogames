import { z } from "zod";
import {
  CATEGORIES,
  CLUES_PER_VOTE,
  CLUE_SECONDS,
  DEBATE_SECONDS,
  DIFFICULTIES,
  GUESS_SECONDS,
  LANGUAGES,
  PRESETS,
} from "./types";

/** Every request body, checked before anything else touches it. */

const id = z.uuid();
const text = (max: number) =>
  z
    .string()
    .max(max * 4)
    .transform((value) => value.replace(/\p{C}/gu, " ").replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1).max(max));

export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ";
export const CODE_LENGTH = 4;
export const codeSchema = z
  .string()
  .toUpperCase()
  .regex(new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`));

export const nameSchema = text(16);
const avatar = z.string().max(40).optional();

export const createSchema = z.object({
  name: nameSchema,
  avatar,
  wordLanguage: z.enum(LANGUAGES),
});
export const joinSchema = z.object({ code: codeSchema, name: nameSchema, avatar });

/** What the player was looking at when they tapped. If the round has moved on
 *  since, the tap is ignored: it was a duplicate or came too late. */
export const expectSchema = z.object({
  roundId: id,
  phase: z.string().max(20),
  turn: z.int().min(1),
  activePlayerId: id.nullable(),
});
export type Expect = z.infer<typeof expectSchema>;
const expect = expectSchema;

const count = z.int().min(0).max(3);

export const settingsSchema = z
  .object({
    preset: z.enum(PRESETS),
    customUndercover: count,
    customMrWhite: count,
    mystery: z.boolean(),
    cards: z.enum(["words", "pictures"]),
    clueMode: z.enum(["verbal", "written"]),
    cluesPerVote: z.literal(CLUES_PER_VOTE),
    voteReveal: z.enum(["transparent", "anonymous"]),
    categories: z
      .array(z.enum(CATEGORIES))
      .min(1)
      .transform((list) => [...new Set(list)]),
    difficulty: z.enum(["mixed", ...DIFFICULTIES]),
    clueSeconds: z.literal(CLUE_SECONDS),
    debateSeconds: z.literal(DEBATE_SECONDS),
    guessSeconds: z.literal(GUESS_SECONDS),
    mrWhiteNotFirst: z.boolean(),
    scoring: z.boolean(),
    customWords: z.enum(["mix", "only"]),
    wordLanguage: z.enum(LANGUAGES),
  })
  .partial()
  .strict();

const word = text(40);

/** One entry per POST /api/undercover/rooms/[code]/<action>. */
export const actionSchemas = {
  settings: settingsSchema,
  start: z.object({ afterRoundId: id.nullable() }),
  ready: z.object({ expect }),
  word: z.object({ expect, text: word }),
  clue: z.object({ expect, text: text(60) }),
  advance: z.object({ expect }),
  vote: z.object({ expect, targetId: id }),
  "mr-white-guess": z.object({ expect, text: text(60) }),
  "mr-white-review": z.object({ expect, accept: z.boolean() }),
  "host-action": z.discriminatedUnion("type", [
    z.object({ type: z.literal("force-next"), expect }),
    z.object({ type: z.literal("redraw"), expect }),
    z.object({ type: z.literal("lobby") }),
    z.object({ type: z.literal("reset-scores") }),
    z.object({ type: z.literal("kick"), playerId: id }),
    z.object({ type: z.literal("transfer"), playerId: id }),
    z.object({ type: z.literal("claim") }),
  ]),
  leave: z.object({}),
} as const;
export type ActionName = keyof typeof actionSchemas;

export const customWordsSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("add"), wordA: word, wordB: word }),
  z.object({ type: z.literal("edit"), id, wordA: word, wordB: word }),
  z.object({ type: z.literal("delete"), id }),
]);
