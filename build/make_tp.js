// พจนานุกรมไทย-บาลี (พระมหาโพธิวงศาจารย์): build/tp_extract.py's JSON -> two data files
//   node build/make_tp.js /tmp/tp.json
// data/tp-thai.json  the book itself, one row [Thai headword, book page, the Pali part] per entry. index.html shows it on top of a
//                    Thai search (reverseHtml, tpHtml): each sense "(…)" on its own line, the Pali words as buttons, the gender
//                    marks of a noun (. , .,) as ปุ. อิต. นปุ., "ดู X" as a button to that Thai word, and the page of the book
// data/th-tp.json    a Thai dictionary of the app keyed by the Pali word: [keys, Pali word, "<Thai word> (หน้า N) · …"], so that a
//                    Pali word shows the Thai words the book gives it for (tpPHtml)
const path = require('path'), fs = require('fs');
const P = require(path.join(__dirname, '..', 'pali.js'));
const D = path.join(__dirname, '..', 'data');
const src = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const TH = '๐๑๒๓๔๕๖๗๘๙', th = n => String(n).replace(/\d/g, d => TH[d]);
const rom = w => P.thaiToRoman(w).toLowerCase();
// the same tokens as index.html TP_TOK: a sense in brackets, "ดู X, Y", a word class, a word
const TOK = /\([^()]*\)|ดู\s+[^()]+?(?=\s\(|$)|(?:กกิ|กวิ|นิ|อุ|สํา|น|ค|ก|วิ)\.(?=\s|$)|[^\s(]+/g;
const CLS = new Set(['น.', 'ค.', 'ก.', 'กกิ.', 'กวิ.', 'นิ.', 'วิ.']);          // not สํา. (an idiom, a whole phrase) nor อุ. (an example)
const THO = /[ศษซฝฟฮฦฤะัื็่้๊๋์แใไๆ]/;
const WORD = /^(.*?[^.,])(\.\.,|,\.,|,\.|\.,|\.|,)?$/;

const out = [], pali = new Map();
for (const e of src) {
  out.push([e.h, e.pg, e.b]);
  // the words that stand for the Thai word, not those of a phrase. Under น. and ค. an item ends at its gender mark or comma and
  // must be one word: "ช้าง  น. หตฺถี. คช." gives หตฺถี and คช. Under ก. and กกิ. the verbs are listed with spaces and a comma ends a
  // phrase: "ก. อธิเสติ อุสฺมาเสติ, อณฺฑานิ เสเทติ" gives the two verbs, not เสเทติ of "อณฺฑานิ เสเทติ" nor กโรติ of "กมฺมํ กโรติ"
  let cls = null, item = [];
  const verb = w => cls === 'ก.' ? /(?:ติ|เต|ยติ)$/.test(w) : !/(?:ํ|สฺส|านิ|เน|เหิ)$/.test(w);
  const take = () => {
    if (item.length === 1 || (cls === 'ก.' || cls === 'กกิ.') && item.every(w => w && verb(w))) for (const w of item) add(w, e);
    item = []; };
  for (const [t] of e.b.matchAll(TOK)) {
    if (/^(?:กกิ|กวิ|นิ|อุ|สํา|น|ค|ก|วิ)\.$/.test(t)) { take(); cls = t; continue; }
    if (t[0] === '(' || t.startsWith('ดู')) { take(); continue; }
    if (!CLS.has(cls)) continue;
    const m = t.match(WORD); if (!m) { item.push(''); continue; }
    item.push(m[1]); if (m[2] === ',' || m[2] && cls !== 'ก.' && cls !== 'กกิ.') take();
  }
  take();
}
function add(w, e) {
  w = w.replace(/^[-–]+|[-–]+$/g, '');
  if (!w || THO.test(w) || /[^ก-๎]/.test(w)) return;
  const r = rom(w); if (!r || /[฀-๿]/.test(r)) return;
  if (!pali.has(w)) pali.set(w, new Map());
  if (!pali.get(w).has(e.h)) pali.get(w).set(e.h, e.pg);
}
const rows = [...pali].map(([w, hs]) => [rom(w), w, [...hs].map(([h, pg]) => `${h} (หน้า ${th(pg)})`).join(' · ')]);
const write = (f, x) => { fs.writeFileSync(path.join(D, f), JSON.stringify(x)); return (fs.statSync(path.join(D, f)).size / 1e6).toFixed(2) + 'MB'; };
console.log('tp-thai:', out.length, 'Thai words,', write('tp-thai.json', out));
console.log('th-tp:', rows.length, 'Pali words,', rows.reduce((n, r) => n + r[2].split(' · ').length, 0), 'pairs,', write('th-tp.json', rows));
