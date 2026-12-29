"use client";

import { ArrowRight, CircleHelp, Moon, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useHubPrefillName } from "@/lib/client/hubName";
import { HUB_URL } from "@/lib/client/hubUrl";
import { api } from "@/lib/client/undercover/api";
import { setPrefs, usePrefs, useT } from "@/lib/client/undercover/prefs";
import { JoinForm } from "./JoinForm";
import { RulesOverview } from "./Rules";
import { RulesDialog, TopBar } from "./TopBar";

export function HomeScreen({ inviteCode }: { inviteCode?: string }) {
  const t = useT();
  const router = useRouter();
  const [rulesOpen, setRulesOpen] = useState(false);
  const { theme } = usePrefs();
  const myRoom = useMyRoom();
  const dark = theme === "dark";

  return (
    <main className="uc-page" data-id="undercover-home">
      <TopBar onBack={() => window.location.assign(HUB_URL)} />
      <div className="grid flex-1 grid-cols-1 content-start gap-6 lg:grid-cols-2 lg:gap-12 lg:pt-8">
        <div className="grid grid-cols-1 content-start gap-5">
          <div className="uc-sky text-center">
            <h1 className="text-6xl sm:text-7xl">{t("title")}</h1>
            <p className="mt-2 text-xl">{t("tagline")}</p>
          </div>
          {myRoom && (
            <button
              type="button"
              className="uc-btn uc-orange justify-between px-5 text-left"
              onClick={() => router.push(`/undercover/room/${myRoom}`)}
              data-id="undercover-resume-button"
            >
              <span>
                <span className="block text-lg">{t("rejoin", { code: myRoom })}</span>
                <span className="block text-base">{t("rejoinHint")}</span>
              </span>
              <ArrowRight className="flex-none" aria-hidden />
            </button>
          )}
          <StartForms inviteCode={inviteCode} />
        </div>
        <section className="grid content-start gap-4" data-id="undercover-home-rules">
          <div className="uc-panel grid grid-cols-1 gap-4">
            <h2 className="uc-plate">{t("howToPlay")}</h2>
            <RulesOverview />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="uc-btn" onClick={() => setRulesOpen(true)} data-id="undercover-how-to-play-button">
              <CircleHelp className="size-5" aria-hidden />
              {t("howToPlay")}
            </button>
            <button
              type="button"
              className="uc-btn"
              onClick={() => setPrefs({ theme: dark ? "light" : "dark" })}
              data-id="undercover-theme-button"
            >
              {dark ? <Moon className="size-5" aria-hidden /> : <Sun className="size-5" aria-hidden />}
              {t(dark ? "themeDark" : "themeLight")}
            </button>
          </div>
        </section>
      </div>
      {rulesOpen && <RulesDialog onClose={() => setRulesOpen(false)} />}
    </main>
  );
}

function useMyRoom(): string | null {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    // Only a shortcut: without it the player can still type the code.
    api<{ code: string | null }>("rooms/mine")
      .then((mine) => setCode(mine.code))
      .catch(() => {});
  }, []);
  return code;
}

function StartForms({ inviteCode }: { inviteCode?: string }) {
  const t = useT();
  const [tab, setTab] = useState<"create" | "join">(inviteCode ? "join" : "create");
  const { name: savedName } = usePrefs();
  const [hubName] = useHubPrefillName();
  const [typed, setTyped] = useState<string | null>(null);
  const name = typed ?? (savedName || hubName).slice(0, 16);
  return (
    <section className="uc-panel grid grid-cols-1 gap-4" data-id="undercover-start-panel">
      <div className="grid grid-cols-2 gap-2" role="radiogroup">
        {(["create", "join"] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={tab === key}
            className="uc-choice"
            onClick={() => setTab(key)}
            data-id={`undercover-${key}-tab`}
          >
            {t(key === "create" ? "createTab" : "joinTab")}
          </button>
        ))}
      </div>
      <JoinForm key={tab} mode={tab} inviteCode={inviteCode} name={name} onName={setTyped} />
    </section>
  );
}
