// Typed answers: does what the team wrote match the card's answer? Case,
// accents, punctuation, articles, plurals and word order do not matter, and
// each word may be a little misspelt (typoLimit). The card's text is free-form
// (« Le macis. », « 1939 (propositions entre 1937 et 1941 acceptées) »), so
// a right answer worded otherwise can still be refused.

// Articles, prepositions and possessives (FR / EN / ES): never required.
const FILLERS = new Set(
  (
    'le la les l un une des du de d au aux a en dans sur par pour son sa ses leur leurs et environ principalement ' +
    'the an of in on at to by from with his her their its and about approximately mainly ' +
    'el los las una uno unos unas del al y con por para su sus'
  ).split(' ')
);

const NUMBER_WORDS = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10,
  one: 1, two: 2, three: 3, four: 4, five: 5, seven: 7, eight: 8, nine: 9, ten: 10,
  uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10
};

const LIGATURES = { œ: 'oe', æ: 'ae', ß: 'ss', ø: 'o', ł: 'l' };

// « Réponse C » on the card, « c'est … » from the player.
const LEAD_IN = /^\s*(?:(?:réponse|reponse|answer|respuesta)\s+(?=[a-z]\b)|c['’ ]est\s+|ce sont\s+|it['’ ]?i?s\s+|es\s+|son\s+(?=las?\b|los\b))/i;
const YES_NO = /^(vrai|faux|oui|non|true|false|yes|no|verdadero|falso|sí)(?=[,.;:])/i;
const ALSO = /^(?:ou|or|o|aussi|also|también|soit)\s+/i;
// « (et non Sydney) », « (avec Thierry Paulin) »: a remark, not another answer.
const REMARK = /^(?:(?:et|and|y|mais|but|pero)\s+)?(?:non|not|no|pas|avec|with|con)\s/i;
const OR = /\s(?:ou|or|o)\s|(?<!\d)\/|\/(?!\d)/i;
const NUMBER = String.raw`(\d[\d.,\s]*)`;
// « propositions entre 321 mètres et 327 mètres acceptées »
const ACCEPTED_RANGE = new RegExp(String.raw`(?:entre|between|de|from)\s+${NUMBER}[^\d()]*?(?:et|and|y|à|a|to)\s+${NUMBER}`, 'i');

const isNumber = (word) => /^\d/.test(word);

// 1.500 / 1 500 / 1,500 -> 1500 and 0,80 -> 0.8.
function plainNumbers(text) {
  return text
    .replace(/(?<![\d.,])[1-9]\d{0,2}(?:[.,\s]\d{3})+(?!\d)/g, (n) => n.replace(/\D/g, ''))
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/\d+\.\d+/g, (n) => String(Number(n)));
}

export function toWords(text) {
  const words =
    plainNumbers(text.replace(LEAD_IN, ''))
      .toLowerCase()
      .replace(/[œæßøł]/g, (c) => LIGATURES[c])
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .match(/\d+(?:\.\d+)?|[\p{L}\p{N}]+/gu) ?? [];
  const kept = words.filter((word) => !FILLERS.has(word));
  return (kept.length ? kept : words).map((word) => String(NUMBER_WORDS[word] ?? word));
}

// Doubled letters are the most common slip; Roman numerals keep theirs.
const undouble = (word) => (/^[ivx]+e?$/.test(word) ? word : word.replace(/([a-z])\1+/g, '$1'));
const singular = (word) => word.replace(/(?<=...)[sx]$/, '');

// A short word with another letter is another word (Iran / Irak).
const typoLimit = (word) => (isNumber(word) || /^[ivx]+e?$/.test(word) || word.length < 5 ? 0 : word.length < 8 ? 1 : 2);

// Edit distance where two swapped neighbours count for one mistake.
function distance(a, b) {
  const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    rows[i] = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + change);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  }
  return rows[a.length][b.length];
}

function sameWord(typed, word, questionWords) {
  if (typed === word) return true;
  if (isNumber(typed) || isNumber(word)) return Number(typed) === Number(word);
  // Another word of the question is no misspelling (Mario for Wario).
  if (questionWords.has(typed)) return false;
  const [a, b] = [undouble(typed), undouble(word)];
  return singular(a) === singular(b) || distance(a, b) <= typoLimit(word);
}

// Every word of the answer once, in any order, and nothing else.
function sameWords(typed, words, questionWords) {
  if (typed.length !== words.length) {
    // « gameboy » for « Game Boy »
    return !words.some(isNumber) && distance(typed.join(''), words.join('')) <= 1;
  }
  const left = [...words];
  return typed.every((word) => {
    const exact = left.indexOf(word);
    const i = exact >= 0 ? exact : left.findIndex((other) => sameWord(word, other, questionWords));
    if (i >= 0) left.splice(i, 1);
    return i >= 0;
  });
}

