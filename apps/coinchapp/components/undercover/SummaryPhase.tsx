"use client";

import { Trophy } from "lucide-react";
import { useT } from "@/lib/client/undercover/prefs";
import { MIN_PLAYERS } from "@/lib/undercover/types";
import type { RoundView, SeatView } from "@/lib/undercover/view";
import { Avatar, RoleBadge } from "./bits";
import { useRoomContext } from "./context";

const WINNER = {
  civilians: { key: "winCivilians", color: "var(--good)" },
  impostors: { key: "winImpostors", color: "var(--accent)" },
  mr_white: { key: "winMrWhite", color: "var(--warn)" },
} as const;

export function SummaryPhase({ round }: { round: RoundView }) {
  const t = useT();
  const { summary } = round;
  if (!summary) return null;
  const { key, color } = WINNER[summary.winner];
  return (
    <>
      <h2 className="uc-stamp text-center text-4xl font-extrabold" style={{ color }} role="status" data-id="undercover-winner">
        {t(key)}
      </h2>
      <dl className={`grid gap-3 ${summary.undercoverWord ? "sm:grid-cols-2" : ""}`} data-id="undercover-words">
        <Word label={t("civilWord")} word={summary.civilWord} id="undercover-civil-word" />
        {summary.undercoverWord && <Word label={t("undercoverWord")} word={summary.undercoverWord} id="undercover-impostor-word" />}
      </dl>
      <NextStep />
      <Results seats={round.seats} winnerIds={summary.winnerIds} />
    </>
  );
}

function Word({ label, word, id }: { label: string; word: string; id: string }) {
  return (
    <div className="uc-paper rounded-xl p-4 text-center" data-id={id}>
      <dt className="text-sm">{label}</dt>
      <dd className="uc-type text-2xl [overflow-wrap:anywhere]">{word}</dd>
    </div>
  );
}

function NextStep() {
  const t = useT();
  const { view, busy, run } = useRoomContext();
  const missing = MIN_PLAYERS - view.players.length;
  if (!view.me.isHost) {
    const host = view.players.find((p) => p.isHost);
    return <p className="text-center" role="status">{t("waitingNext", { name: host?.name ?? "" })}</p>;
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
      {ranked.map((seat) => (
        <li key={seat.id} className="flex items-center gap-3" data-id={`undercover-result-${seat.id}`}>
          <Avatar avatar={seat.avatar} color={seat.color} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 font-bold">
              <span className="truncate">{seat.name}</span>
              {winnerIds.includes(seat.id) && <Trophy className="size-4 flex-none text-[var(--warn)]" aria-hidden />}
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
              <span className="block font-bold">{t("points", { n: seat.score })}</span>
              {seat.points > 0 && <span className="block text-sm font-bold text-[var(--good)]">+{seat.points}</span>}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
