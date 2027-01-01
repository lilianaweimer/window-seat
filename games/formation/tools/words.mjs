import { readBetween, writeBetween } from "../../../tools/page-line.mjs";
import { assertAllBlockedWordsExist } from "../../../tools/blocklist.mjs";

export const PUZZLE_LETTERS = 7;
export const SHORTEST_WORD = 4;
// A lead letter is only offered when it gives a game that is neither thin nor endless.
export const FEWEST_ANSWERS = 18;
export const MOST_ANSWERS = 55;

const DATA_START = "var DATA = ";
const DATA_END = ";";
const CODE_OF_A = "a".charCodeAt(0);

/* No S, because adding one to every noun and verb would make the answer lists dull. */
export function fitsTheGame(word) {
  return (
    word.length >= SHORTEST_WORD && !word.includes("s") && new Set(word).size <= PUZZLE_LETTERS
  );
}

// One bit per letter of the alphabet, so "is this word made from these letters" is one AND.
function letterBits(word) {
  let bits = 0;
  for (const letter of word) {
    bits |= 1 << (letter.charCodeAt(0) - CODE_OF_A);
  }
  return bits;
}

/* The page picks the daily puzzle by position, so the order must not change between rebuilds. */
export function buildPuzzles(answers) {
  const wordCountByBits = new Map();
  const letterSets = new Set();
  for (const word of answers) {
    const bits = letterBits(word);
    wordCountByBits.set(bits, (wordCountByBits.get(bits) || 0) + 1);
    if (new Set(word).size === PUZZLE_LETTERS) {
      letterSets.add([...new Set(word)].sort().join(""));
    }
  }

  const puzzles = [];
  for (const letters of letterSets) {
    const setBits = letterBits(letters);
    for (const lead of letters) {
      const leadBit = letterBits(lead);
      let answerCount = 0;
      for (const [bits, wordCount] of wordCountByBits) {
        if ((bits & ~setBits) === 0 && (bits & leadBit) !== 0) {
          answerCount += wordCount;
        }
      }
      if (answerCount >= FEWEST_ANSWERS && answerCount <= MOST_ANSWERS) {
        /* Lead letter first, then the other six. */
        puzzles.push(lead + letters.replace(lead, ""));
      }
    }
  }
  return puzzles;
}

export function buildData({ commonWords, rareWords, blocked }) {
  const candidates = new Set([...commonWords, ...rareWords].filter(fitsTheGame));
  assertAllBlockedWordsExist(blocked, candidates);
  const isAllowed = (word) => fitsTheGame(word) && !blocked.has(word);
  const answers = [...commonWords].filter(isAllowed).sort();
  const answerSet = new Set(answers);
  const rare = [...rareWords].filter((word) => isAllowed(word) && !answerSet.has(word)).sort();
  /* The page's keys: c is answers, x is rare finds, p is puzzles. */
  return { c: answers.join(" "), x: rare.join(" "), p: buildPuzzles(answers).join(" ") };
}

export function readData(html) {
  const json = readBetween(html, DATA_START, DATA_END);
  if (json === null || !json.startsWith("{") || !json.endsWith("}")) {
    throw new Error("index.html has no `var DATA = {...};` line to read.");
  }
  return JSON.parse(json);
}

export function writeData(html, data) {
  readData(html);
  return writeBetween(html, DATA_START, DATA_END, JSON.stringify(data));
}
