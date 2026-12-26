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
import { cardChoices, recallQuestion } from "../public/games/ttcf/choices.js";
import { ranking, record, titles } from "../public/games/ttcf/stats.js";
import { previousTurn, snapshot } from "../public/games/ttcf/store.js";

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

// The answer side: each line of a list with its answer, a list to put in order
// without its lines, any other question whole.
assert.deepEqual(
  recallQuestion("Quand ?\nA. Prague\nB. OM", "A. 1968\nB. 2010"),
  {
    asked: "Quand ?",
    pairs: [
      { mark: "A", question: "Prague", answer: "1968" },
      { mark: "B", question: "OM", answer: "2010" }
    ]
  }
);
assert.equal(
  recallQuestion("Où ?\nA. Un ?\nB. Deux ?", "A. Le vent ; B. L'eau").pairs[1]
    .answer,
  "L'eau"
);
assert.deepEqual(
  recallQuestion("Classe.\nA. Un\nB. Deux", "Réponse B, A\nB. 1\nA. 2"),
  { asked: "Classe.", pairs: null }
);
assert.deepEqual(recallQuestion("Qui ?\nA. Un\nB. Deux", "Réponse B"), {
  asked: "Qui ?\nA. Un\nB. Deux",
  pairs: null
});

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
// Superbe and Malus rules: every card names one, and each brings what it says.
for (const id of ["", "malus_", "enfants3_", "enfants6_"])
  for (const lang of ["fr", "en", "es"]) {
    const file = new URL(`ttcf_data_${id}${lang}.json`, decks);
    for (const { theme, subject, questions } of JSON.parse(readFileSync(file))
      .cards)
      if (["Superbe", "Malus"].includes(theme))
        assert.ok(RULES[questions[0].rule], `${id}${lang}: rule of ${subject}`);
  }
// answers: [level, right, quick] one after the other on the same card.
function play(id, curses, ...answers) {
  let run = newRun();
  for (const [i, [note, right, quick = false]] of answers.entries()) {
    const { order } = RULES[id];
    if (order) assert.equal(note, order[i], `${id}: order`);
    else if (note)
      assert.ok(
        openLevels(RULES[id], run, curses).includes(note),
        `${id} ${note}`
      );
    const answer = { right, note, points: note, curses };
    const end = settle(RULES[id], { ...run, quick }, answer);
    assert.equal(Boolean(end.run), i < answers.length - 1, `${id}: goes on`);
    if (!end.run) return end;
    run = end.run;
  }
}
const ten = Array.from({ length: 10 }, (_, i) => [i + 1, i < 7]);
const elite = (...rights) => rights.map((right, i) => [i + 6, right]);
const S = { redraw: "Superbe" };
const M = { redraw: "Malus" };
for (const [move, extra, id, ...answers] of [
  [7, {}, "again", [7, true]],
  [0, S, "again", [7, false]],
  [12, {}, "double", [7, true], [5, true]],
  [5, {}, "double", [7, false], [5, true]],
  [7, {}, "double", [7, true], [5, false]],
  [-5, {}, "double", [7, false], [5, false]],
  [8, {}, "fast", [4, true, true]],
  [4, {}, "fast", [4, true]],
  [4, { gives: "Malus" }, "gift", [4, true]],
  [0, S, "gift", [4, false]],
  [7, {}, "total", ...ten],
  [12, {}, "strong", [6, true]],
  [5, {}, "strong", [5, true]],
  [9, {}, "hot", [9, true]],
  [3, {}, "hot", [9, false], [3, true]],
  [0, S, "hot", [9, false], [3, false]],
  [6, { others: -5 }, "correct", [6, true]],
  [5, {}, "correct", [5, true]],
  [10, { win: true }, "jackpot", [10, true]],
  [4, {}, "jackpot", [10, false], [4, true]],
  [0, S, "jackpot", [10, false], [4, false]],
  [10, {}, "twice", [5, true]],
  [9, {}, "faster", [6, true, true]],
  [6, {}, "hurry", [6, true]],
  [0, M, "hurry", [6, false]],
  [0, M, "quickly", [6, false]],
  [5, {}, "atOnce", [null, true]],
  [-3, {}, "atOnce", [null, false]],
  [3, {}, "barrage", [null, true]],
  [0, M, "barrage", [null, false]],
  [2, {}, "hotSeat", [10, true], [9, false], [1, true]],
  [1, { out: true }, "hotSeat", [10, true], [9, false], [1, false]],
  [3, {}, "elite", ...elite(true, true, false, true, false)],
  [-2, {}, "elite", ...elite(false, false, false, false, false)],
  [5, {}, "both", [8, true], [5, true]],
  [0, M, "both", [8, true], [5, false]],
  [0, M, "both", [8, false]],
  [1, {}, "preferMature", [1, true]]
]) {
  const expected = {
    move,
    others: 0,
    gives: null,
    redraw: null,
    win: false,
    out: false
  };
  const { gain, ...end } = play(id, [], ...answers);
  assert.ok(gain >= 0, id);
  assert.deepEqual(end, { ...expected, ...extra }, id + answers.join());
}
assert.equal(settle({}, newRun(), { right: false, curses: ["back"] }).move, -2);
// Under the `back` curse every miss costs 2 spaces, whatever its place in the card.
for (const [move, id, ...answers] of [
  [1, "double", [5, false], [3, true]],
  [1, "double", [3, true], [5, false]],
  [-9, "double", [5, false], [3, false]],
  [1, "hot", [9, false], [3, true]],
  [-4, "hot", [9, false], [3, false]],
  [-3, "hotSeat", [10, false], [9, false], [1, true]],
  [-12, "elite", ...elite(false, false, false, false, false)],
  [-2, "hurry", [6, false]]
])
  assert.equal(play(id, ["back"], ...answers).move, move, `back: ${id}`);
