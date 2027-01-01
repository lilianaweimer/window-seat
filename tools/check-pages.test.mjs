import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkText } from "./check-changed.mjs";
import { BYTE_ORDER_MARK } from "./html-scripts.mjs";
import { GAME, SERVICE_WORKER, STYLESHEET, problemsIn } from "./check-test-helpers.mjs";

const IMPORT_REFUSED = "'import' and 'export' may appear only with 'sourceType: module'";

test("an empty file passes", async () => {
  assert.deepEqual(await problemsIn(""), []);
  assert.deepEqual(await problemsIn("", SERVICE_WORKER), []);
  assert.deepEqual(await problemsIn("", STYLESHEET), []);
});

test("an import in a plain script block is reported, since the browser would refuse it", async () => {
  const problems = await problemsIn(
    '<script>\n  import { start } from "./start.mjs";\n</script>\n',
  );
  assert.deepEqual(problems, [`games/example/index.html:2:3 Parsing error: ${IMPORT_REFUSED}`]);
});

test("an import in the service worker is reported too", async () => {
  const problems = await problemsIn(
    'import { start } from "./start.mjs";\nstart();\n',
    SERVICE_WORKER,
  );
  assert.deepEqual(problems, [`sw.js:1:1 Parsing error: ${IMPORT_REFUSED}`]);
});

test("strict mode in one script block does not carry into the next", async () => {
  const page = `<script>
  "use strict";
</script>
<script>
  with (window) {
    start();
  }
</script>
`;
  assert.deepEqual(await problemsIn(page), []);
});

test("braces are added in every script block of a page at once", async () => {
  const page = "<script>\n  if (window.a) window.b();\n</script>\n";
  const fixed = "<script>\n  if (window.a) {\n    window.b();\n  }\n</script>\n";
  const { output, problems } = await checkText(BYTE_ORDER_MARK + page + page, GAME, { fix: true });
  assert.equal(output, BYTE_ORDER_MARK + fixed + fixed);
  assert.deepEqual(problems, []);
});

test("Windows line endings are not reported as a formatting problem", async () => {
  assert.deepEqual(
    await problemsIn("if (window.a) {\r\n  window.b();\r\n}\r\n", SERVICE_WORKER),
    [],
  );
});

test("package.json leaves .js files as plain scripts, so the older game tools still run", () => {
  const settings = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.notEqual(settings.type, "module");
});
