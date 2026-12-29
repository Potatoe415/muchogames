"use client";

import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView } from "@/lib/undercover/view";
import { useRoomContext } from "./context";
import { PlayedCards } from "./pictures";

/** Written clues, latest turn first, or the cards played. */
export function ClueLog({ round }: { round: RoundView }) {
  return round.pictures ? <PlayedCards round={round} /> : <WrittenClues round={round} />;
}

function WrittenClues({ round }: { round: RoundView }) {
  const t = useT();
  const { nameOf } = useRoomContext();
  const turns = [...new Set(round.clues.map((c) => c.turn))].sort((a, b) => b - a);
  if (turns.length === 0) return null;
  return (
    <section className="uc-panel grid grid-cols-1 gap-3" data-id="undercover-clue-log">
      <h3 className="uc-title">{t("clueLog")}</h3>
      {turns.map((turn) => (
        <div key={turn} className="grid gap-1">
          <h4 className="text-sm text-[var(--muted)]">{t("turn", { n: turn })}</h4>
          <ul className="grid gap-1.5">
            {round.clues
              .filter((c) => c.turn === turn)
              .map((clue) => (
                <li key={clue.playerId} className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[var(--muted)]">{nameOf(clue.playerId)}</span>
                  <span className="uc-display text-right text-xl [overflow-wrap:anywhere]">{clue.text}</span>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