// « Frédéric Chopin » -> « Chopin »; not « South Korea » -> « Korea ».
function surname(text) {
  const name = text.trim().replace(/\.$/, '');
  if (!/^\p{Lu}\S+ (?:(?:\p{Lu}\S*|van|von|de|da|di|del|der) )*\p{Lu}\p{L}[\p{L}'’-]{2,}$/u.test(name)) return null;
  const [first, ...rest] = name.split(' ');
  if (FILLERS.has(first.toLowerCase()) || /^(north|south|east|west|new|central|nouvelle|nueva|corée|corea)$/i.test(first)) return null;
  return rest.at(-1);
}

// True / false and yes / no cards: { yesNo, value } for the two buttons shown
// instead of the field (value null: both are right), or null. A question that
// also asks « lequel ? » keeps the field.
const TRUE_FALSE_QUESTION = /vrai ou (?:bien )?faux|faux ou vrai|true or false|verdadero o falso/i;
const ASKS_MORE = /^\W*(?:comment|how|cómo)\b|si oui|if so|if you think so|si es así|si piensas que sí|penses que oui|(?:dire|tell me|decirme) les? |tell me the|decirme los/i;
const NO_LEAD = /^\W*(?:faux|false|falso|non|no|certainement pas|certainly not|desde luego que no)(?![\p{L}\p{N}-])/iu;
const YES_LEAD = /^\W*(?:vrai|true|verdadero|oui|yes|sí)(?![\p{L}\p{N}-])/iu;
// After the lead: nothing, punctuation, or « mais … », « pas … ».
const LEAD_END = /^\s*(?:$|[.,;:!(]|(?:mais|but|pero|et|and|y|certainement|indeed|selon|according|según|mucho|really|vraiment|pas)\b)/i;
const BOTH = /(?:mais|but|pero) (?:non|no) si|(?:mais|but|pero) no if|cualquier respuesta|any answer|toute réponse|toutes les réponses/i;

export function yesNoCard(answer, question) {
  const lead = answer.match(NO_LEAD) ?? answer.match(YES_LEAD);
  if (!lead) return null;
  const trueFalse = TRUE_FALSE_QUESTION.test(question) || /^\W*(?:vrai|faux|true|false|verdadero|falso)/i.test(answer);
  if (!trueFalse && (ASKS_MORE.test(question) || !LEAD_END.test(answer.slice(lead[0].length)))) return null;
  return { yesNo: !trueFalse, value: BOTH.test(answer) ? null : !NO_LEAD.test(answer) };
}

// A card answered by a sentence (not a list) takes half of its words.
function gistOfSentence(typed, answer, questionWords) {
  const main = answer.replace(/\([^)]*\)?/g, ' ');
  const words = toWords(main);
  if (words.length < 5 || main.includes(',')) return false;
  const found = words.filter((word) => typed.some((other) => sameWord(other, word, questionWords)));
  return found.length * 2 >= words.length && typed.length <= words.length * 2;
}

// Everything the card's answer accepts, as texts.
function acceptedTexts(answer) {
  const main = answer.replace(/\([^)]*\)?/g, ' ').trim();
  const asides = [...answer.matchAll(/\(([^)]*)/g)].map((m) => m[1].trim());
  const texts = [main, ...main.split(OR), main.match(YES_NO)?.[1], surname(main)];
  for (const aside of asides) {
    if (REMARK.test(aside)) continue;
    texts.push(aside);
    if (ALSO.test(aside)) texts.push(...aside.replace(ALSO, '').split(/[,;]/).flatMap((part) => [part, ...part.split(OR)]));
  }
  // « 27 ans » -> « 27 »
  const words = toWords(main);
  if (/\d/.test(main) && isNumber(words[0] ?? '') && words.length <= 4 && words.filter(isNumber).length === 1) texts.push(words[0]);
  return texts.filter((text) => text?.trim());
}

// One number inside the range the card accepts, with nothing but words of the
// card (its unit) around it.
function inAcceptedRange(typed, answer) {
  const range = /accept|acept/i.test(answer) && plainNumbers(answer).match(ACCEPTED_RANGE);
  const numbers = typed.filter(isNumber).map(Number);
  if (!range || numbers.length !== 1) return false;
  const words = toWords(answer);
  return numbers[0] >= parseFloat(range[1]) && numbers[0] <= parseFloat(range[2]) && typed.every((word) => isNumber(word) || words.includes(word));
}

export function isRightAnswer(typed, answer, question = '') {
  const words = toWords(String(typed));
  if (!words.length) return false;
  if (inAcceptedRange(words, answer)) return true;
  const questionWords = new Set(toWords(question));
  if (gistOfSentence(words, answer, questionWords)) return true;
  return acceptedTexts(answer).some((text) => {
    const accepted = toWords(text);
    return accepted.length > 0 && sameWords(words, accepted, questionWords);
  });
}
