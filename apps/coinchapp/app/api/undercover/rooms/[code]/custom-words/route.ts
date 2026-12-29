import { editCustomPairs, listCustomPairs } from "@/lib/server/undercover";
import { handle, readCode, type RoomParams } from "@/lib/server/undercoverRoute";
import { customWordsSchema } from "@/lib/undercover/schemas";
import { GameError } from "@/lib/undercover/types";
import { isSameWord } from "@/lib/undercover/words";

export function GET(_request: Request, context: RoomParams) {
  return handle(async (userId) => ({ pairs: await listCustomPairs(await readCode(context), userId) }));
}

export function POST(request: Request, context: RoomParams) {
  return handle(async (userId) => {
    const edit = customWordsSchema.parse(await request.json());
    if (edit.type !== "delete" && isSameWord(edit.wordA, edit.wordB)) throw new GameError("same_word");
    return { pairs: await editCustomPairs(await readCode(context), userId, edit) };
  });
}
