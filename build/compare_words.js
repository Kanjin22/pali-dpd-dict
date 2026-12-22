// Compare two data folders: which book words have another main reading. Usage: node build/compare_words.js <old data> <new data>
const path = require('path'), fs = require('fs'), P = require('../pali.js'), B = require('../book.js'), { loadDeps } = require('./build_books.js');
const [oldDir, newDir] = process.argv.slice(2);
if (!oldDir || !newDir) { console.error('usage: compare_words.js <old data> <new data>'); process.exit(1); }
const a = loadDeps(oldDir), b = loadDeps(newDir), count = new Map();
for (const f of fs.readdirSync(newDir)) if (/^book-(?!index|links)/.test(f))
  for (const p of JSON.parse(fs.readFileSync(path.join(newDir, f), "utf8")).pages || [])
    for (const w of B.forms(B.resolveJoins(p.t.split('\n')).join('\n'))) count.set(w, (count.get(w) || 0) + 1);
const show = (x, w) => {
  const i = B.analyse(x.dpd, x.decon, w, x.splits, x.spells);
  if (i.split) return i.split.parts.join(' + ');
  return i.hits.length ? P.cleanLemma(x.dpd.get(i.hits[0].i, 'lemma_1')) : '';
};
const out = [];
for (const [w, n] of count) {
  for (const x of [a, b]) if (x.decon._known && x.decon._known.size > 4e6) x.decon._known.clear();   // the books are many: a Map holds at most 2^24
  const o = show(a, w), v = show(b, w); if (o !== v) out.push([n, w, o, v]);
}
out.sort((x, y) => y[0] - x[0] || (x[1] < y[1] ? -1 : 1));
const gone = out.filter(x => !x[3]);
console.log(`# คำตั้ง DPD: ${a.dpd.rows.length} → ${b.dpd.rows.length}\n# คำในหนังสือ ${count.size} รูป คำหลักเปลี่ยน ${out.length} รูป · เคยพบแต่ตอนนี้ไม่พบ ${gone.length} รูป`);
console.log('จำนวนครั้ง\tคำในหนังสือ\tโรมัน\tเดิม\tใหม่');
for (const [n, w, o, v] of out) console.log([n, P.romanToThai(w), w, o || '(ไม่พบ)', v || '(ไม่พบ)'].join('\t'));
