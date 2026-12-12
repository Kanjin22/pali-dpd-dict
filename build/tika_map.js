/* The textbooks that comment on another textbook of the set, from learntripitaka.com (หลักสูตรเปรียญ), with no page numbers of
   the book they explain (unlike build/yojana.js, whose pages end with the pages of สมนฺต.):
     ayoj1-3  อภิธมฺมตฺถวิภาวินิยา ปญฺจิกา นาม อตฺถโยชนา ภาค ๑-๓ (ประโยค ๙: 09/01-03.zip) -> อภิธมฺมตฺถ. (abhi)
     vmt1-2   ปรมตฺถมญฺชุสา วิสุทฺธิมคฺคสํวณฺณนา มหาฏีกาสมฺมตา ภาค ๑-๒ (ประโยค ๘: 08/10-11.zip) -> วิสุทฺธิ. ๑-๒ (vism1, vism2)
   Each page is put against the pages of the book it explains by the words it quotes: the pages of the two books stay in order
   (a monotone path of the most shared words, found by dynamic programming), so a page with few quotations is placed by the
   pages round it. A page of the commentary covers the pages from its own to the next one's, at most three.

   node build/tika_map.js extract <09/01> <09/02> <09/03> <08/10> <08/11>   (the unzipped folders)
        -> build/pali-books/ayoj1-3.txt, vmt1-2.txt
   node build/tika_map.js     -> adds abhi, vism1, vism2 to data/yoj-map.json (what build/yojana.js writes for sp1-3)
     { "abhi": { "<page>": [["ayoj1", 5], …] }, … } */
const fs = require('fs'), path = require('path');
const PaliBook = require('../book.js'), Y = require('./yojana.js');
const DATA = path.join(__dirname, '..', 'data'), PALI = path.join(__dirname, 'pali-books');
// id, volume title (the "match" of books.config.json), what it explains (books in the order of their pages)
const SETS = [
  { id: 'ayoj1', title: 'อภิธมฺมตฺถวิภาวินี อตฺถโยชนา ภาค ๑', into: ['abhi'], group: 'abhi' },
  { id: 'ayoj2', title: 'อภิธมฺมตฺถวิภาวินี อตฺถโยชนา ภาค ๒', into: ['abhi'], group: 'abhi' },
  { id: 'ayoj3', title: 'อภิธมฺมตฺถวิภาวินี อตฺถโยชนา ภาค ๓', into: ['abhi'], group: 'abhi' },
  { id: 'vmt1', title: 'ปรมตฺถมญฺชุสา วิสุทฺธิมคฺค-มหาฏีกา ภาค ๑', into: ['vism1', 'vism2'], group: 'vism' },
  { id: 'vmt2', title: 'ปรมตฺถมญฺชุสา วิสุทฺธิมคฺค-มหาฏีกา ภาค ๒', into: ['vism1', 'vism2'], group: 'vism' },
];
const MAX_SPAN = 3;

function extract(dirs) {
  SETS.forEach((set, i) => {
    const dir = dirs[i], files = fs.readdirSync(dir).filter(f => /^\d+\.txt$/.test(f)).sort();
    const out = files.map((f, n) => {
      let t = Y.decode(fs.readFileSync(path.join(dir, f))).replace(/\r/g, '').replace(/<span class="LineNumber">.*?<\/span>/g, '').replace(/\uFFFD/g, '');   // two bytes at a line end (0xFD, 0xFE in 08/10) are no letter
      const notes = []; t = t.replace(/<span class='footnote'>(.*?)<\/span>/g, (m, x) => { notes.push('@ ' + x.trim()); return ''; });
      t = t.replace(/<SUP>([๐-๙]+)<\/SUP>/g, ' $1- ').replace(/<\/?[A-Za-z][^>]*>/g, '').replace(/\n{3,}/g, '\n\n');
      // the running title at the head of a page ("อภิธมฺมตฺถวิภาวินิยา  หน้า  10") is not the text
      t = t.replace(/^(\s*\n)*[^\n]*หน้า\s+[0-9๐-๙]+\s*\n/, '').replace(/\s+$/, '');
      return `========================================\n อรรถกถาบาลี เล่มที่ ${i + 1}\n${set.title} หน้า ${n + 1}\n========================================\n${t}\n${notes.join('\n')}${notes.length ? '\n' : ''}`;
    });
    fs.writeFileSync(path.join(PALI, set.id + '.txt'), out.join(''));
    console.log(set.id, files.length, 'pages');
  });
}

