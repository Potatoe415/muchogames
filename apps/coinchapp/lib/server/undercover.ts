import { randomInt, randomUUID } from "node:crypto";
import { after } from "next/server";
import { isMascotId, randomMascot } from "@/lib/mascots";
import { getServiceClient } from "@/lib/supabase/server";
import { applyTimeout, startRound } from "@/lib/undercover/engine";
import { isRoundRunning, joinRoom, members } from "@/lib/undercover/room";
import { CODE_ALPHABET, CODE_LENGTH, type Expect } from "@/lib/undercover/schemas";
import {
  DEFAULT_SETTINGS,
  GameError,
  type Ctx,
  type Language,
  type Snapshot,
  type WordPair,
} from "@/lib/undercover/types";
import { viewFor, type RoomView } from "@/lib/undercover/view";
import { drawPair, type Draw } from "@/lib/undercover/words";

/** Data access of Undercover. Every change goes through `mutate`: load the
 *  whole room, run the pure rules on it, save it only if nobody else did
 *  meanwhile (`undercover_commit`), else start over. */

/** Eight players voting at the same instant each win one of these attempts. */
const MAX_ATTEMPTS = 14;
const UNIQUE_VIOLATION = "23505";

interface WordUse {
  usedPair: string;
  forgetPairs: string[] | null;
}
/** "ignore": a duplicate or late tap, nothing to save. */
type Change = (s: Snapshot, ctx: Ctx) => void | "ignore" | WordUse | Promise<WordUse>;

function newCtx(): Ctx {
  return { now: new Date(), random: (max) => randomInt(max), newId: () => randomUUID() };
}

async function load(code: string, userId: string): Promise<Snapshot> {
  const { data, error } = await getServiceClient().rpc("undercover_load", {
    p_code: code,
    p_user_id: userId,
  });
  if (error) throw new Error(`undercover_load: ${error.message}`);
  if (!data) throw new GameError("room_not_found");
  const s = data as Snapshot;
  // Rooms opened before a setting existed get its default.
  s.room.settings = { ...DEFAULT_SETTINGS, ...s.room.settings };
  return s;
}

async function commit(s: Snapshot, words: WordUse | null): Promise<boolean> {
  const { data, error } = await getServiceClient().rpc("undercover_commit", {
    p_version: s.room.version,
    p_state: s,
    p_used_pair: words?.usedPair ?? null,
    p_forget_pairs: words?.forgetPairs ?? null,
  });
  if (error) throw new Error(`undercover_commit: ${error.message}`);
  return data === true;
}

/** Tells every device to refetch. Carries no game data. */
function broadcast(roomId: string, version: number): void {
  after(async () => {
    try {
      await getServiceClient()
        .channel(`room:${roomId}`)
        .httpSend("state_updated", { type: "state_updated", version });
    } catch (error) {
      // Devices still catch up through their fallback refresh.
      console.error("undercover broadcast failed", error instanceof Error ? error.message : error);
    }
  });
}

export async function mutate(code: string, userId: string, change: Change): Promise<Snapshot> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const s = await load(code, userId);
    const ctx = newCtx();
    const timedOut = applyTimeout(s, ctx);
    const result = await change(s, ctx);
    if (result === "ignore" && !timedOut) return s;
    if (await commit(s, typeof result === "object" ? result : null)) {
      s.room.version += 1;
      broadcast(s.room.id, s.room.version);
      return s;
    }
    await new Promise((resolve) => setTimeout(resolve, randomInt(20, 60 + attempt * 30)));
  }
  throw new GameError("busy");
}

function visible(s: Snapshot, userId: string): RoomView {
  const view = viewFor(s, userId, new Date());
  if (!view) throw new GameError("not_member");
  return view;
}

/** Runs one player action and returns what that player may see of the result. */
export async function act(code: string, userId: string, change: Change): Promise<RoomView> {
  return visible(await mutate(code, userId, change), userId);
}

/** Also where a deadline that has passed takes effect. */
export async function readState(code: string, userId: string): Promise<RoomView> {
  const s = await load(code, userId);
  const view = visible(s, userId);
  const endsAt = view.round?.endsAt;
  if (!endsAt || new Date(endsAt) > new Date()) return view;
  return act(code, userId, () => "ignore");
}

export function isCurrent(s: Snapshot, expect: Expect): boolean {
  const round = s.round;
  return (
    s.room.status === "playing" &&
    round?.id === expect.roundId &&
    round.phase === expect.phase &&
    round.turn_number === expect.turn &&
    round.active_player_id === expect.activePlayerId
  );
}

// ---------------------------------------------------------------- rooms

export interface Visitor {
  userId: string;
  name: string;
  avatar?: string;
}

function toJoiner({ userId, name, avatar }: Visitor) {
  return { userId, name, avatar: isMascotId(avatar) ? avatar : randomMascot() };
}

function newCode(): string {
  return Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
}

export async function createRoom(host: Visitor, wordLanguage: Language): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newCode();
    const { error } = await getServiceClient().from("undercover_rooms").insert({
      code,
      host_user_id: host.userId,
      word_language: wordLanguage,
      settings: DEFAULT_SETTINGS,
    });
    if (error?.code === UNIQUE_VIOLATION) continue;
    if (error) throw new Error(`create room: ${error.message}`);
    await mutate(code, host.userId, (s, ctx) => joinRoom(s, toJoiner(host), ctx));
    return code;
  }
  throw new GameError("busy");
}

