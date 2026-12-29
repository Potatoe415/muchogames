"use client";

import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView } from "@/lib/undercover/view";
import { PeekButton } from "./bits";
import { useRoomContext } from "./context";
import { CluesPhase } from "./CluesPhase";
import { DebatePhase } from "./DebatePhase";
import { GuessPhase } from "./GuessPhase";
import { HostMenu } from "./HostMenu";
import { RevealPhase } from "./RevealPhase";
import { HostGone } from "./Roster";
import { SummaryPhase } from "./SummaryPhase";
import { VotePhase } from "./VotePhase";

export function RoundScreen({ round }: { round: RoundView }) {
  const over = round.phase === "summary";

  // Each phase starts at the top, wherever the last one was scrolled to.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [round.id, round.phase]);

  const mayPeek = round.me?.alive && round.phase !== "reveal" && !over;
  return (
    <>
      <RoundHeader round={round} />
      <HostGone />
      {!over && <Standing round={round} />}
      <div className="mx-auto grid w-full max-w-2xl flex-1 grid-cols-1 content-start gap-5" data-id={`undercover-phase-${round.phase.replaceAll("_", "-")}`}>
        <PhaseView round={round} />
      </div>
      {mayPeek && round.me && (
        <div className="mx-auto w-full max-w-md">
          <PeekButton card={round.me.card} />
        </div>
      )}
    </>
  );
}

function PhaseView({ round }: { round: RoundView }) {
  switch (round.phase) {
    case "reveal":
      return <RevealPhase round={round} />;
    case "clues":
      return <CluesPhase round={round} />;
    case "debate":
      return <DebatePhase round={round} />;
    case "voting":
    case "tiebreak":
      // A new ballot starts with nobody picked.
      return <VotePhase key={`${round.turn}-${round.phase}`} round={round} />;
    case "mr_white_guess":
      return <GuessPhase round={round} />;
    case "summary":
      return <SummaryPhase round={round} />;
  }
}

function RoundHeader({ round }: { round: RoundView }) {
  const t = useT();
  const { view, code } = useRoomContext();
  const [menuOpen, setMenuOpen] = useState(false);
  const { total } = round.impostors;
  return (
    <div className="flex items-center justify-between gap-3" data-id="undercover-round-header">
      <div className="min-w-0">
        <p className="uc-type text-xl" data-id="undercover-round-code">{code}</p>
        <p className="whitespace-nowrap text-sm text-[var(--muted)]">
          {t("round", { n: round.number })}, {t("turn", { n: round.turn }).toLowerCase()}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {round.phase !== "summary" && (
          <span className="whitespace-nowrap rounded-lg bg-[var(--raised)] px-3 py-2 text-sm font-bold" data-id="undercover-impostors-left">
            {total === 1 ? t("impostorLeft") : t("impostorsLeft", { n: total })}
          </span>
        )}
        {view.me.isHost && (
          <button type="button" className="uc-icon bg-[var(--raised)]" onClick={() => setMenuOpen(true)} aria-label={t("hostMenu")} data-id="undercover-host-menu-button">
            <SlidersHorizontal aria-hidden />
          </button>
        )}
      </div>
      {menuOpen && <HostMenu round={round} onClose={() => setMenuOpen(false)} />}
    </div>
  );
}

/** Why this player has nothing to do, when that is the case. */
function Standing({ round }: { round: RoundView }) {
  const t = useT();
  const { view } = useRoomContext();
  if (round.me?.alive) return null;
  const mine = round.guess?.playerId === view.me.playerId;
  if (mine) return null;
  const text = round.me ? t("eliminatedYou") : `${t("spectating")} ${t("lateJoin")}`;
  return (
    <p className="text-center text-[var(--muted)]" role="status" data-id="undercover-standing">
      {text}
    </p>
  );
}
