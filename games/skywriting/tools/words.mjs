/* How Skywriting's two word lists are chosen. build.mjs feeds this with SCOWL words.

   Answers are everyday five-letter words. Plain plurals (-s, -es) and past tenses (-d, -ed) of
   an everyday word are left out of the answers, because guessing one feels like a cheat, but
   they are still accepted as guesses. Forms that change the word, like "cries" and "tried",
   are not caught and stay as answers. */
import { assertAllBlockedWordsExist } from "../../../tools/scowl.mjs";

export const WORD_LENGTH = 5;

const ANSWERS_LINE = /^( *var A = ")[a-z]*(";)$/m;
const EXTRAS_LINE = /^( *var X = ")[a-z]*(";)$/m;
// Words like glass, bonus, and basis end in "s" without being a plural.
const NOT_A_PLURAL_ENDING = /(ss|us|is)$/;

export function isSimplePlural(word, commonWords) {
  if (!word.endsWith("s") || NOT_A_PLURAL_ENDING.test(word)) {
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

/* commonWords: everyday words of any length. allWords: everything accepted as a guess, which
   includes the common words. blocked: words that are never the answer.
   Returns two sorted lists that don't overlap. */
export function buildLists({ commonWords, allWords, blocked }) {
  const isRightLength = (word) => word.length === WORD_LENGTH;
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

/* The page stores each list as one long string with no separators, five letters per word. */
export function readLists(html) {
  const answersMatch = html.match(ANSWERS_LINE);
  const extrasMatch = html.match(EXTRAS_LINE);
  if (!answersMatch || !extrasMatch) {
    throw new Error('index.html has no `var A = "..."` or `var X = "..."` line to read.');
  }
  const quoted = (line) => line.slice(line.indexOf('"') + 1, line.lastIndexOf('"'));
  return {
    answers: splitWords(quoted(answersMatch[0])),
    extras: splitWords(quoted(extrasMatch[0])),
  };
}

export function writeLists(html, { answers, extras }) {
  readLists(html);
  return html
    .replace(ANSWERS_LINE, (line, before, after) => before + answers.join("") + after)
    .replace(EXTRAS_LINE, (line, before, after) => before + extras.join("") + after);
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
