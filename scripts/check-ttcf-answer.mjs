// Self-check of TTCF's typed answers (public/games/ttcf/answer.js): sample
// cases, then every card of every deck must accept its own answer.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

import { isRightAnswer, yesNoCard } from "../public/games/ttcf/answer.js";

const RIGHT = [
  ["ATHENES", "Athènes"],
  ["egyptien", "Les Égyptiens"],
  ["c'est la clavicul", "La clavicule"],
  ["apolon", "Apollon"],
  ["frederic chopain", "Frédéric Chopin"],
  ["Chopin", "Frédéric Chopin"],
  ["de gaulle", "Charles de Gaulle"],
  ["gameboy", "La Game Boy"],
  ["27", "27 ans"],
  ["sept", "7"],
  ["1500", "1.500 mètres"],
  ["0.8 €", "0,80 €"],
  ["1938", "1939 (propositions entre 1937 et 1941 acceptées)"],
  [
    "325 metres",
    "324 mètres\n(propositions entre 321 mètres et 327 mètres acceptées)"
  ],
  ["fettucine", "Les tagliatelles (ou fettuccine)."],
  ["le four", "Le barbecue ou le four"],
  ["CECA", "La Communauté européenne du charbon et de l'acier (CECA)"],
  ["rouge, bleu, jaune", "Le jaune, le bleu et le rouge"],
  ["faux", "Faux, c'est lié au symbole de la chauve-souris"],
  ["et", "Et."],
  ["a", "Réponse A"],
  ["réponse c", "Réponse C (avec 48.000)"],
  ["it's the lion", "A lion"],
  ["es el leon", "Un león"],
  ["buena cerveza", "Una buena cerveza"],
  [
    "amplifier ou attenuer les frequences graves",
    "Il permet d'atténuer ou amplifier une gamme de fréquence (grave, medium, aigu)"
  ]
];
const WRONG = [
  ["", "Athènes"],
  ["?!", "Athènes"],
  ["le", "Athènes"],
  ["irak", "L'Iran"],
  ["north korea", "South Korea"],
  ["korea", "South Korea"],
  ["1938", "1939 (le 1er septembre)"],
  ["1936", "1939 (propositions entre 1937 et 1941 acceptées)"],
  ["louis XIII", "Louis XII"],
  ["faux", "Vrai"],
  ["vrai faux", "Vrai"],
  [
    "autriche, croatie, serbie, ukraine",
    "Autriche, Croatie, Roumanie, Serbie, Slovaquie, Slovénie et Ukraine"
  ],
  ["sydney", "Canberra (et non Sydney)"],
  ["28 ans", "27 ans"],
  ["27 mois", "27 ans"],
  ["mario", "Wario", "Comment s'appelle le rival de Mario ?"],
  ["le jaune et le bleu", "Le jaune, le bleu et le rouge"],
  ["b", "Réponse C (avec 48.000)\n(puis B avec 46.300)"]
];

for (const [typed, answer, question] of RIGHT)
  assert.ok(isRightAnswer(typed, answer, question), `${typed} -> ${answer}`);
for (const [typed, answer, question] of WRONG)
  assert.ok(!isRightAnswer(typed, answer, question), `${typed} -x ${answer}`);

const YES_NO = [
  ["Faux (il est mou).", "Vrai ou faux : Le Brie est dur.", "tf", false],
  ["Certainement pas", "Des javelots. Vrai ou faux ?", "tf", false],
  ["Oui", "Est-ce loin ?", "yn", true],
  ["Non mais pour Christian", "Par amour ?", "yn", false],
  [
    "Oui selon le règlement mais non si tu ne veux pas",
    "Conseillé ?",
    "yn",
    null
  ],
  ["Oui, le verbe aller", "Existe-t-il un verbe ? Si oui, lequel ?", null],
  ["No Country for Old Men", "Which film?", null],
  ["Non-violence", "Quel principe ?", null]
];
for (const [answer, question, kind, value] of YES_NO)
  assert.deepEqual(
    yesNoCard(answer, question),
    kind && { yesNo: kind === "yn", value },
    answer
  );

const decks = new URL("../public/data/ttcf/", import.meta.url);
let count = 0;
for (const file of readdirSync(decks).filter((name) =>
  name.startsWith("ttcf_data_")
)) {
  const { cards } = JSON.parse(readFileSync(new URL(file, decks), "utf8"));
  for (const card of cards.filter(({ theme }) => theme !== "Challenge")) {
    for (const { q, a } of card.questions) {
      if (!a) continue;
      const typed = a.replace(/\([^)]*\)?/g, " ").toUpperCase();
      if (!/[\p{L}\p{N}]/u.test(typed)) continue;
      assert.ok(isRightAnswer(typed, a, q), `${file}: ${a}`);
      count += 1;
    }
  }
}
console.log(`ttcf typed answers: ${count} card answers OK`);
