"use client";

import { useT } from "@/lib/client/undercover/prefs";

interface ChoiceProps<T extends string | number> {
  id: string;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

export function Choice<T extends string | number>({ id, label, value, options, onChange }: ChoiceProps<T>) {
  return (
    <div className="grid gap-2" role="radiogroup" aria-label={label} data-id={id}>
      <span className="font-bold">{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            className="uc-choice"
            onClick={() => option.value !== value && onChange(option.value)}
            data-id={`${id}-${String(option.value).replace("_", "-")}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface ToggleProps {
  id: string;
  label: string;
  hint?: string;
  on: boolean;
  onChange: (on: boolean) => void;
}

export function Toggle({ id, label, hint, on, onChange }: ToggleProps) {
  const t = useT();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className="flex min-h-11 items-center justify-between gap-4 text-left"
      onClick={() => onChange(!on)}
      data-id={id}
    >
      <span>
        <span className="block font-bold">{label}</span>
        {hint && <span className="block text-sm text-[var(--muted)]">{hint}</span>}
      </span>
      <span
        className={`w-14 flex-none rounded-lg py-1.5 text-center text-sm font-bold ${on ? "bg-[var(--good)] text-[var(--bg)]" : "bg-[var(--raised)] text-[var(--muted)]"}`}
      >
        {t(on ? "on" : "off")}
      </span>
    </button>
  );
}