// What a question's own text adds (`effect`), alone and under a rule.
const effect = (id, answer, extra, run = newRun()) =>
  settle(RULES[id] ?? {}, run, {
    note: 10,
    points: 10,
    ...answer,
    effect: extra
  });
const hit = { right: true };
const miss = { right: false };
assert.equal(effect("", hit, { wins: true }).win, true);
assert.equal(effect("", miss, { wins: true }).win, false);
assert.equal(effect("double", hit, { wins: true }).win, true);
assert.equal(effect("jackpot", hit, { always: 5 }).win, false);
assert.equal(effect("", miss, { lost: 1 }).move, -1);
assert.equal(effect("", miss, { malus: true }).redraw, "Malus");
// A malus promised by a first question is still owed at the end of the card.
const promised = effect("double", miss, { malus: true }).run;
assert.equal(effect("double", hit, {}, promised).redraw, "Malus");
assert.deepEqual(openLevels({}, newRun(), ["levels"]), [1, 2, 3, 8, 9, 10]);
assert.deepEqual(openLevels(RULES.hot, newRun()), [8, 9, 10]);
assert.deepEqual(openLevels(RULES.jackpot, newRun()), [10]);

// Replay the previous team: its turn's start comes back, once, whatever moved since.
const match = { teams: [{ pos: 4 }, { pos: 9 }], cur: 0, seen: [1, 2] };
match.undo = snapshot(match);
Object.assign(match.teams[0], { pos: 10, owed: "Malus" });
Object.assign(match, { cur: 1, card: { index: 2 }, turn: snapshot(match) });
assert.deepEqual(previousTurn(match), {
  teams: [{ pos: 4 }, { pos: 9 }],
  cur: 0,
  seen: [1, 2],
  card: null,
  turn: null,
  undo: null
});

// Win screen: what a team did, the ranking (ties, eliminated last) and the titles.
const answers = (...list) =>
  list.reduce(
    (stats, [theme, note, right, index]) =>
      record(stats, { theme, note, right, index }),
    null
  );
const teams = [
  {
    id: 0,
    pos: 12,
    stats: answers(["Mature", 9, false, 7], ["Mature", 5, true, 8])
  },
  { id: 1, pos: 30, out: true },
  {
    id: 2,
    pos: 12,
    stats: answers(["Plaisir", 2, true, 1], ["Plaisir", 4, true, 2])
  },
  { id: 3, pos: 10, stats: answers(["Scolaire", null, false, 3]) }
];
assert.deepEqual(
  ranking(teams, 3).map(({ team, rank }) => [team.id, rank]),
  [
    [3, 1],
    [0, 2],
    [2, 2],
    [1, 4]
  ]
);
const won = titles(teams, ["Mature", "Plaisir", "Scolaire"]);
assert.deepEqual(
  won.map(({ id, team, score }) => [id, team.id, score]),
  [
    ["bold", 0, 7],
    ["expert", 2, 2],
    ["flop", 0, 9]
  ]
);
assert.equal(won[1].theme, "Plaisir");
assert.equal(won[2].index, 7);
assert.deepEqual(titles([teams[0]], ["Mature"]), []);
assert.deepEqual(titles([teams[1], teams[3]], ["Mature"]), []);

// Subtitles and the card's flags read the same index in another language's deck.
for (const pack of [
  "",
  "latino_",
  "afrique_",
  "asie_",
  "enfants3_",
  "enfants6_",
  "malus_"
]) {
  const [fr, ...others] = ["fr", "en", "es"].map((lang) =>
    JSON.parse(
      readFileSync(new URL(`ttcf_data_${pack}${lang}.json`, decks), "utf8")
    ).cards.map(({ theme, questions }) => [
      theme,
      ...questions.map(({ level, special, always, wins, missMalus, count }) => {
        if (special) assert.ok(special.a && Number.isInteger(special.move));
        const { move, malus } = special ?? {};
        return [level, move, malus, always, wins, missMalus, count].join();
      })
    ])
  );
  for (const other of others)
    assert.deepEqual(other, fr, `${pack}: same cards in every language`);
}

// What compat.js brings to older TV browsers must do as the real ones.
{
  const cases = () => [
    [1, 2, 3].at(-1),
    [1, 2, 3].at(0),
    [1, 2, 3].findLast((n) => n < 3),
    [].findLast(Boolean),
    [1, 2, 3].findLastIndex((n) => n > 5),
    structuredClone({ a: [1, { b: null }] })
  ];
  const real = cases();
  for (const name of ["at", "findLast", "findLastIndex"])
    delete Array.prototype[name];
  delete globalThis.structuredClone;
  await import("../public/games/ttcf/compat.js");
  assert.deepEqual(cases(), real, "compat.js");
}

console.log(`ttcf typed answers: ${count} card answers OK`);
