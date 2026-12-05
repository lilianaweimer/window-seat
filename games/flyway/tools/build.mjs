// Builds Flyway's puzzle data and word list and writes them into ../index.html
// between the /*DATA-START*/ and /*DATA-END*/ markers.
//
//   npm install wordlist-english   (anywhere; pass its folder with WORDLIST=...)
//   node build.mjs [seed]
//
// The game itself has no build step. This only needs re-running when themes.mjs changes.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { THEMES } from './themes.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const COLS = 6, ROWS = 8, N = COLS * ROWS, VARIANTS = 3;

let seed = Number(process.argv[2] || 20261205) >>> 0;
function rnd() { // mulberry32
  seed = (seed + 0x6D2B79F5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const NB = [];
for (let i = 0; i < N; i++) {
  const r = Math.floor(i / COLS), c = i % COLS, list = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS) list.push(rr * COLS + cc);
  }
  NB.push(list);
}
// A diagonal step is identified by the 2x2 block it crosses; the other diagonal of that block would cross it.
function diagKey(a, b) {
  const ra = Math.floor(a / COLS), ca = a % COLS, rb = Math.floor(b / COLS), cb = b % COLS;
  if (ra === rb || ca === cb) return null;
  const top = Math.min(ra, rb), left = Math.min(ca, cb);
  const down = (ra < rb) === (ca < cb); // "\" diagonal
  return { own: (top * COLS + left) * 2 + (down ? 0 : 1), other: (top * COLS + left) * 2 + (down ? 1 : 0) };
}

function layout(lengths) {
  // lengths[0] is the flyway. Returns an array of paths (arrays of cell indexes) or null.
  const used = new Int8Array(N), diags = new Set();
  const paths = [];
  let budget = 40000;

  function walk(pathArr, len, done, endOk) {
    if (--budget < 0) return false;
    const cur = pathArr[pathArr.length - 1];
    if (pathArr.length === len) return endOk(cur) && done();
    const opts = shuffle(NB[cur].filter(n => !used[n]));
    // visit tight corners first so they do not get stranded
    opts.sort((a, b) => free(a) - free(b) + (rnd() - 0.5));
    for (const n of opts) {
      const d = diagKey(cur, n);
      if (d && diags.has(d.other)) continue;
      used[n] = 1; pathArr.push(n); if (d) diags.add(d.own);
      if (walk(pathArr, len, done, endOk)) return true;
      used[n] = 0; pathArr.pop(); if (d) diags.delete(d.own);
    }
    return false;
  }
  const free = i => NB[i].reduce((s, n) => s + (used[n] ? 0 : 1), 0);

  function componentsOk(rest) {
    if (!rest.length) return true;
    const min = Math.min(...rest), seen = new Int8Array(N);
    for (let i = 0; i < N; i++) {
      if (used[i] || seen[i]) continue;
      let size = 0; const stack = [i]; seen[i] = 1;
      while (stack.length) { const x = stack.pop(); size++; for (const n of NB[x]) if (!used[n] && !seen[n]) { seen[n] = 1; stack.push(n); } }
      if (size < min) return false;
    }
    return true;
  }

  function fill(rest) {
    if (!rest.length) return true;
    if (!componentsOk(rest)) return false;
    let start = -1, best = 99;
    for (let i = 0; i < N; i++) if (!used[i]) { const f = free(i); if (f < best) { best = f; start = i; } }
    for (const len of shuffle([...new Set(rest)])) {
      const remaining = rest.slice(); remaining.splice(remaining.indexOf(len), 1);
      const p = [start]; used[start] = 1; paths.push(p);
      if (walk(p, len, () => fill(remaining), () => true)) return true;
      used[start] = 0; paths.pop();
      if (budget < 0) return false;
    }
    return false;
  }

  // Flyway: left edge to right edge, or top to bottom when long enough.
  const L = lengths[0];
  const vertical = L >= ROWS && rnd() < 0.5;
  const starts = [], isEnd = vertical ? (i => Math.floor(i / COLS) === ROWS - 1) : (i => i % COLS === COLS - 1);
  for (let i = 0; i < N; i++) if (vertical ? i < COLS : i % COLS === 0) starts.push(i);
  const s = starts[Math.floor(rnd() * starts.length)];
  const fp = [s]; used[s] = 1; paths.push(fp);
  // the flyway may touch its far edge only at its last letter, so it reads as a crossing
  const ok = walk(fp, L, () => fill(shuffle(lengths.slice(1))), isEnd);
  return ok ? paths : null;
}

// How many different sets of cells spell the word (same cells in another order do not count twice).
function countPaths(letters, word, cap = 3) {
  const found = new Set(), used = new Int8Array(N), trail = [];
  function go(i, k) {
    if (found.size >= cap || letters[i] !== word[k]) return;
    trail.push(i);
    if (k === word.length - 1) found.add(trail.slice().sort((x, y) => x - y).join(','));
    else { used[i] = 1; for (const n of NB[i]) if (!used[n]) go(n, k + 1); used[i] = 0; }
    trail.pop();
  }
  for (let i = 0; i < N && found.size < cap; i++) go(i, 0);
  return found.size;
}

