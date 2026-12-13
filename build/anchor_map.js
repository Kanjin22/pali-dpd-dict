/* Where a page of a commentary book (ปรมตฺถมญฺชุสา for the Visuddhimagga, โยชนา for the Abhidhammattha-saṅgaha) belongs in the
   book it explains, by the words it quotes.
   Every entry of such a book opens with a word of the explained book ("เสยฺยนฺติ"). The words of the commentary that occur
   only once or twice in the explained book are anchors (a word closed with -ti, or run on into -tiādi, counts for what it quotes: the ending is dropped). The
   anchors are put in order by the heaviest chain that never goes back (weighted longest increasing run: a word found in 2
   places weighs half), so a word that happens to be elsewhere in the book does not pull a page away. A page of the
   commentary covers the pages of the explained book that its own anchors sit on; a page without an anchor, the pages between
   the anchors round it.
   Held out for a test (build/tests/anchor_map.test.js): half of the quoted words are left out of the chain and looked for
   afterwards on the pages the chain gives for them.

   node build/anchor_map.js           -> replaces the vism1, vism2 and abhi keys of data/yoj-map.json (run after tika_map.js)
   node build/anchor_map.js eval      -> the held-out test of each. */
const fs = require('fs'), path = require('path');
const PaliBook = require('../book.js'), Y = require('./yojana.js'), T = require('./tika_map.js');
const DATA = path.join(__dirname, '..', 'data');
const ord = t => PaliBook.forms(PaliBook.resolveJoins(t.replace(/<[^>]*>/g, '').split('\n')).join('\n'));
const EDGE = 1;   // a page whose first (last) anchor is within this many pages of the one before (after) it takes that page too
const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
const pagesOf = id => JSON.parse(fs.readFileSync(path.join(DATA, 'book-' + id + '.json'))).pages;
const stems = s => { const o = new Set([s, s.replace(/ā$/, 'a').replace(/ī$/, 'i').replace(/ū$/, 'u')]); for (const x of [...o]) if (x.endsWith('n')) o.add(x.slice(0, -1) + 'ṃ'); return [...o]; };

// words of the explained books in order, the page (index into `pages`) of each
function target(into) {
  const V = [], VP = [], pages = [];
  for (const b of into) for (const p of pagesOf(b)) { pages.push([b, p.n]); for (const w of ord(p.t)) { V.push(w); VP.push(pages.length - 1); } }
  const occ = new Map(); V.forEach((w, j) => { let a = occ.get(w); if (!a) occ.set(w, a = []); a.push(j); });
  return { V, VP, pages, occ };
}
// the words of the commentary that can be anchors: { i (running number), src (index of the page), k, quote, js (places in the target) }
function anchors(sets, tg) {
  const out = [], srcPages = []; let gi = 0;
  for (const s of sets) {
    const pg = Y.pagesOfTxt(s.id);
    for (let p = 1; p < pg.length; p++) {
      const si = srcPages.length; srcPages.push({ id: s.id, p, from: gi });
      const ws = ord(pg[p]);
      ws.forEach((f, k) => {
        if (f.length < 6 && !PaliBook.quoteBase(f)) return;
        const base = PaliBook.quoteBase(f), quote = base !== null;
        let js = null;
        if (quote) { const set = new Set(); for (const v of stems(base)) { const a = tg.occ.get(v); if (a && a.length <= 4) for (const j of a) set.add(j); } if (set.size) js = [...set]; }
        else { const a = tg.occ.get(f); if (a && a.length <= 2) js = a; }
        if (js) out.push({ i: gi + k, si, k, quote, js, id: s.id, p });
      });
      gi += ws.length; srcPages[si].to = gi;
    }
  }
  return { items: out, srcPages };
}
// the heaviest chain of (word, place) with the places strictly increasing
function chain(items, n) {
  const pairs = [];
  items.forEach((it, x) => { for (const j of it.js) pairs.push({ x, j, w: 1 / it.js.length }); });
  pairs.sort((a, b) => a.x - b.x || a.j - b.j);
  const N = n + 1, bit = new Float64Array(N + 1), arg = new Int32Array(N + 1).fill(-1);
  const q = j => { let m = 0, a = -1; for (j++; j > 0; j -= j & -j) if (bit[j] > m) { m = bit[j]; a = arg[j]; } return [m, a]; };
  const up = (j, v, a) => { for (j++; j <= N; j += j & -j) if (v > bit[j]) { bit[j] = v; arg[j] = a; } };
  const best = new Float64Array(pairs.length), prev = new Int32Array(pairs.length);
  for (let k = 0; k < pairs.length;) {
    let e = k; while (e < pairs.length && pairs[e].x === pairs[k].x) e++;
    for (let m = k; m < e; m++) { const [v, a] = q(pairs[m].j - 1); best[m] = v + pairs[m].w; prev[m] = a; }
    for (let m = k; m < e; m++) up(pairs[m].j, best[m], m);
    k = e;
  }
  let bm = 0, bi = -1; best.forEach((v, m) => { if (v > bm) { bm = v; bi = m; } });
  const out = []; while (bi >= 0) { out.push({ it: items[pairs[bi].x], j: pairs[bi].j }); bi = prev[bi]; }
  return out.reverse();
}
// pages of the target (index into tg.pages) for each page of the commentary, from a chain
function ranges(ch, srcPages, tg) {
  return srcPages.map((sp, si) => {
    const mine = ch.filter(c => c.it.si === si).map(c => tg.VP[c.j]);
    let a = null, b = null;
    for (const c of ch) { if (c.it.i < sp.from) a = tg.VP[c.j]; else if (c.it.i >= sp.to && b === null) b = tg.VP[c.j]; }
    if (mine.length) {
      let lo = Math.min(...mine), hi = Math.max(...mine);
      if (EDGE) { if (a !== null && lo - a <= EDGE) lo = a; if (b !== null && b - hi <= EDGE) hi = b; }
      return [lo, hi];
    }
    return [a === null ? (b === null ? 0 : b) : a, b === null ? a : b];
  });
}
const GROUPS = () => ['vism', 'abhi'].map(g => ({ group: g, sets: T.SETS.filter(s => s.group === g) }));

