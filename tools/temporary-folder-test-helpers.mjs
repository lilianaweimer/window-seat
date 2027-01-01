import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export function makeTemporaryFolder(testContext) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "window-seat-test-"));
  testContext.after(() => fs.rmSync(folder, { recursive: true }));
  return folder;
}
