"use client";

import { useT } from "@/lib/client/undercover/prefs";
import { MIN_PLAYERS } from "@/lib/undercover/types";
import type { RoundView, SeatView } from "@/lib/undercover/view";
import { Avatar, Crown, Picture, RoleBadge, Star } from "./bits";
import { useRoomContext } from "./context";

const WINNER = { civilians: "winCivilians", impostors: "winImpostors", mr_white: "winMrWhite" } as const;

export function SummaryPhase({ round }: { round: RoundView }) {
  const t = useT();
  const { summary, pictures } = round;
  if (!summary) return null;
  return (
    <>
      <h2 className="uc-sky uc-stamp flex items-center justify-center gap-2 text-center text-4xl" role="status" data-id="undercover-winner">
        <Star className="size-12 flex-none" />
        {t(WINNER[summary.winner])}
        <Star className="size-12 flex-none" />
      </h2>
      <dl className={`grid gap-3 ${summary.undercoverWord ? (pictures ? "grid-cols-2" : "sm:grid-cols-2") : ""}`} data-id="undercover-words">
        <Word label={t(pictures ? "civilPicture" : "civilWord")} word={summary.civilWord} pictures={pictures} id="undercover-civil-word" />
        {summary.undercoverWord && <Word label={t(pictures ? "undercoverPicture" : "undercoverWord")} word={summary.undercoverWord} pictures={pictures} id="undercover-impostor-word" />}
      </dl>
      <NextStep />
      <Results seats={round.seats} winnerIds={summary.winnerIds} />
    </>
  );
}

function Word({ label, word, pictures, id }: { label: string; word: string; pictures: boolean; id: string }) {
  return (
    <div className="uc-panel py-3 text-center" data-id={id}>
      <dt className="text-sm">{label}</dt>
      {pictures ? (
        <dd className="mt-2 grid justify-items-center">
          <Picture id={word} alt={label} className="w-full max-w-64 rounded-2xl" />
        </dd>
      ) : (
        <dd className="uc-display text-3xl [overflow-wrap:anywhere]">{word}</dd>
      )}
    </div>
  );
}

function NextStep() {
  const t = useT();
  const { view, busy, run } = useRoomContext();
  const missing = MIN_PLAYERS - view.players.length;
  if (!view.me.isHost) {
    const host = view.players.find((p) => p.isHost);
    return <p className="uc-note" role="status">{t("waitingNext", { name: host?.name ?? "" })}</p>;
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <button
        type="button"
        className="uc-btn uc-btn-primary"
        disabled={busy || missing > 0}
        onClick={() => run("start", { afterRoundId: view.room.roundId })}
        data-id="undercover-next-round-button"
      >
        {missing > 0 ? t("needPlayers", { n: missing }) : t("nextRound")}
      </button>
      <button type="button" className="uc-btn" disabled={busy} onClick={() => run("host-action", { type: "lobby" })} data-id="undercover-back-to-lobby-button">
        {t("backToLobby")}
      </button>
    </div>
  );
}

function Results({ seats, winnerIds }: { seats: SeatView[]; winnerIds: string[] }) {
  const t = useT();
  const { view } = useRoomContext();
  const { scoring } = view.room.settings;
  const ranked = scoring ? [...seats].sort((a, b) => b.score - a.score) : seats;
  return (
    <ul className="uc-panel grid grid-cols-1 gap-4" data-id="undercover-results">
      {ranked.map((seat, rank) => (
        <li key={seat.id} className="flex items-center gap-3" data-id={`undercover-result-${seat.id}`}>
          <Avatar avatar={seat.avatar} color={seat.color} />
          <span className="min-w-0 flex-1">
            <span className="uc-title flex items-center gap-1.5">
              <span className="truncate">{seat.name}</span>
              {winnerIds.includes(seat.id) && <Star className="size-6 flex-none" />}
              {scoring && rank === 0 && seat.score > 0 && <Crown className="size-6 flex-none" />}
            </span>
            <span className="flex flex-wrap items-center gap-x-3">
              {seat.role && <RoleBadge role={seat.role} />}
              <span className="text-sm text-[var(--muted)]">
                {seat.eliminatedTurn ? t("outAtTurn", { n: seat.eliminatedTurn }) : t("survived")}
              </span>
            </span>
          </span>
          {scoring && (
            <span className="text-right tabular-nums">
              <span className="uc-title block">{t("points", { n: seat.score })}</span>
              {seat.points > 0 && <span className="block text-sm text-[var(--good)]">+{seat.points}</span>}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
