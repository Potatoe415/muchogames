import { readState } from "@/lib/server/undercover";
import { handle, readCode, type RoomParams } from "@/lib/server/undercoverRoute";

export function GET(_request: Request, context: RoomParams) {
  return handle(async (userId) => readState(await readCode(context), userId));
}
