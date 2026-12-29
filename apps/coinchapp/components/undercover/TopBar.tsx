"use client";

import { ArrowLeft, CircleHelp, Settings, Volume2, VolumeX } from "lucide-react";
import { useState } from "react";
import { hubFeedbackUrl } from "@/lib/client/hubUrl";
import { setPrefs, usePrefs, useT } from "@/lib/client/undercover/prefs";
import { LANGUAGES } from "@/lib/undercover/types";
import { Dialog } from "./Dialog";
import { FullRules } from "./Rules";

/** Same bar on every screen: back, language, sound, rules, options. */
export function TopBar({ onBack, onLeave }: { onBack: () => void; onLeave?: () => void }) {
  const t = useT();
  const { muted } = usePrefs();
  const [panel, setPanel] = useState<"options" | "rules" | null>(null);
  const close = () => setPanel(null);
  return (
    <header className="uc-pill -mx-1 flex items-center justify-between" data-id="undercover-top-bar">
      <button type="button" className="uc-icon" onClick={onBack} aria-label={t("back")} data-id="game-back-button">
        <ArrowLeft aria-hidden />
      </button>
      <LanguageChoice id="undercover-language" compact />
      <div className="flex">
        <button
          type="button"
          className="uc-icon"
          onClick={() => setPrefs({ muted: !muted })}
          aria-pressed={muted}
          aria-label={t(muted ? "soundOff" : "soundOn")}
          data-id="undercover-mute-button"
        >
          {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
        </button>
        <button
          type="button"
          className="uc-icon"
          onClick={() => setPanel("rules")}
          aria-label={t("howToPlay")}
          data-id="undercover-rules-button"
        >
          <CircleHelp aria-hidden />
        </button>
        <button
          type="button"
          className="uc-icon"
          onClick={() => setPanel("options")}
          aria-label={t("options")}
          data-id="game-options-button"
        >
          <Settings aria-hidden />
        </button>
      </div>
      {panel === "rules" && <RulesDialog onClose={close} />}
      {panel === "options" && <OptionsPanel onClose={close} onLeave={onLeave} />}
    </header>
  );
}

export function RulesDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <Dialog id="undercover-rules" title={t("howToPlay")} onClose={onClose}>
      <FullRules />
    </Dialog>
  );
}

function LanguageChoice({ id, compact }: { id: string; compact?: boolean }) {
  const t = useT();
  const { lang } = usePrefs();
  return (
    <div className={`flex ${compact ? "" : "gap-1.5"}`} role="radiogroup" aria-label={t("language")} data-id={id}>
      {LANGUAGES.map((code) => (
        <button
          key={code}
          type="button"
          role="radio"
          aria-checked={lang === code}
          className={`uc-choice uppercase ${compact ? "min-h-9 border-0 px-2 text-base" : "px-3"}`}
          onClick={() => setPrefs({ lang: code })}
          data-id={`${id}-${code}`}
        >
          {code}
        </button>
      ))}
    </div>
  );
}

function OptionsPanel({ onClose, onLeave }: { onClose: () => void; onLeave?: () => void }) {
  const t = useT();
  const { theme, muted } = usePrefs();
  const row = "flex items-center justify-between gap-3";
  return (
    <Dialog id="game-options-panel" title={t("options")} onClose={onClose}>
      <div className="grid grid-cols-1 gap-4">
        <div className={row}>
          <span className="uc-title">{t("language")}</span>
          <LanguageChoice id="game-options-language" />
        </div>
        <div className={row}>
          <span className="uc-title">{t("theme")}</span>
          <button
            type="button"
            className="uc-btn"
            onClick={() => setPrefs({ theme: theme === "dark" ? "light" : "dark" })}
            data-id="undercover-options-theme"
          >
            {t(theme === "dark" ? "themeDark" : "themeLight")}
          </button>
        </div>
        <div className={row}>
          <span className="uc-title">{t("sound")}</span>
          <button
            type="button"
            className="uc-btn"
            onClick={() => setPrefs({ muted: !muted })}
            data-id="undercover-options-sound"
          >
            {t(muted ? "off" : "on")}
          </button>
        </div>
        {onLeave && (
          <button
            type="button"
            className="uc-btn uc-orange"
            onClick={() => {
              onClose();
              onLeave();
            }}
            data-id="undercover-options-leave-button"
          >
            {t("leaveRoom")}
          </button>
        )}
        <details data-id="game-options-rules">
          <summary className="cursor-pointer uc-title py-2">{t("howToPlay")}</summary>
          <FullRules />
        </details>
        <a
          href={hubFeedbackUrl("undercover")}
          className="py-2 underline underline-offset-4"
          data-id="undercover-report-link"
        >
          {t("report")}
        </a>
      </div>
    </Dialog>
  );
}
