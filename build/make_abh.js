// อภิธานัปปทีปิกานิสสยะ (แปลยกศัพท์): build/abh_extract.py's JSON -> three data files
//   node build/make_abh.js /tmp/abh.json
// data/th-abh.json   a Thai dictionary, one row [keys, head, text] per Pali word of the book. The text, per group the word is in:
//                    "<meaning> (คาถา N)" (": <gloss>" for a นิบาต), then "ไวพจน์: <the other words>", then the book's note;
//                    for a word of the อเนกัตถวรรค: "อเนกัตถ N อย่าง (คาถา N)" and one line per sense. index.html reads it (abHtml).
// data/abh-gatha.json  every gāthā, [book page, verse, translation, footnotes], opened from "คาถา N" in an entry
// data/th-reverse.json  its "abh" rows: Thai meaning -> Pali word, so that ลม finds วาต
const path = require('path'), fs = require('fs');
const P = require(path.join(__dirname, '..', 'pali.js'));
const D = path.join(__dirname, '..', 'data');
const src = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const TH = '๐๑๒๓๔๕๖๗๘๙', th = n => String(n).replace(/\d/g, d => TH[d]);
const rom = w => P.thaiToRoman(w).toLowerCase();
const ok = w => { const r = rom(w); return r && !/[฀-๿]/.test(r); };

const rows = new Map();          // word -> { alt: Set, lines: [] }
const row = w => { if (!rows.has(w)) rows.set(w, { alt: new Set(), lines: [] }); return rows.get(w); };
const rev = [];
for (const s of src.syn) {
  for (const w of s.w) {
    if (!ok(w)) continue;
    const r = row(w), others = s.w.filter(x => x !== w);
    for (const a of s.alt[w] || []) if (ok(a) && a !== w) r.alt.add(a);
    r.lines.push(`${s.mean} (คาถา ${th(s.g)})` + (s.gloss[w] ? ': ' + s.gloss[w] : ''));
    if (others.length) r.lines.push('ไวพจน์: ' + others.join(' '));
    if (s.rest) r.lines.push(s.rest);
    rev.push(['abh', w, '', (s.gloss[w] ? s.gloss[w] + ' · ' : '') + s.mean]);
  }
}
for (const a of src.ane) {
  if (!ok(a.word)) continue;
  const r = row(a.word);
  r.lines.push(`อเนกัตถ ${th(a.n)} อย่าง (คาถา ${th(a.g)})`);
  if (a.senses.length) a.senses.forEach(([p, t], i) => r.lines.push(`${th(i + 1)}. ${p} ${t}`));
  else r.lines.push(a.text);
}
const out = [];
for (const [w, r] of rows) {
  const keys = [...new Set([w, ...r.alt].map(rom))];
  out.push([keys.join('|'), w + (r.alt.size ? ` (${[...r.alt].join(', ')})` : ''), r.lines.join('\n')]);
}
const write = (f, x) => { fs.writeFileSync(path.join(D, f), JSON.stringify(x)); return (fs.statSync(path.join(D, f)).size / 1e6).toFixed(2) + 'MB'; };
console.log('th-abh:', out.length, 'words,', write('th-abh.json', out));
const gs = src.gathas.map(g => [g.pg, g.verse.join('\n'), g.tr.join('\n'), g.foot.join('\n')]);
console.log('abh-gatha:', gs.length, 'gāthās,', write('abh-gatha.json', gs));
const rf = path.join(D, 'th-reverse.json'), old = JSON.parse(fs.readFileSync(rf, 'utf8')), keep = old.filter(r => r[0] !== 'abh');
console.log('th-reverse:', rev.length, 'rows of อภิธานัปปทีปิกา,', keep.length + rev.length, 'in all,', write('th-reverse.json', keep.concat(rev)));
