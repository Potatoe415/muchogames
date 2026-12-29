"use client";

import { useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView } from "@/lib/undercover/view";
import { Avatar, Countdown } from "./bits";
import { ClueLog } from "./ClueLog";
import { expectOf, useRoomContext } from "./context";

export function CluesPhase({ round }: { round: RoundView }) {
  const t = useT();
  const { view, offset, nameOf, busy, run } = useRoomContext();
  const written = view.room.settings.clueMode === "written";
  const speaker = round.seats.find((s) => s.id === round.activePlayerId);
  const myTurn = round.activePlayerId === view.me.playerId;
  const next = () => run("advance", { expect: expectOf(round) });

  return (
    <>
      <section
        className={`grid justify-items-center gap-3 rounded-2xl p-5 text-center ${myTurn ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)]"}`}
        data-id="undercover-speaker"
      >
        {speaker && <Avatar avatar={speaker.avatar} color={speaker.color} size="5rem" />}
        <h2 className="text-2xl font-extrabold" role="status">
          {myTurn ? t("yourTurn") : t("turnOf", { name: nameOf(round.activePlayerId) })}
        </h2>
        <span className={myTurn ? "[&_*]:!text-[var(--on-accent)]" : ""}>
          <Countdown key={round.endsAt} endsAt={round.endsAt} offset={offset} />
        </span>
        {myTurn && !written && (
          <button type="button" className="uc-btn w-full max-w-sm bg-[var(--bg)]" disabled={busy} onClick={next} data-id="undercover-done-button">
            {t("saidIt")}
          </button>
        )}
      </section>
      {myTurn && written && <ClueForm key={`${round.id}-${round.turn}`} round={round} />}
      {view.me.isHost && !myTurn && (
        <button type="button" className="uc-btn uc-btn-quiet" disabled={busy} onClick={next} data-id="undercover-skip-button">
          {t(written ? "skipPlayer" : "saidIt")}
        </button>
      )}
      <SpeakingOrder round={round} />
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
        className="uc-field uc-type text-xl"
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
    <section className="grid gap-2" data-id="undercover-speaking-order">
      <h3 className="font-bold">{t("speakingOrder")}</h3>
      <ol className="flex flex-wrap gap-2">
        {round.order.map((id, i) => {
          const seat = round.seats.find((s) => s.id === id);
          if (!seat?.alive) return null;
          return (
            <li
              key={id}
              className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold ${i === at ? "bg-[var(--ink)] text-[var(--bg)]" : "bg-[var(--surface)]"}`}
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
