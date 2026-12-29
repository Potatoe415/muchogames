"use client";

import { Crown, EllipsisVertical } from "lucide-react";
import { useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import type { PlayerView } from "@/lib/undercover/view";
import { Avatar } from "./bits";
import { useRoomContext } from "./context";
import { Confirm, Dialog } from "./Dialog";

/** Presence says who has the page open; while it is unknown, nobody is "away". */
function useIsOnline() {
  const { online, view } = useRoomContext();
  return (id: string) => !online || id === view.me.playerId || online.has(id);
}

export function Roster() {
  const t = useT();
  const { view } = useRoomContext();
  const seated = view.players.filter((p) => !p.isSpectator);
  const spectators = view.players.filter((p) => p.isSpectator);
  return (
    <section className="uc-panel grid grid-cols-1 gap-3" data-id="undercover-roster">
      <h2 className="uc-title">
        {t("players")} {seated.length}/8
      </h2>
      <ul className="grid grid-cols-1 gap-3">
        {seated.map((player) => (
          <PlayerRow key={player.id} player={player} />
        ))}
      </ul>
      {spectators.length > 0 && (
        <>
          <h3 className="font-bold text-[var(--muted)]">{t("spectators")}</h3>
          <ul className="grid grid-cols-1 gap-2" data-id="undercover-spectators">
            {spectators.map((player) => (
              <PlayerRow key={player.id} player={player} small />
            ))}
          </ul>
        </>
      )}
      {view.me.isSpectator && <p className="text-[var(--muted)]">{t("rosterFull")}</p>}
    </section>
  );
}

function PlayerRow({ player, small }: { player: PlayerView; small?: boolean }) {
  const t = useT();
  const { view } = useRoomContext();
  const online = useIsOnline()(player.id);
  const isMe = player.id === view.me.playerId;
  return (
    <li className="flex items-center gap-3" data-id={`undercover-player-${player.id}`}>
      <Avatar avatar={player.avatar} color={player.color} size={small ? "2rem" : undefined} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 font-bold">
          <span className="truncate">{player.name}</span>
          {isMe && <span className="flex-none font-normal text-[var(--muted)]">({t("you")})</span>}
          {player.isHost && <Crown className="size-4 flex-none text-[var(--warn)]" aria-label={t("host")} />}
        </span>
        <span className="flex items-center gap-1.5 text-sm text-[var(--muted)]">
          <span className="size-2 rounded-full" style={{ background: online ? "var(--good)" : "var(--line)" }} aria-hidden />
          {t(online ? "online" : "away")}
        </span>
      </span>
      {view.room.settings.scoring && !small && (
        <span className="font-bold tabular-nums">{t("points", { n: player.score })}</span>
      )}
      {view.me.isHost && (isMe ? <span className="w-10" /> : <ManageButton player={player} />)}
    </li>
  );
}

/** Host only: hand over the host role, or remove the player. */
export function ManageButton({ player }: { player: { id: string; name: string } }) {
  const t = useT();
  const { view, run } = useRoomContext();
  const [step, setStep] = useState<"menu" | "kick" | null>(null);
  const { name } = player;
  const kick = () => run("host-action", { type: "kick", playerId: player.id });
  return (
    <>
      <button
        type="button"
        className="uc-icon"
        onClick={() => setStep("menu")}
        aria-label={t("manage", { name })}
        data-id={`undercover-manage-player-${player.id}`}
      >
        <EllipsisVertical aria-hidden />
      </button>
      {step === "menu" && (
        <Dialog id="undercover-manage-player" title={name} onClose={() => setStep(null)}>
          <div className="grid gap-3">
            <button
              type="button"
              className="uc-btn"
              onClick={() => {
                setStep(null);
                void run("host-action", { type: "transfer", playerId: player.id });
              }}
              data-id="undercover-make-host-button"
            >
              <Crown className="size-5" aria-hidden />
              {t("makeHost")}
            </button>
            <button type="button" className="uc-btn" onClick={() => setStep("kick")} data-id="undercover-kick-button">
              {t("kick")}
            </button>
          </div>
        </Dialog>
      )}
      {step === "kick" && (
        <Confirm
          id="undercover-kick-dialog"
          title={t("kickConfirm", { name })}
          hint={view.round && view.round.phase !== "summary" ? t("kickRoundHint") : undefined}
          confirm={t("kick")}
          onConfirm={kick}
          onClose={() => setStep(null)}
        />
      )}
    </>
  );
}

/** Shown once Presence and the server agree the host has been gone a minute. */
export function HostGone() {
  const t = useT();
  const { view, run, busy } = useRoomContext();
  const isOnline = useIsOnline();
  const host = view.players.find((p) => p.isHost);
  const { online } = useRoomContext();
  if (view.me.isHost || !view.room.hostAway || (online && host && isOnline(host.id))) return null;
  return (
    <div className="uc-panel flex flex-wrap items-center justify-between gap-3" data-id="undercover-host-gone">
      <p>{t("hostGone")}</p>
      <button
        type="button"
        className="uc-btn"
        disabled={busy}
        onClick={() => run("host-action", { type: "claim" })}
        data-id="undercover-claim-host-button"
      >
        <Crown className="size-5" aria-hidden />
        {t("claimHost")}
      </button>
    </div>
  );
}
