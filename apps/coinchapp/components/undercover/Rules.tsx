"use client";

import { useT } from "@/lib/client/undercover/prefs";
import { RoleBadge } from "./bits";

const ROLES = [
  { role: "civil", key: "roleCivilDesc" },
  { role: "undercover", key: "roleUndercoverDesc" },
  { role: "mr_white", key: "roleMrWhiteDesc" },
] as const;

const STEPS = ["step1", "step2", "step3", "step4"] as const;

const PICTURE_STEPS = ["pic1", "pic2", "pic3", "pic4", "pic5"] as const;

const WINS = ["rulesWinCivil", "rulesWinImpostors", "rulesWinMrWhite"] as const;

export function RulesOverview() {
  const t = useT();
  return (
    <div className="grid gap-5" data-id="undercover-rules-overview">
      <p className="uc-title">{t("rulesGoal")}</p>
      <section className="grid gap-2" data-id="undercover-rules-roles">
        <h3 className="uc-title">{t("roles")}</h3>
        <ul className="grid gap-3">
          {ROLES.map(({ role, key }) => (
            <li key={role} className="grid justify-items-start">
              <RoleBadge role={role} />
              <span>{t(key)}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="grid gap-2" data-id="undercover-rules-turn">
        <h3 className="uc-title">{t("rulesTurnTitle")}</h3>
        <ol className="grid list-decimal gap-2 pl-6">
          {STEPS.map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ol>
      </section>
      <section className="grid gap-2" data-id="undercover-rules-win">
        <h3 className="uc-title">{t("rulesWinTitle")}</h3>
        <ul className="grid list-disc gap-2 pl-6">
          {WINS.map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function FullRules() {
  const t = useT();
  return (
    <div className="grid gap-5">
      <RulesOverview />
      <section className="grid gap-2" data-id="undercover-rules-pictures">
        <h3 className="uc-title">{t("picTitle")}</h3>
        <ol className="grid list-decimal gap-2 pl-6">
          {PICTURE_STEPS.map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ol>
        <p>{t("picPoints")}</p>
      </section>
      <section className="grid gap-2" data-id="undercover-rules-more">
        <h3 className="uc-title">{t("rulesMoreTitle")}</h3>
        <p>{t("rulesTie")}</p>
        <p>{t("rulesPoints")}</p>
        <p>{t("rulesNever")}</p>
      </section>
    </div>
  );
}
