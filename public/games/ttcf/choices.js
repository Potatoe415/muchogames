// Multiple-choice cards: reads the choices out of the question's text, so the
// team taps one instead of typing. The cards have no list of choices of their
// own: « … : un sanglier, un lapin ou un coq ? », « Est-il rond ou ovale ? »,
// or lettered lines (A. … B. …) answered by « Réponse C ». Returns null (the
// field is shown) unless exactly one of the choices found is the card's answer.
import { isRightAnswer, toWords, yesNoCard } from './answer.js';

const OR = /,?\s+(?:ou bien|ou|or|o|u)\s+(?:bien\s+)?/i;
const SEPARATOR = new RegExp(String.raw`${OR.source}|,\s+|;\s+`, 'i');
const MAX_CHOICES = 8;
const MAX_LENGTH = 90;

// Words a choice can start with, FR / EN / ES: articles, then prepositions.
const wordSet = (words) => new Set(words.split(' '));
const ARTICLES = wordSet(
  "l' le la les un une des du tous toutes chaque son sa ses leur leurs the a an his her its their every all el los las unos unas una su sus cada todos todas"
);
const PREPOSITIONS = wordSet(
  "d' de du à au aux en par pour sur dans depuis avec sans chez vers via of in on at to by from with without for since as del al por para con sin desde entre a"
);
// « Le ballon est-il rond … »: the first choice comes after the inverted pronoun.
const INVERSION = /^.*[\p{L}]-(?:t-)?(?:ils?|elles?|on|ce|tu|je|vous|nous)\s+(?:plutôt\s+)?/iu;
const QUESTION_WORD = /^(?:quel|quelle|quels|quelles|lequel|laquelle|qui|que|combien|which|what|who|how|qué|cuál|quién|cuántos)(?![\p{L}])/iu;
const IS_IT = /^\W*(?:est-ce|était-ce|c['’]est|is it|was it|is|was|es|fue|era)\s/i;

const AUXILIARY = /^¿?(?:is|are|was|were|do|does|did|can|could|has|have|should|would|will)\s/i;
const WHO_OF = /^\W*(?:qui|lequel|laquelle|who|which|quién|cuál)\s(?:de|d['’]|des|entre|out of|of|among|between)\s?/i;

const firstWord = (text) => (text.match(/^["«“]?\s*([ld]['’]|[\p{L}\p{N}]+)/iu)?.[1] ?? '').toLowerCase().replace('’', "'");

// Start of each word (l' and d' count as words).
const wordStarts = (text) => [...text.matchAll(/(?<![\p{L}\p{N}'’-])(?:[ld]['’]|[^\s'’]+)|(?<=[ld]['’])[^\s]+/giu)].map((m) => m.index);

// The first choice, cut from the words before it, on the model of the others.
function firstChoice(segment, others) {
  const inverted = segment.match(INVERSION);
  const text = inverted ? segment.slice(inverted[0].length) : segment;
  const openers = new Set(others.map(firstWord));
  const starts = wordStarts(text);
  if (others.every((other) => /^\d/.test(other)) && others.some((other) => /\s(?:et|and|y)\s/.test(other))) return null;
  if (others.every((other) => /^\d/.test(other))) return text.match(/-?\d[\d.,\s]*(?:\s?[^\d\s]+)?$/)?.[0] ?? null;
  if (others.every((other) => /^["«“]/.test(other))) return text.match(/["«“][^"»”]+["»”]$/)?.[0] ?? null;
  const kinds = [ARTICLES, PREPOSITIONS].filter((kind) => [...openers].every((word) => kind.has(word)));
  if (kinds.length) {
    const ofKind = (at) => kinds.some((kind) => kind.has(firstWord(text.slice(at))));
    if (inverted && ofKind(0)) return text;
    const same = starts.filter((at) => openers.has(firstWord(text.slice(at))));
    if (inverted) {
      const at = same[0] ?? starts.find(ofKind);
      return at === undefined ? null : text.slice(at);
    }
    const at = same.at(-1);
    if (at === undefined) return null;
    // « a dictionary of the French language »: the choice starts earlier.
    const before = firstWord(text.slice(0, at).trim().split(/\s+/).at(-1) ?? '');
    return PREPOSITIONS.has(before) ? null : text.slice(at);
  }
  if (others.every((other) => /^\p{Lu}/u.test(other))) {
    const from = inverted || starts.length < 2 ? 0 : starts[1];
    return text.slice(from).match(/(?<![\p{L}'’-])\p{Lu}\S*(?:\s+(?:(?:de|du|la|le|van|von|of|the|and|et|y|el)\s+)*\p{Lu}\S*)*$/u)?.[0] ?? null;
  }
  if (others.every((other) => !/\s/.test(other))) return text.slice(starts.at(-1));
  // « était-il chef d'orchestre, … »: short enough to be the choice alone.
  return inverted && starts.length <= 3 ? text : null;
}

function listedChoices(question) {
  const text = question.trim().replace(/[\s?.!]+$/, '');
  const cut = Math.max(...[...text.matchAll(/(?:\s:|:|\?|…)\s+(?=\S)/g)].map((m) => m.index + m[0].length), 0);
  let tail = text.slice(Math.max(cut, text.lastIndexOf('¿')));
  // Quotes and brackets are one word: their commas and « ou » do not split.
  tail = tail.replace(/"[^"]*"|«[^»]*»|“[^”]*”|\([^)]*\)/g, (group) => group.replace(/\s/g, '\u2060'));
  // « Est-ce A ou B qui a … »
  if (IS_IT.test(tail)) tail = tail.replace(/(\s(?:ou|or|o|u)\s.*?)\s(?:(?:qui|que|who|that|which|quien)\s|qu['’]).*$/i, '$1');
  if (!OR.test(tail)) return null;
  const parts = tail.split(SEPARATOR).map((part) => part.trim());
  // « De A, de B ou de C, quel pays … »
  const orAt = tail.split(OR).slice(0, -1).join(', ').split(SEPARATOR).length;
  const asked = parts.findIndex((part, i) => i > orAt && QUESTION_WORD.test(part));
  const all = asked > 0 ? parts.slice(0, asked) : parts;
  // « Dans le roman, le méchant est-il un robot, un clown … »
  const verb = Math.max(all.findLastIndex((part) => INVERSION.test(part) || AUXILIARY.test(part)), 0);
  const list = all.slice(verb);
  if (list.length < 2) return null;
  // A list right after « : » (or on its own after a question) is clean.
  if (cut && !/[-‑](?:t-)?(?:il|elle|ils|elles|on|ce)\s|^(?:¿|is |are |was |were |do |does |did |has |have |can |es |fue )/i.test(tail)) return list;
  if (asked > 0) return list;
  let last = list.at(-1);
  // « Qui de A, B ou C a publié … »
  if (WHO_OF.test(tail)) [last] = last.split(/\s(?:a|est|ont|sont|fut|has|is|have|was|won|ha|es|han|fue)\s/);
  const others = [...list.slice(1, -1), last];
  const first = firstChoice(list[0].replace(/^¿/, ''), others);
  return first && [first, ...others];
}

const tidy = (text) => {
  const label = text.replaceAll('\u2060', ' ').trim().replace(/^¿/, '').replace(/^["«“]\s*([^"»”]*?)\s*["»”]$/, '$1');
  return label.charAt(0).toUpperCase() + label.slice(1);
};

// Which one is the card's answer: the one whose words are all in it, or the
// one a team could have typed.
function markRight(labels, answer) {
  const words = new Set(toWords(answer.replace(/\([^)]*\)?/g, ' ')));
  const tests = [(label) => toWords(label).every((word) => words.has(word)), (label) => isRightAnswer(label, answer)];
  for (const test of tests) {
    const found = labels.map(test);
    if (found.filter(Boolean).length === 1) return labels.map((label, i) => ({ label, right: found[i] }));
  }
  return null;
}

// Lettered lines; `stem` is the question without them.
function letteredChoices(answer, question) {
  const lines = question.trim().split('\n');
  const from = lines.findIndex((line) => /^\s*A[.)]\s/.test(line));
  if (from < 1) return null;
  const labels = lines.slice(from).map((line) => line.trim());
  const letters = answer.replace(/\([^)]*\)?/g, ' ').match(/(?<![\p{L}\p{N}])[A-H](?![\p{L}\p{N}'’])/gu) ?? [];
  if (!/^\s*(?:réponse|answer|respuesta)\s/i.test(answer) || new Set(letters).size !== 1) return null;
  if (!labels.every((label, i) => label.startsWith('ABCDEFGH'.charAt(i) || '-'))) return null;
  const options = labels.map((label) => ({ label, right: label.startsWith(letters[0]) }));
  return options.some(({ right }) => right) ? { options, stem: lines.slice(0, from).join('\n').trim() } : null;
}

// { options: [{ label or key (i18n), right }], stem? } or null.
export function cardChoices(answer, question) {
  const yesNo = yesNoCard(answer, question);
  if (yesNo) {
    const keys = yesNo.yesNo ? ['yes', 'no'] : ['true', 'false'];
    return { options: keys.map((key, i) => ({ key, right: yesNo.value === null || yesNo.value === (i === 0) })) };
  }
  const lettered = letteredChoices(answer, question);
  if (lettered) return lettered;
  const labels = listedChoices(question)?.map(tidy);
  if (!labels || labels.length < 2 || labels.length > MAX_CHOICES || new Set(labels).size !== labels.length) return null;
  if (labels.some((label) => !label || label.length > MAX_LENGTH)) return null;
  const options = markRight(labels, answer);
  return options && { options };
}

// The lines of a list (« A. … », « 3. … ») and the text before them.
function listed(text) {
  const items = [];
  const head = [];
  for (const line of text.trim().split(/\n|\s*;\s+(?=[A-Z][.)]\s)/)) {
    const mark = line.match(/^\s*([A-Z]|\d+)[.)]\s+(.*)$/);
    if (mark) items.push({ mark: mark[1], text: mark[2].trim() });
    else if (items.length) items.at(-1).text += `\n${line}`;
    else head.push(line);
  }
  return { head: head.join('\n').trim(), items, marks: items.map(({ mark }) => mark).join() };
}

// The question as the answer side recalls it: { asked, pairs }. A list answered
// line by line gives pairs [{ mark, question, answer }]; a list to put in order
// is already repeated by its answer, so only the instruction is kept.
export function recallQuestion(question, answer) {
  const q = listed(question);
  const a = listed(answer);
  if (q.items.length < 2 || q.items.length !== a.items.length) return { asked: question, pairs: null };
  if (q.marks === a.marks && !a.head) {
    return { asked: q.head, pairs: q.items.map(({ mark, text }, i) => ({ mark, question: text, answer: a.items[i].text })) };
  }
  const reordered = a.items.every(({ mark }) => q.items.some((item) => item.mark === mark));
  return { asked: reordered ? q.head : question, pairs: null };
}
