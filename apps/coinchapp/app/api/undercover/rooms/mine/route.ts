import { findMyRoom } from "@/lib/server/undercover";
import { handle } from "@/lib/server/undercoverRoute";

export function GET() {
  return handle(async (userId) => ({ code: await findMyRoom(userId) }));
}