function pickWords(pool, target, avoid) {
  // subset of pool with 5..8 words whose lengths sum to target; prefer words not used by earlier variants
  for (let attempt = 0; attempt < 400; attempt++) {
    const order = shuffle(pool.slice()).sort((a, b) => (avoid.get(a) || 0) - (avoid.get(b) || 0) + (rnd() - 0.5) * (1.5 + attempt / 20));
    const pick = []; let sum = 0;
    for (const w of order) {
      if (sum + w.length === target || sum + w.length <= target - 4) { pick.push(w); sum += w.length; }
      if (sum === target) break;
    }
    if (sum === target && pick.length >= 5 && pick.length <= 8) return pick;
  }
  return null;
}

const enc = i => String.fromCharCode(i < 26 ? 65 + i : 97 + i - 26);
const out = [];
let ambiguous = 0;
for (const theme of THEMES) {
  const fly = theme.flyway.replace(/[^A-Z]/g, '');
  const pool = [...new Set(theme.words)];
  for (const w of [fly, ...pool]) if (!/^[A-Z]+$/.test(w)) throw new Error('bad word ' + w);
  for (const w of pool) if (w.length < 4 || w.length > 10) throw new Error(`${theme.clue}: ${w} must be 4 to 10 letters`);
  if (fly.length < COLS || fly.length > 16) throw new Error(`${theme.clue}: flyway length`);
  const avoid = new Map(), boards = [];
  for (let v = 0; v < VARIANTS; v++) {
    let best = null;
    for (let tries = 0; tries < 3000 && (!best || best.extra > 0); tries++) {
      const pick = pickWords(pool, N - fly.length, avoid);
      if (!pick) continue;
      const words = [fly, ...pick];
      const paths = layout(words.map(w => w.length));
      if (!paths) continue;
      // paths[0] is the flyway; hand the other paths to words of matching length.
      // Try several hand-outs and directions, keeping the one where no word can be traced a second way.
      for (let deal = 0; deal < 40 && (!best || best.extra > 0); deal++) {
        const byLen = new Map();
        for (const w of shuffle(pick.slice())) (byLen.get(w.length) || byLen.set(w.length, []).get(w.length)).push(w);
        const letters = new Array(N), placed = [];
        const dealt = paths.map((p, k) => (k > 0 && rnd() < 0.5 ? p.slice().reverse() : p.slice()));
        dealt.forEach((p, k) => {
          const w = k === 0 ? fly : byLen.get(p.length).pop();
          p.forEach((cell, j) => { letters[cell] = w[j]; });
          placed.push(w);
        });
        const extra = placed.reduce((s, w) => s + countPaths(letters, w) - 1, 0);
        if (!best || extra < best.extra) best = { letters: letters.join(''), paths: dealt, placed, extra };
      }
    }
    if (!best) throw new Error(`${theme.clue}: no layout for variant ${v}`);
    if (best.extra) ambiguous++;
    best.placed.slice(1).forEach(w => avoid.set(w, (avoid.get(w) || 0) + 1));
    boards.push(best.letters + '|' + best.paths.map(p => p.map(enc).join('')).join('.'));
  }
  out.push([theme.clue, theme.flyway, boards]);
}

// Word list for the non-theme words that earn hints: SCOWL sizes 10 to 50, 4 to 9 letters, front coded.
const require = createRequire(path.join(process.env.WORDLIST || here, 'x.js'));
const wl = require('wordlist-english');
const BLOCK = new Set((fs.readFileSync(path.join(here, 'blocklist.txt'), 'utf8')).split(/\s+/).filter(Boolean));
const set = new Set();
for (const k of Object.keys(wl)) if (/^english(\/american)?\/(10|20|35|40|50)$/.test(k)) for (const w of wl[k]) if (/^[a-z]{4,9}$/.test(w) && !BLOCK.has(w)) set.add(w);
for (const t of THEMES) for (const w of t.words) if (w.length <= 9) set.add(w.toLowerCase());
const sorted = [...set].sort();
let prev = '', coded = '';
for (const w of sorted) {
  let k = 0; while (k < prev.length && k < w.length && k < 9 && prev[k] === w[k]) k++;
  coded += k + w.slice(k); prev = w;
}

const data = `const PUZZLES = ${JSON.stringify(out)};\nconst WORDS_CODED = "${coded}";`;
const file = path.join(here, '..', 'index.html');
const html = fs.readFileSync(file, 'utf8');
const a = html.indexOf('/*DATA-START*/'), b = html.indexOf('/*DATA-END*/');
if (a < 0 || b < 0) throw new Error('markers missing in index.html');
fs.writeFileSync(file, html.slice(0, a) + '/*DATA-START*/\n' + data + '\n' + html.slice(b));
console.log(`${out.length} themes, ${out.length * VARIANTS} boards (${ambiguous} with a word that can be traced two ways), ${sorted.length} words, ${(coded.length / 1024).toFixed(0)} KB word list`);
