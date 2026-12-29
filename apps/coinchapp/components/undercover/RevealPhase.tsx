"use client";

import { Check } from "lucide-react";
import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView } from "@/lib/undercover/view";
import { Avatar, SecretCard } from "./bits";
import { expectOf, useRoomContext } from "./context";

export function RevealPhase({ round }: { round: RoundView }) {
  const t = useT();
  const { view, busy, run } = useRoomContext();
  const { me } = round;
  const alive = round.seats.filter((s) => s.alive);
  const ready = alive.filter((s) => s.ready).length;
  return (
    <>
      {me?.alive && (
        <div className="grid justify-items-center gap-4 text-center">
          <div>
            <h2 className="text-2xl font-extrabold">{t("revealTitle")}</h2>
            <p className="text-[var(--muted)]">{t("revealHint")}</p>
          </div>
          {/* A redraw deals a new card: start it closed. */}
          <SecretCard key={round.id} card={me.card} />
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
      <section className="grid gap-3" data-id="undercover-ready-progress">
        <p className="text-center font-bold" role="status">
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
          className="uc-btn uc-btn-quiet"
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
