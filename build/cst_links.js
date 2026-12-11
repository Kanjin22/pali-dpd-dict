/* Link each page of the set books to the same place in the CST Tipiṭaka (data/tipi/), and through it to the Pāḷi the
   page explains. The page's words are found in the CST text; there every comment starts with the number of the Pāḷi
   paragraph it explains ("364. anāpatti leṇetiādīsu …", in the Dhammapada aṭṭhakathā the verse), the same number as in
   the CST Pāḷi, so the page gets those paragraphs and the pages they are on.
     สมนฺต. ๑-๓  -> the Vinaya aṭṭhakathā and Pāḷi;  ธมฺมปท. ๑-๘ -> the Dhammapada aṭṭhakathā and its verses;
     วิสุทฺธิ. ๑-๒, อภิธมฺมตฺถ. -> the CST Visuddhimagga, Abhidhammatthasaṅgaha (no Pāḷi under them)
   Writes data/book-links.json: { sp1: { "<page>": ["tp-vin01a", cstPage, "tp-vin01m" | null, [[para, pāḷiPage, cstPage], …]] }, … }
   Run: node build/cst_links.js */
const fs = require('fs'), path = require('path');
const PaliBook = require('../book.js');
const DATA = path.join(__dirname, '..', 'data');
const GROUPS = [
  { books: ['sp1', 'sp2', 'sp3'], vols: [['vin01a', 'vin01m'], ['vin02a1', 'vin02m1'], ['vin02a2', 'vin02m2'], ['vin02a3', 'vin02m3'], ['vin02a4', 'vin02m4']] },
  { books: ['dhp1', 'dhp2', 'dhp3', 'dhp4', 'dhp5', 'dhp6', 'dhp7', 'dhp8'], vols: [['s0502a', 's0502m']] },
  { books: ['vism1', 'vism2'], vols: [['e0101n', null], ['e0102n', null]] },
  { books: ['abhi'], vols: [['abh07t', null]] },   // มงฺคลตฺถทีปนี is not in CST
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
  let cur = 0;
  for (const p of b.pages) for (const line of p.t.split('\n')) {
    const m = line.match(PARA); if (m && +m[1] >= cur) cur = +m[1];   // a numbered heading ("2. saṅghādisesakaṇḍaṃ") goes back
    for (const x of words(line)) { w.push(x); pg.push(p.n); para.push(cur); }
  }
  return { vol, w, pg, para };
}
// in a Pāḷi volume: paragraph number -> its page
const paraPages = vol => PaliBook.paraPages(load(`tipi/${vol}.json`));

function linkGroup({ books, vols: VOLS }, out, report) {
  const S = VOLS.map(([a]) => stream(a)), PP = VOLS.map(([, m]) => (m ? paraPages(m) : new Map()));
  const index = new Map();   // shingle -> [[vol, position]]
  S.forEach((s, v) => { for (let i = 0; i + SHINGLE <= s.w.length; i++) { const k = s.w.slice(i, i + SHINGLE).join(' '); let a = index.get(k); if (!a) index.set(k, a = []); if (a.length <= COMMON) a.push([v, i]); } });
  for (const id of books) {
    const book = load(`book-${id}.json`), links = (out[id] = {});
    let found = 0;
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
      found++;
    }
    report.push(`${id}: ${found} / ${book.pages.length} pages linked`);
  }
}
function main() {
  const out = {}, report = [];
  for (const g of GROUPS) linkGroup(g, out, report);
  fs.writeFileSync(path.join(DATA, 'book-links.json'), JSON.stringify(out));
  console.log(report.join('\n'));
}
if (require.main === module) main();
module.exports = { pageWords, words, PARA };
