"use client";

import { useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import type { RoundView } from "@/lib/undercover/view";
import { Avatar } from "./bits";
import { expectOf, useRoomContext } from "./context";
import { Confirm, Dialog } from "./Dialog";
import { ManageButton } from "./Roster";

export function HostMenu({ round, onClose }: { round: RoundView; onClose: () => void }) {
  const t = useT();
  const { view, run } = useRoomContext();
  const [asking, setAsking] = useState<"redraw" | "lobby" | null>(null);
  const over = round.phase === "summary";
  const others = view.players.filter((p) => p.id !== view.me.playerId);

  if (asking) {
    return (
      <Confirm
        id={`undercover-${asking}-dialog`}
        title={t(asking === "redraw" ? "redrawConfirm" : "lobbyConfirm")}
        confirm={t(asking === "redraw" ? "redraw" : "backToLobby")}
        onConfirm={() =>
          run("host-action", asking === "redraw" ? { type: "redraw", expect: expectOf(round) } : { type: "lobby" })
        }
        onClose={onClose}
      />
    );
  }
  return (
    <Dialog id="undercover-host-menu" title={t("hostMenu")} onClose={onClose}>
      <div className="grid grid-cols-1 gap-3">
        {!over && (
          <>
            <button
              type="button"
              className="uc-btn"
              onClick={() => {
                onClose();
                void run("host-action", { type: "force-next", expect: expectOf(round) });
              }}
              data-id="undercover-force-next-button"
            >
              {t("forceNext")}
            </button>
            <button type="button" className="uc-btn" onClick={() => setAsking("redraw")} data-id="undercover-redraw-button">
              {t("redraw")}
            </button>
          </>
        )}
        <button type="button" className="uc-btn" onClick={() => setAsking("lobby")} data-id="undercover-host-lobby-button">
          {t("backToLobby")}
        </button>
        <h3 className="mt-2 font-bold">{t("players")}</h3>
        <ul className="grid grid-cols-1 gap-2" data-id="undercover-host-menu-players">
          {others.map((player) => (
            <li key={player.id} className="flex items-center gap-3">
              <Avatar avatar={player.avatar} color={player.color} size="2rem" />
              <span className="min-w-0 flex-1 truncate">{player.name}</span>
              <ManageButton player={player} />
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  );
}
