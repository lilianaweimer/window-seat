import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { readData, writeData } from "../games/formation/tools/words.mjs";
import { readLists, writeLists } from "../games/skywriting/tools/words.mjs";
import { checkOrRewritePage, gameFiles, isCheckOnly } from "./build-script.mjs";
import { wordlistFolder } from "./scowl.mjs";
import { REPO_ROOT, WORDLIST_PACKAGE } from "./word-data-constants.mjs";
import { makeTemporaryFolder } from "./temporary-folder-test-helpers.mjs";
import { NEEDS_WORDLIST } from "./wordlist-test-helpers.mjs";

const STACK_TRACE_INDENT = "\n    at ";
const GAMES = ["skywriting", "formation"];

function scriptPath(repoFolder, game) {
  return path.join(repoFolder, "games", game, "tools", "build.mjs");
}

function runNode(nodeArguments, environment = {}) {
  const run = spawnSync(process.execPath, nodeArguments, {
    env: { ...process.env, DEBUG: "", ...environment },
    encoding: "utf8",
  });
  return { status: run.status, output: run.stdout + run.stderr };
}

const STALE_PAGE_MAKERS = {
  skywriting: (page) => {
    const lists = readLists(page);
    return writeLists(page, { ...lists, answers: lists.answers.slice(1) });
  },
  formation: (page) => {
    const data = readData(page);
    return writeData(page, { ...data, c: data.c.slice(data.c.indexOf(" ") + 1) });
  },
};

function copyRepoWithStalePage(folder, game) {
  fs.cpSync(path.join(REPO_ROOT, "tools"), path.join(folder, "tools"), { recursive: true });
  const gameFolder = path.join(folder, "games", game);
  fs.cpSync(path.join(REPO_ROOT, "games", game), gameFolder, { recursive: true });
  const { pagePath } = gameFiles(pathToFileURL(scriptPath(folder, game)).href);
  const stalePage = STALE_PAGE_MAKERS[game](fs.readFileSync(pagePath, "utf8"));
  fs.writeFileSync(pagePath, stalePage);
  return { pagePath, stalePage };
}

for (const game of GAMES) {
  test(`${game}: a mistyped --check stops before anything is read or written`, () => {
    const run = runNode([scriptPath(REPO_ROOT, game), "--chekc"]);
    assert.equal(run.status, 1);
    assert.match(run.output, /Unknown argument: --chekc/);
  });

  test(`${game}: importing the build script does not run it`, () => {
    const importIt = `import(${JSON.stringify(scriptPath(REPO_ROOT, game))})`;
    for (const nodeArguments of [
      ["-e", importIt],
      ["-e", importIt, "not-a-file"],
    ]) {
      assert.deepEqual(runNode(nodeArguments), { status: 0, output: "" });
    }
  });

  test(
    `${game}: --check reports a stale page and leaves it alone`,
    NEEDS_WORDLIST,
    (testContext) => {
      const folder = makeTemporaryFolder(testContext);
      const { pagePath, stalePage } = copyRepoWithStalePage(folder, game);
      const check = runNode([scriptPath(folder, game), "--check"], { WORDLIST: wordlistFolder() });
      assert.equal(check.status, 1);
      assert.match(check.output, /Run without --check to rewrite/);
      assert.equal(fs.readFileSync(pagePath, "utf8"), stalePage);

      const rebuild = runNode([scriptPath(folder, game)], { WORDLIST: wordlistFolder() });
      assert.equal(rebuild.status, 0);
      const originalPath = gameFiles(pathToFileURL(scriptPath(REPO_ROOT, game)).href).pagePath;
      const original = fs.readFileSync(originalPath, "utf8");
      assert.equal(fs.readFileSync(pagePath, "utf8"), original);
      const recheck = runNode([scriptPath(folder, game), "--check"], {
        WORDLIST: wordlistFolder(),
      });
      assert.equal(recheck.status, 0);
    },
  );
}

test("a script run through a link still runs, and fails with a short message", (testContext) => {
  const folder = makeTemporaryFolder(testContext);
  const linkedRepo = path.join(folder, "linked-repo");
  fs.symlinkSync(REPO_ROOT, linkedRepo, "junction");
  const run = runNode([scriptPath(linkedRepo, "skywriting"), "--check"], { WORDLIST: folder });
  assert.equal(run.status, 1);
  assert.equal(run.output.includes(`npm install ${WORDLIST_PACKAGE}`), true);
  assert.equal(run.output.includes(STACK_TRACE_INDENT), false);
});

test("DEBUG=1 shows where a failure came from", (testContext) => {
  const folder = makeTemporaryFolder(testContext);
  const environment = { WORDLIST: folder, DEBUG: "1" };
  const run = runNode([scriptPath(REPO_ROOT, "skywriting"), "--check"], environment);
  assert.equal(run.status, 1);
  assert.equal(run.output.includes(STACK_TRACE_INDENT), true);
});

test("only --check is accepted, so a typo can't rewrite the page", () => {
  assert.equal(isCheckOnly([]), false);
  assert.equal(isCheckOnly(["--check"]), true);
  assert.throws(() => isCheckOnly(["--chekc"]), /Unknown argument: --chekc/);
  assert.throws(() => isCheckOnly(["--check", "extra"]), /Unknown argument: extra/);
});

test("gameFiles finds the page and the blocklist from a build script's own location", () => {
  const gameFolder = path.resolve("/repo/games/skywriting");
  const files = gameFiles(pathToFileURL(path.join(gameFolder, "tools", "build.mjs")).href);
  assert.equal(files.pagePath, path.join(gameFolder, "index.html"));
  assert.equal(files.blocklistPath, path.join(gameFolder, "tools", "blocklist.txt"));
});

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
