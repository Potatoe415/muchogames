"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { ActionName } from "@/lib/undercover/schemas";
import type { RoomView } from "@/lib/undercover/view";
import { api, codeOf } from "./api";

/** Realtime only says "something changed". This is the net under it: also what
 *  keeps the server's "last seen" fresh. */
const REFRESH_MS = 8_000;

export interface RoomHandle {
  view: RoomView | null;
  /** Last failed refresh, null once one succeeds. */
  error: string | null;
  /** Player ids with the page open. Null while Presence is unavailable. */
  online: Set<string> | null;
  /** Server clock minus this device's clock, in ms. */
  offset: number;
  refresh: () => void;
  /** Resolves to an error code, or null. */
  act: (action: ActionName, body?: object) => Promise<string | null>;
}

function useRoomState(code: string) {
  const [view, setView] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const version = useRef(-1);
  const inFlight = useRef<"no" | "yes" | "again">("no");

  const accept = useCallback((next: RoomView, sentAt: number) => {
    if (next.version < version.current) return; // A slower, older answer.
    version.current = next.version;
    setOffset(Date.parse(next.serverNow) - (sentAt + Date.now()) / 2);
    setView(next);
    setError(null);
  }, []);

  const refresh = useCallback(async () => {
    if (inFlight.current !== "no") {
      inFlight.current = "again";
      return;
    }
    do {
      inFlight.current = "yes";
      const sentAt = Date.now();
      try {
        accept(await api<RoomView>(`rooms/${code}/state`), sentAt);
      } catch (failure) {
        setError(codeOf(failure));
      }
      // Set by a call that arrived meanwhile (TypeScript cannot see it).
    } while ((inFlight.current as string) === "again");
    inFlight.current = "no";
  }, [code, accept]);

  const act = useCallback<RoomHandle["act"]>(
    async (action, body = {}) => {
      const sentAt = Date.now();
      try {
        const next = await api<RoomView | { left: true }>(`rooms/${code}/${action}`, body);
        if ("version" in next) accept(next, sentAt);
        return null;
      } catch (failure) {
        void refresh();
        return codeOf(failure);
      }
    },
    [code, accept, refresh],
  );

  return { view, error, offset, version, refresh, act };
}

export function useRoom(code: string): RoomHandle {
  const { view, error, offset, version, refresh, act } = useRoomState(code);
  const [online, setOnline] = useState<Set<string> | null>(null);
  const roomId = view?.room.id;
  const playerId = view?.me.playerId;
  const endsAt = view?.round?.endsAt;

  // First load, then every way a phone can come back to life.
  useEffect(() => {
    const wake = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    void refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", wake);
      window.removeEventListener("online", wake);
    };
  }, [refresh]);

  useEffect(() => {
    if (!roomId || !playerId) return;
    const supabase = createClient();
    const channel = supabase.channel(`room:${roomId}`, { config: { presence: { key: playerId } } });
    channel
      .on("broadcast", { event: "state_updated" }, ({ payload }) => {
        if (!(payload?.version <= version.current)) void refresh();
      })
      .on("presence", { event: "sync" }, () => setOnline(new Set(Object.keys(channel.presenceState()))))
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return setOnline(null);
        void channel.track({});
        void refresh();
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [roomId, playerId, refresh, version]);

  // The server applies a deadline when someone asks after it: ask right then.
  useEffect(() => {
    if (!endsAt) return;
    const wait = Date.parse(endsAt) - (Date.now() + offset);
    const timer = setTimeout(refresh, Math.max(wait, 0) + 250);
    return () => clearTimeout(timer);
  }, [endsAt, offset, refresh]);

  return { view, error, online, offset, refresh, act };
}
