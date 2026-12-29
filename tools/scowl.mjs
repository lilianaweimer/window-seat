/* Reads SCOWL word lists from the npm package wordlist-english, for the tools that build a
   game's word data. The package is not part of this repo, and the site never loads it.

     npm install wordlist-english                          in any folder
     WORDLIST=<that folder> node games/<slug>/tools/build.mjs

   Without WORDLIST, the package is looked for from the repo root. */
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const LOWERCASE_LETTERS_ONLY = /^[a-z]+$/;
const COMMONEST_TIER = 10;

/* SCOWL sorts words into tiers by how common they are: 10 is everyday words, 70 is obscure.
   The package keys its lists like "english/35" and "english/american/35". */
export function loadWordlist(folder = process.env.WORDLIST || REPO_ROOT) {
  const requireFromFolder = createRequire(path.join(path.resolve(folder), "package.json"));
  try {
    return requireFromFolder("wordlist-english");
  } catch (error) {
    if (error.code !== "MODULE_NOT_FOUND") {
      throw error;
    }
    throw new Error(
      `The word list package was not found from ${path.resolve(folder)}. ` +
        'Run "npm install wordlist-english" in any folder, then run this again with ' +
        "WORDLIST=<that folder>.",
      { cause: error },
    );
  }
}

/* Every all-lowercase word in the given dialects, from minTier up to and including maxTier.
   The dialect "english" is the words that every dialect shares. */
export function wordsInTiers(wordlist, { dialects, minTier = COMMONEST_TIER, maxTier }) {
  const words = new Set();
  for (const [key, list] of Object.entries(wordlist)) {
    const tierStart = key.lastIndexOf("/");
    const tier = Number(key.slice(tierStart + 1));
    const dialect = key.slice(0, tierStart).replace("english/", "");
    if (!dialects.includes(dialect) || !(tier >= minTier && tier <= maxTier)) {
      continue;
    }
    for (const word of list) {
      if (LOWERCASE_LETTERS_ONLY.test(word)) {
        words.add(word);
      }
    }
  }
  if (words.size === 0) {
    throw new Error(`No words found for ${dialects.join(", ")} in tiers ${minTier} to ${maxTier}.`);
  }
  return words;
}

/* A blocklist file has one word per line. Blank lines and lines starting with # are skipped. */
export function parseBlocklist(text) {
  const lines = text.split("\n").map((line) => line.trim());
  return new Set(lines.filter((line) => line !== "" && !line.startsWith("#")));
}
