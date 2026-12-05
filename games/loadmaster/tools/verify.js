// independent check: every level has exactly one answer, and the stored answer is it
const l = require(process.argv[2]);
const D = [[0,1],[1,0],[0,-1],[-1,0]];
let bad = 0;
for (const k in l) l[k].forEach((L, idx) => {
  const rows = L.g.split('/'), doms = L.d.split(',').map(s => [+s[0], +s[1]]);
  const cells = []; rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') cells.push([r, c]); }));
  if (cells.length !== doms.length * 2 || rows.length !== L.h || rows.some(r => r.length !== L.w)) { bad++; console.log('shape', k, idx); }
  if (new Set(L.d.split(',')).size !== doms.length) { bad++; console.log('dupe', k, idx); }
  const zones = {}; cells.forEach(([r, c]) => { const ch = rows[r][c]; if (ch !== '_') (zones[ch] = zones[ch] || []).push(r + ',' + c); });
  if (Object.keys(zones).sort().join() !== Object.keys(L.r).sort().join()) { bad++; console.log('rules', k, idx); }
  const val = new Map();
  const check = (final) => {
    for (const z in zones) {
      const vs = zones[z].map(x => val.get(x)).filter(v => v !== undefined), rem = zones[z].length - vs.length;
      if (!final && rem) { // light pruning only
        const s = vs.reduce((a, b) => a + b, 0), t = L.r[z][0], n = +L.r[z].slice(1);
        if (t === 's' && (s > n || s + 6 * rem < n)) return false;
        if (t === 'l' && s >= n) return false;
        if (t === 'e' && new Set(vs).size > 1) return false;
        if (t === 'd' && new Set(vs).size < vs.length) return false;
        continue;
      }
      const s = vs.reduce((a, b) => a + b, 0), t = L.r[z][0], n = +L.r[z].slice(1), u = new Set(vs).size;
      if (t === 's' && s !== n) return false; if (t === 'l' && !(s < n)) return false; if (t === 'g' && !(s > n)) return false;
      if (t === 'e' && u !== 1) return false; if (t === 'd' && u !== vs.length) return false;
    }
    return true;
  };
  // stored answer
  const s = L.s.split(',').map(x => [+x[0], +x[1], +x[2]]);
  s.forEach(([r, c, o], i) => { val.set(r + ',' + c, doms[i][0]); val.set((r + D[o][0]) + ',' + (c + D[o][1]), doms[i][1]); });
  if (val.size !== cells.length || cells.some(([r, c]) => !val.has(r + ',' + c)) || !check(true)) { bad++; console.log('stored answer wrong', k, idx); }
  val.clear();
  // count answers, filling from the LAST square backwards (opposite order to the generator)
  const rev = cells.slice().reverse(), used = doms.map(() => false); let count = 0;
  const isCell = (r, c) => r >= 0 && c >= 0 && r < L.h && c < L.w && rows[r][c] !== '.';
  (function rec() {
    if (count > 1) return;
    const cell = rev.find(([r, c]) => !val.has(r + ',' + c));
    if (!cell) { if (check(true)) count++; return; }
    const [r, c] = cell;
    for (const [dr, dc] of [[0, -1], [-1, 0]]) {
      const r2 = r + dr, c2 = c + dc;
      if (!isCell(r2, c2) || val.has(r2 + ',' + c2)) continue;
      doms.forEach(([a, b], d) => {
        if (used[d]) return;
        for (const [x, y] of a === b ? [[a, b]] : [[a, b], [b, a]]) {
          val.set(r + ',' + c, x); val.set(r2 + ',' + c2, y);
          if (check(false)) { used[d] = true; rec(); used[d] = false; }
          val.delete(r + ',' + c); val.delete(r2 + ',' + c2);
        }
      });
    }
  })();
  if (count !== 1) { bad++; console.log('answers', count, k, idx); }
});
console.log(bad ? bad + ' PROBLEMS' : 'all levels verified: exactly one answer each');
