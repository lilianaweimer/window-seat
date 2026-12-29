/* Rebuilds Formation's word lists and puzzles from SCOWL and writes them into ../index.html.

     node games/formation/tools/build.mjs           rewrite the data line
     node games/formation/tools/build.mjs --check   only say whether it is up to date

   tools/scowl.mjs says how to get the word list package. The game itself has no build step.
   This only needs running again after a change to blocklist.txt or to the rules in words.mjs. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  isCheckOnly,
  loadWordlist,
  parseBlocklist,
  runWhenCalledDirectly,
  wordsInTiers,
} from "../../../tools/scowl.mjs";
import { buildData, readData, writeData } from "./words.mjs";

const TOOLS_FOLDER = path.dirname(fileURLToPath(import.meta.url));
const PAGE_PATH = path.join(TOOLS_FOLDER, "..", "index.html");
const DIALECTS = ["english", "american"];
const HARDEST_ANSWER_TIER = 35;
const EASIEST_RARE_TIER = 40;
const HARDEST_RARE_TIER = 60;

export function buildFromScowl(wordlist) {
  const blocklistText = fs.readFileSync(path.join(TOOLS_FOLDER, "blocklist.txt"), "utf8");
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

  if (JSON.stringify(readData(page)) === JSON.stringify(data)) {
    console.log(`${summary}. index.html is already up to date.`);
  } else if (checkOnly) {
    console.error(`${summary}. index.html has different data. Run without --check to rewrite.`);
    process.exitCode = 1;
  } else {
    fs.writeFileSync(PAGE_PATH, writeData(page, data));
    console.log(`${summary}. Updated index.html.`);
  }
}

runWhenCalledDirectly(import.meta.url, main);
