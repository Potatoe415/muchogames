"use client";

import { createContext, useContext } from "react";
import type { ActionName, Expect } from "@/lib/undercover/schemas";
import type { RoomView, RoundView } from "@/lib/undercover/view";

export interface RoomContextValue {
  code: string;
  view: RoomView;
  online: Set<string> | null;
  offset: number;
  busy: boolean;
  /** Sends an action; a refusal is shown to the player. True when it went through. */
  run: (action: ActionName, body?: object) => Promise<boolean>;
  nameOf: (playerId: string | null) => string;
}

export const RoomContext = createContext<RoomContextValue | null>(null);

export function useRoomContext(): RoomContextValue {
  const value = useContext(RoomContext);
  if (!value) throw new Error("RoomContext missing");
  return value;
}

/** What this player is looking at: a tap on an outdated screen is ignored. */
export function expectOf(round: RoundView): Expect {
  return {
    roundId: round.id,
    phase: round.phase,
    turn: round.turn,
    activePlayerId: round.activePlayerId,
  };
}
