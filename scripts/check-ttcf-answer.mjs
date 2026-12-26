// Self-check of TTCF's typed answers (public/games/ttcf/answer.js): sample
// cases, then every card of every deck must accept its own answer.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

import { isRightAnswer, yesNoCard } from "../public/games/ttcf/answer.js";
import {
  RULES,
  newRun,
  openLevels,
  settle
} from "../public/games/ttcf/bonus.js";
import { cardChoices } from "../public/games/ttcf/choices.js";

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

// Question, answer, then the choices found (the right one starred), or null.
const CHOICES = [
  ["Vrai ou faux : Le Brie est dur.", "Faux", "true|*false"],
  [
    "Que voit-on sur le logo : un sanglier, un lapin ou un coq ?",
    "Un coq",
    "Un sanglier|Un lapin|*Un coq"
  ],
  [
    "Olympique depuis ? 1896, 1936 ou 1976 ?",
    "1896 (à Athènes)",
    "*1896|1936|1976"
  ],
  ["A-t-elle duré 2, 4 ou 6 ans ?", "6 ans", "2|4|*6 ans"],
  [
    "Le ballon de rugby est-il cubique, rond ou ovale ?",
    "Ovale",
    "Cubique|Rond|*Ovale"
  ],
  [
    "Se fait-il agresser par des vampires, des zombies ou des elfes ?",
    "Des zombies",
    "Des vampires|*Des zombies|Des elfes"
  ],
  [
    "Dans le roman Ça, le méchant est-il un robot ou un clown ?",
    "Un clown",
    "Un robot|*Un clown"
  ],
  [
    "De l'Algérie, de l'Espagne ou de la Russie, quel pays a un hymne sans paroles ?",
    "L'Espagne",
    "De l'Algérie|*De l'Espagne|De la Russie"
  ],
  [
    "Est-ce la sirène ou le loup-garou qui possède une queue ?",
    "La sirène",
    "*La sirène|Le loup-garou"
  ],
  ["Was he Roman, Romanian or Gaulish?", "Gaulish", "Roman|Romanian|*Gaulish"],
  [
    "Quel taux ?\nA. 0,6 %\nB. 3,6 %",
    "Réponse B\n(soit peu)",
    "A. 0,6 %|*B. 3,6 %"
  ],
  ["Lesquelles ?\nA. Un\nB. Deux\nC. Trois", "Réponses A et C", null],
  [
    "Is it a dictionary of the French language or the nickname of Bob?",
    "The nickname of Bob",
    null
  ],
  [
    "Quel groupe chante Californication ou Under the Bridge ?",
    "Red Hot Chili Peppers",
    null
  ],
  [
    "Le lama à deux doigts ou à trois doigts : lequel existe ?",
    "Les deux",
    null
  ]
];
for (const [question, answer, expected] of CHOICES) {
  const found = cardChoices(answer, question)?.options;
  const text = found?.map((o) => (o.right ? "*" : "") + (o.key ?? o.label));
  assert.equal(text?.join("|") ?? null, expected, question);
}

const decks = new URL("../public/data/ttcf/", import.meta.url);
const art = new URL("../public/games/ttcf/assets/", import.meta.url);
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

