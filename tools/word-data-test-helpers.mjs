import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadWordlistIfInstalled } from "./scowl.mjs";

export const installedWordlist = loadWordlistIfInstalled();
export const NEEDS_WORDLIST = installedWordlist
  ? {}
  : { skip: "wordlist-english is not installed" };

export function makeTemporaryFolder(testContext) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "word-data-test-"));
  testContext.after(() => fs.rmSync(folder, { recursive: true }));
  return folder;
}
