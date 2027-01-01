import assert from "node:assert/strict";
import { test } from "node:test";
import { assertAllBlockedWordsExist, parseBlocklist } from "./blocklist.mjs";

test("blocklist entries must each match a word", () => {
  const words = new Set(["storm", "squall"]);
  assert.doesNotThrow(() => assertAllBlockedWordsExist(new Set(), words));
  assert.doesNotThrow(() => assertAllBlockedWordsExist(new Set(["storm"]), words));
  assert.throws(
    () => assertAllBlockedWordsExist(new Set(["strom", "Squall"]), words),
    /strom, Squall/,
  );
});

test("parseBlocklist skips comments, blank lines, and stray spaces", () => {
  const blocked = parseBlocklist("# never the answer\n\n  storm \r\nsquall\n");
  assert.deepEqual([...blocked], ["storm", "squall"]);
});

test("parseBlocklist gives an empty set for an empty file", () => {
  assert.equal(parseBlocklist("").size, 0);
});
