"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView, SeatView } from "@/lib/undercover/view";
import { Avatar, Star } from "./bits";
import { ClueLog } from "./ClueLog";
import { expectOf, useRoomContext } from "./context";
import { PublicWord } from "./pictures";

/** The vote and, after a tie, the runoff between the tied players. */
export function VotePhase({ round }: { round: RoundView }) {
  const t = useT();
  const { view, busy, run, nameOf } = useRoomContext();
  const [picked, setPicked] = useState<string | null>(null);
  const runoff = round.phase === "tiebreak";
  const alive = round.seats.filter((s) => s.alive);
  const voted = alive.filter((s) => s.hasVoted).length;
  const mayVote = !!round.me?.alive && !round.me.votedFor;
  const isTarget = (seat: SeatView) => !runoff || round.tiedIds.includes(seat.id);

  return (
    <>
      <section className="uc-panel grid grid-cols-1 gap-3 text-center" data-id="undercover-ballot">
        <h2 className="uc-plate">{t(runoff ? "tiebreakTitle" : "voteTitle")}</h2>
        {runoff && <p>{t("tiebreakHint")}</p>}
        {round.publicWord && <PublicWord word={round.publicWord} />}
        <p role="status" data-id="undercover-vote-count">
          {t("voteCount", { n: voted, total: alive.length })}
        </p>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2" data-id="undercover-vote-targets">
        {alive.map((seat) => (
          <VoteTarget
            key={seat.id}
            seat={seat}
            selected={(round.me?.votedFor ?? picked) === seat.id}
            disabled={!mayVote || !isTarget(seat) || seat.id === view.me.playerId}
            onPick={() => setPicked(seat.id)}
          />
        ))}
      </ul>
      {mayVote && (
        <button
          type="button"
          className="uc-btn uc-btn-primary sticky bottom-10 z-10 mt-1"
          disabled={!picked || busy}
          onClick={() => run("vote", { expect: expectOf(round), targetId: picked })}
          data-id="undercover-confirm-vote-button"
        >
          {picked ? t("confirmVote", { name: nameOf(picked) }) : t("pickSuspect")}
        </button>
      )}
      {round.me?.votedFor && <p>{t("voted")}</p>}
      </section>
      {view.me.isHost && (
        <button
          type="button"
          className="uc-btn"
          disabled={busy}
          onClick={() => run("host-action", { type: "force-next", expect: expectOf(round) })}
          data-id="undercover-close-vote-button"
        >
          {t("closeVote")}
        </button>
      )}
      <ClueLog round={round} />
    </>
  );
}

interface TargetProps {
  seat: SeatView;
  selected: boolean;
  disabled: boolean;
  onPick: () => void;
}

function VoteTarget({ seat, selected, disabled, onPick }: TargetProps) {
  const t = useT();
  return (
    <li>
      <button
        type="button"
        className={`uc-gloss flex min-h-16 w-full items-center gap-3 rounded-3xl p-3 text-left text-xl ${selected ? "uc-orange" : disabled ? "uc-grey" : "uc-blue"}`}
        disabled={disabled}
        aria-pressed={selected}
        onClick={onPick}
        data-id={`undercover-vote-target-${seat.id}`}
      >
        <Avatar avatar={seat.avatar} color={seat.color} />
        <span className="min-w-0 flex-1 truncate">{seat.name}</span>
        {seat.hasVoted && (
          <span className="flex flex-none items-center gap-1 text-base">
            <Check className="size-4" aria-hidden />
            {t("hasVoted")}
          </span>
        )}
        {selected && <Star className="uc-pop absolute -right-2 -top-3 size-10" />}
      </button>
    </li>
  );
}
