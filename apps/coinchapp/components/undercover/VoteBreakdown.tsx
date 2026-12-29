"use client";

import { useT } from "@/lib/client/undercover/prefs";
import type { VoteResultView } from "@/lib/undercover/view";
import { useRoomContext } from "./context";

export function VoteBreakdown({ vote }: { vote: VoteResultView }) {
  const t = useT();
  const { nameOf } = useRoomContext();
  if (vote.totals.length === 0) return null;
  return (
    <ul className="grid w-full gap-2 text-left" data-id="undercover-vote-breakdown">
      {vote.totals.map(({ playerId, count }) => (
        <li key={playerId} className="flex flex-wrap items-baseline justify-between gap-x-3" data-id={`undercover-vote-total-${playerId}`}>
          <span className="font-bold">{nameOf(playerId)}</span>
          <span>{count === 1 ? t("voteFor") : t("votesFor", { n: count })}</span>
          {vote.ballots && (
            <span className="w-full text-sm text-[var(--muted)]">
              {vote.ballots.filter((b) => b.targetId === playerId).map((b) => nameOf(b.voterId)).join(", ")}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
