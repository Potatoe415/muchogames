"use client";

import { EyeOff, MessageCircle, Trophy, Vote } from "lucide-react";
import { useT } from "@/lib/client/undercover/prefs";
import { RoleBadge } from "./bits";

const STEPS = [
  { icon: EyeOff, key: "step1" },
  { icon: MessageCircle, key: "step2" },
  { icon: Vote, key: "step3" },
  { icon: Trophy, key: "step4" },
] as const;

const ROLES = [
  { role: "civil", key: "roleCivilDesc" },
  { role: "undercover", key: "roleUndercoverDesc" },
  { role: "mr_white", key: "roleMrWhiteDesc" },
] as const;

export function RulesOverview() {
  const t = useT();
  return (
    <div className="grid gap-5" data-id="undercover-rules-overview">
      <ol className="grid gap-3">
        {STEPS.map(({ icon: Icon, key }) => (
          <li key={key} className="flex gap-3">
            <Icon className="mt-0.5 size-5 flex-none text-[var(--accent)]" aria-hidden />
            <span>{t(key)}</span>
          </li>
        ))}
      </ol>
      <ul className="grid gap-3">
        {ROLES.map(({ role, key }) => (
          <li key={role} className="grid justify-items-start gap-1">
            <RoleBadge role={role} />
            <span className="text-[var(--muted)]">{t(key)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function FullRules() {
  const t = useT();
  return (
    <div className="grid gap-5">
      <RulesOverview />
      <div className="grid gap-2">
        <h3 className="font-bold">{t("rulesMoreTitle")}</h3>
        <p>{t("rulesGuess")}</p>
        <p>{t("rulesTie")}</p>
        <p>{t("rulesPoints")}</p>
        <p>{t("rulesNever")}</p>
      </div>
    </div>
  );
}
