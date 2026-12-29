"use client";

import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView } from "@/lib/undercover/view";
import { Avatar, Countdown } from "./bits";
import { expectOf, useRoomContext } from "./context";
import { PlayedCards, PublicWord } from "./pictures";

/** Picture round: the word is told, each player defends their two cards. */
export function ExplainPhase({ round }: { round: RoundView }) {
  const t = useT();
  const { view, offset, nameOf, busy, run } = useRoomContext();
  const speaker = round.seats.find((s) => s.id === round.activePlayerId);
  const myTurn = round.activePlayerId === view.me.playerId;
  return (
    <>
      <section
        className={`uc-panel grid grid-cols-1 justify-items-center gap-3 text-center ${myTurn ? "uc-panel-mine" : ""}`}
        data-id="undercover-explain"
      >
        <h2 className="uc-plate" role="status">
          {myTurn ? t("explainYou") : t("explainOf", { name: nameOf(round.activePlayerId) })}
        </h2>
        <PublicWord word={round.publicWord ?? ""} />
        {speaker && <Avatar avatar={speaker.avatar} color={speaker.color} size="4rem" />}
        <Countdown key={round.endsAt} endsAt={round.endsAt} offset={offset} />
        {speaker && <PlayedCards round={round} only={speaker.id} />}
        {(myTurn || view.me.isHost) && (
          <button
            type="button"
            className={`uc-btn w-full max-w-sm ${myTurn ? "uc-btn-primary" : ""}`}
            disabled={busy}
            onClick={() => run("advance", { expect: expectOf(round) })}
            data-id="undercover-explained-button"
          >
            {t(myTurn ? "explained" : "skipPlayer")}
          </button>
        )}
      </section>
      <PlayedCards round={round} />
    </>
  );
}
