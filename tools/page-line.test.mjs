import assert from "node:assert/strict";
import { test } from "node:test";
import { readBetween, writeBetween } from "./page-line.mjs";

const PAGE = '<script>\n  var A = "cloud";\r\nvar KEY = "k";\n</script>';

test("readBetween returns what sits between the start and the end of the line", () => {
  assert.equal(readBetween(PAGE, 'var A = "', '";'), "cloud");
  assert.equal(readBetween(PAGE, 'var KEY = "', '";'), "k");
});

test("readBetween gives null when no line has both the start and the end", () => {
  assert.equal(readBetween(PAGE, 'var B = "', '";'), null);
  assert.equal(readBetween(PAGE, 'var A = "', "];"), null);
  assert.equal(readBetween("", 'var A = "', '";'), null);
});

test("readBetween does not match the start in the middle of a line", () => {
  assert.equal(readBetween('// var A = "cloud";', 'var A = "', '";'), null);
});

test("readBetween takes the first matching line, and allows the end inside the value", () => {
  assert.equal(readBetween('var A = "one";\nvar A = "two";', 'var A = "', '";'), "one");
  assert.equal(readBetween('var A = "a";b";', 'var A = "', '";'), 'a";b');
});

test("readBetween does not let the start and the end share a character", () => {
  assert.equal(readBetween('var A = ";', 'var A = "', '";'), null);
  assert.equal(readBetween('var A = "";', 'var A = "', '";'), "");
});

test("writeBetween keeps the indent, the line ending, and every other line", () => {
  const written = writeBetween(PAGE, 'var A = "', '";', "storm");
  assert.equal(written, '<script>\n  var A = "storm";\r\nvar KEY = "k";\n</script>');
});

test("writeBetween writes dollar signs and empty values as they are", () => {
  assert.equal(
    readBetween(writeBetween(PAGE, 'var A = "', '";', "$1$&"), 'var A = "', '";'),
    "$1$&",
  );
  assert.equal(readBetween(writeBetween(PAGE, 'var A = "', '";', ""), 'var A = "', '";'), "");
});

test("writeBetween refuses a page without the line", () => {
  assert.throws(() => writeBetween("<p>no script</p>", 'var A = "', '";', "storm"), /no line/);
});
