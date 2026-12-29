/* How to run this is in the README, under "Rebuilding a game's word data". */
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
import { buildLists, readLists, writeLists } from "./words.mjs";

const TOOLS_FOLDER = path.dirname(fileURLToPath(import.meta.url));
const PAGE_PATH = path.join(TOOLS_FOLDER, "..", "index.html");
const DIALECTS = ["english", "american"];
const HARDEST_ANSWER_TIER = 35;
const HARDEST_GUESS_TIER = 70;

export function buildFromScowl(wordlist) {
  const blocklistText = fs.readFileSync(path.join(TOOLS_FOLDER, "blocklist.txt"), "utf8");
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
  const current = readLists(page);
  const summary = `${lists.answers.length} answers, ${lists.extras.length} extra guesses`;
  const isUpToDate =
    current.answers.join() === lists.answers.join() &&
    current.extras.join() === lists.extras.join();

  if (isUpToDate) {
    console.log(`${summary}. index.html is already up to date.`);
  } else if (checkOnly) {
    console.error(`${summary}. index.html has different lists. Run without --check to rewrite.`);
    process.exitCode = 1;
  } else {
    fs.writeFileSync(PAGE_PATH, writeLists(page, lists));
    console.log(`${summary}. Updated index.html.`);
  }
}

runWhenCalledDirectly(import.meta.url, main);
