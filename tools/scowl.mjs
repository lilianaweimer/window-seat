/* Reads SCOWL word lists from the npm package wordlist-english, for the tools that build a
   game's word data. The package is not part of this repo, and the site never loads it.

     npm install wordlist-english@1.2.1                    in any folder outside the repo
     WORDLIST=<that folder> node games/<slug>/tools/build.mjs

   Without WORDLIST, the package is looked for from the repo root. */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const LOWERCASE_LETTERS_ONLY = /^[a-z]+$/;
const COMMONEST_TIER = 10;
const NOT_INSTALLED = "WORDLIST_NOT_INSTALLED";

/* SCOWL sorts words into tiers by how common they are: 10 is everyday words, 70 is obscure.
   The package keys its lists like "english/35" and "english/american/35". */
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

/* For tests that need the real word lists. Gives null when WORDLIST isn't set and the package
   isn't installed, so those tests can be skipped. A WORDLIST that points at the wrong folder is
   a mistake, and still throws. */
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

/* A blocklist file has one word per line. Blank lines and lines starting with # are skipped.
   A comment has to be on its own line. */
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

/* The build scripts take one optional argument. Anything else is likely a typo of it, and
   must not fall through to rewriting the page. */
export function isCheckOnly(scriptArguments) {
  const unknown = scriptArguments.filter((argument) => argument !== "--check");
  if (unknown.length > 0) {
    throw new Error(`Unknown argument: ${unknown.join(" ")}. The only option is --check.`);
  }
  return scriptArguments.includes("--check");
}

/* Runs a build script's main function when the file is run directly, not when it is imported.
   Paths are compared after following links, so running through a symlink still works. */
export function runWhenCalledDirectly(scriptUrl, main) {
  if (!wasCalledDirectly(fileURLToPath(scriptUrl))) {
    return;
  }
  try {
    main(process.argv.slice(2));
  } catch (error) {
    /* Most failures here are a missing package or a typo, where the message is the whole
       story. DEBUG=1 shows where an unexpected one came from. */
    console.error(process.env.DEBUG ? error : `${error.message} (Set DEBUG=1 for details.)`);
    process.exitCode = 1;
  }
}

function wasCalledDirectly(scriptPath) {
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(scriptPath);
  } catch {
    /* Node was started without a script file, for example with -e, so this is an import. */
    return false;
  }
}
