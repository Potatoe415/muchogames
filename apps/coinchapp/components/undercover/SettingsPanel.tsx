"use client";

import { Minus, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { useT } from "@/lib/client/undercover/prefs";
import { isValidSplit, splitFor } from "@/lib/undercover/roles";
import {
  CATEGORIES,
  CLUES_PER_VOTE,
  CLUE_SECONDS,
  DEBATE_SECONDS,
  DIFFICULTIES,
  GUESS_SECONDS,
  LANGUAGES,
  PRESETS,
  type Category,
  type Language,
  type Settings,
} from "@/lib/undercover/types";
import { Choice, Toggle } from "./controls";
import { useRoomContext } from "./context";
import { CustomWordsDialog } from "./CustomWordsDialog";
import { Confirm } from "./Dialog";

type Patch = Partial<Settings> & { wordLanguage?: Language };

export const WORD_LANGUAGE = { en: "English", fr: "Français", es: "Español" } as const;
const PRESET_KEY = {
  classic: "presetClassic",
  mr_white: "presetMrWhite",
  undercover: "presetUndercover",
  custom: "presetCustom",
} as const;

const seconds = (s: number) => (s >= 60 && s % 60 === 0 ? `${s / 60} min` : `${s} s`);

/** The tap shows at once; the server's answer replaces it. */
function useDraft() {
  const { view, run } = useRoomContext();
  const [draft, setDraft] = useState<Patch>({});
  const pending = useRef(0);
  const current = { ...view.room.settings, wordLanguage: view.room.wordLanguage, ...draft };
  async function change(patch: Patch) {
    pending.current += 1;
    setDraft((d) => ({ ...d, ...patch }));
    await run("settings", patch);
    pending.current -= 1;
    if (pending.current === 0) setDraft({});
  }
  return { current, change };
}

function useSplit(settings: Settings) {
  const { view } = useRoomContext();
  const players = Math.min(8, Math.max(3, view.players.filter((p) => !p.isSpectator).length));
  const { undercover, mrWhite } = splitFor(players, settings);
  return { players, undercover, mrWhite, civil: players - undercover - mrWhite };
}

export function SettingsPanel() {
  const t = useT();
  const { view, run } = useRoomContext();
  const { current, change } = useDraft();
  const [open, setOpen] = useState<"words" | "scores" | null>(null);
  const words = current.cards === "words";
  const onOff = (values: readonly number[]) => values.map((v) => ({ value: v, label: v ? seconds(v) : t("off") }));

  return (
    <section className="uc-panel grid grid-cols-1 gap-5" data-id="undercover-settings">
      <h2 className="uc-plate">{t("settings")}</h2>
      <Choice
        id="undercover-cards"
        label={t("cards")}
        value={current.cards}
        options={[
          { value: "words", label: t("cardsWords") },
          { value: "pictures", label: t("cardsPictures") },
        ]}
        onChange={(cards) => change({ cards })}
      />
      {!words && <p className="text-[var(--muted)]" data-id="undercover-pictures-hint">{t("cardsPicturesHint")}</p>}
      {words && (
        <>
          <Choice
            id="undercover-word-language"
            label={t("wordLanguage")}
            value={current.wordLanguage}
            options={LANGUAGES.map((value) => ({ value, label: WORD_LANGUAGE[value] }))}
            onChange={(wordLanguage) => change({ wordLanguage })}
          />
          <RoleSettings settings={current} change={change} />
          <Toggle id="undercover-mystery" label={t("mystery")} hint={t("mysteryHint")} on={current.mystery} onChange={(mystery) => change({ mystery })} />
          <Choice
            id="undercover-clue-mode"
            label={t("clueMode")}
            value={current.clueMode}
            options={[
              { value: "verbal", label: t("clueVerbal") },
              { value: "written", label: t("clueWritten") },
            ]}
            onChange={(clueMode) => change({ clueMode })}
          />
          <Choice
            id="undercover-clues-per-vote"
            label={t("cluesPerVote")}
            value={current.cluesPerVote}
            options={CLUES_PER_VOTE.map((value) => ({ value, label: String(value) }))}
            onChange={(cluesPerVote) => change({ cluesPerVote })}
          />
        </>
      )}
      <Choice
        id="undercover-vote-reveal"
        label={t("voteReveal")}
        value={current.voteReveal}
        options={[
          { value: "transparent", label: t("voteTransparent") },
          { value: "anonymous", label: t("voteAnonymous") },
        ]}
        onChange={(voteReveal) => change({ voteReveal })}
      />
      {words && (
        <>
          <Categories value={current.categories} onChange={(categories) => change({ categories })} />
          <Choice
            id="undercover-difficulty"
            label={t("difficulty")}
            value={current.difficulty}
            options={(["mixed", ...DIFFICULTIES] as const).map((value) => ({ value, label: t(`diff_${value}`) }))}
            onChange={(difficulty) => change({ difficulty })}
          />
          <button type="button" className="uc-btn" onClick={() => setOpen("words")} data-id="undercover-custom-words-button">
            {t("customPairs")}
          </button>
        </>
      )}
      <details data-id="undercover-timer-settings">
        <summary className="cursor-pointer uc-title py-1">{t("timers")}</summary>
        <div className="grid gap-4 pt-3">
          <Choice id="undercover-clue-timer" label={t(words ? "clueTimer" : "cardTimer")} value={current.clueSeconds} options={onOff(CLUE_SECONDS)} onChange={(v) => change({ clueSeconds: v as Settings["clueSeconds"] })} />
          <Choice id="undercover-debate-timer" label={t(words ? "debateTimer" : "explainTimer")} value={current.debateSeconds} options={onOff(DEBATE_SECONDS)} onChange={(v) => change({ debateSeconds: v as Settings["debateSeconds"] })} />
          {words && (
            <Choice id="undercover-guess-timer" label={t("guessTimer")} value={current.guessSeconds} options={onOff(GUESS_SECONDS)} onChange={(v) => change({ guessSeconds: v as Settings["guessSeconds"] })} />
          )}
        </div>
      </details>
      {words && (
        <Toggle id="undercover-not-first" label={t("notFirst")} hint={t("notFirstHint")} on={current.mrWhiteNotFirst} onChange={(mrWhiteNotFirst) => change({ mrWhiteNotFirst })} />
      )}
      <Toggle id="undercover-scoring" label={t("scoring")} on={current.scoring} onChange={(scoring) => change({ scoring })} />
      {view.players.some((p) => p.score > 0) && (
        <button type="button" className="uc-btn" onClick={() => setOpen("scores")} data-id="undercover-reset-scores-button">
          {t("resetScores")}
        </button>
      )}
      {open === "words" && (
        <CustomWordsDialog mode={current.customWords} onMode={(customWords) => change({ customWords })} onClose={() => setOpen(null)} />
      )}
      {open === "scores" && (
        <Confirm
          id="undercover-reset-scores-dialog"
          title={t("resetScoresConfirm")}
          confirm={t("resetScores")}
          onConfirm={() => run("host-action", { type: "reset-scores" })}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}

function RoleSettings({ settings, change }: { settings: Settings; change: (patch: Patch) => void }) {
  const t = useT();
  const { players, undercover, mrWhite, civil } = useSplit(settings);
  // "Custom" starts from the split on screen, so it is always playable.
  const custom = (u: number, w: number): Patch => ({ preset: "custom", customUndercover: u, customMrWhite: w });
  return (
    <div className="grid gap-3">
      <Choice
        id="undercover-preset"
        label={t("roles")}
        value={settings.preset}
        options={PRESETS.map((value) => ({ value, label: t(PRESET_KEY[value]) }))}
        onChange={(preset) => change(preset === "custom" ? custom(undercover, mrWhite) : { preset })}
      />
      {settings.preset === "custom" && (
        <div className="grid gap-2">
          <Stepper
            id="undercover-count-undercover"
            label={t("roleUndercover")}
            value={undercover}
            allowed={(n) => isValidSplit(players, { undercover: n, mrWhite })}
            onChange={(n) => change(custom(n, mrWhite))}
          />
          <Stepper
            id="undercover-count-mr-white"
            label={t("roleMrWhite")}
            value={mrWhite}
            allowed={(n) => isValidSplit(players, { undercover, mrWhite: n })}
            onChange={(n) => change(custom(undercover, n))}
          />
        </div>
      )}
      <p className="text-[var(--muted)]" data-id="undercover-split-summary">
        {t("splitSummary", { civil, undercover, mrWhite })}
      </p>
    </div>
  );
}

interface StepperProps {
  id: string;
  label: string;
  value: number;
  allowed: (n: number) => boolean;
  onChange: (n: number) => void;
}

function Stepper({ id, label, value, allowed, onChange }: StepperProps) {
  const t = useT();
  return (
    <div className="flex items-center justify-between gap-3" data-id={id}>
      <span>{label}</span>
      <span className="flex items-center gap-2">
        <button type="button" className="uc-btn w-11 px-0" disabled={!allowed(value - 1)} onClick={() => onChange(value - 1)} aria-label={t("less", { what: label })} data-id={`${id}-less`}>
          <Minus className="size-5" aria-hidden />
        </button>
        <span className="w-6 text-center uc-display text-2xl tabular-nums">{value}</span>
        <button type="button" className="uc-btn w-11 px-0" disabled={!allowed(value + 1)} onClick={() => onChange(value + 1)} aria-label={t("more", { what: label })} data-id={`${id}-more`}>
          <Plus className="size-5" aria-hidden />
        </button>
      </span>
    </div>
  );
}

function Categories({ value, onChange }: { value: Category[]; onChange: (value: Category[]) => void }) {
  const t = useT();
  const toggle = (category: Category) => {
    const next = value.includes(category) ? value.filter((c) => c !== category) : [...value, category];
    if (next.length > 0) onChange(next); // At least one stays on.
  };
  return (
    <div className="grid gap-2" role="group" aria-label={t("categories")} data-id="undercover-categories">
      <span className="uc-title">{t("categories")}</span>
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            className="uc-choice"
            aria-pressed={value.includes(category)}
            onClick={() => toggle(category)}
            data-id={`undercover-category-${category.replace("_", "-")}`}
          >
            {t(`cat_${category}`)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** What everyone but the host sees: the same settings, live, not editable. */
export function SettingsSummary() {
  const t = useT();
  const { view } = useRoomContext();
  const { settings: s, wordLanguage } = view.room;
  const split = useSplit(s);
  const hidden = s.mystery && s.preset === "custom";
  const timer = (n: number) => (n ? seconds(n) : t("off"));
  const words = s.cards === "words";
  const wordRows: [string, string][] = [
    [t("wordLanguage"), WORD_LANGUAGE[wordLanguage]],
    [t("categories"), s.customWords === "only" ? t("customPairs") : s.categories.map((c) => t(`cat_${c}`)).join(", ")],
    [t("difficulty"), t(`diff_${s.difficulty}`)],
    [t("roles"), hidden ? `${t("presetCustom")} (?)` : `${t(PRESET_KEY[s.preset])}. ${t("splitSummary", { ...split })}`],
    [t("mystery"), t(s.mystery ? "on" : "off")],
    [t("clueMode"), t(s.clueMode === "verbal" ? "clueVerbal" : "clueWritten")],
    [t("cluesPerVote"), String(s.cluesPerVote)],
  ];
  const timers = words
    ? `${t("clueTimer")} ${timer(s.clueSeconds)}, ${t("debateTimer")} ${timer(s.debateSeconds)}, ${t("guessTimer")} ${timer(s.guessSeconds)}`
    : `${t("cardTimer")} ${timer(s.clueSeconds)}, ${t("explainTimer")} ${timer(s.debateSeconds)}`;
  const rows: [string, string][] = [
    [t("cards"), t(words ? "cardsWords" : "cardsPictures")],
    ...(words ? wordRows : []),
    [t("voteReveal"), t(s.voteReveal === "transparent" ? "voteTransparent" : "voteAnonymous")],
    [t("timers"), timers],
    [t("scoring"), t(s.scoring ? "on" : "off")],
  ];
  return (
    <section className="uc-panel" data-id="undercover-settings-summary">
      <h2 className="uc-plate mb-3">{t("settings")}</h2>
      <dl className="grid gap-2">
        {rows.map(([label, text]) => (
          <div key={label} className="grid grid-cols-[2fr_3fr] gap-3">
            <dt className="text-[var(--muted)]">{label}</dt>
            <dd className="font-semibold">{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
