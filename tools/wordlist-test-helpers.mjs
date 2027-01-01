import { loadWordlistIfInstalled } from "./scowl.mjs";
import { WORDLIST_PACKAGE } from "./word-data-constants.mjs";

export const installedWordlist = loadWordlistIfInstalled();
export const NEEDS_WORDLIST = installedWordlist
  ? {}
  : { skip: `${WORDLIST_PACKAGE} is not installed` };
