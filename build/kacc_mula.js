/* The Thai translation of the Kaccāyana suttas for the app, from กัจจายนมูลแปล cut into suttas (build/kacc-mula/kacc_mula.py):
     node build/kacc_mula.js build/thai-books/kacc-mula.ocr.json build/thai-books/kacc-mahapali.json build/thai-books/kacc-mula.json [--fix-ocr]
   The book's pages are now read by eye (build/thai-books/kacc-mula.read.json), so the Pali needs no fixing; with
   --fix-ocr, for a machine OCR:
   The OCR reads Thai well but Pali badly: the phinthu ( ฺ ) as sara u ( ุ ) and the nikkhahit ( ํ ) as the
   thanthakhat ( ์ ). In a word written only with the letters Pali uses, ์ is put back to ํ, and each ุ before a consonant
   after a consonant (not อ) is tried as ฺ: the spelling that DPD knows (as a word or a form of one; else one the splitter can cut into words) is
   kept, with the fewest changes. A word nothing knows gets ฺ only where it makes a Pali cluster (สฺส, นฺท, ตฺร ...).
   Lines before the translation that are Pali only (the sutta going on to a second line) are left out. A sutta the OCR
   did not find gets the Mahapali translation instead, with a line naming it. Out: { "<sutta>": { t: [lines] } }. */
'use strict';
const fs = require('fs');
const P = require('../pali.js');
const { loadDeps } = require('./build_books.js');

const CONS = 'กขคฆงจฉชฌญฏฐฑฒณตถทธนปผพภมยรลวสหฬอ';
const PALI_TOK = new RegExp(`^[${CONS}ฎาิีุูเโํฺ์]+$`);
const THAI_ONLY = /[ซดบฝฟศษฮฤฦะัำใไๅ่้๊๋็]/;
// clusters Pali writes with a phinthu: a letter doubled, a letter and its aspirate, a nasal before its own row, and the
// common ones with ร ล ว ย ห ม น ส
const ROWS = ['กขคฆง', 'จฉชฌญ', 'ฏฐฑฒณ', 'ตถทธน', 'ปผพภม'];
const CLUSTER = new Set();
for (const r of ROWS) {
  for (const c of r) CLUSTER.add(c + c);
  CLUSTER.add(r[0] + r[1]); CLUSTER.add(r[2] + r[3]);
  for (const c of r.slice(0, 4)) CLUSTER.add(r[4] + c);
}
for (const c of 'ยลวสฬ') CLUSTER.add(c + c);
for (const a of 'กคตทปพภสธฑ') for (const b of 'รลวยม') CLUSTER.add(a + b);
for (const a of 'ณนมลยวฬญ') CLUSTER.add(a + 'ห');
for (const a of 'สหทนตกคม') for (const b of 'มนยว') CLUSTER.add(a + b);
['สต', 'สถ', 'สก', 'สข', 'สป', 'สผ', 'หม', 'หน', 'หย', 'หว', 'หล', 'ณย', 'นย', 'ลย', 'สฏ'].forEach(x => CLUSTER.add(x));

function fixer(deps) {
  const { dpd, decon } = deps;
  const cache = new Map();
  const inDpd = w => dpd.lookup(w).hits.some(h => h.how === 'exact' || h.how === 'inflect');
  const splits = w => { try { return decon.split(P.thaiToRoman(w)).length > 0; } catch (e) { return false; } };
  const variants = w => {
    // a phinthu stands after a consonant (not อ) and before one (เ โ are written first: สุโส is สฺโส)
    const at = []; for (let i = 1; i < w.length - 1; i++) if (w[i] === 'ุ' && w[i - 1] !== 'อ' && (CONS + 'เโ').includes(w[i + 1])) at.push(i);
    if (at.length > 8) return [];
    const out = [];
    for (let m = 1; m < 1 << at.length; m++) {
      const a = [...w]; let n = 0;
      at.forEach((i, b) => { if (m >> b & 1) { a[i] = 'ฺ'; n++; } });
      out.push({ w: a.join(''), n });
    }
    return out.sort((x, y) => x.n - y.n);
  };
  return function fixWord(raw) {
    if (cache.has(raw)) return cache.get(raw);
    let w = raw.replace(/์/g, 'ํ').replace(/ฎ/g, 'ฏ'), res = w;
    if (!inDpd(w)) {
      const vs = variants(w);
      const hit = vs.find(v => inDpd(v.w)) || (w.length >= 6 && !splits(w) && vs.find(v => splits(v.w)));
      if (hit) res = hit.w;
      else res = w.replace(/([ก-ฮ])ุ(?=[เโ]?([ก-ฮ]))/g, (m, a, b) => a !== 'อ' && CLUSTER.has(a + b) ? a + 'ฺ' : m);
    }
    cache.set(raw, res);
    return res;
  };
}

