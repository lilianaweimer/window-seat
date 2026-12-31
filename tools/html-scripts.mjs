const OPENING = "<script";
const CLOSING = "</script";
const ENDS_OF_A_TAG_NAME = [" ", "\t", "\n", "\r", "\f", ">"];
const KEPT_CHARACTERS = ["\r", "\n", "\uFEFF"];
const CLASSIC_TYPES = [
  "",
  "text/javascript",
  "application/javascript",
  "text/ecmascript",
  "application/ecmascript",
];
// matches ` type="module"` and captures `module`
const TYPE_ATTRIBUTE = /\stype\s*=\s*["']?([^"'\s>;]*)/i;

// A byte order mark is kept, because ESLint drops it and counts positions from after it.
function blankOut(text) {
  const characters = text.split("");
  return characters
    .map((character) => (KEPT_CHARACTERS.includes(character) ? character : " "))
    .join("");
}

function kindOf(openingTag) {
  const match = TYPE_ATTRIBUTE.exec(openingTag);
  const type = match ? match[1].toLowerCase() : "";
  if (type === "module") {
    return "module";
  }
  return CLASSIC_TYPES.includes(type) ? "classic" : "other";
}

// A > inside a quoted attribute does not end the tag.
function endOfTag(html, from) {
  let quote = "";
  for (let i = from; i < html.length; i++) {
    const character = html[i];
    if (quote !== "") {
      if (character === quote) {
        quote = "";
      }
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === ">") {
      return i;
    }
  }
  return -1;
}

function findScripts(html) {
  const lowercase = html.toLowerCase();
  const scripts = [];
  let position = lowercase.indexOf(OPENING);
  while (position !== -1) {
    const afterName = position + OPENING.length;
    const tagEnd = endOfTag(html, afterName);
    const start = tagEnd + 1;
    const end = lowercase.indexOf(CLOSING, start);
    if (tagEnd === -1 || end === -1) {
      break;
    }
    if (ENDS_OF_A_TAG_NAME.includes(html[afterName])) {
      scripts.push({ kind: kindOf(html.slice(position, start)), start, end });
      position = lowercase.indexOf(OPENING, end + CLOSING.length);
    } else {
      position = lowercase.indexOf(OPENING, afterName);
    }
  }
  return scripts;
}

// The text around each <script> block becomes spaces, so ESLint's positions match the HTML file.
export function scriptBlocks(html) {
  const blocks = [];
  for (const { kind, start, end } of findScripts(html)) {
    if (kind === "other") {
      continue;
    }
    const text =
      blankOut(html.slice(0, start)) + html.slice(start, end) + blankOut(html.slice(end));
    blocks.push({ text, filename: kind === "module" ? "script.mjs" : "script.js" });
  }
  return blocks;
}

export const htmlScripts = {
  meta: { name: "window-seat-html-scripts" },
  supportsAutofix: true,
  preprocess: scriptBlocks,
  postprocess(messageLists) {
    return messageLists.flat();
  },
};
