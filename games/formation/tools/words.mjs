import { readBetween, writeBetween } from "../../../tools/page-line.mjs";
import { assertAllBlockedWordsExist } from "../../../tools/blocklist.mjs";

export const PUZZLE_LETTERS = 7;
const SHORTEST_WORD = 4;
// A lead letter is only offered when it gives a game that is neither thin nor endless.
export const FEWEST_ANSWERS = 18;
export const MOST_ANSWERS = 55;

const DATA_START = "var DATA = ";
const DATA_END = ";";

/* No S, because adding one to every noun and verb would make the answer lists dull. */
export function fitsTheGame(word) {
  return (
    word.length >= SHORTEST_WORD && !word.includes("s") && new Set(word).size <= PUZZLE_LETTERS
  );
}

function distinctLetters(word) {
  return [...new Set(word)].sort().join("");
}

/* The page picks the daily puzzle by position, so the order must not change between rebuilds. */
export function buildPuzzles(answers) {
  const wordCountByLetters = new Map();
  const fullLetterSets = new Set();
  for (const word of answers) {
    const letters = distinctLetters(word);
    wordCountByLetters.set(letters, (wordCountByLetters.get(letters) || 0) + 1);
    if (letters.length === PUZZLE_LETTERS) {
      fullLetterSets.add(letters);
    }
  }

  const puzzles = [];
  for (const puzzleLetters of fullLetterSets) {
    const answerCountByLead = countAnswersByLead(puzzleLetters, wordCountByLetters);
    for (const lead of puzzleLetters) {
      const answerCount = answerCountByLead.get(lead) || 0;
      if (answerCount >= FEWEST_ANSWERS && answerCount <= MOST_ANSWERS) {
        /* Lead letter first, then the other six. */
        puzzles.push(lead + puzzleLetters.replace(lead, ""));
      }
    }
  }
  return puzzles;
}

/* A word is an answer for a lead letter when it uses only the puzzle's letters, lead included. */
function countAnswersByLead(puzzleLetters, wordCountByLetters) {
  const answerCountByLead = new Map();
  for (const [letters, wordCount] of wordCountByLetters) {
    if (![...letters].every((letter) => puzzleLetters.includes(letter))) {
      continue;
    }
    for (const letter of letters) {
      answerCountByLead.set(letter, (answerCountByLead.get(letter) || 0) + wordCount);
    }
  }
  return answerCountByLead;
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
