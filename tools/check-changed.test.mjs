import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { changedFiles, checkText } from "./check-changed.mjs";
import { BYTE_ORDER_MARK } from "./html-scripts.mjs";
import { GAME, SERVICE_WORKER, STYLESHEET, problemsIn } from "./check-test-helpers.mjs";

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
  assert.deepEqual(problems, [
    "games/example/index.html:8:13 Identifier name 'e' is too short (< 2). (id-length)",
  ]);
});

test("a shortened name is reported", async () => {
  const problems = await problemsIn('const btn = "play";\nconsole.log(btn);\n', SERVICE_WORKER);
  assert.deepEqual(problems, ["sw.js:1:7 Identifier 'btn' is restricted. (id-denylist)"]);
});

test("an if without braces is reported", async () => {
  const problems = await problemsIn("if (window.ready) window.start();\n", SERVICE_WORKER);
  assert.deepEqual(problems, ["sw.js:1:19 Expected { after 'if' condition. (curly)"]);
});

test("a braced body on the same line as its if is reported as unformatted", async () => {
  const problems = await problemsIn("if (window.ready) { window.start(); }\n", SERVICE_WORKER);
  assert.deepEqual(problems, ['sw.js is not formatted. "npm run fix" formats it.']);
});

test("a line over 100 characters is reported as unformatted", async () => {
  const names = Array.from({ length: 12 }, (unused, i) => `"passenger${i}"`).join(", ");
  const problems = await problemsIn(
    `const passengers = [${names}];\nconsole.log(passengers);\n`,
    SERVICE_WORKER,
  );
  assert.deepEqual(problems, ['sw.js is not formatted. "npm run fix" formats it.']);
});

test("code that does not parse is reported, not skipped", async () => {
  const problems = await problemsIn(page("      const total = ;"));
  assert.ok(problems[0].startsWith("games/example/index.html:8:21 Parsing error"));
});

test("CSS files are checked for formatting only", async () => {
  assert.deepEqual(await problemsIn("a {\n  color: red;\n}\n", STYLESHEET), []);
  assert.equal((await problemsIn("a{color:red}", STYLESHEET)).length, 1);
});

test("fixing adds braces and formats, and leaves names for a person", async () => {
  const { output, problems } = await checkText(
    "const e = 1;\nif (e) window.start();\n",
    SERVICE_WORKER,
    {
      fix: true,
    },
  );
  assert.equal(output, "const e = 1;\nif (e) {\n  window.start();\n}\n");
  assert.equal(problems.length, 1);
  assert.ok(problems[0].endsWith("(id-length)"));
});

test("fixing a game page changes the script in place", async () => {
  const { output } = await checkText(page("      if (window.ready) window.start();"), GAME, {
    fix: true,
  });
  assert.equal(output, page("      if (window.ready) {\n        window.start();\n      }"));
});

test("fixing code that does not parse reports it and leaves the text alone", async () => {
  const broken = "const total = ;\n";
  const { output, problems } = await checkText(broken, SERVICE_WORKER, { fix: true });
  assert.equal(output, broken);
  assert.deepEqual(problems, [
    "sw.js:1:15 Parsing error: Unexpected token ;",
    "sw.js could not be formatted: Unexpected token (1:15)",
  ]);
  assert.deepEqual(await problemsIn(broken, SERVICE_WORKER), problems);
});

test("a start branch that does not exist gives a clear error", () => {
  assert.throws(
    () => changedFiles("no-such-branch"),
    (error) => error.message.startsWith('Could not find "no-such-branch" to compare against.'),
  );
});

test("a page that starts with a byte order mark is fixed in the right place", async () => {
  const { output } = await checkText(
    BYTE_ORDER_MARK + page("      if (window.ready) window.start();"),
    GAME,
    {
      fix: true,
    },
  );
  assert.equal(
    output,
    BYTE_ORDER_MARK + page("      if (window.ready) {\n        window.start();\n      }"),
  );
});

test("a module script block can use import, and is still checked", async () => {
  const text = page('      import { start } from "./start.mjs";\n      const e = start();');
  const problems = await problemsIn(text.replace("<script>", '<script type="module">'));
  assert.equal(problems.length, 1);
  assert.ok(problems[0].startsWith("games/example/index.html:9:13 "));
  assert.ok(problems[0].endsWith("(id-length)"));
});

test("problems left after fixing point at lines in the fixed text", async () => {
  const { problems } = await checkText(
    "if (window.a) window.b();\nconst e = 1;\n",
    SERVICE_WORKER,
    {
      fix: true,
    },
  );
  assert.equal(problems.length, 1);
  assert.ok(problems[0].startsWith("sw.js:4:7 "));
});

function gitIn(folder, ...parts) {
  execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", ...parts], {
    cwd: folder,
    stdio: "ignore",
  });
}

test("changed files are the checked kinds that were added or edited, whatever their names", () => {
  const folder = mkdtempSync(join(tmpdir(), "window-seat-check-"));
  try {
    const write = (name, text) => writeFileSync(join(folder, name), text);
    gitIn(folder, "init", "--initial-branch=main");
    for (const name of ["kept.js", "edited.js", "removed.js", "moved.js", "notes.md"]) {
      write(name, `// ${name}\n`);
    }
    gitIn(folder, "add", ".");
    gitIn(folder, "commit", "-m", "start");
    gitIn(folder, "checkout", "-b", "work");
    write("edited.js", "// edited\n");
    write("notes.md", "edited\n");
    gitIn(folder, "rm", "removed.js");
    gitIn(folder, "mv", "moved.js", "renamed.js");
    write("staged.css", "a {\n}\n");
    gitIn(folder, "add", "staged.css");
    gitIn(folder, "commit", "-m", "work");
    write("café page.html", "<p>new</p>\n");
    write("picture.png", "");
    assert.deepEqual(changedFiles("main", folder), [
      "café page.html",
      "edited.js",
      "renamed.js",
      "staged.css",
    ]);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
