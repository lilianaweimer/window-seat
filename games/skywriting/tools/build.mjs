/* How to run this is in the README, under "Rebuilding a game's word data". */
import fs from "node:fs";
import { parseBlocklist } from "../../../tools/blocklist.mjs";
import {
  checkOrRewritePage,
  gameFiles,
  isCheckOnly,
  runWhenCalledDirectly,
} from "../../../tools/build-script.mjs";
import { loadWordlist, wordsInTiers } from "../../../tools/scowl.mjs";
import { DIALECTS, HARDEST_ANSWER_TIER } from "../../../tools/word-data-constants.mjs";
import { buildLists, writeLists } from "./words.mjs";

const { pagePath: PAGE_PATH, blocklistPath: BLOCKLIST_PATH } = gameFiles(import.meta.url);
const HARDEST_GUESS_TIER = 70;

export function buildFromScowl(wordlist) {
  const blocklistText = fs.readFileSync(BLOCKLIST_PATH, "utf8");
  return buildLists({
    commonWords: wordsInTiers(wordlist, { dialects: DIALECTS, maxTier: HARDEST_ANSWER_TIER }),
    allWords: wordsInTiers(wordlist, { dialects: DIALECTS, maxTier: HARDEST_GUESS_TIER }),
    blocked: parseBlocklist(blocklistText),
  });
}

function main(scriptArguments) {
  const checkOnly = isCheckOnly(scriptArguments);
  const lists = buildFromScowl(loadWordlist());
  const page = fs.readFileSync(PAGE_PATH, "utf8");
  const summary = `${lists.answers.length} answers, ${lists.extras.length} extra guesses`;
  const newPage = writeLists(page, lists);
  checkOrRewritePage({ pagePath: PAGE_PATH, page, newPage, summary, checkOnly });
}

runWhenCalledDirectly(import.meta.url, main);
