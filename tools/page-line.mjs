/* Finds the one line of a game page that holds its data, for example `  var A = "cloudstorm";`. */
function findLine(lines, start, end) {
  const shortestMatch = start.length + end.length;
  return lines.findIndex((line) => {
    const text = line.trim();
    return text.length >= shortestMatch && text.startsWith(start) && text.endsWith(end);
  });
}

export function readBetween(html, start, end) {
  const lines = html.split("\n");
  const index = findLine(lines, start, end);
  if (index === -1) {
    return null;
  }
  return lines[index].trim().slice(start.length, -end.length);
}

export function writeBetween(html, start, end, value) {
  const lines = html.split("\n");
  const index = findLine(lines, start, end);
  if (index === -1) {
    throw new Error(`The page has no line that starts with ${start} and ends with ${end}`);
  }
  const line = lines[index];
  const indent = line.slice(0, line.length - line.trimStart().length);
  const lineEnding = line.slice(line.trimEnd().length);
  lines[index] = indent + start + value + end + lineEnding;
  return lines.join("\n");
}