// one line: each word that has only the letters Pali uses is put right; Thai words are left as they are
function fixLine(line, fixWord) {
  return line.replace(/[ก-๏]+/g, tok => {
    if (THAI_ONLY.test(tok) || !PALI_TOK.test(tok) || !/[ุ์ฎ]/.test(tok)) return tok;
    return fixWord(tok);
  });
}

// the lines laid out to read: the word-by-word rendering and its meaning together, then each example on its own,
// its Pali (marked "·") on one line and the Thai on the next ("ตาสาหํ = ตาสํ + อหํ." / "ลบนิคคหิต ..."), the
// question and the answer each apart; "" is a gap between them
const PUNC = /^[.,;:?!()“”"'‘’=+\-–—…]+$/;
function paliLead(line) {
  // the Pali at the start of a line, up to the "." after which Thai begins
  const re = /\.\s+/g; let m;
  while ((m = re.exec(line))) {
    const head = line.slice(0, m.index + 1), rest = line.slice(m.index + m[0].length);
    // "อ." alone is Thai (อันว่า), so a Pali head needs a word of two letters or more
    const words = head.split(/\s+/).map(w => w.replace(/^[(“"'‘]+|[.,;:?!)”"'’]+$/g, '')).filter(w => w && !PUNC.test(w));
    if (!words.some(w => w.length > 1) || !words.every(w => PALI_TOK.test(w) && !THAI_ONLY.test(w) || /^[๐-๙0-9]+$/.test(w))) return null;
    const next = rest.split(/\s+/).slice(0, 2).join(' ');
    if (THAI_ONLY.test(next)) return [head, rest];
  }
  return null;
}
function shape(t) {
  const out = [];
  const gap = () => { if (out.length && out[out.length - 1] !== '') out.push(''); };
  t.forEach((l, i) => {
    if (i < 2) { out.push(l); if (i === 1) gap(); return; }
    if (/^(ถามว่า|ตอบว่า)/.test(l)) { gap(); out.push(l); gap(); return; }
    const pl = paliLead(l);
    if (pl) { gap(); out.push('·' + pl[0], pl[1]); gap(); return; }
    out.push(l);
  });
  while (out.length && out[out.length - 1] === '') out.pop();
  return out;
}

function main(argv, deps) {
  // --fix-ocr: put right the Pali of a machine OCR (not needed for the pages read by eye, and harmful there: it would
  // turn ความสุข into ความสฺข)
  const fix = argv.includes('--fix-ocr'), [ocrFile, mpFile, out] = argv.filter(a => a !== '--fix-ocr');
  if (!out) throw new Error('usage: node build/kacc_mula.js <kacc-mula.ocr.json> <kacc-mahapali.json> <out.json>');
  const ocr = JSON.parse(fs.readFileSync(ocrFile, 'utf8')), mp = JSON.parse(fs.readFileSync(mpFile, 'utf8'));
  const fixWord = fix ? fixer(deps || loadDeps()) : null;
  const res = {}; let fixed = 0, fromMp = [];
  for (const k of Object.keys(mp).sort((a, b) => a - b)) {
    const o = ocr[k];
    if (!o || !o.t.length) { res[k] = { t: [...mp[k].t, '(คำแปลจาก กัจจายนสุตตปาฐะ ของมหาบาลี)'] }; fromMp.push(+k); continue; }
    let t = o.t.slice();
    while (t.length > 1 && !THAI_ONLY.test(t[0])) t.shift();   // the sutta going on to a second line
    if (fixWord) t = t.map(l => { const f = fixLine(l, fixWord); if (f !== l) fixed++; return f; });
    res[k] = { p: o.p, t: shape(t) };
  }
  fs.writeFileSync(out, JSON.stringify(res, null, 0));
  console.log(`${out}: ${Object.keys(res).length} suttas, Pali put right in ${fixed} lines; from Mahapali: ${fromMp.join(', ') || 'none'}`);
  return res;
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { fixLine, fixer, shape, paliLead, main, CLUSTER };
