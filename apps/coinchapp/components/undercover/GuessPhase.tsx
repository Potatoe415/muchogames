"use client";

import { useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView } from "@/lib/undercover/view";
import { Avatar, Countdown, Picture } from "./bits";
import { ClueLog } from "./ClueLog";
import { expectOf, useRoomContext } from "./context";

export function GuessPhase({ round }: { round: RoundView }) {
  const t = useT();
  const { view, offset, nameOf } = useRoomContext();
  const { guess } = round;
  if (!guess) return null;
  const mine = guess.playerId === view.me.playerId;
  const seat = round.seats.find((s) => s.id === guess.playerId);
  const name = nameOf(guess.playerId);
  return (
    <>
      <section className="uc-panel grid grid-cols-1 gap-4" data-id="undercover-guess">
        <h2 className="uc-plate" role="status">
          {guess.needsReview ? t("roleMrWhite") : mine ? t("guessTitleYou") : t("guessWait", { name })}
        </h2>
        <div className="grid justify-items-center gap-3">
          {seat && <Avatar avatar={seat.avatar} color={seat.color} size="6rem" />}
          <Countdown key={round.endsAt} endsAt={round.endsAt} offset={offset} />
        </div>
        {mine && !guess.needsReview && (guess.options ? <PictureGuess round={round} options={guess.options} /> : <GuessForm round={round} />)}
        {guess.needsReview && <Review round={round} name={name} text={guess.text ?? ""} />}
      </section>
      <ClueLog round={round} />
    </>
  );
}

function GuessForm({ round }: { round: RoundView }) {
  const t = useT();
  const { busy, run } = useRoomContext();
  const [text, setText] = useState("");
  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (text.trim() && !busy) void run("mr-white-guess", { expect: expectOf(round), text });
  }
  return (
    <form className="grid gap-3" onSubmit={submit} data-id="undercover-guess-form">
      <label className="uc-title grid gap-2">
        {t("guessHintYou")}
        <input
          className="uc-field"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={t("guessPlaceholder")}
          maxLength={60}
          autoComplete="off"
          autoFocus
          data-id="undercover-guess-input"
        />
      </label>
      <button type="submit" className="uc-btn uc-btn-primary" disabled={busy || !text.trim()} data-id="undercover-send-guess-button">
        {t("sendGuess")}
      </button>
    </form>
  );
}

function PictureGuess({ round, options }: { round: RoundView; options: string[] }) {
  const t = useT();
  const { busy, run } = useRoomContext();
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="grid gap-4" data-id="undercover-picture-guess">
      <p className="uc-title text-center">{t("guessHintYouPicture")}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup" aria-label={t("guessHintYouPicture")}>
        {options.map((id, i) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={picked === id}
            className={`overflow-hidden rounded-2xl border-[5px] ${picked === id ? "border-[#ee8a1d]" : "border-white"}`}
            style={{ opacity: picked && picked !== id ? 0.6 : 1 }}
            onClick={() => setPicked(id)}
            data-id={`undercover-guess-option-${i + 1}`}
          >
            <Picture id={id} alt={t("pictureN", { n: i + 1 })} className="w-full" />
          </button>
        ))}
      </div>
      <button
        type="button"
        className="uc-btn uc-btn-primary sticky bottom-10 z-10"
        disabled={busy || !picked}
        onClick={() => run("mr-white-guess", { expect: expectOf(round), text: picked })}
        data-id="undercover-send-guess-button"
      >
        {t("sendGuess")}
      </button>
    </div>
  );
}

/** The spelling did not match: the table judges, the host presses. */
function Review({ round, name, text }: { round: RoundView; name: string; text: string }) {
  const t = useT();
  const { view, busy, run } = useRoomContext();
  const judge = (accept: boolean) => run("mr-white-review", { expect: expectOf(round), accept });
  return (
    <section className="grid gap-4 text-center" data-id="undercover-guess-review">
      <p>{t("guessShown", { name })}</p>
      <p className="uc-paper uc-display rounded-2xl p-5 text-3xl [overflow-wrap:anywhere]" data-id="undercover-guess-text">
        {text}
      </p>
      <p role="status">
        {t(view.me.isHost ? "guessJudgeHost" : "guessJudgeWait")}
      </p>
      {view.me.isHost && (
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" className="uc-btn uc-green" disabled={busy} onClick={() => judge(true)} data-id="undercover-accept-guess-button">
            {t("acceptGuess")}
          </button>
          <button type="button" className="uc-btn uc-orange" disabled={busy} onClick={() => judge(false)} data-id="undercover-reject-guess-button">
            {t("rejectGuess")}
          </button>
        </div>
      )}
    </section>
  );
}
