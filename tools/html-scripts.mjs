import { parse } from "parse5";

export const BYTE_ORDER_MARK = "\uFEFF";
const KEPT_CHARACTERS = ["\r", "\n", BYTE_ORDER_MARK];
const PLAIN_SCRIPT_TYPES = [
  "",
  "text/javascript",
  "application/javascript",
  "text/ecmascript",
  "application/ecmascript",
];

// A byte order mark is kept, because ESLint drops it and counts positions from after it.
function blankOut(text) {
  const characters = text.split("");
  return characters
    .map((character) => (KEPT_CHARACTERS.includes(character) ? character : " "))
    .join("");
}

function kindOf(script) {
  const typeAttribute = script.attrs.find((attribute) => attribute.name === "type");
  const type = typeAttribute ? typeAttribute.value.split(";")[0].trim().toLowerCase() : "";
  if (type === "module") {
    return "module";
  }
  return PLAIN_SCRIPT_TYPES.includes(type) ? "plain" : "other";
}

// A list of nodes still to visit, not a function that calls itself, so deep pages can't overflow.
function findScripts(document) {
  const scripts = [];
  const waiting = [document];
  while (waiting.length > 0) {
    const node = waiting.pop();
    if (node.nodeName === "script" && node.sourceCodeLocation) {
      scripts.push(node);
    }
    for (const child of [...(node.childNodes ?? []), ...(node.content?.childNodes ?? [])]) {
      waiting.push(child);
    }
  }
  return scripts.sort(
    (first, second) => first.sourceCodeLocation.startOffset - second.sourceCodeLocation.startOffset,
  );
}

// The text around each <script> block becomes spaces, so ESLint's positions match the HTML file.
export function scriptBlocks(html) {
  const blank = blankOut(html);
  const blocks = [];
  for (const script of findScripts(parse(html, { sourceCodeLocationInfo: true }))) {
    const { startTag, endTag } = script.sourceCodeLocation;
    const kind = kindOf(script);
    if (!startTag || !endTag || kind === "other") {
      continue;
    }
    const start = startTag.endOffset;
    const end = endTag.startOffset;
    const text = blank.slice(0, start) + html.slice(start, end) + blank.slice(end);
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
