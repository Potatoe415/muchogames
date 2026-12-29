"use client";

import { useEffect } from "react";
import { usePrefs } from "@/lib/client/undercover/prefs";
import { unlockSound } from "@/lib/client/undercover/sound";

/** Theme scope of every Undercover page. */
export function Shell({ fonts, children }: { fonts: string; children: React.ReactNode }) {
  const { theme, lang } = usePrefs();

  useEffect(() => {
    window.addEventListener("pointerdown", unlockSound);
    window.addEventListener("keydown", unlockSound);
    return () => {
      window.removeEventListener("pointerdown", unlockSound);
      window.removeEventListener("keydown", unlockSound);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <div className={`uc ${fonts} flex-1`} data-theme={theme} data-id="undercover-app">
      {children}
    </div>
  );
}
