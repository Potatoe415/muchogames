"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api, codeOf } from "@/lib/client/undercover/api";
import { errorKey, useT } from "@/lib/client/undercover/prefs";
import type { Settings } from "@/lib/undercover/types";
import { useRoomContext } from "./context";
import { Choice } from "./controls";
import { Dialog } from "./Dialog";

interface Pair {
  id: string;
  wordA: string;
  wordB: string;
}
const EMPTY = { id: null as string | null, wordA: "", wordB: "" };

interface Props {
  mode: Settings["customWords"];
  onMode: (mode: Settings["customWords"]) => void;
  onClose: () => void;
}

export function CustomWordsDialog({ mode, onMode, onClose }: Props) {
  const t = useT();
  const { code } = useRoomContext();
  const path = `rooms/${code}/custom-words`;
  const [pairs, setPairs] = useState<Pair[] | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ pairs: Pair[] }>(path)
      .then((answer) => setPairs(answer.pairs))
      .catch((failure) => setError(codeOf(failure)));
  }, [path]);

  async function send(edit: object): Promise<boolean> {
    setError(null);
    try {
      setPairs((await api<{ pairs: Pair[] }>(path, edit)).pairs);
      return true;
    } catch (failure) {
      setError(codeOf(failure));
      return false;
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const { id, wordA, wordB } = form;
    if (await send(id ? { type: "edit", id, wordA, wordB } : { type: "add", wordA, wordB })) setForm(EMPTY);
  }

  return (
    <Dialog id="undercover-custom-words" title={t("customPairs")} onClose={onClose}>
      <div className="grid grid-cols-1 gap-4">
        <p className="text-[var(--muted)]">{t("customPairsHint")}</p>
        <Choice
          id="undercover-custom-mode"
          label={t("customPairs")}
          value={mode}
          options={[
            { value: "mix", label: t("customMix") },
            { value: "only", label: t("customOnly") },
          ]}
          onChange={onMode}
        />
        <form className="grid grid-cols-1 gap-2 sm:grid-cols-2" onSubmit={save} data-id="undercover-custom-words-form">
          {(["wordA", "wordB"] as const).map((field) => (
            <input
              key={field}
              className="uc-field"
              value={form[field]}
              onChange={(event) => setForm({ ...form, [field]: event.target.value })}
              placeholder={t(field)}
              aria-label={t(field)}
              maxLength={40}
              required
              data-id={field === "wordA" ? "undercover-custom-word-a" : "undercover-custom-word-b"}
            />
          ))}
          <button type="submit" className="uc-btn sm:col-span-2" data-id="undercover-custom-word-save">
            {t(form.id ? "save" : "add")}
          </button>
        </form>
        {error && (
          <p role="alert" className="font-bold text-[var(--accent)]" data-id="undercover-custom-words-error">
            {t(errorKey(error))}
          </p>
        )}
        {!pairs && !error && <p role="status">{t("loading")}</p>}
        {pairs?.length === 0 && <p className="text-[var(--muted)]">{t("customEmpty")}</p>}
        <ul className="grid gap-1" data-id="undercover-custom-words-list">
          {pairs?.map((pair) => (
            <li key={pair.id} className="flex items-center gap-1" data-id={`undercover-custom-pair-${pair.id}`}>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                {pair.wordA} / {pair.wordB}
              </span>
              <button type="button" className="uc-icon" onClick={() => setForm(pair)} aria-label={`${t("edit")} ${pair.wordA}`} data-id={`undercover-custom-pair-edit-${pair.id}`}>
                <Pencil className="size-5" aria-hidden />
              </button>
              <button
                type="button"
                className="uc-icon"
                onClick={() => {
                  if (form.id === pair.id) setForm(EMPTY);
                  void send({ type: "delete", id: pair.id });
                }}
                aria-label={`${t("delete")} ${pair.wordA}`}
                data-id={`undercover-custom-pair-delete-${pair.id}`}
              >
                <Trash2 className="size-5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  );
}