// Children's decks: the same cards in the 3 languages (a save's card index
// works in all), every theme a space can ask for, never the same question twice.
// Ages 3-5: one question per card, no level (a fixed count of spaces). Ages 6-9:
// easy, medium and hard (3, 6, 9) on every card but the special and picture ones.
const SPECIAL = ["Challenge", "Gagner", "Superbe", "Débuter"];
for (const id of ["enfants3", "enfants6"]) {
  const [fr, ...others] = ["fr", "en", "es"].map((lang) => {
    const file = new URL(`ttcf_data_${id}_${lang}.json`, decks);
    const { cards } = JSON.parse(readFileSync(file, "utf8"));
    for (const { subject, questions } of cards)
      for (const { q, a } of questions)
        assert.ok(subject && q && a, `${id} ${lang}: ${subject}`);
    const texts = cards.flatMap((c) => c.questions.map(({ q, a }) => q + a));
    const twice = texts.filter((q, i) => texts.indexOf(q) !== i);
    assert.deepEqual(twice, [], `${id} ${lang}: asked twice`);
    for (const { theme, subject, questions } of cards) {
      const bets =
        id === "enfants6" && !SPECIAL.includes(theme) && !questions[0].pic;
      const levels = questions.map(({ level }) => level);
      assert.deepEqual(levels, bets ? [3, 6, 9] : [null], `${id} ${subject}`);
    }
    // The badges that are right on a picture card: the same in every language.
    return cards.map(({ theme, questions: [{ set, pic }] }) => {
      for (const n of pic ?? [])
        assert.ok(existsSync(new URL(`${set}/${n}.webp`, art)), `${set} ${n}`);
      return theme + (set ?? "") + (pic ?? "");
    });
  });
  for (const other of others) assert.deepEqual(other, fr, id);
  const themes = "Improbable Mature Plaisir Scolaire Challenge Superbe Gagner";
  for (const theme of [...themes.split(" "), "Débuter"])
    assert.ok(fr.includes(theme), `${id}: ${theme}`);
}
// Superbe rules: every card names one, and each brings what it says.
for (const id of ["", "enfants3_", "enfants6_"])
  for (const lang of ["fr", "en", "es"]) {
    const file = new URL(`ttcf_data_${id}${lang}.json`, decks);
    for (const { theme, subject, questions } of JSON.parse(readFileSync(file))
      .cards)
      if (theme === "Superbe")
        assert.ok(RULES[questions[0].rule], `${id}${lang}: rule of ${subject}`);
  }
// answers: [level, right, quick] one after the other on the same card.
function play(id, ...answers) {
  let run = newRun();
  for (const [i, [note, right, quick = false]] of answers.entries()) {
    assert.ok(
      openLevels(RULES[id], run).includes(note),
      `${id}: level ${note}`
    );
    const out = settle(
      RULES[id],
      { ...run, quick },
      { right, note, points: note }
    );
    assert.equal(Boolean(out.run), i < answers.length - 1, `${id}: goes on`);
    if (!out.run) return [out.move, out.others, out.redraw, out.win];
    run = out.run;
  }
}
const ten = Array.from({ length: 10 }, (_, i) => [i + 1, i < 7]);
for (const [move, others, redraw, win, ...played] of [
  [7, 0, false, false, "again", [7, true]],
  [0, 0, true, false, "again", [7, false]],
  [12, 0, false, false, "double", [7, true], [5, true]],
  [5, 0, false, false, "double", [7, false], [5, true]],
  [7, 0, false, false, "double", [7, true], [5, false]],
  [-5, 0, false, false, "double", [7, false], [5, false]],
  [8, 0, false, false, "fast", [4, true, true]],
  [4, 0, false, false, "fast", [4, true]],
  [4, -5, false, false, "gift", [4, true]],
  [0, 0, true, false, "gift", [4, false]],
  [7, 0, false, false, "total", ...ten],
  [12, 0, false, false, "strong", [6, true]],
  [5, 0, false, false, "strong", [5, true]],
  [9, 0, false, false, "hot", [9, true]],
  [3, 0, false, false, "hot", [9, false], [3, true]],
  [0, 0, true, false, "hot", [9, false], [3, false]],
  [6, -5, false, false, "correct", [6, true]],
  [5, 0, false, false, "correct", [5, true]],
  [10, 0, false, true, "jackpot", [10, true]],
  [4, 0, false, false, "jackpot", [10, false], [4, true]],
  [0, 0, true, false, "jackpot", [10, false], [4, false]],
  [10, 0, false, false, "twice", [5, true]],
  [9, 0, false, false, "faster", [6, true, true]]
])
  assert.deepEqual(play(...played), [move, others, redraw, win], played.join());
assert.deepEqual(openLevels(RULES.hot, newRun()), [8, 9, 10]);
assert.deepEqual(openLevels(RULES.jackpot, newRun()), [10]);

console.log(`ttcf typed answers: ${count} card answers OK`);
