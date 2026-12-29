/* How Formation's word lists and puzzles are chosen. build.mjs feeds this with SCOWL words.

   A puzzle is seven different letters with one lead letter that every answer must use. */
import { assertAllBlockedWordsExist } from "../../../tools/scowl.mjs";

export const PUZZLE_LETTERS = 7;
export const SHORTEST_WORD = 4;
// A lead letter is only offered when it gives a game that is neither thin nor endless.
export const FEWEST_ANSWERS = 18;
export const MOST_ANSWERS = 55;

const DATA_LINE = /^( *var DATA = )(\{.*\})(;)$/m;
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

/* Every lead letter of every seven-letter set that some answer uses in full. Sets come in the
   order their first full-formation word appears in the answers, and leads in letter order.
   The page picks the daily puzzle by its place in this list, so the order has to be the same
   on every rebuild. A change that adds or removes a puzzle still moves the daily puzzle. */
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
        puzzles.push(lead + letters.replace(lead, ""));
      }
    }
  }
  return puzzles;
}

/* commonWords become the answers. rareWords are accepted as bonus "rare finds" and never
   needed. blocked words are in neither list. */
export function buildData({ commonWords, rareWords, blocked }) {
  const candidates = new Set([...commonWords, ...rareWords].filter(fitsTheGame));
  assertAllBlockedWordsExist(blocked, candidates);
  const isAllowed = (word) => fitsTheGame(word) && !blocked.has(word);
  const answers = [...commonWords].filter(isAllowed).sort();
  const answerSet = new Set(answers);
  const rare = [...rareWords].filter((word) => isAllowed(word) && !answerSet.has(word)).sort();
  return { c: answers.join(" "), x: rare.join(" "), p: buildPuzzles(answers).join(" ") };
}

/* The page keeps everything on one line: var DATA = {"c": answers, "x": rare, "p": puzzles}; */
export function readData(html) {
  const match = html.match(DATA_LINE);
  if (!match) {
    throw new Error("index.html has no `var DATA = {...};` line to read.");
  }
  return JSON.parse(match[2]);
}

export function writeData(html, data) {
  readData(html);
  return html.replace(
    DATA_LINE,
    (line, before, json, after) => before + JSON.stringify(data) + after,
  );
}
