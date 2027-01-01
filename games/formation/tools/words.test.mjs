import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { gameFiles } from "../../../tools/build-script.mjs";
import { LOWERCASE_LETTERS_ONLY } from "../../../tools/word-data-constants.mjs";
import { installedWordlist, NEEDS_WORDLIST } from "../../../tools/wordlist-test-helpers.mjs";
import { buildFromScowl } from "./build.mjs";
import {
  buildData,
  buildPuzzles,
  FEWEST_ANSWERS,
  fitsTheGame,
  MOST_ANSWERS,
  PUZZLE_LETTERS,
  readData,
  writeData,
} from "./words.mjs";

const PAGE = fs.readFileSync(gameFiles(import.meta.url).pagePath, "utf8");
const TINY_PAGE = '<script>\nvar DATA = {"c":"able","x":"","p":""};\nvar KEY = "k";\n</script>';
const FULL_FORMATION = "abcdefg";

/* The full-formation word plus enough made-up words that use only A and B to reach a count. */
function answersUsingLeadA(total) {
  const words = [FULL_FORMATION];
  for (let extraLetters = 0; words.length < total; extraLetters++) {
    words.push("ab" + "ab".repeat(extraLetters) + "a");
  }
  return words.sort();
}

test("fitsTheGame wants four letters or more, no S, and at most seven different letters", () => {
  assert.equal(fitsTheGame("able"), true);
  assert.equal(fitsTheGame("abl"), false);
  assert.equal(fitsTheGame("sable"), false);
  assert.equal(fitsTheGame("abcdefg"), true);
  assert.equal(fitsTheGame("abcdefgh"), false);
  assert.equal(fitsTheGame(""), false);
});

test("buildPuzzles gives nothing when no word uses seven different letters", () => {
  assert.deepEqual(buildPuzzles([]), []);
  assert.deepEqual(buildPuzzles(["able", "cable", "fable"]), []);
});

test("a word with a letter from outside the puzzle is not counted as an answer", () => {
  const oneShort = answersUsingLeadA(FEWEST_ANSWERS - 1);
  assert.deepEqual(buildPuzzles([...oneShort, "abha"].sort()), []);
});

test("a puzzle's letters are put in alphabet order, however its word spells them", () => {
  const answers = answersUsingLeadA(FEWEST_ANSWERS).filter((word) => word !== FULL_FORMATION);
  assert.deepEqual(buildPuzzles([...answers, "gfedcba"].sort()), ["abcdefg", "bacdefg"]);
});

test("a lead letter is offered at exactly the fewest answers and not one below", () => {
  assert.deepEqual(buildPuzzles(answersUsingLeadA(FEWEST_ANSWERS - 1)), []);
  const puzzles = buildPuzzles(answersUsingLeadA(FEWEST_ANSWERS));
  assert.deepEqual(puzzles, ["abcdefg", "bacdefg"]);
});

test("a lead letter is dropped once it has more than the most answers", () => {
  assert.equal(buildPuzzles(answersUsingLeadA(MOST_ANSWERS)).length, 2);
  assert.deepEqual(buildPuzzles(answersUsingLeadA(MOST_ANSWERS + 1)), []);
});

test("buildData keeps blocked words out of both lists and answers out of the rare list", () => {
  const data = buildData({
    commonWords: new Set(["able", "cable", "doom", "sable", "axe"]),
    rareWords: new Set(["able", "abaft", "gloom"]),
    blocked: new Set(["doom", "gloom"]),
  });
  assert.deepEqual(data, { c: "able cable", x: "abaft", p: "" });
});

test("readData fails when the data line is missing or broken", () => {
  assert.throws(() => readData("<p>no script</p>"), /no `var DATA/);
  assert.throws(() => readData('var DATA = {"c":"able",};'), SyntaxError);
  for (const notAnObject of [
    "var DATA = null;",
    "var DATA = ;",
    "var DATA = [{}];",
    "var DATA = {} + 1;",
  ]) {
    assert.throws(() => readData(notAnObject), /no `var DATA/, notAnObject);
  }
});

test("writeData changes only the data line", () => {
  const rewritten = writeData(TINY_PAGE, { c: "cable", x: "$1", p: "" });
  const expected = '<script>\nvar DATA = {"c":"cable","x":"$1","p":""};\nvar KEY = "k";\n</script>';
  assert.equal(rewritten, expected);
});

test("writeData refuses a page it can't find the data in", () => {
  assert.throws(() => writeData("", { c: "", x: "", p: "" }), /no `var DATA/);
});

test("every puzzle in index.html is seven different letters and has a full-formation word", () => {
  const data = readData(PAGE);
  const answers = data.c.split(" ");
  const puzzles = data.p.split(" ");
  assert.deepEqual(answers, [...answers].sort());
  assert.equal(new Set(puzzles).size, puzzles.length);
  const fullFormations = new Set();
  for (const word of answers) {
    assert.equal(fitsTheGame(word), true, word);
    if (new Set(word).size === PUZZLE_LETTERS) {
      fullFormations.add([...new Set(word)].sort().join(""));
    }
  }
  for (const puzzle of puzzles) {
    assert.equal(puzzle.length, PUZZLE_LETTERS, puzzle);
    assert.match(puzzle, LOWERCASE_LETTERS_ONLY);
    assert.equal(puzzle.includes("s"), false, puzzle);
    assert.equal(new Set(puzzle).size, PUZZLE_LETTERS, puzzle);
    assert.equal(fullFormations.has([...puzzle].sort().join("")), true, puzzle);
  }
});

test("a rebuild from SCOWL gives exactly the data in index.html", NEEDS_WORDLIST, () => {
  assert.deepEqual(buildFromScowl(installedWordlist), readData(PAGE));
});

test("a blocklist entry that matches no word is reported, not ignored", () => {
  const words = {
    commonWords: new Set(["able"]),
    rareWords: new Set(),
    blocked: new Set(["abel"]),
  };
  assert.throws(() => buildData(words), /match no word: abel/);
});

test("the data line is still found when the page is indented", () => {
  const indented = TINY_PAGE.replace("var DATA", "  var DATA");
  assert.equal(readData(indented).c, "able");
  const written = writeData(indented, { c: "bale", x: "", p: "" });
  assert.equal(written.includes('\n  var DATA = {"c":"bale"'), true);
});
