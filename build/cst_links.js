/* Link each page of the set books to the same place in the CST Tipiṭaka (data/tipi/), and through it to the Pāḷi the
   page explains. The page's words are found in the CST text; there every comment starts with the number of the Pāḷi
   paragraph it explains ("364. anāpatti leṇetiādīsu …", in the Dhammapada aṭṭhakathā the verse), the same number as in
   the CST Pāḷi, so the page gets those paragraphs and the pages they are on.
     สมนฺต. ๑-๓  -> the Vinaya aṭṭhakathā and Pāḷi;  ธมฺมปท. ๑-๘ -> the Dhammapada aṭṭhakathā and its verses;
     วิสุทฺธิ. ๑-๒, อภิธมฺมตฺถ. -> the CST Visuddhimagga, Abhidhammatthasaṅgaha (no Pāḷi under them);
     ปรมตฺถมญฺชุสา ๑-๒ (the textbook's มหาฏีกา) -> the CST วิสุทฺธิมคฺค-มหาฏีกา
   The ṭīkā (สารตฺถทีปนี for สมนฺต., the มหาฏีกา for วิสุทฺธิ.) number their comments with the same paragraph numbers, but a
   ṭīkā volume may start counting again for each Pāḷi book: among its paragraphs of that number the one is taken whose
   words ("gahapatidānacīvaranti") are most found in that paragraph of the aṭṭhakathā.
   Writes data/book-links.json: { sp1: { "<page>": ["tp-vin01a", cstPage, "tp-vin01m" | null, [[para, pāḷiPage, cstPage], …],
     [[para, "tp-vin01t2", ṭīkāPage], …]] }, … }   (the last only when a ṭīkā was found)
   Run: node build/cst_links.js */
const fs = require('fs'), path = require('path');
const PaliBook = require('../book.js');
const DATA = path.join(__dirname, '..', 'data');
const GROUPS = [
  { books: ['sp1', 'sp2', 'sp3'], vols: [['vin01a', 'vin01m', ['vin01t1', 'vin01t2']], ['vin02a1', 'vin02m1', ['vin02t:1-128']], ['vin02a2', 'vin02m2', ['vin02t:129-361']], ['vin02a3', 'vin02m3', ['vin02t:362-450']], ['vin02a4', 'vin02m4', ['vin02t:451-']]] },
  // (สารตฺถทีปนี ๓ holds the ṭīkā on four books, each counting its paragraphs from 1: its pages by its contents)
  { books: ['dhp1', 'dhp2', 'dhp3', 'dhp4', 'dhp5', 'dhp6', 'dhp7', 'dhp8'], vols: [['s0502a', 's0502m']] },
  { books: ['vism1', 'vism2'], vols: [['e0101n', null, ['e0103n']], ['e0102n', null, ['e0104n']]] },
  { books: ['abhi'], vols: [['abh07t', null]] },
  // ปรมตฺถมญฺชุสา ๑-๒ of the textbooks is the same text as the CST วิสุทฺธิมคฺค-มหาฏีกา (the printed marks are kept there)
  { books: ['vmt1', 'vmt2'], vols: [['e0103n', null], ['e0104n', null]] },   // มงฺคลตฺถทีปนี is not in CST
];
const SHINGLE = 4, COMMON = 12;