function build(group) {
  const sets = T.SETS.filter(s => s.group === group), tg = target(sets[0].into), { items, srcPages } = anchors(sets, tg);
  const ch = chain(items, tg.V.length), rg = ranges(ch, srcPages, tg), map = {};
  srcPages.forEach((sp, si) => {
    const [a, b] = rg[si];
    for (let t = a; t <= b; t++) { const [bk, n] = tg.pages[t]; ((map[bk] = map[bk] || {})[n] = map[bk][n] || []).push([sp.id, sp.p]); }
  });
  return map;
}
// held-out test: half of the words are left out of the chain; of those, the share whose places (at most 3) lie on the pages
// of their commentary page, and, of those that lie within ten pages of the chain at all, the share
function evaluate(group) {
  const sets = T.SETS.filter(s => s.group === group), tg = target(sets[0].into), { items, srcPages } = anchors(sets, tg);
  const train = items.filter(l => hash(l.id + l.p + '_' + l.k) % 2 === 0), test = items.filter(l => hash(l.id + l.p + '_' + l.k) % 2 === 1 && l.quote && l.js.length <= 3);
  const rg = ranges(chain(train, tg.V.length), srcPages, tg);
  let hit = 0, near = 0, wid = 0;
  for (const t of test) {
    const [a, b] = rg[t.si], ps = t.js.map(j => tg.VP[j]);
    wid += b - a + 1;
    if (ps.some(x => x >= a && x <= b)) hit++;
    if (ps.some(x => x >= a - 10 && x <= b + 10)) near++;
  }
  return { test: test.length, inRange: hit / test.length, within10: near / test.length, inRangeOfNear: hit / near, avgPages: wid / test.length };
}
module.exports = { build, evaluate, target, anchors, chain, ranges };

if (require.main === module) {
  if (process.argv[2] === 'eval') for (const g of ['vism', 'abhi']) console.log(g, evaluate(g));
  else {
    const f = path.join(DATA, 'yoj-map.json'), M = JSON.parse(fs.readFileSync(f));
    for (const g of ['vism', 'abhi']) {
      const m = build(g);
      for (const bk of Object.keys(m)) { const o = {}; Object.keys(m[bk]).map(Number).sort((a, b) => a - b).forEach(n => { o[n] = m[bk][n]; }); M[bk] = o; }
    }
    fs.writeFileSync(f, JSON.stringify(M));
    for (const bk of ['vism1', 'vism2', 'abhi']) console.log(bk, Object.keys(M[bk]).length, 'pages');
  }
}
