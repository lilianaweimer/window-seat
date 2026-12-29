const SCRIPT_BLOCK = /(<script(?=[\s>])(?:"[^"]*"|'[^']*'|[^>"'])*>)([\s\S]*?)<\/script\s*>/gi;
const TYPE_ATTRIBUTE = /\stype\s*=\s*["']?([^"'\s>;]*)/i;
const CLASSIC_TYPE = /^(|(text|application)\/(java|ecma)script)$/i;

// A byte order mark is kept, because ESLint drops it and counts positions from after it.
function blankOut(text) {
  return text.replace(/[^\r\n\uFEFF]/g, " ");
}

function kindOf(openingTag) {
  const match = TYPE_ATTRIBUTE.exec(openingTag);
  const type = match ? match[1] : "";
  if (type.toLowerCase() === "module") {
    return "module";
  }
  return CLASSIC_TYPE.test(type) ? "classic" : "other";
}

// The text around each <script> block becomes spaces, so ESLint's positions match the HTML file.
export function scriptBlocks(html) {
  const blocks = [];
  for (const match of html.matchAll(SCRIPT_BLOCK)) {
    const [, openingTag, body] = match;
    const kind = kindOf(openingTag);
    if (kind === "other") {
      continue;
    }
    const start = match.index + openingTag.length;
    const end = start + body.length;
    const text = blankOut(html.slice(0, start)) + body + blankOut(html.slice(end));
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
