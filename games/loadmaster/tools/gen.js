// Loadmaster level generator. node gen.js > levels.json
// Builds random hold shapes, loads distinct crates, zones the floor, then checks the puzzle has exactly one solution.
let seed = 20261205;
function rnd() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const ri = n => Math.floor(rnd() * n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]];

function makeShape(n, W, H) {
  // returns placements [{r,c,o}] of n dominoes forming a connected shape inside W x H
  const occ = new Set(), key = (r, c) => r * 16 + c, ps = [];
  const free = (r, c) => r >= 0 && c >= 0 && r < H && c < W && !occ.has(key(r, c));
  const touches = (r, c) => DIR.some(([dr, dc]) => occ.has(key(r + dr, c + dc)));
  let guard = 0;
  while (ps.length < n && guard++ < 5000) {
    const r = ri(H), c = ri(W), o = ri(2);
    const r2 = r + DIR[o][0], c2 = c + DIR[o][1];
    if (!free(r, c) || !free(r2, c2)) continue;
    if (ps.length && !touches(r, c) && !touches(r2, c2)) continue;
    occ.add(key(r, c)); occ.add(key(r2, c2)); ps.push({ r, c, o });
  }
  if (ps.length < n) return null;
  const minR = Math.min(...ps.map(p => p.r)), minC = Math.min(...ps.map(p => p.c));
  ps.forEach(p => { p.r -= minR; p.c -= minC; });
  return ps;
}

function solve(L, limit, nodeCap) {
  // L: {w,h,reg[r][c] (-1 void, else region idx), rules[idx] ({t,n} or null), doms [[a,b]]}
  const { w, h, reg, rules, doms } = L;
  const val = reg.map(row => row.map(() => -1));
  const used = doms.map(() => false);
  const size = rules.map(() => 0), cnt = rules.map(() => 0), sum = rules.map(() => 0), vals = rules.map(() => []);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (reg[r][c] >= 0) size[reg[r][c]]++;
  let found = 0, nodes = 0, over = false;
  function put(r, c, v) {
    const g = reg[r][c], R = rules[g];
    let ok = true;
    if (R) {
      const s = sum[g] + v, rem = size[g] - cnt[g] - 1;
      if (R.t === 's') ok = s <= R.n && R.n - s <= 6 * rem;
      else if (R.t === 'l') ok = s < R.n;
      else if (R.t === 'g') ok = s + 6 * rem > R.n;
      else if (R.t === 'e') ok = cnt[g] === 0 || vals[g][0] === v;
      else if (R.t === 'd') ok = !vals[g].includes(v);
    }
    val[r][c] = v; cnt[g]++; sum[g] += v; vals[g].push(v);
    return ok;
  }
  function unput(r, c) { const g = reg[r][c], v = val[r][c]; val[r][c] = -1; cnt[g]--; sum[g] -= v; vals[g].pop(); }
  function rec() {
    if (found >= limit || over) return;
    if (++nodes > nodeCap) { over = true; return; }
    let r = -1, c = -1;
    outer: for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) if (reg[i][j] >= 0 && val[i][j] < 0) { r = i; c = j; break outer; }
    if (r < 0) { found++; return; }
    for (let o = 0; o < 2; o++) {
      const r2 = r + DIR[o][0], c2 = c + DIR[o][1];
      if (r2 >= h || c2 >= w || reg[r2][c2] < 0 || val[r2][c2] >= 0) continue;
      for (let d = 0; d < doms.length; d++) {
        if (used[d]) continue;
        const [a, b] = doms[d];
        for (let f = 0; f < (a === b ? 1 : 2); f++) {
          const x = f ? b : a, y = f ? a : b;
          const ok1 = put(r, c, x), ok2 = put(r2, c2, y);
          if (ok1 && ok2) { used[d] = true; rec(); used[d] = false; }
          unput(r2, c2); unput(r, c);
        }
      }
    }
  }
  rec();
  return { found, nodes, over };
}

