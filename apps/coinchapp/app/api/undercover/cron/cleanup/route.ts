import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { deleteStaleRooms } from "@/lib/server/undercover";

/** Deletes rooms idle for 24 h. The database already does it every hour
 *  (pg_cron, 0002_undercover.sql); this is the manual / Vercel Cron way in.
 *  Closed unless CRON_SECRET is set. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ deleted: await deleteStaleRooms() });
}
