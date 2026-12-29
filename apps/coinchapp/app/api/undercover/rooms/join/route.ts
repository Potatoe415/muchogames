import { join } from "@/lib/server/undercover";
import { handle } from "@/lib/server/undercoverRoute";
import { joinSchema } from "@/lib/undercover/schemas";
import { GameError } from "@/lib/undercover/types";

export function POST(request: Request) {
  return handle(async (userId) => {
    const body = await request.json();
    // An impossible code is a wrong code, not a broken request.
    if (!joinSchema.shape.code.safeParse(body?.code).success) throw new GameError("room_not_found");
    const { code, name, avatar } = joinSchema.parse(body);
    await join(code, { userId, name, avatar });
    return { code };
  });
}
