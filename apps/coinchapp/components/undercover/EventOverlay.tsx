"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView } from "@/lib/undercover/view";
import { Avatar, RoleBadge } from "./bits";
import { useRoomContext } from "./context";
import { VoteBreakdown } from "./VoteBreakdown";

const SHOW_MS = 6_000;
const TITLES = {
  eliminated: "eventEliminated",
  random: "eventRandom",
  tie: "tiebreakTitle",
  blank: "eventBlank",
  left: "eventLeft",
  guess_failed: "eventGuessFailed",
} as const;

/** The result of a vote (or a departure), in front of everyone for a moment. */
export function EventOverlay({ round }: { round: RoundView }) {
  const t = useT();
  const { nameOf } = useRoomContext();
  const event = round.event;
  const eventId = event?.id;
  // An event already there when the page opens is old news.
  const [seen, setSeen] = useState(eventId);

  useEffect(() => {
    if (!eventId || eventId === seen) return;
    const timer = setTimeout(() => setSeen(eventId), SHOW_MS);
    return () => clearTimeout(timer);
  }, [eventId, seen]);

  if (!event || event.id === seen) return null;
  const seat = round.seats.find((s) => s.id === event.playerId);
  return (
    <div
      className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-[rgb(6_8_14/0.8)] p-6"
      onClick={() => setSeen(event.id)}
      data-id="undercover-event-overlay"
    >
      <div key={event.id} className="uc-stamp grid w-full max-w-md justify-items-center gap-4 rounded-2xl bg-[var(--surface)] p-6 text-center" role="alert">
        {seat && <Avatar avatar={seat.avatar} color={seat.color} size="5rem" />}
        <p className="text-2xl font-extrabold">{t(TITLES[event.kind], { name: nameOf(event.playerId) })}</p>
        {seat?.role && <RoleBadge role={seat.role} />}
        {round.lastVote && <VoteBreakdown vote={round.lastVote} />}
        <button type="button" className="uc-btn w-full" onClick={() => setSeen(event.id)} data-id="undercover-event-close-button">
          {t("continue")}
        </button>
      </div>
    </div>
  );
}
