import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { loadWordlist, parseBlocklist, wordsInTiers } from "./scowl.mjs";

const FAKE_WORDLIST = {
  "english/10": ["cloud", "sky"],
  "english/35": ["nimbus", "Paris", "can't"],
  "english/70": ["virga"],
  "english/american/10": ["airplane"],
  "english/british/10": ["aeroplane"],
  english: ["cloud", "sky", "nimbus", "virga", "everything"],
};

test("loadWordlist says how to install the package when it is missing", () => {
  const emptyFolder = fs.mkdtempSync(path.join(os.tmpdir(), "no-wordlist-"));
  assert.throws(() => loadWordlist(emptyFolder), /npm install wordlist-english/);
});

test("wordsInTiers keeps only the asked dialects and tiers", () => {
  const words = wordsInTiers(FAKE_WORDLIST, { dialects: ["english", "american"], maxTier: 35 });
  assert.deepEqual([...words].sort(), ["airplane", "cloud", "nimbus", "sky"]);
});

test("wordsInTiers leaves out names and words with punctuation", () => {
  const words = wordsInTiers(FAKE_WORDLIST, { dialects: ["english"], maxTier: 35 });
  assert.equal(words.has("Paris"), false);
  assert.equal(words.has("can't"), false);
});

test("wordsInTiers can start above the commonest tier", () => {
  const words = wordsInTiers(FAKE_WORDLIST, { dialects: ["english"], minTier: 35, maxTier: 70 });
  assert.deepEqual([...words].sort(), ["nimbus", "virga"]);
});

test("wordsInTiers ignores the untiered lists, so a word's tier is never lost", () => {
  const words = wordsInTiers(FAKE_WORDLIST, { dialects: ["english"], maxTier: 70 });
  assert.equal(words.has("everything"), false);
});

test("wordsInTiers fails loudly when nothing matches", () => {
  assert.throws(
    () => wordsInTiers(FAKE_WORDLIST, { dialects: ["klingon"], maxTier: 70 }),
    /No words/,
  );
  assert.throws(() => wordsInTiers({}, { dialects: ["english"], maxTier: 70 }), /No words/);
});

test("parseBlocklist skips comments, blank lines, and stray spaces", () => {
  const blocked = parseBlocklist("# never the answer\n\n  storm \r\nsquall\n");
  assert.deepEqual([...blocked], ["storm", "squall"]);
});

test("parseBlocklist gives an empty set for an empty file", () => {
  assert.equal(parseBlocklist("").size, 0);
});
