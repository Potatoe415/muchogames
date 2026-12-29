import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getUserId } from "@/lib/supabase/server";
import { codeSchema } from "@/lib/undercover/schemas";
import { GameError } from "@/lib/undercover/types";

const STATUS: Record<string, number> = {
  unauthorized: 401,
  not_member: 403,
  host_only: 403,
  room_not_found: 404,
};

export interface RoomParams {
  params: Promise<{ code: string }>;
}

/** Signed-in callers only (verified JWT, anonymous accounts included). Errors
 *  leave as `{ error: <stable code> }`, never as a message or a stack. */
export async function handle<T>(run: (userId: string) => Promise<T>): Promise<NextResponse> {
  try {
    const userId = await getUserId();
    if (!userId) throw new GameError("unauthorized");
    return NextResponse.json(await run(userId), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof GameError) {
      return NextResponse.json({ error: error.code }, { status: STATUS[error.code] ?? 409 });
    }
    if (error instanceof ZodError || error instanceof SyntaxError) {
      return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    }
    console.error("undercover route failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}

/** A code that cannot exist is reported like one that does not. */
export async function readCode({ params }: RoomParams): Promise<string> {
  const parsed = codeSchema.safeParse((await params).code);
  if (!parsed.success) throw new GameError("room_not_found");
  return parsed.data;
}
