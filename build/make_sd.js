// พจนานุกรม ไทย-บาลี (วัดสวนดอก): build/sd_extract.py's JSON -> two data files
//   node build/make_sd.js /tmp/sd.json
// data/sd-thai.json  the book, one row [Thai word, page, "Pali(tag) Pali(tag) …"]. index.html shows it on a Thai search under the
//                    พระมหาโพธิวงศาจารย์ book (sdBody): each Pali word a button, its tag (ปุํ. อิตฺ. นปุํ. คุณ. อาข. กิตก์ สำนวน …) after it
// data/th-sd.json    a Thai dictionary of the app keyed by the Pali word: [keys, Pali word, "<Thai word> (หน้า N) · …"] (tpPHtml).
//                    The book gives a noun as its ปฐมา (หตฺถี, ปาโป, ทานํ): the stem (ปาป, ทาน) is a key too, so that the word is found
const path = require('path'), fs = require('fs');
const P = require(path.join(__dirname, '..', 'pali.js'));
const D = path.join(__dirname, '..', 'data');
const src = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const TH = '๐๑๒๓๔๕๖๗๘๙', th = n => String(n).replace(/\d/g, d => TH[d]);
const rom = w => P.thaiToRoman(w).toLowerCase();
const THO = /[ศษซฝฟฮฦฤะัื็่้๊๋์แใไๆ]/;
const stem = (w, tag) => {
  if (w.endsWith('ํ') && /นปุํ|คุณ|ปุํ/.test(tag)) return w.slice(0, -1);              // ทานํ -> ทาน
  if (/ปุํ/.test(tag) && /โ[ก-ฮ]$/.test(w)) return w.replace(/โ([ก-ฮ])$/, '$1');        // ปาโป -> ปาป, ปญฺโห -> ปญฺห
  return w;
};
const out = [], pali = new Map();
for (const e of src) {
  out.push([e.h, e.pg, e.p]);
  for (const [, words, tags] of e.p.matchAll(/([^()]+?)\s?((?:\([^()\s]+\))+)/g)) {
    const ws = words.trim().split(/\s+/);
    if (ws.length !== 1 || /สำนวน/.test(tags)) continue;              // a phrase is not a word for the Thai word
    const w = ws[0].replace(/[,.]+$/, '');
    if (!w || THO.test(w) || /[^ก-๎]/.test(w)) continue;
    const r = rom(w); if (!r || /[฀-๿]/.test(r)) continue;
    if (!pali.has(w)) pali.set(w, { tags: new Set(), hs: new Map() });
    const x = pali.get(w); x.tags.add(tags); if (!x.hs.has(e.h)) x.hs.set(e.h, e.pg);
  }
}
const rows = [...pali].map(([w, x]) => {
  const keys = new Set([rom(w)]); for (const t of x.tags) keys.add(rom(stem(w, t)));
  return [[...keys].join('|'), w, [...x.hs].map(([h, pg]) => `${h} (หน้า ${th(pg)})`).join(' · ')];
});
const write = (f, x) => { fs.writeFileSync(path.join(D, f), JSON.stringify(x)); return (fs.statSync(path.join(D, f)).size / 1e6).toFixed(2) + 'MB'; };
console.log('sd-thai:', out.length, 'Thai words,', write('sd-thai.json', out));
console.log('th-sd:', rows.length, 'Pali words,', write('th-sd.json', rows));