const load = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const words = s => s.toLowerCase().replace(/ṁ/g, 'ṃ').replace(/[‘’'"“”]/g, '').match(/[a-zāīūṃṅñṭḍṇḷ]+/g) || [];
const PARA = PaliBook.PARA;

// the words of a Thai page in roman letters: a word broken at the line end ("วีมํสน-\nสมฺปฏิจฺฉเนสุ") joined again, footnote marks dropped
function pageWords(t) {
  const joined = t.replace(/([ก-๎])-\s*\n\s*/g, '$1').replace(/[๐-๙]+-/g, ' ');
  return words(PaliBook.toRoman(joined));
}

// the CST aṭṭhakathā as one stream of words, each with its page and the Pāḷi paragraph it comments on
function stream(vol) {
  const b = load(`tipi/${vol}.json`), w = [], pg = [], para = [];
  // a numbered heading ("2. saṅghādisesakaṇḍaṃ") goes back and is not a paragraph (PaliBook.paraWalk)
  PaliBook.paraWalk(b, (line, n, cur) => { for (const x of words(line)) { w.push(x); pg.push(n); para.push(cur); } });
  return { vol, w, pg, para };
}
// in a Pāḷi volume: paragraph number -> its page
const paraPages = vol => PaliBook.paraPages(load(`tipi/${vol}.json`));

// a word as the ṭīkā quotes it and as the aṭṭhakathā has it: "cīvaranti" and "cīvaraṃ" both "cīvara"
const stem = w => w.replace(/(?:ṃ|n)?ti$/, '').replace(/ṃ$/, '');
// every numbered comment of the ṭīkā: number -> [{ id, page, words }], its words up to the next number
function tikaParas(ids) {
  const m = new Map();
  for (const spec of ids) {   // "vin02t:129-361": those pages only
    const [id, range] = spec.split(':'), [lo, hi] = (range || '').split('-').map(x => +x || 0);
    const b = load(`tipi/${id}.json`); let cur = null;
    for (const p of b.pages) for (const line of p.t.split('\n')) {
      if ((lo && p.n < lo) || (hi && p.n > hi)) continue;
      const x = line.match(PARA);
      if (x) { cur = { id: 'tp-' + id, page: p.n, words: new Set() }; let a = m.get(+x[1]); if (!a) m.set(+x[1], a = []); a.push(cur); }
      if (cur && cur.words.size < 400) for (const w of words(line)) if (w.length >= 5) cur.words.add(stem(w));
    }
  }
  return m;
}
// the comment of the ṭīkā on a paragraph of the aṭṭhakathā (its words: a Set of stems), or null
function tikaOf(T, k, at) {
  let best = null, score = 2;   // at least three words in common
  for (const c of T.get(k) || []) { let n = 0; for (const w of c.words) if (at.has(w)) n++; if (n > score) { score = n; best = c; } }
  return best;
}

// vols: [aṭṭhakathā, its Pāḷi or null, the ṭīkā volumes on it (optional)]
function linkGroup({ books, vols: VOLS }, out, report) {
  const S = VOLS.map(([a]) => stream(a)), PP = VOLS.map(([, m]) => (m ? paraPages(m) : new Map()));
  const TV = VOLS.map(([, , t]) => (t ? tikaParas(t) : null)), T = TV.some(Boolean), tk = new Map();   // tk: "vol|para" -> [ṭīkā, page] or null
  // the words of each paragraph of the aṭṭhakathā, stemmed
  const AW = S.map(s => { const m = new Map(); s.w.forEach((w, i) => { if (!s.para[i] || w.length < 5) return; let a = m.get(s.para[i]); if (!a) m.set(s.para[i], a = new Set()); a.add(stem(w)); }); return m; });
  const tikaFor = (v, k) => { const key = v + '|' + k; if (!tk.has(key)) { const c = TV[v] && tikaOf(TV[v], k, AW[v].get(k) || new Set()); tk.set(key, c && [c.id, c.page]); } return tk.get(key); };
  const index = new Map();   // shingle -> [[vol, position]]
  S.forEach((s, v) => { for (let i = 0; i + SHINGLE <= s.w.length; i++) { const k = s.w.slice(i, i + SHINGLE).join(' '); let a = index.get(k); if (!a) index.set(k, a = []); if (a.length <= COMMON) a.push([v, i]); } });
  for (const id of books) {
    const book = load(`book-${id}.json`), links = (out[id] = {});
    let found = 0, tfound = 0;
    for (const p of book.pages) {
      const w = pageWords(p.t), hits = [];
      for (let i = 0; i + SHINGLE <= w.length; i++) { const a = index.get(w.slice(i, i + SHINGLE).join(' ')); if (a && a.length <= COMMON) for (const h of a) hits.push(h); }
      if (hits.length < 3) continue;
      // the volume with most hits, and in it the densest stretch about as long as the page
      const byVol = new Map(); for (const [v, i] of hits) { if (!byVol.has(v)) byVol.set(v, []); byVol.get(v).push(i); }
      const [v, pos] = [...byVol].sort((a, b) => b[1].length - a[1].length)[0];
      pos.sort((a, b) => a - b);
      const span = w.length * 1.6 + 20; let best = [0, 0];
      for (let i = 0, j = 0; j < pos.length; j++) { while (pos[j] - pos[i] > span) i++; if (j - i > best[1] - best[0]) best = [i, j]; }
      if (best[1] - best[0] + 1 < 3) continue;
      const s = S[v], from = pos[best[0]], to = pos[best[1]];
      const paras = [];
      for (let i = from; i <= to; i++) if (s.para[i] && !paras.some(x => x[0] === s.para[i])) paras.push([s.para[i], s.pg[i]]);
      // the CST aṭṭhakathā page where the page starts, even with no Pāḷi to link (the bāhiranidāna)
      links[p.n] = ['tp-' + VOLS[v][0], s.pg[from], VOLS[v][1] && 'tp-' + VOLS[v][1], paras.filter(([k]) => PP[v].has(k)).map(([k, apg]) => [k, PP[v].get(k), apg])];
      const tks = T ? paras.map(([k]) => [k, tikaFor(v, k)]).filter(([, c]) => c).map(([k, c]) => [k, c[0], c[1]]) : [];
      if (tks.length) links[p.n].push(tks);
      found++; if (tks.length) tfound++;
    }
    report.push(`${id}: ${found} / ${book.pages.length} pages linked${T ? `, ${tfound} with the ṭīkā` : ''}`);
  }
}
function main() {
  const out = {}, report = [];
  for (const g of GROUPS) linkGroup(g, out, report);
  fs.writeFileSync(path.join(DATA, 'book-links.json'), JSON.stringify(out));
  console.log(report.join('\n'));
}
if (require.main === module) main();
module.exports = { pageWords, words, PARA, stem };
