import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  assertAllBlockedWordsExist,
  isCheckOnly,
  loadWordlist,
  loadWordlistIfInstalled,
  parseBlocklist,
  wordsInTiers,
} from "./scowl.mjs";

const FAKE_WORDLIST = {
  "english/10": ["cloud", "sky"],
  "english/35": ["nimbus", "Paris", "can't"],
  "english/70": ["virga"],
  "english/american/10": ["airplane"],
  "english/british/10": ["aeroplane"],
  english: ["cloud", "sky", "nimbus", "virga", "everything"],
};

function makeEmptyFolder(testContext) {
  const emptyFolder = fs.mkdtempSync(path.join(os.tmpdir(), "no-wordlist-"));
  testContext.after(() => fs.rmSync(emptyFolder, { recursive: true }));
  return emptyFolder;
}

test("loadWordlist says how to install the package when it is missing", (testContext) => {
  assert.throws(() => loadWordlist(makeEmptyFolder(testContext)), /npm install wordlist-english/);
});

test("a WORDLIST that points at the wrong folder fails instead of skipping tests", (testContext) => {
  const before = process.env.WORDLIST;
  testContext.after(() => {
    if (before === undefined) {
      delete process.env.WORDLIST;
    } else {
      process.env.WORDLIST = before;
    }
  });
  process.env.WORDLIST = makeEmptyFolder(testContext);
  assert.throws(() => loadWordlistIfInstalled(), /npm install wordlist-english/);
});

test("a build script run through a link still runs, and fails with a short message", (testContext) => {
  const emptyFolder = makeEmptyFolder(testContext);
  const linkedRepo = path.join(emptyFolder, "linked-repo");
  fs.symlinkSync(fileURLToPath(new URL("..", import.meta.url)), linkedRepo);
  const script = path.join(linkedRepo, "games", "skywriting", "tools", "build.mjs");
  const environment = { ...process.env, WORDLIST: emptyFolder };
  const run = spawnSync(process.execPath, [script, "--check"], { env: environment });
  assert.equal(run.status, 1);
  assert.match(run.stderr.toString(), /npm install wordlist-english/);
  assert.doesNotMatch(run.stderr.toString(), /\n\s+at /);
});

test("only --check is accepted, so a typo can't rewrite the page", () => {
  assert.equal(isCheckOnly([]), false);
  assert.equal(isCheckOnly(["--check"]), true);
  assert.throws(() => isCheckOnly(["--chekc"]), /Unknown argument: --chekc/);
  assert.throws(() => isCheckOnly(["--check", "extra"]), /Unknown argument: extra/);
});

test("blocklist entries must each match a word", () => {
  const words = new Set(["storm", "squall"]);
  assert.doesNotThrow(() => assertAllBlockedWordsExist(new Set(), words));
  assert.doesNotThrow(() => assertAllBlockedWordsExist(new Set(["storm"]), words));
  assert.throws(
    () => assertAllBlockedWordsExist(new Set(["strom", "Squall"]), words),
    /strom, Squall/,
  );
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
