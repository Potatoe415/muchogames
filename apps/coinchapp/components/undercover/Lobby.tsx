"use client";

import { Check, Copy, Link2, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import { MIN_PLAYERS } from "@/lib/undercover/types";
import { useRoomContext } from "./context";
import { Dialog } from "./Dialog";
import { HostGone, Roster } from "./Roster";
import { SettingsPanel, SettingsSummary } from "./SettingsPanel";

export function Lobby({ onLeave }: { onLeave: () => void }) {
  const t = useT();
  const { view } = useRoomContext();
  return (
    <div className="grid flex-1 grid-cols-1 content-start gap-5 lg:grid-cols-2 lg:items-start" data-id="undercover-lobby">
      <div className="grid grid-cols-1 gap-5 lg:sticky lg:top-4">
        <Invite />
        <HostGone />
        <Roster />
        <StartBar />
        <button type="button" className="uc-btn" onClick={onLeave} data-id="undercover-leave-button">
          {t("leaveRoom")}
        </button>
      </div>
      {view.me.isHost ? <SettingsPanel /> : <SettingsSummary />}
    </div>
  );
}

function Invite() {
  const t = useT();
  const { code } = useRoomContext();
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const link = `${window.location.origin}/undercover/join/${code}`;

  async function copy(what: "code" | "link") {
    try {
      await navigator.clipboard.writeText(what === "code" ? code : link);
      setCopied(what);
      setTimeout(() => setCopied(null), 2_000);
    } catch {
      setQrOpen(true); // Clipboard refused: the QR dialog shows the link.
    }
  }

  return (
    <section className="grid grid-cols-1 gap-4" data-id="undercover-invite">
      <button
        type="button"
        className="uc-panel uc-display flex items-center justify-center gap-4 py-3 text-6xl tracking-[0.12em]"
        onClick={() => copy("code")}
        aria-label={`${code}. ${t("copyCode")}`}
        data-id="undercover-room-code"
      >
        {code}
        {copied === "code" ? <Check className="size-6" aria-hidden /> : <Copy className="size-6" aria-hidden />}
      </button>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="uc-btn px-2" onClick={() => copy("link")} data-id="undercover-copy-link-button">
          <Link2 className="size-5 flex-none" aria-hidden />
          {t(copied === "link" ? "copied" : "copyLink")}
        </button>
        <button type="button" className="uc-btn px-2" onClick={() => setQrOpen(true)} data-id="undercover-show-qr-button">
          <QrCode className="size-5 flex-none" aria-hidden />
          {t("showQr")}
        </button>
      </div>
      {qrOpen && (
        <Dialog id="undercover-qr" title={t("showQr")} onClose={() => setQrOpen(false)}>
          <div className="grid grid-cols-1 justify-items-center gap-3">
            <p className="text-center">{t("qrHint", { code })}</p>
            <div className="w-full max-w-xs rounded-xl bg-white p-4" data-id="undercover-qr-code">
              <QRCodeSVG value={link} size={512} level="M" bgColor="#ffffff" fgColor="#000000" className="h-auto w-full" />
            </div>
            <p className="select-all text-center text-sm [overflow-wrap:anywhere]">{link}</p>
          </div>
        </Dialog>
      )}
    </section>
  );
}

function StartBar() {
  const t = useT();
  const { view, busy, run } = useRoomContext();
  const missing = MIN_PLAYERS - view.players.filter((p) => !p.isSpectator).length;
  const host = view.players.find((p) => p.isHost);
  if (!view.me.isHost) {
    return (
      <p className="uc-note text-lg" role="status" data-id="undercover-waiting-host">
        {missing > 0 ? t("needPlayers", { n: missing }) : t("waitingHost", { name: host?.name ?? "" })}
      </p>
    );
  }
  return (
    <button
      type="button"
      className="uc-btn uc-btn-primary"
      disabled={busy || missing > 0}
      onClick={() => run("start", { afterRoundId: view.room.roundId })}
      data-id="undercover-start-round-button"
    >
      {missing > 0 ? t("needPlayers", { n: missing }) : t("startRound")}
    </button>
  );
}
