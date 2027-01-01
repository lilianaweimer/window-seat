import assert from "node:assert/strict";
import { test } from "node:test";
import { BYTE_ORDER_MARK, scriptBlocks } from "./html-scripts.mjs";

function kept(html) {
  return scriptBlocks(html).map((block) => block.text.trim());
}

test("each JavaScript block is kept where it was, and nothing else is", () => {
  const html = "<p>if (a) b();</p>\n<script>go();</script>\r\n<SCRIPT>stop();</SCRIPT>\n";
  const blocks = scriptBlocks(html);
  assert.deepEqual(kept(html), ["go();", "stop();"]);
  for (const block of blocks) {
    assert.equal(block.text.length, html.length);
    assert.equal(block.text.split("\n").length, html.split("\n").length);
  }
  assert.equal(blocks[0].text.indexOf("go();"), html.indexOf("go();"));
});

test("module blocks are named as modules, and plain blocks are not", () => {
  const html =
    '<script type="module">one();</script><script type="text/javascript">two();</script>';
  assert.deepEqual(
    scriptBlocks(html).map((block) => block.filename),
    ["script.mjs", "script.js"],
  );
});

test("a type with a charset still counts as JavaScript", () => {
  assert.deepEqual(kept('<script type="text/javascript; charset=utf-8">go();</script>'), ["go();"]);
});

test("blocks that hold something other than JavaScript are left out", () => {
  assert.deepEqual(kept('<script type="text/plain">const e = 1;</script>'), []);
  assert.deepEqual(kept('<script type="application/json">{"e": 1}</script>'), []);
});

test("an attribute that only ends in type does not decide the kind", () => {
  assert.deepEqual(kept('<script data-type="json">go();</script>'), ["go();"]);
});

test("a > inside an attribute does not end the opening tag early", () => {
  assert.deepEqual(kept('<script data-note="a>b">go();</script>'), ["go();"]);
});

test("a tag that only starts with script is not a script block", () => {
  assert.deepEqual(kept("<script-loader></script-loader>\n<script>go();</script>"), ["go();"]);
});

test("a page with no script has nothing to check", () => {
  assert.deepEqual(scriptBlocks("<p>Hello</p>\n"), []);
});

test("an unclosed script block is left out instead of crashing", () => {
  assert.deepEqual(scriptBlocks("<script>const e = 1;"), []);
});

test("a byte order mark at the start is kept", () => {
  assert.equal(
    scriptBlocks(`${BYTE_ORDER_MARK}<script>go();</script>`)[0].text[0],
    BYTE_ORDER_MARK,
  );
});

test("an empty page and an empty script block are fine", () => {
  assert.deepEqual(scriptBlocks(""), []);
  assert.deepEqual(kept("<script></script>"), [""]);
});

test("the type is found however the attribute is spaced, quoted, or cased", () => {
  const html = "<script TYPE = 'Module'>one();</script><script\n  type=module>two();</script>";
  assert.deepEqual(
    scriptBlocks(html).map((block) => block.filename),
    ["script.mjs", "script.mjs"],
  );
});

test("an attribute value that mentions a type is not the type", () => {
  assert.deepEqual(kept('<script data-kind="type">go();</script>'), ["go();"]);
});

test("a script tag that never ends is left out", () => {
  assert.deepEqual(scriptBlocks('<script data-note="unfinished'), []);
});

test("a closing tag can be written in capitals or with space before its end", () => {
  assert.deepEqual(kept("<script>one();</SCRIPT\n><script>two();</script >"), ["one();", "two();"]);
});

test("text that only starts like a closing tag does not end the block", () => {
  const body = 'const note = "</scripts>"; // see </script-loader>';
  assert.deepEqual(kept(`<script>${body}</script>`), [body]);
});

test("a letter that changes length in lowercase does not shift the blocks", () => {
  const html =
    '<p>\u0130stanbul</p>\n<script>const city = "\u0130zmir";</script><script>go();</script>';
  const blocks = scriptBlocks(html);
  assert.deepEqual(kept(html), ['const city = "\u0130zmir";', "go();"]);
  assert.ok(blocks.every((block) => block.text.length === html.length));
});

test("a page full of unfinished script tags is still quick to read", () => {
  const started = Date.now();
  assert.deepEqual(scriptBlocks("<script".repeat(50000) + "></script>"), []);
  assert.deepEqual(scriptBlocks("<script-x>".repeat(50000) + "</script>"), []);
  assert.deepEqual(scriptBlocks("<script ".repeat(50000)), []);
  assert.ok(Date.now() - started < 2000);
});

test("script text inside a comment or a text box is not code", () => {
  assert.deepEqual(kept("<!-- <script>old();</script> --><script>go();</script>"), ["go();"]);
  assert.deepEqual(kept("<textarea><script>shown();</script></textarea>"), []);
});

test("a script inside a template is found", () => {
  assert.deepEqual(kept("<template><script>go();</script></template>"), ["go();"]);
});

test("a script tag written as self-closing still opens a block, as in browsers", () => {
  assert.deepEqual(kept("<script/>go();</script>"), ["go();"]);
});