const CFG = {
  easy:   { n: [4, 5],   W: 5, H: 4, regCap: 3, merge: 0.35, cap: 40000, weaken: 0.3, freeCells: 0.0, count: 30 },
  medium: { n: [7, 9],   W: 6, H: 5, regCap: 4, merge: 0.6, cap: 100000, weaken: 0.6, freeCells: 0.2, count: 30 },
  hard:   { n: [11, 14], W: 7, H: 6, regCap: 5, merge: 0.7, cap: 150000, weaken: 0.9, freeCells: 0.3, count: 30 },
};

function allDoms() { const a = []; for (let i = 0; i <= 6; i++) for (let j = i; j <= 6; j++) a.push([i, j]); return a; }

function tryLevel(cfg) {
  const n = cfg.n[0] + ri(cfg.n[1] - cfg.n[0] + 1);
  const ps = makeShape(n, cfg.W, cfg.H);
  if (!ps) return null;
  const w = Math.max(...ps.map(p => p.c + DIR[p.o][1])) + 1, h = Math.max(...ps.map(p => p.r + DIR[p.o][0])) + 1;
  const doms = shuffle(allDoms()).slice(0, n).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const order = shuffle(doms.map((_, i) => i));
  const val = Array.from({ length: h }, () => Array(w).fill(-1));
  const sol = [];
  ps.forEach((p, i) => {
    const d = order[i], [a, b] = doms[d], flip = ri(2);
    const r2 = p.r + DIR[p.o][0], c2 = p.c + DIR[p.o][1];
    if (flip) { val[p.r][p.c] = b; val[r2][c2] = a; sol[d] = { r: r2, c: c2, o: p.o + 2 }; }
    else { val[p.r][p.c] = a; val[r2][c2] = b; sol[d] = { r: p.r, c: p.c, o: p.o }; }
  });
  // zones: start fine (same-number groups and single cells), then merge neighbours while the answer stays unique
  const reg = val.map(row => row.map(() => -1));
  const cells = []; for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (val[r][c] >= 0) cells.push([r, c]);
  let regions = [];
  for (const [r0, c0] of shuffle(cells.slice())) {
    if (reg[r0][c0] >= 0) continue;
    const id = regions.length, mem = [[r0, c0]]; reg[r0][c0] = id;
    const target = rnd() < 0.75 ? 2 + ri(3) : 1;
    while (mem.length < target) {
      const opts = [];
      for (const [r, c] of mem) for (const [dr, dc] of DIR) {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && cc >= 0 && rr < h && cc < w && val[rr][cc] === val[r0][c0] && reg[rr][cc] < 0) opts.push([rr, cc]);
      }
      if (!opts.length) break;
      const [rr, cc] = opts[ri(opts.length)]; reg[rr][cc] = id; mem.push([rr, cc]);
    }
    regions.push(mem);
  }
  const mkInfo = mem => {
    const vs = mem.map(([r, c]) => val[r][c]), S = vs.reduce((x, y) => x + y, 0), k = vs.length;
    return { k, S, eq: k >= 2 && vs.every(v => v === vs[0]), diff: k >= 2 && new Set(vs).size === k };
  };
  const strong = f => f.eq ? { t: 'e' } : { t: 's', n: f.S };
  const CAP = cfg.cap;
  const L = { w, h, reg, rules: regions.map(m => strong(mkInfo(m))), doms };
  let res = solve(L, 2, CAP);
  if (res.over || res.found !== 1) return null;
  let merges = Math.round(regions.length * cfg.merge), attempts = regions.length * 10;
  while (merges > 0 && attempts-- > 0) {
    const live = regions.map((m, i) => m.length ? i : -1).filter(i => i >= 0);
    const i = live[ri(live.length)];
    const nb = new Set();
    for (const [r, c] of regions[i]) for (const [dr, dc] of DIR) {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && cc >= 0 && rr < h && cc < w && reg[rr][cc] >= 0 && reg[rr][cc] !== i) nb.add(reg[rr][cc]);
    }
    const opts = [...nb].filter(j => regions[i].length + regions[j].length <= cfg.regCap);
    if (!opts.length) continue;
    const j = opts[ri(opts.length)];
    const merged = regions[i].concat(regions[j]), oldI = regions[i], oldJ = regions[j], oldRi = L.rules[i], oldRj = L.rules[j];
    for (const [r, c] of oldJ) reg[r][c] = i;
    regions[i] = merged; regions[j] = []; L.rules[i] = strong(mkInfo(merged)); L.rules[j] = null;
    const r2 = solve(L, 2, CAP);
    if (!r2.over && r2.found === 1) { merges--; continue; }
    for (const [r, c] of oldJ) reg[r][c] = j;
    regions[i] = oldI; regions[j] = oldJ; L.rules[i] = oldRi; L.rules[j] = oldRj;
  }
  // compact region ids
  { const map = []; let k = 0; regions.forEach((m, i) => { map[i] = m.length ? k++ : -1; });
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (reg[r][c] >= 0) reg[r][c] = map[reg[r][c]];
    regions = regions.filter(m => m.length); }
  const info = regions.map(mkInfo);
  const rules = info.map(strong);
  L.rules = rules;
  // weaken rules while the answer stays unique
  const idxs = shuffle(regions.map((_, i) => i));
  let budget = Math.round(regions.length * cfg.weaken), freeBudget = Math.floor(cells.length * cfg.freeCells);
  for (const i of idxs) {
    if (budget <= 0) break;
    const f = info[i], cands = [];
    if (f.k <= freeBudget) cands.push(null);
    if (f.diff && f.k >= 2 && rnd() < 0.6) cands.unshift({ t: "d" });
    if (f.S < 6 * f.k && !(f.k === 1 && f.S === 0)) cands.push({ t: 'l', n: f.S + 1 + (rnd() < 0.3 ? 1 : 0) });
    if (f.S > 0 && !(f.k === 1 && f.S === 6)) cands.push({ t: 'g', n: f.S - 1 - (f.S > 1 && rnd() < 0.3 ? 1 : 0) });

    // prefer weaker first with some shuffling
    if (rnd() < 0.35) shuffle(cands);
    const old = rules[i];
    for (const cand of cands) {
      if (old.t === 'e' && cand && cand.t !== 'l' && cand.t !== 'g' && cand !== null) continue;
      rules[i] = cand;
      const r2 = solve(L, 2, CAP);
      if (!r2.over && r2.found === 1) { budget--; if (!cand) freeBudget -= f.k; break; }
      rules[i] = old;
    }
  }
  res = solve(L, 2, 5000000);
  if (res.over || res.found !== 1) return null;
  const full = solve(L, 2, 5000000);
  // merge free zones into one "no rule" marker, encode
  const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let li = 0; const name = rules.map(R => R ? letters[li++] : '_');
  const g = reg.map(row => row.map(x => x < 0 ? '.' : name[x]).join('')).join('/');
  const r = {}; rules.forEach((R, i) => { if (R) r[name[i]] = R.t + (R.n != null ? R.n : ''); });
  const kinds = new Set(rules.filter(Boolean).map(R => R.t));
  return { n, nodes: full.nodes, kinds: kinds.size, lvl: { w, h, g, r, d: doms.map(d => d.join('')).join(','), s: sol.map(p => '' + p.r + p.c + (p.o % 4)).join(',') } };
}

const out = {};
for (const [name, cfg] of Object.entries(CFG)) {
  const got = [], seen = new Set();
  let tries = 0;
  while (got.length < cfg.count * 1.4 && tries++ < 200000) {
    const L = tryLevel(cfg);
    if (!L) continue;
    if (name !== 'easy' && L.kinds < 3) continue;
    if (seen.has(L.lvl.g)) continue; seen.add(L.lvl.g);
    got.push(L); if (got.length % 10 === 0) process.stderr.write(name + " " + got.length + " @" + tries + "\n");
  }
  // keep the more interesting half, order by size then search effort
  got.sort((a, b) => b.kinds - a.kinds || b.nodes - a.nodes);
  const keep = got.slice(0, cfg.count).sort((a, b) => a.n - b.n || a.nodes - b.nodes);
  process.stderr.write(`${name}: ${keep.length} levels, ${tries} tries, nodes ${keep.map(k => k.nodes).join(' ')}\n`);
  out[name] = keep.map(k => k.lvl);
}
console.log(JSON.stringify(out));
