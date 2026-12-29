"use client";

import { ensureAnonAuth } from "@/lib/client/auth";
import { createClient } from "@/lib/supabase/client";
import { GameError } from "@/lib/undercover/types";

let signingIn: Promise<void> | null = null;

/** One sign-in at a time: two parallel ones would create two players. */
function signIn(): Promise<void> {
  signingIn ??= ensureAnonAuth().finally(() => {
    signingIn = null;
  });
  return signingIn;
}

function send(path: string, body?: unknown): Promise<Response> {
  return fetch(`/api/undercover/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
}

/** GET without a body, POST with one. Throws `GameError` with a stable code. */
export async function api<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    await signIn();
    response = await send(path, body);
    if (response.status === 401) {
      // The phone slept past the token's life: renew it, then try once more.
      await createClient().auth.refreshSession();
      await signIn();
      response = await send(path, body);
    }
  } catch {
    throw new GameError("offline");
  }
  const json = await response.json().catch(() => null);
  if (!response.ok) throw new GameError(json?.error ?? "unknown");
  return json as T;
}

export const codeOf = (error: unknown) => (error instanceof GameError ? error.code : "unknown");
