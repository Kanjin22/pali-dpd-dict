// Headwords in the Dhammapada dictionaries (insan14, insan58) that the source split with a stray space: "มห ากวี", "ลา ภตณฺหา".
// A space before a vowel sign is never right; the others were checked one by one against the printed words (dmc.tv list, 4 Dec 2026).
// make_thai.js applies this when it builds; run this file to fix the built files in place: node build/thai_fix.js
const fs = require('fs'), path = require('path');
const P = require(path.join(__dirname, '..', 'pali.js'));
const JOIN = new Set(['ภา คภตฺต', 'ภา สิตฺถ', 'รํ สิ', 'รา คสม', 'รา คาทิมล', 'รา ชสหสฺส', 'ลา ภคฺคปฺปตฺต', 'ลา ภตณฺหา', 'สุฏฺ ฐุ']);
const fixHead = k => { for (let was = ''; was !== k;) { was = k; k = joinOnce(k); } return k; };      // again until nothing changes: วสฺส าว าสิก
const joinOnce = k => k.replace(/([^\s()=+\[\],]+) +([^\s()=+\[\],]+)/g, (m, a, b) =>
  /^[ะ-ฺๅ็-๎]/.test(b) || JOIN.has(a + ' ' + b) ? a + b : m);
const FIX = new Set(['insan14', 'insan58']);
// Thai letters that the source keeps as font codes (U+F700-F71A) instead of real letters: มหาเสฏฺฐ\uf702 is มหาเสฏฺฐี.
// They show as blanks and make a word impossible to find. This is the standard map of those codes, for every dictionary.
const PUA = ['ฐ', 'ิ', 'ี', 'ึ', 'ื', '่', '้', '๊', '๋', '์', '่', '้', '๊', '๋', '์', 'ญ', 'ั', 'ํ', '็', '่', '้', '๊', '๋', '์', 'ุ', 'ู', 'ฺ'];
const unfont = s => String(s).replace(/[\uf700-\uf71a]/g, c => PUA[c.charCodeAt(0) - 0xf700]);
// Doubled and tripled พินทุ from the source fonts: ทิฏฺฺฐิ is ทิฏฺฐิ; "สพฺพ ฺฺฺญฺฺฺญุตา" is สพฺพญฺญุตา (three after ญ stand for one, three before ญ for none)
const PINTHU_ONE = { 'สปฺปฺฺญฺฺฺโฺฺฺญฺฺ': 'สปฺปญฺโญ', 'ซ้อน ฺฺฺญฺฺฺ.': 'ซ้อน ญฺ.' };
const pinthu = s => { s = String(s); if (!s.includes('\u0e3a\u0e3a')) return s;
  for (const [a, b] of Object.entries(PINTHU_ONE)) s = s.split(a).join(b);
  return s.replace(/ญ\u0e3a{3}/g, 'ญ\u0e3a').replace(/(?:(?<=[\u0e01-\u0e4e]) )?\u0e3a{3}(?=ญ)/g, '').replace(/\u0e3a{2,}/g, '\u0e3a'); };
