/* The automatic checks for names and braces (rules 4 and 5 of the Code rules page).
   Formatting is Prettier's job, set up in .prettierrc.json. AGENTS.md explains how to run them. */
import { htmlScripts } from "./tools/html-scripts.mjs";

// Short names that are fine: loop counters, and positions that something else sets.
const SHORT_NAMES_ALLOWED = ["i", "j", "k", "x", "y", "z"];

// Common shortened names. Write the whole word instead, like "event", "element", or "context".
const SHORTENED_NAMES = [
  "arr",
  "btn",
  "cb",
  "ctx",
  "el",
  "elem",
  "err",
  "ev",
  "evt",
  "fn",
  "idx",
  "len",
  "msg",
  "num",
  "obj",
  "str",
  "tmp",
  "val",
];

const rules = {
  curly: ["error", "all"],
  "id-length": ["error", { min: 2, exceptions: SHORT_NAMES_ALLOWED, properties: "never" }],
  "id-denylist": ["error", ...SHORTENED_NAMES],
};

export default [
  { files: ["**/*.js", "**/*.mjs"], rules },
  { files: ["**/*.html"], processor: htmlScripts },
  // A plain <script> block in a page is not a module, so it is not read as one.
  // Neither is the service worker. The browser would refuse an import in either.
  { files: ["**/*.html/*.js", "sw.js"], languageOptions: { sourceType: "script" } },
];
