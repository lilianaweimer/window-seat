import { readBetween, writeBetween } from "../../../tools/page-line.mjs";
import { assertAllBlockedWordsExist } from "../../../tools/blocklist.mjs";
import { LOWERCASE_LETTERS_ONLY } from "../../../tools/word-data-constants.mjs";

export const WORD_LENGTH = 5;

const ANSWERS_START = 'var A = "';
const EXTRAS_START = 'var X = "';
const LIST_END = '";';
// Words like glass, bonus, and basis end in "s" without being a plural.
const NOT_PLURAL_ENDINGS = ["ss", "us", "is"];

export function isSimplePlural(word, commonWords) {
  if (!word.endsWith("s") || NOT_PLURAL_ENDINGS.some((ending) => word.endsWith(ending))) {
    return false;
  }
  const withoutS = word.slice(0, -1);
  const withoutEs = word.slice(0, -2);
  return commonWords.has(withoutS) || (word.endsWith("es") && commonWords.has(withoutEs));
}

export function isSimplePastTense(word, commonWords) {
  if (!word.endsWith("ed")) {
    return false;
  }
  return commonWords.has(word.slice(0, -2)) || commonWords.has(word.slice(0, -1));
}

export function buildLists({ commonWords, allWords, blocked }) {
  const isRightLength = (word) => word.length === WORD_LENGTH;
  /* Plain plurals and past tenses feel like a cheat as answers, so they are guesses only. */
  const canBeAnswer = (word) =>
    !blocked.has(word) &&
    !isSimplePlural(word, commonWords) &&
    !isSimplePastTense(word, commonWords);

  const candidates = new Set([...commonWords].filter(isRightLength));
  assertAllBlockedWordsExist(blocked, candidates);
  const answers = [...candidates].filter(canBeAnswer).sort();
  const answerSet = new Set(answers);
  const extras = [...allWords]
    .filter(isRightLength)
    .filter((word) => !answerSet.has(word))
    .sort();
  return { answers, extras };
}

export function readLists(html) {
  const answers = readBetween(html, ANSWERS_START, LIST_END);
  const extras = readBetween(html, EXTRAS_START, LIST_END);
  const isLetters = (joined) => joined === "" || LOWERCASE_LETTERS_ONLY.test(joined);
  if (answers === null || extras === null || !isLetters(answers) || !isLetters(extras)) {
    throw new Error(
      'index.html has no `var A = "..."` or `var X = "..."` line of lowercase letters to read.',
    );
  }
  return { answers: splitWords(answers), extras: splitWords(extras) };
}

export function writeLists(html, { answers, extras }) {
  readLists(html);
  const withAnswers = writeBetween(html, ANSWERS_START, LIST_END, answers.join(""));
  return writeBetween(withAnswers, EXTRAS_START, LIST_END, extras.join(""));
}

function splitWords(joined) {
  if (joined.length % WORD_LENGTH !== 0) {
    throw new Error(`A word list is ${joined.length} letters long, which is not whole words.`);
  }
  const words = [];
  for (let start = 0; start < joined.length; start += WORD_LENGTH) {
    words.push(joined.slice(start, start + WORD_LENGTH));
  }
  return words;
}
