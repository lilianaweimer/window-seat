import { htmlScripts } from "./tools/html-scripts.mjs";

const SHORT_NAMES_ALLOWED = ["i", "j", "k", "x", "y", "z"];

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
  "lerp",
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
  // Browsers refuse an import in a plain <script> block or in the service worker.
  { files: ["**/*.html/*.js", "sw.js"], languageOptions: { sourceType: "script" } },
];
