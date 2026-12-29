"use client";

import { Check } from "lucide-react";
import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView } from "@/lib/undercover/view";
import { Avatar, SecretCard } from "./bits";
import { expectOf, useRoomContext } from "./context";
import { Hand } from "./pictures";

export function RevealPhase({ round }: { round: RoundView }) {
  const t = useT();
  const { view, busy, run } = useRoomContext();
  const { me } = round;
  const alive = round.seats.filter((s) => s.alive);
  const ready = alive.filter((s) => s.ready).length;
  return (
    <>
      {me?.alive && (
        <div className="uc-panel grid grid-cols-1 justify-items-center gap-4 text-center">
          <h2 className="uc-plate">{t("revealTitle")}</h2>
          <p>{t("revealHint")}</p>
          {/* A redraw deals a new card: start it closed. */}
          <SecretCard key={round.id} card={me.card} hint={t(round.pictures ? "mrWhiteHintPictures" : "mrWhiteCardHint")} />
          <button
            type="button"
            className="uc-btn uc-btn-primary w-full max-w-sm"
            disabled={me.ready || busy}
            onClick={() => run("ready", { expect: expectOf(round) })}
            data-id="undercover-ready-button"
          >
            {me.ready && <Check aria-hidden />}
            {t(me.ready ? "readyWait" : "ready")}
          </button>
        </div>
      )}
      {round.pictures && me?.alive && <Hand cards={me.hand} />}
      <section className="uc-panel grid grid-cols-1 gap-3" data-id="undercover-ready-progress">
        <p className="uc-title text-center" role="status">
          {t("readyCount", { n: ready, total: alive.length })}
        </p>
        <ul className="flex flex-wrap justify-center gap-3">
          {alive.map((seat) => (
            <li key={seat.id} className="grid w-16 justify-items-center gap-1 text-center text-sm" style={{ opacity: seat.ready ? 1 : 0.45 }}>
              <Avatar avatar={seat.avatar} color={seat.color} />
              <span className="w-full truncate">{seat.name}</span>
            </li>
          ))}
        </ul>
      </section>
      {view.me.isHost && (
        <button
          type="button"
          className="uc-btn"
          disabled={busy}
          onClick={() => run("host-action", { type: "force-next", expect: expectOf(round) })}
          data-id="undercover-force-start-button"
        >
          {t("forceStart")}
        </button>
      )}
    </>
  );
}
