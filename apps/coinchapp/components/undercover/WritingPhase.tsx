"use client";

import { useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView } from "@/lib/undercover/view";
import { Avatar } from "./bits";
import { expectOf, useRoomContext } from "./context";
import { Hand } from "./pictures";

/** Picture round: one player writes the word for all the others. */
export function WritingPhase({ round }: { round: RoundView }) {
  const t = useT();
  const { view, busy, run, nameOf } = useRoomContext();
  const writer = round.seats.find((s) => s.id === round.activePlayerId);
  const mine = round.activePlayerId === view.me.playerId;
  return (
    <>
      <section
        className={`uc-panel grid grid-cols-1 justify-items-center gap-3 text-center ${mine ? "uc-panel-mine" : ""}`}
        data-id="undercover-writing"
      >
        <h2 className="uc-plate" role="status">
          {mine ? t("writeTitleYou") : t("writeTitle", { name: nameOf(round.activePlayerId) })}
        </h2>
        {writer && <Avatar avatar={writer.avatar} color={writer.color} size="5rem" />}
        <p>{t(mine ? "writeHintYou" : "writeHint")}</p>
        {mine && <WordForm round={round} />}
      </section>
      {view.me.isHost && !mine && (
        <button
          type="button"
          className="uc-btn"
          disabled={busy}
          onClick={() => run("host-action", { type: "force-next", expect: expectOf(round) })}
          data-id="undercover-skip-writer-button"
        >
          {t("skipPlayer")}
        </button>
      )}
      {round.me && <Hand cards={round.me.hand} />}
    </>
  );
}

function WordForm({ round }: { round: RoundView }) {
  const t = useT();
  const { busy, run } = useRoomContext();
  const [text, setText] = useState("");
  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (text.trim() && !busy) void run("word", { expect: expectOf(round), text });
  }
  return (
    <form className="grid w-full max-w-sm gap-3" onSubmit={submit} data-id="undercover-word-form">
      <input
        className="uc-field"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={t("writePlaceholder")}
        aria-label={t("writeTitleYou")}
        maxLength={40}
        autoComplete="off"
        data-id="undercover-word-input"
      />
      <button type="submit" className="uc-btn uc-btn-primary" disabled={busy || !text.trim()} data-id="undercover-send-word-button">
        {t("sendWord")}
      </button>
    </form>
  );
}
