/* Reads SCOWL from the wordlist-english package, which stays outside the repo. See the README. */
import { createRequire } from "node:module";
import path from "node:path";
import { COMMONEST_TIER, LOWERCASE_LETTERS_ONLY, REPO_ROOT } from "./word-data-constants.mjs";

const NOT_INSTALLED = "WORDLIST_NOT_INSTALLED";

export function loadWordlist(folder = process.env.WORDLIST || REPO_ROOT) {
  const requireFromFolder = createRequire(path.join(path.resolve(folder), "package.json"));
  let packagePath;
  try {
    packagePath = requireFromFolder.resolve("wordlist-english");
  } catch (error) {
    const notInstalled = new Error(
      `The word list package was not found from ${path.resolve(folder)}. ` +
        'Run "npm install wordlist-english@1.2.1" in any folder, then run this again with ' +
        "WORDLIST=<that folder>.",
      { cause: error },
    );
    notInstalled.code = NOT_INSTALLED;
    throw notInstalled;
  }
  /* Loaded outside the try, so a package that is there but broken shows its own error. */
  return requireFromFolder(packagePath);
}

/* Keys look like "english/35" and "english/american/35". "english" is what all dialects share. */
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

/* Null lets tests skip when the package is absent. A wrong WORDLIST is a mistake, and throws. */
export function loadWordlistIfInstalled() {
  try {
    return loadWordlist();
  } catch (error) {
    if (process.env.WORDLIST || error.code !== NOT_INSTALLED) {
      throw error;
    }
    return null;
  }
}

export function parseBlocklist(text) {
  const lines = text.split("\n").map((line) => line.trim());
  return new Set(lines.filter((line) => line !== "" && !line.startsWith("#")));
}

/* A blocklist entry that matches no word does nothing, which usually means a typo. */
export function assertAllBlockedWordsExist(blocked, candidateWords) {
  const unknown = [...blocked].filter((word) => !candidateWords.has(word));
  if (unknown.length > 0) {
    throw new Error(`blocklist.txt has entries that match no word: ${unknown.join(", ")}`);
  }
}
