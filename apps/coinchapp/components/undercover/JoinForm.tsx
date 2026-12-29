"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { readMyMascot } from "@/lib/client/hubName";
import { api, codeOf } from "@/lib/client/undercover/api";
import { errorKey, getPrefs, setPrefs, useT } from "@/lib/client/undercover/prefs";

interface JoinFormProps {
  mode: "create" | "join";
  inviteCode?: string;
  name: string;
  onName: (name: string) => void;
}

/** Creates a room or joins one, then goes there. */
export function JoinForm({ mode, inviteCode = "", name, onName }: JoinFormProps) {
  const t = useT();
  const router = useRouter();
  const [code, setCode] = useState(inviteCode);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const creating = mode === "create";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setPrefs({ name: name.trim() });
    const me = { name, avatar: readMyMascot() };
    try {
      const room = creating
        ? await api<{ code: string }>("rooms/create", { ...me, wordLanguage: getPrefs().lang })
        : await api<{ code: string }>("rooms/join", { ...me, code });
      router.push(`/undercover/room/${room.code}`);
    } catch (failure) {
      setError(codeOf(failure));
      setBusy(false);
    }
  }

  return (
    <form className="grid gap-4" onSubmit={submit} data-id={`undercover-${mode}-form`}>
      {!creating && (
        <label className="grid gap-1.5 font-bold">
          {t("roomCode")}
          <input
            className="uc-field uc-type text-center text-3xl uppercase tracking-[0.3em]"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            required
            minLength={4}
            data-id="undercover-code-input"
          />
        </label>
      )}
      <label className="grid gap-1.5 font-bold">
        {t("nickname")}
        <input
          className="uc-field"
          value={name}
          onChange={(event) => onName(event.target.value)}
          placeholder={t("nicknamePlaceholder")}
          maxLength={16}
          pattern=".*\S.*"
          autoComplete="nickname"
          required
          data-id="undercover-name-input"
        />
      </label>
      {error && (
        <p role="alert" className="font-bold text-[var(--accent)]" data-id="undercover-form-error">
          {t(errorKey(error))}
        </p>
      )}
      <button
        type="submit"
        className="uc-btn uc-btn-primary"
        disabled={busy}
        data-id={creating ? "undercover-start-button" : "undercover-join-button"}
      >
        {t(creating ? "createGame" : "joinGame")}
      </button>
    </form>
  );
}