const norm = k => k.replace(/\(.*?\)/g, ' ').split(/\s+และ\s+|,|\//).map(s => s.replace(/[\d๐-๙\-\*\s.]+$/, '').replace(/^[\-\*\s]+/, '').trim()).filter(Boolean);   // as in make_thai.js
const keysOf = k => [...new Set(norm(k).map(x => P.thaiToRoman(x).toLowerCase()).filter(x => x && !/[฀-๿]/.test(x)))];
// Numbered headwords that the source joined to the end of the entry before them: "... อ. รส รสตณฺหา ๑ น., อิต. รสตัณหา ..."
// A Thai word, a Thai number and a word class (น. ว. ก. นิ. อ. ส.) start a new entry.
const START = /\s([\u0e01-\u0e2e\u0e40-\u0e44][\u0e01-\u0e4e]*(?: [\u0e30-\u0e3a\u0e45\u0e47-\u0e4e][\u0e01-\u0e4e]*)* [๑-๙]) (?=(?:น|ว|ก|นิ|อ|ส|สัพ)\.)/g;      // a word may itself hold a stray space before a vowel sign
// Headwords misspelt in the source, checked against the entry's own explanation: "ศัพท์หลัง ก สกัด" makes ทยาลุ + ก = ทยาลุก
const TYPO = { general: { 'ทยาลุ พยาลุก': 'ทยาลุ ทยาลุก' } };
function fixRows(id, rows) {
  const out = []; let joined = 0, split = 0, spaced = 0, fonts = 0;
  for (const r of rows) {
    if (/\u0e3a\u0e3a/.test(r[1] + r[2])) { r[2] = pinthu(r[2]); if (r[1] !== pinthu(r[1])) { r[1] = pinthu(r[1]); const k = keysOf(r[1]); if (k.length) r[0] = k.join('|'); } }
    if (/[\uf700-\uf71a]/.test(r[1] + r[2])) {
      fonts++; r[2] = unfont(r[2]);
      if (r[1] !== unfont(r[1])) { r[1] = unfont(r[1]); const k = keysOf(r[1]); if (k.length) r[0] = k.join('|'); }
    }
    if (TYPO[id] && TYPO[id][r[1]]) { r[1] = TYPO[id][r[1]]; r[0] = keysOf(r[1]).join('|'); }
    // พจนานุกรมทั่วไป writes spellings side by side, "อกฺโกธ อโกธ": each is a key of its own too (the pair stays, as before)
    if (id === 'general' && /\S \S/.test(r[0])) { const ks = new Set(r[0].split('|')); for (const k of r[0].split('|')) for (const w of k.split(/\s+/)) if (w && !/[\u0e00-\u0e7f˚]/.test(w)) ks.add(w); r[0] = [...ks].join('|'); }
    if (!FIX.has(id)) { out.push(r); continue; }
    const k = fixHead(r[1]);
    if (k !== r[1] && keysOf(k).length) { r[0] = keysOf(k).join('|'); r[1] = k; joined++; }
    const t = String(r[2]).replace(/([\u0e01-\u0e4e]) +(?=[\u0e30-\u0e3a\u0e45\u0e47-\u0e4e])/g, '$1');      // คว ามทะยาน: a space before a vowel sign is never right
    if (t !== r[2]) { r[2] = t; spaced++; }
    const cuts = [...String(r[2]).matchAll(START)];
    if (!cuts.length) { out.push(r); continue; }
    out.push([r[0], r[1], r[2].slice(0, cuts[0].index).trim()]);
    cuts.forEach((m, n) => {
      const head = fixHead(m[1]), text = r[2].slice(m.index + m[0].length, n + 1 < cuts.length ? cuts[n + 1].index : undefined).trim(), keys = keysOf(head);
      if (keys.length) { out.push([keys.join('|'), head, text]); split++; } else out[out.length - 1][2] += ' ' + m[0].trim() + ' ' + text;
    });
  }
  return { rows: out, joined, split, spaced, fonts };
}
module.exports = { fixHead, fixRows, unfont, pinthu, keysOf, FIX };

if (require.main === module) {
  const D = path.join(__dirname, '..', 'data');
  for (const id of ['insan14', 'insan58', 'bhumibalo', 'jina', 'general']) {
    const f = path.join(D, `th-${id}.json`), r = fixRows(id, JSON.parse(fs.readFileSync(f, 'utf8')));
    fs.writeFileSync(f, JSON.stringify(r.rows));
    console.log(`${id}: ${r.rows.length} entries, ${r.fonts} with font codes, ${r.joined} headwords joined, ${r.split} entries split off, ${r.spaced} meanings with stray spaces`);
  }
  const rv = path.join(D, 'th-reverse.json'), t = fs.readFileSync(rv, 'utf8');      // Thai -> Pali search: the same letters
  const rows = JSON.parse(unfont(t)); let typo = 0;
  for (const r of rows) if (TYPO[r[0]] && TYPO[r[0]][r[1]]) { r[1] = TYPO[r[0]][r[1]]; typo++; }
  fs.writeFileSync(rv, JSON.stringify(rows)); console.log('th-reverse:', (t.match(/[\uf700-\uf71a]/g) || []).length, 'font codes,', typo, 'headwords misspelt');
}
