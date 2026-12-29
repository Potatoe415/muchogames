"use client";

import { useCallback, useSyncExternalStore } from "react";
import { en, type CopyKey } from "@/lib/undercover/i18n/en";
import { es } from "@/lib/undercover/i18n/es";
import { fr } from "@/lib/undercover/i18n/fr";
import { LANGUAGES, type Language } from "@/lib/undercover/types";

/** What this device remembers: language, theme, sound, nickname. */

export interface Prefs {
  lang: Language;
  theme: "dark" | "light";
  muted: boolean;
  name: string;
}

const KEY = "undercover-prefs-2";
const DEFAULTS: Prefs = { lang: "en", theme: "light", muted: false, name: "" };
const COPY = { en, fr, es };
const listeners = new Set<() => void>();
let current: Prefs | null = null;

const isLang = (value: unknown): value is Language => LANGUAGES.includes(value as Language);

function readStored(): Partial<Prefs> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {}; // Storage unavailable: preferences last for this visit.
  }
}

/** English unless this device chose otherwise, or the hub says (`?lang=`). */
export function getPrefs(): Prefs {
  if (current) return current;
  const stored = readStored();
  const fromHub = new URLSearchParams(window.location.search).get("lang");
  current = {
    lang: isLang(fromHub) ? fromHub : isLang(stored.lang) ? stored.lang : DEFAULTS.lang,
    theme: stored.theme === "dark" ? "dark" : "light",
    muted: stored.muted === true,
    name: typeof stored.name === "string" ? stored.name.slice(0, 16) : "",
  };
  return current;
}

export function setPrefs(patch: Partial<Prefs>): void {
  current = { ...getPrefs(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Storage unavailable: preferences last for this visit.
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getPrefs, () => DEFAULTS);
}

export type Translate = (key: CopyKey, values?: Record<string, string | number>) => string;

export function useT(): Translate {
  const { lang } = usePrefs();
  return useCallback(
    (key, values) => COPY[lang][key].replace(/\{(\w+)\}/g, (_, name) => String(values?.[name] ?? "")),
    [lang],
  );
}

export function errorKey(code: string): CopyKey {
  const key = `err_${code}`;
  return key in en ? (key as CopyKey) : "err_unknown";
}
