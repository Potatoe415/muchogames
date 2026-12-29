"use client";

import { useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView } from "@/lib/undercover/view";
import { Avatar, Countdown } from "./bits";
import { ClueLog } from "./ClueLog";
import { expectOf, useRoomContext } from "./context";
import { Hand } from "./pictures";
import { CARDS_TO_PLAY } from "@/lib/undercover/types";

export function CluesPhase({ round }: { round: RoundView }) {
  const t = useT();
  const { view, offset, nameOf, busy, run } = useRoomContext();
  const { pictures, me } = round;
  const { clueMode } = view.room.settings;
  const written = !pictures && clueMode === "written";
  const laps = pictures ? CARDS_TO_PLAY : view.room.settings.cluesPerVote;
  const speaker = round.seats.find((s) => s.id === round.activePlayerId);
  const myTurn = round.activePlayerId === view.me.playerId;
  const next = () => run("advance", { expect: expectOf(round) });

  return (
    <>
      <section
        className={`uc-panel grid grid-cols-1 justify-items-center gap-3 text-center ${myTurn ? "uc-panel-mine" : ""}`}
        data-id="undercover-speaker"
      >
        <h2 className="uc-plate" role="status">
          {myTurn
            ? t(pictures ? "yourTurnCard" : "yourTurn")
            : t(pictures ? "turnOfCard" : "turnOf", { name: nameOf(round.activePlayerId) })}
        </h2>
        {laps > 1 && (
          <p className="rounded-full bg-[var(--raised)] px-4 py-1 text-sm" data-id="undercover-clue-count">
            {t(pictures ? "cardOfTotal" : "clueOf", { n: ((round.turn - 1) % laps) + 1, total: laps })}
          </p>
        )}
        {speaker && <Avatar avatar={speaker.avatar} color={speaker.color} size="6rem" />}
        <Countdown key={round.endsAt} endsAt={round.endsAt} offset={offset} />
        {myTurn && !written && !pictures && (
          <button type="button" className="uc-btn uc-btn-primary w-full max-w-sm" disabled={busy} onClick={next} data-id="undercover-done-button">
            {t("saidIt")}
          </button>
        )}
      </section>
      {myTurn && written && <ClueForm key={`${round.id}-${round.turn}`} round={round} />}
      {view.me.isHost && !myTurn && (
        <button type="button" className="uc-btn" disabled={busy} onClick={next} data-id="undercover-skip-button">
          {t(written || pictures ? "skipPlayer" : "saidIt")}
        </button>
      )}
      {pictures && myTurn && me && (
        <Hand key={round.turn} cards={me.hand} onPlay={(text) => run("clue", { expect: expectOf(round), text })} />
      )}
      {pictures && <ClueLog round={round} />}
      <SpeakingOrder round={round} />
      {pictures && !myTurn && me?.alive && <Hand cards={me.hand} />}
      {written && <ClueLog round={round} />}
    </>
  );
}

function ClueForm({ round }: { round: RoundView }) {
  const t = useT();
  const { busy, run } = useRoomContext();
  const [text, setText] = useState("");
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (words >= 1 && words <= 3 && !busy) void run("clue", { expect: expectOf(round), text });
  }
  return (
    <form className="grid gap-3" onSubmit={submit} data-id="undercover-clue-form">
      <input
        className="uc-field"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={t("cluePlaceholder")}
        aria-label={t("yourTurn")}
        maxLength={60}
        autoComplete="off"
        autoFocus
        data-id="undercover-clue-input"
      />
      <button type="submit" className="uc-btn uc-btn-primary" disabled={busy || words < 1 || words > 3} data-id="undercover-send-clue-button">
        {t(words > 3 ? "err_invalid_clue" : "sendClue")}
      </button>
    </form>
  );
}

function SpeakingOrder({ round }: { round: RoundView }) {
  const t = useT();
  const at = round.order.indexOf(round.activePlayerId ?? "");
  return (
    <section className="uc-panel grid grid-cols-1 gap-3" data-id="undercover-speaking-order">
      <h3 className="uc-title">{t("speakingOrder")}</h3>
      <ol className="flex flex-wrap gap-2">
        {round.order.map((id, i) => {
          const seat = round.seats.find((s) => s.id === id);
          if (!seat?.alive) return null;
          return (
            <li
              key={id}
              className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm ${i === at ? "bg-[#1b68c4] text-white" : "bg-[var(--raised)]"}`}
              style={{ opacity: i < at ? 0.5 : 1 }}
              aria-current={i === at ? "step" : undefined}
              data-id={`undercover-order-${id}`}
            >
              <Avatar avatar={seat.avatar} color={seat.color} size="1.75rem" />
              <span className="max-w-28 truncate">{seat.name}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
