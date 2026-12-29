/* Tests for the automatic checks: what they catch, what they let through, and how they fail. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { changedFiles, checkText } from "./check-changed.mjs";
import { scriptsOnly } from "./html-scripts.mjs";

const GAME = "games/example/index.html";

function page(script) {
  return `<!doctype html>
<html lang="en">
  <head>
    <title>Example</title>
  </head>
  <body>
    <script>
${script}
    </script>
  </body>
</html>
`;
}

async function problemsIn(text, file = GAME) {
  return (await checkText(text, file)).problems;
}

test("a clean game page passes", async () => {
  const clean = page(`      function area(width, height) {
        if (width < 0) {
          return 0;
        }
        return width * height;
      }
      area(2, 3);`);
  assert.deepEqual(await problemsIn(clean), []);
});

test("loop counters and positions can keep short names", async () => {
  const text = `for (let i = 0; i < 3; i++) {
  const x = i * 2;
  const y = x + 1;
  console.log(x, y);
}
`;
  assert.deepEqual(await problemsIn(text, "tools/example.mjs"), []);
});

test("a one-letter name inside a game page is reported on its own line", async () => {
  const problems = await problemsIn(page("      const e = 1;\n      window.total = e;"));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^games\/example\/index\.html:8:13 .*\(id-length\)$/);
});

test("a shortened name is reported", async () => {
  const problems = await problemsIn('const btn = "play";\nconsole.log(btn);\n', "sw.js");
  assert.equal(problems.length, 1);
  assert.match(problems[0], /\(id-denylist\)$/);
});

test("an if without braces is reported", async () => {
  const problems = await problemsIn("if (window.ready) window.start();\n", "sw.js");
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^sw\.js:1:\d+ .*\(curly\)$/);
});

test("a braced body on the same line as its if is reported as unformatted", async () => {
  const problems = await problemsIn("if (window.ready) { window.start(); }\n", "sw.js");
  assert.deepEqual(problems, ['sw.js is not formatted. "npm run fix" formats it.']);
});

test("a line over 100 characters is reported as unformatted", async () => {
  const names = Array.from({ length: 12 }, (unused, i) => `"passenger${i}"`).join(", ");
  const problems = await problemsIn(
    `const passengers = [${names}];\nconsole.log(passengers);\n`,
    "sw.js",
  );
  assert.deepEqual(problems, ['sw.js is not formatted. "npm run fix" formats it.']);
});

test("code that does not parse is reported, not skipped", async () => {
  const problems = await problemsIn(page("      const total = ;"));
  assert.ok(problems.some((problem) => /index\.html:8:\d+ Parsing error/.test(problem)));
});

test("CSS files are checked for formatting only", async () => {
  assert.deepEqual(await problemsIn("a {\n  color: red;\n}\n", "games/example/style.css"), []);
  assert.equal((await problemsIn("a{color:red}", "games/example/style.css")).length, 1);
});

test("fixing adds braces and formats, and leaves names for a person", async () => {
  const { output, problems } = await checkText("const e = 1;\nif (e) window.start();\n", "sw.js", {
    fix: true,
  });
  assert.equal(output, "const e = 1;\nif (e) {\n  window.start();\n}\n");
  assert.equal(problems.length, 1);
  assert.match(problems[0], /\(id-length\)$/);
});

test("fixing a game page changes the script in place", async () => {
  const { output } = await checkText(page("      if (window.ready) window.start();"), GAME, {
    fix: true,
  });
  assert.equal(output, page("      if (window.ready) {\n        window.start();\n      }"));
});

test("only JavaScript script blocks are read, and nothing moves", () => {
  const html =
    '<p>if (a) b();</p>\n<script type="text/plain">const e = 1;</script>\n<script>go();</script>\n';
  const kept = scriptsOnly(html);
  assert.equal(kept.length, html.length);
  assert.equal(kept.trim(), "go();");
  assert.equal(kept.indexOf("go();"), html.indexOf("go();"));
});

test("fixing code that does not parse reports it and leaves the file alone", async () => {
  const broken = "const total = ;\n";
  const { output, problems } = await checkText(broken, "sw.js", { fix: true });
  assert.equal(output, broken);
  assert.ok(problems.some((problem) => /could not be formatted/.test(problem)));
});

test("a page with no script has nothing to lint", () => {
  assert.equal(scriptsOnly("<p>Hello</p>\n").trim(), "");
});

test("an unclosed script block is left out instead of crashing", () => {
  assert.equal(scriptsOnly("<script>const e = 1;").trim(), "");
});

test("a base branch that does not exist gives a clear error", () => {
  assert.throws(() => changedFiles("no-such-branch"), /Could not find "no-such-branch"/);
});

test("changed files are limited to the kinds that get checked", () => {
  for (const file of changedFiles("HEAD")) {
    assert.match(file, /\.(html|js|mjs|css)$/);
  }
});
