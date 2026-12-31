import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { loadWordlistIfInstalled, LOWERCASE_LETTERS_ONLY } from "../../../tools/scowl.mjs";
import { buildFromScowl } from "./build.mjs";
import {
  buildLists,
  isSimplePastTense,
  isSimplePlural,
  readLists,
  writeLists,
  WORD_LENGTH,
} from "./words.mjs";

const PAGE = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const TINY_PAGE =
  '<script>\n  var A = "cloudstorm";\n  var X = "gusts";\n  var KEY = "k";\n</script>';
const COMMON = new Set(["bird", "birds", "box", "boxes", "glass", "bonus", "bake", "baked", "aim"]);

test("a plural counts only when its singular is a common word", () => {
  assert.equal(isSimplePlural("birds", COMMON), true);
  assert.equal(isSimplePlural("boxes", COMMON), true);
  assert.equal(isSimplePlural("cries", COMMON), false);
});

test("an -es ending is only stripped from a word that ends in es", () => {
  assert.equal(isSimplePlural("birds", new Set(["bir"])), false);
});

test("words ending in ss, us, or is are never treated as plurals", () => {
  const withStems = new Set(["glas", "bonu", "basi"]);
  for (const word of ["glass", "bonus", "basis"]) {
    assert.equal(isSimplePlural(word, withStems), false, word);
  }
});

test("a past tense counts only when its verb is a common word", () => {
  assert.equal(isSimplePastTense("baked", COMMON), true);
  assert.equal(isSimplePastTense("aimed", COMMON), true);
  assert.equal(isSimplePastTense("speed", COMMON), false);
});

test("buildLists keeps plurals, past tenses, and blocked words as guesses only", () => {
  const commonWords = new Set(["cloud", "bird", "birds", "bake", "baked", "storm", "sky"]);
  const allWords = new Set([...commonWords, "virga", "cumulus"]);
  const lists = buildLists({ commonWords, allWords, blocked: new Set(["storm"]) });
  assert.deepEqual(lists.answers, ["cloud"]);
  assert.deepEqual(lists.extras, ["baked", "birds", "storm", "virga"]);
});

test("buildLists gives empty lists when there are no words", () => {
  const lists = buildLists({ commonWords: new Set(), allWords: new Set(), blocked: new Set() });
  assert.deepEqual(lists, { answers: [], extras: [] });
});

test("readLists splits the joined strings into words", () => {
  assert.deepEqual(readLists(TINY_PAGE), { answers: ["cloud", "storm"], extras: ["gusts"] });
});

test("readLists fails when a list line is missing", () => {
  assert.throws(() => readLists('<script>\n  var A = "cloud";\n</script>'), /no `var A/);
  assert.throws(() => readLists(""), /no `var A/);
});

test("readLists fails when a list line holds anything but lowercase letters", () => {
  for (const badList of ["CLOUDstorm", "cloud-torm", 'cloud"; var B = "storm']) {
    assert.throws(() => readLists(TINY_PAGE.replace("cloudstorm", badList)), /no `var A/, badList);
  }
});

test("readLists accepts an empty list", () => {
  assert.deepEqual(readLists(TINY_PAGE.replace("gusts", "")).extras, []);
});

test("readLists fails when a list is not whole words", () => {
  assert.throws(() => readLists(TINY_PAGE.replace("gusts", "gust")), /not whole words/);
});

test("writeLists changes only the two list lines", () => {
  const rewritten = writeLists(TINY_PAGE, { answers: ["windy"], extras: [] });
  assert.equal(
    rewritten,
    '<script>\n  var A = "windy";\n  var X = "";\n  var KEY = "k";\n</script>',
  );
});

test("writeLists refuses a page it can't find the lists in", () => {
  assert.throws(() => writeLists("<p>no script</p>", { answers: [], extras: [] }), /no `var A/);
});

test("the lists in index.html are sorted, the right length, and don't overlap", () => {
  const { answers, extras } = readLists(PAGE);
  assert.ok(answers.length > 0 && extras.length > 0);
  assert.deepEqual(answers, [...answers].sort());
  assert.deepEqual(extras, [...extras].sort());
  const answerSet = new Set(answers);
  assert.equal(answerSet.size, answers.length);
  assert.equal(new Set(extras).size, extras.length);
  for (const word of [...answers, ...extras]) {
    assert.equal(word.length, WORD_LENGTH, word);
    assert.match(word, LOWERCASE_LETTERS_ONLY);
  }
  assert.deepEqual(
    extras.filter((word) => answerSet.has(word)),
    [],
  );
});

const wordlist = loadWordlistIfInstalled();
const skipReason = wordlist ? false : "wordlist-english is not installed (see tools/scowl.mjs)";

test("a rebuild from SCOWL gives exactly the lists in index.html", { skip: skipReason }, () => {
  assert.deepEqual(buildFromScowl(wordlist), readLists(PAGE));
});

test("a blocklist entry that matches no word is reported, not ignored", () => {
  const words = { commonWords: new Set(["cloud"]), allWords: new Set(["cloud"]) };
  assert.throws(
    () => buildLists({ ...words, blocked: new Set(["clood"]) }),
    /match no word: clood/,
  );
  assert.throws(
    () => buildLists({ ...words, blocked: new Set(["Cloud"]) }),
    /match no word: Cloud/,
  );
});

test("a dollar sign in a list is written as it is, not read as a pattern", () => {
  const written = writeLists(TINY_PAGE, { answers: ["$1$2x"], extras: [] });
  assert.equal(written.includes('var A = "$1$2x";'), true);
});
