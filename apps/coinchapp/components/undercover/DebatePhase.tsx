"use client";

import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView, SeatView } from "@/lib/undercover/view";
import { Avatar, Countdown, RoleBadge } from "./bits";
import { ClueLog } from "./ClueLog";
import { expectOf, useRoomContext } from "./context";
import { VoteBreakdown } from "./VoteBreakdown";

export function DebatePhase({ round }: { round: RoundView }) {
  const t = useT();
  const { view, offset, busy, run } = useRoomContext();
  const { isHost } = view.me;
  return (
    <>
      <section className="uc-panel grid grid-cols-1 justify-items-center gap-2 text-center" data-id="undercover-debate">
        <h2 className="uc-plate">{t(round.pictures ? "debateTitlePicture" : "debateTitle")}</h2>
        <p>{t(isHost ? "debateHostHint" : "debateHint")}</p>
        <Countdown key={round.endsAt} endsAt={round.endsAt} offset={offset} />
        <Impostors round={round} />
      </section>
      {isHost && (
        <button
          type="button"
          className="uc-btn uc-btn-primary"
          disabled={busy}
          onClick={() => run("advance", { expect: expectOf(round) })}
          data-id="undercover-start-voting-button"
        >
          {t("startVoting")}
        </button>
      )}
      <SeatList title={t("aliveTitle")} seats={round.seats.filter((s) => s.alive)} id="undercover-alive-players" />
      <SeatList title={t("outTitle")} seats={round.seats.filter((s) => !s.alive)} id="undercover-eliminated-players" />
      <ClueLog round={round} />
      {round.lastVote && round.lastVote.totals.length > 0 && (
        <section className="uc-panel grid grid-cols-1 gap-2" data-id="undercover-last-vote">
          <h3 className="uc-title">{t("lastVote")}</h3>
          <VoteBreakdown vote={round.lastVote} />
        </section>
      )}
    </>
  );
}

function Impostors({ round }: { round: RoundView }) {
  const t = useT();
  const { undercover, mrWhite } = round.impostors;
  if (undercover === null || mrWhite === null) return null; // Mystery Mode.
  return (
    <p className="rounded-full bg-[var(--raised)] px-4 py-1 text-sm" data-id="undercover-impostor-split">
      {undercover} {t("roleUndercover")}, {mrWhite} {t("roleMrWhite")}
    </p>
  );
}

function SeatList({ title, seats, id }: { title: string; seats: SeatView[]; id: string }) {
  if (seats.length === 0) return null;
  return (
    <section className="uc-panel grid grid-cols-1 gap-3" data-id={id}>
      <h3 className="uc-title">{title}</h3>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {seats.map((seat) => (
          <li key={seat.id} className="flex items-center gap-3">
            <Avatar avatar={seat.avatar} color={seat.color} size="2.25rem" />
            <span className="min-w-0 flex-1 truncate">{seat.name}</span>
            {seat.role && <RoleBadge role={seat.role} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
