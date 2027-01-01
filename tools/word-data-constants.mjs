import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const WORDLIST_PACKAGE = "wordlist-english";
export const WORDLIST_NOT_INSTALLED = "WORDLIST_NOT_INSTALLED";
export const DIALECTS = ["english", "american"];
/* SCOWL sorts words into tiers by how common they are: 10 is everyday, 70 is obscure. */
export const HARDEST_ANSWER_TIER = 35;
/* Matches "cloud", but not "Paris" or "can't". */
export const LOWERCASE_LETTERS_ONLY = /^[a-z]+$/;
