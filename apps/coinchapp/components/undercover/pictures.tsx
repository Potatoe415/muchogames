"use client";

import { useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView } from "@/lib/undercover/view";
import { Avatar } from "./bits";
import { useRoomContext } from "./context";

/** A card of the picture deck (lib/undercover/pictures.ts), 3:4. */
function Picture({ id, alt }: { id: string; alt: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/undercover/${id}.webp`} alt={alt} width={568} height={760} draggable={false} className="block w-full select-none" />
  );
}

/** A played card. A tap shows it full screen: details matter on a phone. */
export function PlayedCard({ id, alt }: { id: string; alt: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="w-full overflow-hidden rounded-xl border-[3px] border-white"
        onClick={() => setOpen(true)}
        aria-label={t("enlarge", { what: alt })}
        data-id={`undercover-played-card-${id}`}
      >
        <Picture id={id} alt="" />
      </button>
      {open && (
        <button
          type="button"
          className="fixed inset-0 z-50 grid place-items-center bg-[#2a1440d9] p-4"
          onClick={() => setOpen(false)}
          onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
          aria-label={t("close")}
          autoFocus
          data-id="undercover-enlarged-card"
        >
          <span className="block w-[min(100%,26rem,64dvh)] overflow-hidden rounded-3xl border-[5px] border-white">
            <Picture id={id} alt={alt} />
          </span>
        </button>
      )}
    </>
  );
}

/** My cards, for my eyes only. With `onPlay`, one of them can be played. */
export function Hand({ cards, onPlay }: { cards: string[]; onPlay?: (card: string) => void }) {
  const t = useT();
  const { busy } = useRoomContext();
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <section className="uc-panel grid grid-cols-1 gap-3" data-id="undercover-hand">
      <h3 className="uc-title">{t("yourHand")}</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {cards.map((id, i) => {
          const alt = t("cardN", { n: i + 1 });
          if (!onPlay) return <PlayedCard key={id} id={id} alt={alt} />;
          return (
            <button
              key={id}
              type="button"
              className={`overflow-hidden rounded-2xl border-[5px] ${picked === id ? "border-[#ee8a1d]" : "border-white"}`}
              style={{ opacity: picked && picked !== id ? 0.55 : 1 }}
              aria-pressed={picked === id}
              aria-label={alt}
              onClick={() => setPicked(id)}
              data-id={`undercover-hand-card-${id}`}
            >
              <Picture id={id} alt="" />
            </button>
          );
        })}
      </div>
      {onPlay && (
        <button
          type="button"
          className="uc-btn uc-btn-primary sticky bottom-10 z-10"
          disabled={!picked || busy}
          onClick={() => picked && onPlay(picked)}
          data-id="undercover-play-card-button"
        >
          {t(picked ? "playCard" : "pickCard")}
        </button>
      )}
    </section>
  );
}

/** Everyone's played cards, in playing order. */
export function PlayedCards({ round, only }: { round: RoundView; only?: string }) {
  const t = useT();
  const { nameOf } = useRoomContext();
  const ids = only ? [only] : [...new Set([...round.order, ...round.clues.map((c) => c.playerId)])];
  const rows = ids
    .map((id) => ({ seat: round.seats.find((s) => s.id === id), cards: round.clues.filter((c) => c.playerId === id) }))
    .filter((row) => row.cards.length > 0);
  if (rows.length === 0) return only ? <p>{t("noCard")}</p> : null;
  const grid = (cards: RoundView["clues"]) => (
    <div className="grid w-full max-w-md grid-cols-2 gap-3">
      {cards.map((c) => (
        <PlayedCard key={c.text} id={c.text} alt={t("cardOf", { n: c.turn, name: nameOf(c.playerId) })} />
      ))}
    </div>
  );
  if (only) return grid(rows[0].cards);
  return (
    <section className="uc-panel grid grid-cols-1 gap-4" data-id="undercover-played-cards">
      <h3 className="uc-title">{t("playedCards")}</h3>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {rows.map(({ seat, cards }) => (
          <li key={cards[0].playerId} className="grid content-start gap-2">
            <span className="flex items-center gap-2">
              {seat && <Avatar avatar={seat.avatar} color={seat.color} size="2rem" />}
              <span className="uc-title truncate">{nameOf(cards[0].playerId)}</span>
            </span>
            {grid(cards)}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The word, once the whole table knows it. */
export function PublicWord({ word }: { word: string }) {
  const t = useT();
  return (
    <p className="uc-paper w-full rounded-2xl px-4 py-3 text-center" data-id="undercover-public-word">
      <span className="block text-sm">{t("theWord")}</span>
      <span className="uc-display text-3xl [overflow-wrap:anywhere]">{word}</span>
    </p>
  );
}
