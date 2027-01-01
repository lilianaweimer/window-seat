import { checkText } from "./check-changed.mjs";

export const GAME = "games/example/index.html";
export const SERVICE_WORKER = "sw.js";
export const STYLESHEET = "games/example/style.css";

export async function problemsIn(text, file = GAME) {
  return (await checkText(text, file)).problems;
}
