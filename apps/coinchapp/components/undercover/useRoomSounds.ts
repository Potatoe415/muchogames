"use client";

import { useEffect, useRef } from "react";
import { playCue } from "@/lib/client/undercover/sound";
import type { RoomView } from "@/lib/undercover/view";

/** One cue per change, the most important one. Silent on the first render. */
export function useRoomSounds(view: RoomView): void {
  const round = view.round;
  const phase = round ? `${round.id}:${round.phase}` : "lobby";
  const myTurn = round?.activePlayerId === view.me.playerId;
  const out = round?.event?.kind === "eliminated" || round?.event?.kind === "random" ? round.event.id : null;
  const before = useRef({ phase, myTurn, out });

  useEffect(() => {
    const last = before.current;
    before.current = { phase, myTurn, out };
    if (phase !== last.phase && phase.endsWith("summary")) playCue("win");
    else if (out && out !== last.out) playCue("out");
    else if (myTurn && !last.myTurn) playCue("turn");
    else if (phase !== last.phase) playCue("phase");
  }, [phase, myTurn, out]);
}
