const OPENING = "<script";
const CLOSING = "</script";
const ENDS_OF_A_TAG_NAME = [" ", "\t", "\n", "\r", "\f", "/", ">"];
const KEPT_CHARACTERS = ["\r", "\n", "\uFEFF"];
const CLASSIC_TYPES = [
  "",
  "text/javascript",
  "application/javascript",
  "text/ecmascript",
  "application/ecmascript",
];
// matches ` type="text/javascript; charset=utf-8"` and captures `text/javascript`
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

function isTagAt(html, position, tag) {
  const name = html.slice(position, position + tag.length).toLowerCase();
  return name === tag && ENDS_OF_A_TAG_NAME.includes(html[position + tag.length]);
}

function findTag(html, tag, from) {
  let position = html.indexOf("<", from);
  while (position !== -1 && !isTagAt(html, position, tag)) {
    position = html.indexOf("<", position + 1);
  }
  return position;
}

function findScripts(html) {
  const scripts = [];
  let position = findTag(html, OPENING, 0);
  while (position !== -1) {
    const tagEnd = endOfTag(html, position + OPENING.length);
    const start = tagEnd + 1;
    const end = findTag(html, CLOSING, start);
    if (tagEnd === -1 || end === -1) {
      break;
    }
    scripts.push({ kind: kindOf(html.slice(position, start)), start, end });
    position = findTag(html, OPENING, end + CLOSING.length);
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
