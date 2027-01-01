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
import { buildData, writeData } from "./words.mjs";

const { pagePath: PAGE_PATH, blocklistPath: BLOCKLIST_PATH } = gameFiles(import.meta.url);
const EASIEST_RARE_TIER = 40;
const HARDEST_RARE_TIER = 60;

export function buildFromScowl(wordlist) {
  const blocklistText = fs.readFileSync(BLOCKLIST_PATH, "utf8");
  return buildData({
    commonWords: wordsInTiers(wordlist, { dialects: DIALECTS, maxTier: HARDEST_ANSWER_TIER }),
    rareWords: wordsInTiers(wordlist, {
      dialects: DIALECTS,
      minTier: EASIEST_RARE_TIER,
      maxTier: HARDEST_RARE_TIER,
    }),
    blocked: parseBlocklist(blocklistText),
  });
}

function main(scriptArguments) {
  const checkOnly = isCheckOnly(scriptArguments);
  const data = buildFromScowl(loadWordlist());
  const page = fs.readFileSync(PAGE_PATH, "utf8");
  const countWords = (joined) => joined.split(" ").filter(Boolean).length;
  const summary =
    `${countWords(data.c)} answers, ${countWords(data.x)} rare words, ` +
    `${countWords(data.p)} puzzles`;

  const newPage = writeData(page, data);
  checkOrRewritePage({ pagePath: PAGE_PATH, page, newPage, summary, checkOnly });
}

runWhenCalledDirectly(import.meta.url, main);
