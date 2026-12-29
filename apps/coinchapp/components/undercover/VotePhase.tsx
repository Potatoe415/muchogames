"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView, SeatView } from "@/lib/undercover/view";
import { Avatar } from "./bits";
import { ClueLog } from "./ClueLog";
import { expectOf, useRoomContext } from "./context";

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
      <div className="grid gap-1 text-center">
        <h2 className="text-2xl font-extrabold">{t(runoff ? "tiebreakTitle" : "voteTitle")}</h2>
        {runoff && <p className="text-[var(--muted)]">{t("tiebreakHint")}</p>}
        <p className="font-bold" role="status" data-id="undercover-vote-count">
          {t("voteCount", { n: voted, total: alive.length })}
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2" data-id="undercover-vote-targets">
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
          className="uc-btn uc-btn-primary sticky bottom-10 shadow-xl"
          disabled={!picked || busy}
          onClick={() => run("vote", { expect: expectOf(round), targetId: picked })}
          data-id="undercover-confirm-vote-button"
        >
          {picked ? t("confirmVote", { name: nameOf(picked) }) : t("pickSuspect")}
        </button>
      )}
      {round.me?.votedFor && <p className="text-center text-[var(--muted)]">{t("voted")}</p>}
      {view.me.isHost && (
        <button
          type="button"
          className="uc-btn uc-btn-quiet"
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
        className={`flex min-h-16 w-full items-center gap-3 rounded-xl p-3 text-left font-bold ${selected ? "uc-paper" : "bg-[var(--surface)]"}`}
        style={{ opacity: disabled && !selected ? 0.55 : 1 }}
        disabled={disabled}
        aria-pressed={selected}
        onClick={onPick}
        data-id={`undercover-vote-target-${seat.id}`}
      >
        <Avatar avatar={seat.avatar} color={seat.color} />
        <span className="min-w-0 flex-1 truncate">{seat.name}</span>
        {seat.hasVoted && (
          <span className="flex flex-none items-center gap-1 text-sm font-semibold">
            <Check className="size-4" aria-hidden />
            {t("hasVoted")}
          </span>
        )}
      </button>
    </li>
  );
}
