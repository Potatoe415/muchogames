"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useMatchCoin } from "@/lib/client/matchCoin";
import { errorKey, useT } from "@/lib/client/undercover/prefs";
import { useRoom, type RoomHandle } from "@/lib/client/undercover/useRoom";
import type { RoomView } from "@/lib/undercover/view";
import { RoomContext, type RoomContextValue } from "./context";
import { Confirm, Dialog } from "./Dialog";
import { EventOverlay } from "./EventOverlay";
import { Lobby } from "./Lobby";
import { NoticeToast, Toast } from "./Toast";
import { RoundScreen } from "./RoundScreen";
import { TopBar } from "./TopBar";
import { useRoomSounds } from "./useRoomSounds";

const HOME = "/undercover";

export function RoomScreen({ code }: { code: string }) {
  const handle = useRoom(code);
  const { view, error } = handle;
  const router = useRouter();
  const outside = error === "not_member" || error === "room_not_found";
  const invited = error === "not_member" && !view;

  // Opened a room link without having joined: ask for a name first.
  useEffect(() => {
    if (invited) router.replace(`/undercover/join/${code}`);
  }, [invited, code, router]);

  if (outside && !invited) return <Gone message={view ? "removedFromRoom" : "err_room_not_found"} />;
  if (!view) return <Waiting error={invited ? null : error} onRetry={handle.refresh} />;
  return <Room code={code} handle={handle} view={view} />;
}

function Gone({ message }: { message: "removedFromRoom" | "err_room_not_found" }) {
  const t = useT();
  const router = useRouter();
  return (
    <main className="uc-page items-center justify-center text-center" data-id="undercover-room-gone">
      <p className="uc-sky text-3xl">{t(message)}</p>
      <button type="button" className="uc-btn uc-btn-primary" onClick={() => router.replace(HOME)} data-id="undercover-go-home-button">
        {t("goHome")}
      </button>
    </main>
  );
}

function Waiting({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  const t = useT();
  return (
    <main className="uc-page items-center justify-center text-center" data-id="undercover-room-loading">
      <p className="uc-sky text-2xl" role="status">{t(error ? errorKey(error) : "loading")}</p>
      {error && (
        <button type="button" className="uc-btn" onClick={onRetry} data-id="undercover-retry-button">
          {t("retry")}
        </button>
      )}
    </main>
  );
}

/** Actions of this player, one at a time, with the last refusal to show. */
function useRun(handle: RoomHandle) {
  const { act } = handle;
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<{ code: string; at: number } | null>(null);
  const run = useCallback<RoomContextValue["run"]>(
    async (action, body) => {
      setBusy(true);
      const code = await act(action, body);
      setBusy(false);
      if (code) setRefusal({ code, at: Date.now() });
      return !code;
    },
    [act],
  );
  return { busy, refusal, run };
}

function Room({ code, handle, view }: { code: string; handle: RoomHandle; view: RoomView }) {
  const t = useT();
  const router = useRouter();
  const { online, offset } = handle;
  const { busy, refusal, run } = useRun(handle);
  const [asking, setAsking] = useState<"quit" | "leave" | null>(null);
  useRoomSounds(view);
  const inRound = !!view.round?.me && view.round.phase !== "summary";
  const outOfCoins = useMatchCoin({
    id: view.room.id,
    game: "undercover",
    status: view.room.status,
    seated: !view.me.isSpectator,
  });

  const context = useMemo<RoomContextValue>(() => {
    const names = new Map([...(view.round?.seats ?? []), ...view.players].map((p) => [p.id, p.name]));
    return { code, view, online, offset, busy, run, nameOf: (id) => names.get(id ?? "") ?? "" };
  }, [code, view, online, offset, busy, run]);

  async function leave() {
    if (await run("leave")) router.replace(HOME);
  }

  return (
    <RoomContext value={context}>
      <main className="uc-page" data-id="undercover-room">
        <TopBar
          onBack={() => (inRound ? setAsking("quit") : router.push(HOME))}
          onLeave={() => setAsking("leave")}
        />
        {view.round ? <RoundScreen round={view.round} /> : <Lobby onLeave={() => setAsking("leave")} />}
      </main>
      {view.round && <EventOverlay round={view.round} />}
      <NoticeToast notice={view.room.notice} />
      {refusal && <Toast key={refusal.at} text={t(errorKey(refusal.code))} />}
      {handle.error && !refusal && <Toast key={handle.error} text={t(errorKey(handle.error))} />}
      {asking === "quit" && (
        <Confirm
          id="quit-match-dialog"
          title={t("quitMatch")}
          hint={t("quitHint")}
          confirm={t("quitLeave")}
          cancel={t("quitStay")}
          onConfirm={() => router.push(HOME)}
          onClose={() => setAsking(null)}
        />
      )}
      {asking === "leave" && (
        <Confirm
          id="undercover-leave-dialog"
          title={t("leaveConfirm")}
          hint={inRound ? t("leaveRoundHint") : undefined}
          confirm={t("quitLeave")}
          cancel={t("quitStay")}
          onConfirm={leave}
          onClose={() => setAsking(null)}
        />
      )}
      {outOfCoins && (
        <Dialog id="out-of-coins-dialog" title={t("title")} onClose={leave}>
          <p className="mb-4">{t("outOfCoins")}</p>
          <button type="button" className="uc-btn uc-btn-primary w-full" onClick={leave} data-id="out-of-coins-ok">
            OK
          </button>
        </Dialog>
      )}
    </RoomContext>
  );
}
