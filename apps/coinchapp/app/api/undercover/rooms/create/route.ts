import { createRoom } from "@/lib/server/undercover";
import { handle } from "@/lib/server/undercoverRoute";
import { createSchema } from "@/lib/undercover/schemas";

export function POST(request: Request) {
  return handle(async (userId) => {
    const { name, avatar, wordLanguage } = createSchema.parse(await request.json());
    return { code: await createRoom({ userId, name, avatar }, wordLanguage) };
  });
}
