/* Lets ESLint read the JavaScript inside a game's HTML file.

   Everything outside the <script> blocks is swapped for spaces, with the line breaks kept, so
   each problem ESLint reports lands on the right line and column of the HTML file. */

const SCRIPT_BLOCK = /(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)/gi;
const JAVASCRIPT_TYPE = /^(|module|(text|application)\/(java|ecma)script)$/i;

function blankOut(text) {
  return text.replace(/[^\r\n]/g, " ");
}

function holdsJavaScript(openingTag) {
  const type = /\btype\s*=\s*["']?([^"'\s>]*)/i.exec(openingTag);
  return JAVASCRIPT_TYPE.test(type ? type[1] : "");
}

export function scriptsOnly(html) {
  let result = "";
  let position = 0;
  for (const match of html.matchAll(SCRIPT_BLOCK)) {
    const [, openingTag, body] = match;
    const bodyStart = match.index + openingTag.length;
    const kept = holdsJavaScript(openingTag) ? body : blankOut(body);
    result += blankOut(html.slice(position, bodyStart)) + kept;
    position = bodyStart + body.length;
  }
  return result + blankOut(html.slice(position));
}

export const htmlScripts = {
  meta: { name: "window-seat-html-scripts" },
  supportsAutofix: true,
  preprocess(text) {
    return [scriptsOnly(text)];
  },
  postprocess(messageLists) {
    return messageLists.flat();
  },
};
