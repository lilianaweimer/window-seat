import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { checkOrRewritePage } from "./build-script.mjs";
import { makeTemporaryFolder } from "./temporary-folder-test-helpers.mjs";

function checkOrRewriteInFolder(testContext, { newPage, checkOnly }) {
  const pagePath = path.join(makeTemporaryFolder(testContext), "index.html");
  fs.writeFileSync(pagePath, "old page");
  const exitCodeBefore = process.exitCode;
  testContext.after(() => {
    process.exitCode = exitCodeBefore;
  });
  testContext.mock.method(console, "log", () => {});
  testContext.mock.method(console, "error", () => {});
  checkOrRewritePage({ pagePath, page: "old page", newPage, summary: "1 word", checkOnly });
  const result = { written: fs.readFileSync(pagePath, "utf8"), exitCode: process.exitCode };
  process.exitCode = exitCodeBefore;
  return result;
}

test("a page that is already up to date is left alone and is not a failure", (testContext) => {
  for (const checkOnly of [true, false]) {
    const result = checkOrRewriteInFolder(testContext, { newPage: "old page", checkOnly });
    assert.deepEqual(result, { written: "old page", exitCode: undefined });
  }
});

test("a check on an out-of-date page fails without writing", (testContext) => {
  const result = checkOrRewriteInFolder(testContext, { newPage: "new page", checkOnly: true });
  assert.deepEqual(result, { written: "old page", exitCode: 1 });
});

test("a build writes the new page", (testContext) => {
  const result = checkOrRewriteInFolder(testContext, { newPage: "new page", checkOnly: false });
  assert.deepEqual(result, { written: "new page", exitCode: undefined });
});
