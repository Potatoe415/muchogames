"use client";

import { Eye, EyeOff, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import { playCue } from "@/lib/client/undercover/sound";
import { isMascotId, mascotSrc } from "@/lib/mascots";
import type { Role } from "@/lib/undercover/types";
import type { RoundView } from "@/lib/undercover/view";

/** Small pieces shared by the lobby and the round. */

export function Star({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path
        d="M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.7 6.8-.8z"
        fill="#ffcb2e"
        stroke="#b86a00"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M12 5l1.8 4.4-3.9.6-4 .4 3.9-1z" fill="#fff3b0" />
    </svg>
  );
}

/** Next to the host's name; `label` says so to a screen reader. */
export function Crown({ className, label }: { className?: string; label?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} role={label ? "img" : undefined} aria-label={label} aria-hidden={!label}>
      <path
        d="M3 8l4.6 3.6L12 5l4.4 6.6L21 8l-1.8 11H4.8z"
        fill="#ffb21e"
        stroke="#b86a00"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M6 16h12" stroke="#fff3b0" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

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
      className="inline-flex items-center gap-1.5 text-sm"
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
      className="uc-display text-4xl tabular-nums"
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

/** A card of the picture deck (lib/undercover/pictures.ts), 3:4. */
export function Picture({ id, alt, className = "" }: { id: string; alt: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/undercover/${id}.webp`}
      alt={alt}
      width={568}
      height={760}
      draggable={false}
      className={`pointer-events-none select-none object-cover ${className}`}
      data-id={`undercover-picture-${id}`}
    />
  );
}

type Card = NonNullable<RoundView["me"]>["card"];

/** Nothing on screen tells a Civilian from an Undercover, not even here. */
export function SecretCard({ card, pictures }: { card: Card; pictures: boolean }) {
  const t = useT();
  const { open, handlers } = useHold();
  return (
    <button type="button" className="uc-secret" data-open={open} data-pictures={pictures} data-id="undercover-secret-card" {...handlers}>
      {!open && (
        <span className="flex items-center gap-2 uc-display rounded-2xl bg-white px-4 py-3 text-xl text-[var(--plum)]">
          <EyeOff className="flex-none" aria-hidden />
          {t(pictures ? "holdRevealPicture" : "holdReveal")}
        </span>
      )}
      {open && card.isMrWhite && (
        <span className="grid gap-2" data-id="undercover-secret-mr-white">
          <span className="uc-display text-3xl">{t("mrWhiteCard")}</span>
          <span>{t(pictures ? "mrWhiteCardHintPicture" : "mrWhiteCardHint")}</span>
        </span>
      )}
      {/* Loaded while still face down, so that holding shows it at once. */}
      {pictures && card.word && (
        <Picture id={card.word} alt={t("yourPicture")} className={open ? "absolute inset-0 size-full" : "hidden"} />
      )}
      {open && !pictures && !card.isMrWhite && (
        <span className="grid gap-1" data-id="undercover-secret-word">
          <span className="text-sm">{t("yourWord")}</span>
          <span className="uc-display text-4xl [overflow-wrap:anywhere]">{card.word}</span>
        </span>
      )}
    </button>
  );
}

export function PeekButton({ card, pictures }: { card: Card; pictures: boolean }) {
  const t = useT();
  const { open, handlers } = useHold();
  return (
    <button
      type="button"
      className={"uc-btn w-full touch-none select-none"}
      data-id="undercover-peek-button"
      {...handlers}
    >
      {!open && <EyeOff className="size-4" aria-hidden />}
      {!open && t(pictures ? "peekPicture" : "peek")}
      {open && (pictures && card.word ? t("yourPicture") : (card.word ?? t("mrWhiteCard")))}
      {open && pictures && card.word && (
        <span className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-[#2a1440b3] p-4">
          <Picture id={card.word} alt="" className="max-h-[80dvh] w-[min(100%,22rem,60dvh)] rounded-3xl border-[5px] border-white" />
        </span>
      )}
    </button>
  );
}