export async function join(code: string, visitor: Visitor): Promise<void> {
  await mutate(code, visitor.userId, (s, ctx) => joinRoom(s, toJoiner(visitor), ctx));
}

/** The room this visitor is still a member of, for "Rejoin". */
export async function findMyRoom(userId: string): Promise<string | null> {
  const client = getServiceClient();
  const { data: seats } = await client
    .from("undercover_room_players")
    .select("room_id")
    .eq("user_id", userId)
    .is("left_at", null)
    .order("joined_at", { ascending: false })
    .limit(1);
  if (!seats?.length) return null;
  const { data: rooms } = await client.from("undercover_rooms").select("code").eq("id", seats[0].room_id);
  return rooms?.[0]?.code ?? null;
}

export async function deleteIfEmpty(s: Snapshot): Promise<void> {
  if (members(s).length > 0) return;
  // The version check spares a room someone joined in the meantime.
  await getServiceClient()
    .from("undercover_rooms")
    .delete()
    .eq("id", s.room.id)
    .eq("version", s.room.version);
}

export async function deleteStaleRooms(): Promise<number> {
  const { data, error } = await getServiceClient().rpc("undercover_cleanup");
  if (error) throw new Error(`undercover_cleanup: ${error.message}`);
  return data as number;
}

// ---------------------------------------------------------------- words

async function drawWords(s: Snapshot, ctx: Ctx): Promise<{ draw: Draw; use: WordUse }> {
  const client = getServiceClient();
  const { settings, word_language: language, id: roomId } = s.room;
  const levels = settings.difficulty === "mixed" ? ["easy", "medium", "hard"] : [settings.difficulty];
  const columns = "id, word_a, word_b";
  const none = { data: [], error: null };
  const pictures = settings.cards === "pictures";
  const [custom, builtIn, used] = await Promise.all([
    pictures
      ? none
      : client.from("undercover_word_pairs").select(columns).eq("room_id", roomId).eq("language", language),
    pictures
      ? client.from("undercover_word_pairs").select(columns).is("room_id", null).eq("category", "pictures")
      : settings.customWords === "only"
        ? none
        : client
            .from("undercover_word_pairs")
            .select(columns)
            .is("room_id", null)
            .eq("language", language)
            .in("category", settings.categories)
            .in("difficulty", levels),
    client.from("undercover_room_used_pairs").select("word_pair_id").eq("room_id", roomId).order("used_at"),
  ]);
  const error = custom.error ?? builtIn.error ?? used.error;
  if (error) throw new Error(`draw words: ${error.message}`);
  const candidates = [...(custom.data ?? []), ...(builtIn.data ?? [])] as WordPair[];
  const usedIds = (used.data ?? []).map((row) => String(row.word_pair_id));
  const draw = drawPair(candidates, usedIds, ctx.random);
  return {
    draw,
    use: { usedPair: draw.pairId, forgetPairs: draw.reset ? candidates.map((pair) => pair.id) : null },
  };
}

export async function start(s: Snapshot, userId: string, ctx: Ctx, redraw = false): Promise<WordUse> {
  const { draw, use } = await drawWords(s, ctx);
  startRound(s, userId, draw, ctx, redraw);
  return use;
}

const MAX_CUSTOM_PAIRS = 100;

export interface CustomPair {
  id: string;
  wordA: string;
  wordB: string;
}

/** Host only: anyone else could read the next round's words in the list. */
async function loadAsHost(code: string, userId: string): Promise<Snapshot> {
  const s = await load(code, userId);
  visible(s, userId);
  if (s.room.host_user_id !== userId) throw new GameError("host_only");
  return s;
}

async function customPairsOf(s: Snapshot): Promise<CustomPair[]> {
  const { data, error } = await getServiceClient()
    .from("undercover_word_pairs")
    .select("id, word_a, word_b")
    .eq("room_id", s.room.id)
    .eq("language", s.room.word_language)
    .order("word_a");
  if (error) throw new Error(`custom pairs: ${error.message}`);
  return (data ?? []).map((row) => ({ id: row.id, wordA: row.word_a, wordB: row.word_b }));
}

export async function listCustomPairs(code: string, userId: string): Promise<CustomPair[]> {
  return customPairsOf(await loadAsHost(code, userId));
}

export type CustomPairEdit =
  | { type: "add"; wordA: string; wordB: string }
  | { type: "edit"; id: string; wordA: string; wordB: string }
  | { type: "delete"; id: string };

export async function editCustomPairs(
  code: string,
  userId: string,
  edit: CustomPairEdit,
): Promise<CustomPair[]> {
  const s = await loadAsHost(code, userId);
  if (isRoundRunning(s)) throw new GameError("settings_locked");
  const table = getServiceClient().from("undercover_word_pairs");
  if (edit.type === "add" && (await customPairsOf(s)).length >= MAX_CUSTOM_PAIRS) {
    throw new GameError("too_many_pairs");
  }
  const { error } =
    edit.type === "delete"
      ? await table.delete().eq("id", edit.id).eq("room_id", s.room.id)
      : edit.type === "edit"
        ? await table
            .update({ word_a: edit.wordA, word_b: edit.wordB })
            .eq("id", edit.id)
            .eq("room_id", s.room.id)
        : await table.insert({
            room_id: s.room.id,
            language: s.room.word_language,
            category: "custom",
            difficulty: "medium",
            word_a: edit.wordA,
            word_b: edit.wordB,
          });
  if (error) throw new Error(`edit custom pairs: ${error.message}`);
  return customPairsOf(s);
}
