/* Runs the two build scripts the way a person would, to check how they are wired up. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { loadWordlistIfInstalled } from "./scowl.mjs";

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
const GAMES = ["skywriting", "formation"];
const hasWordlist = loadWordlistIfInstalled() !== null;
const needsWordlist = hasWordlist ? {} : { skip: "wordlist-english is not installed" };

function makeScratchFolder(testContext) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "build-scripts-"));
  testContext.after(() => fs.rmSync(folder, { recursive: true }));
  return folder;
}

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

/* A copy of the tools and one game, with that game's page given different word data. */
function copyRepoWithStalePage(folder, game) {
  fs.cpSync(path.join(REPO_ROOT, "tools"), path.join(folder, "tools"), { recursive: true });
  const gameFolder = path.join(folder, "games", game);
  fs.cpSync(path.join(REPO_ROOT, "games", game), gameFolder, { recursive: true });
  const pagePath = path.join(gameFolder, "index.html");
  const stalePage = fs
    .readFileSync(pagePath, "utf8")
    .replace(/^( *var A = ")[a-z]{5}/m, "$1")
    .replace(/^( *var DATA = \{"c":")[a-z]+ /m, "$1");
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
    needsWordlist,
    (testContext) => {
      const folder = makeScratchFolder(testContext);
      const { pagePath, stalePage } = copyRepoWithStalePage(folder, game);
      const check = runNode([scriptPath(folder, game), "--check"], { WORDLIST: wordlistFolder() });
      assert.equal(check.status, 1);
      assert.match(check.output, /Run without --check to rewrite/);
      assert.equal(fs.readFileSync(pagePath, "utf8"), stalePage);

      const rebuild = runNode([scriptPath(folder, game)], { WORDLIST: wordlistFolder() });
      assert.equal(rebuild.status, 0);
      const original = fs.readFileSync(path.join(REPO_ROOT, "games", game, "index.html"), "utf8");
      assert.equal(fs.readFileSync(pagePath, "utf8"), original);
    },
  );
}

/* The scratch copy has no package of its own, so point it at the one this run found. */
function wordlistFolder() {
  return path.resolve(process.env.WORDLIST || REPO_ROOT);
}

test("a script run through a link still runs, and fails with a short message", (testContext) => {
  const folder = makeScratchFolder(testContext);
  const linkedRepo = path.join(folder, "linked-repo");
  fs.symlinkSync(REPO_ROOT, linkedRepo, "junction");
  const run = runNode([scriptPath(linkedRepo, "skywriting"), "--check"], { WORDLIST: folder });
  assert.equal(run.status, 1);
  assert.match(run.output, /npm install wordlist-english/);
  assert.doesNotMatch(run.output, /\n\s+at /);
});

test("DEBUG=1 shows where a failure came from", (testContext) => {
  const folder = makeScratchFolder(testContext);
  const environment = { WORDLIST: folder, DEBUG: "1" };
  const run = runNode([scriptPath(REPO_ROOT, "skywriting"), "--check"], environment);
  assert.equal(run.status, 1);
  assert.match(run.output, /\n\s+at /);
});
