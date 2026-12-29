"use client";

import { Eye, EyeOff, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import { playCue } from "@/lib/client/undercover/sound";
import { isMascotId, mascotSrc } from "@/lib/mascots";
import type { Role } from "@/lib/undercover/types";
import type { RoundView } from "@/lib/undercover/view";

/** Small pieces shared by the lobby and the round. */

export function Avatar({ avatar, color, size = "2.75rem" }: { avatar: string; color: string; size?: string }) {
  return (
    <span
      className="block flex-none overflow-hidden rounded-full p-[0.15rem]"
      style={{ background: color, width: size, height: size }}
      aria-hidden
    >
      {isMascotId(avatar) && (
        // eslint-disable-next-line @next/next/no-img-element -- small static webp, nothing to optimize
        <img src={mascotSrc(avatar)} alt="" className="size-full rounded-full object-cover" />
      )}
    </span>
  );
}

const ROLE = {
  civil: { key: "roleCivil", color: "var(--good)", icon: UserRound },
  undercover: { key: "roleUndercover", color: "var(--accent)", icon: Eye },
  mr_white: { key: "roleMrWhite", color: "var(--warn)", icon: EyeOff },
} as const;

export function RoleBadge({ role }: { role: Role }) {
  const t = useT();
  const { key, color, icon: Icon } = ROLE[role];
  return (
    <span
      className="inline-flex items-center gap-1.5 text-sm font-bold"
      style={{ color }}
      data-id={`undercover-role-badge-${role.replace("_", "-")}`}
    >
      <Icon className="size-4" aria-hidden />
      {t(key)}
    </span>
  );
}

/** Counts down on the server's clock. */
export function Countdown({ endsAt, offset }: { endsAt: string | null; offset: number }) {
  const [now, setNow] = useState(() => Date.now());
  const left = endsAt ? Math.max(0, Math.ceil((Date.parse(endsAt) - now - offset) / 1000)) : null;

  useEffect(() => {
    if (!endsAt) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [endsAt]);

  useEffect(() => {
    if (left !== null && left > 0 && left <= 5) playCue("tick");
  }, [left]);

  if (left === null) return null;
  return (
    <span
      role="timer"
      className="uc-type text-3xl tabular-nums"
      style={{ color: left <= 5 ? "var(--accent)" : undefined }}
      data-id="undercover-countdown"
    >
      {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
    </span>
  );
}

const TAP_REVEAL_MS = 2_500;

/** Held: visible. A keyboard or TV remote cannot hold, so its press shows the
 *  card for a moment instead. Hidden again as soon as the page is left. */
function useHold() {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const hide = () => setOpen(false);
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);

  const hide = () => setOpen(false);
  return {
    open,
    handlers: {
      onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        clearTimeout(timer.current);
        setOpen(true);
      },
      onPointerUp: hide,
      onPointerCancel: hide,
      onLostPointerCapture: hide,
      onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
      onClick: (event: React.MouseEvent) => {
        if (event.detail !== 0) return;
        setOpen(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(hide, TAP_REVEAL_MS);
      },
    },
  };
}

type Card = NonNullable<RoundView["me"]>["card"];

/** Nothing on screen tells a Civilian from an Undercover, not even here. */
export function SecretCard({ card }: { card: Card }) {
  const t = useT();
  const { open, handlers } = useHold();
  return (
    <button type="button" className="uc-secret" data-open={open} data-id="undercover-secret-card" {...handlers}>
      {!open && (
        <span className="flex items-center gap-2 rounded-lg bg-[var(--bg)] px-4 py-3 text-lg font-bold">
          <EyeOff className="flex-none" aria-hidden />
          {t("holdReveal")}
        </span>
      )}
      {open && card.isMrWhite && (
        <span className="grid gap-2" data-id="undercover-secret-mr-white">
          <span className="uc-type text-2xl">{t("mrWhiteCard")}</span>
          <span>{t("mrWhiteCardHint")}</span>
        </span>
      )}
      {open && !card.isMrWhite && (
        <span className="grid gap-1" data-id="undercover-secret-word">
          <span className="text-sm">{t("yourWord")}</span>
          <span className="uc-type text-3xl [overflow-wrap:anywhere]">{card.word}</span>
        </span>
      )}
    </button>
  );
}

export function PeekButton({ card }: { card: Card }) {
  const t = useT();
  const { open, handlers } = useHold();
  return (
    <button
      type="button"
      className={`uc-btn w-full touch-none select-none ${open ? "uc-paper uc-type" : "uc-btn-quiet text-[var(--muted)]"}`}
      data-id="undercover-peek-button"
      {...handlers}
    >
      {!open && <EyeOff className="size-4" aria-hidden />}
      {open ? (card.word ?? t("mrWhiteCard")) : t("peek")}
    </button>
  );
}