const toks = t => new Set(PaliBook.forms(PaliBook.resolveJoins(t.replace(/<[^>]*>/g, '').split('\n')).join('\n')).filter(w => w.length >= 4));
const pagesOf = id => {   // the text of the pages of a built book (data/book-<id>.json), by page
  return JSON.parse(fs.readFileSync(path.join(DATA, `book-${id}.json`), 'utf8')).pages;
};

// src, tgt: arrays of word sets; the target page (index) of each source page, the scores of every pair
function align(src, tgt) {
  const df = new Map(), idx = new Map();
  tgt.forEach((s, j) => s.forEach(w => { df.set(w, (df.get(w) || 0) + 1); let a = idx.get(w); if (!a) idx.set(w, a = []); a.push(j); }));
  const n = src.length, m = tgt.length;
  const sc = src.map(s => { const a = new Float64Array(m); s.forEach(w => { const p = idx.get(w); if (p) { const wt = 1 / Math.log(2 + df.get(w)); for (const j of p) a[j] += wt; } }); return a; });
  const bk = []; let prev = new Float64Array(m);
  for (let i = 0; i < n; i++) {
    const cur = new Float64Array(m), b = new Int32Array(m); let best = 0, bj = 0;
    for (let j = 0; j < m; j++) { if (i && prev[j] > best) { best = prev[j]; bj = j; } cur[j] = sc[i][j] + (i ? best : 0); b[j] = bj; }
    bk.push(b); prev = cur;
  }
  let j = 0, top = -1; prev.forEach((v, k) => { if (v > top) { top = v; j = k; } });
  const at = new Array(n);
  for (let i = n - 1; i >= 0; i--) { at[i] = j; j = bk[i][j]; }
  return at;
}

function build(out) {
  for (const group of ['abhi', 'vism']) {
    const sets = SETS.filter(s => s.group === group), into = sets[0].into;
    const tgt = [], where = [];   // every page of the books explained, in order: [book, page]
    for (const b of into) for (const p of pagesOf(b)) { tgt.push(toks(p.t)); where.push([b, p.n]); }
    const src = [], from = [];
    for (const s of sets) { const pg = Y.pagesOfTxt(s.id); for (let p = 1; p < pg.length; p++) { src.push(toks(pg[p])); from.push([s.id, p]); } }
    const at = align(src, tgt);
    into.forEach(b => { out[b] = {}; });
    from.forEach(([id, p], i) => {
      const last = Math.min(at[i] + MAX_SPAN - 1, Math.max(at[i], i + 1 < at.length ? at[i + 1] : at[i]));
      for (let j = at[i]; j <= last; j++) { const [b, n] = where[j]; const a = out[b][n] || (out[b][n] = []); if (!a.some(x => x[0] === id && x[1] === p)) a.push([id, p]); }
    });
    console.log(group, src.length, 'pages put against', tgt.length, '; pages covered:', into.map(b => b + ' ' + Object.keys(out[b]).length + '/' + pagesOf(b).length).join(', '));
  }
}

if (require.main === module) {
  if (process.argv[2] === 'extract') extract(process.argv.slice(3));
  else { const f = path.join(DATA, 'yoj-map.json'), M = JSON.parse(fs.readFileSync(f, 'utf8')); build(M); fs.writeFileSync(f, JSON.stringify(M)); }
}
module.exports = { SETS, align, toks };
