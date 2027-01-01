export function parseBlocklist(text) {
  const lines = text.split("\n").map((line) => line.trim());
  return new Set(lines.filter((line) => line !== "" && !line.startsWith("#")));
}

/* A blocklist entry that matches no word does nothing, which usually means a typo. */
export function assertAllBlockedWordsExist(blocked, candidateWords) {
  const unknown = [...blocked].filter((word) => !candidateWords.has(word));
  if (unknown.length > 0) {
    throw new Error(`blocklist.txt has entries that match no word: ${unknown.join(", ")}`);
  }
}
