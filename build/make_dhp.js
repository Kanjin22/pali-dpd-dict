// Build the two Dhammapada dictionaries (th-insan14.json, th-insan58.json) from the PDF of the printed books:
// พจนานุกรมบาลี-ไทย อรรถกถาธรรมบท ภาค ๑-๔ และ ๕-๘ (พระปิยโสภณ, บุญสืบ อินสาร).
// The old files (from pali-dhatu-app) lost words, cut many meanings short and kept page headers inside the text.
//
// Run, once per book:
//   python3 build/pdf_text.py "<ภาค ๑-๔>.pdf" /tmp/v14.json
//   python3 build/pdf_text.py "<ภาค ๕-๘>.pdf" /tmp/v58.json
//   node build/make_dhp.js /tmp/v14.json /tmp/v58.json
// The current data files are the base: an entry the PDF reading cannot find stays as it is, and every
// entry whose PDF text is much shorter than the old one keeps the old text. Both kinds are listed in
// build/report/dhp-check.md for the teacher.
const fs = require('fs'), path = require('path');
const { unfont, keysOf } = require('./thai_fix.js');
const D = path.join(__dirname, '..', 'data');
const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));

/* ---------- the letters of the PDF ---------- */
const VOCAB = new Set();      // words of the old files: tells a Thai ำ from a Pali niggahita
for (const id of ['insan14', 'insan58', 'general']) for (const r of read(path.join(D, `th-${id}.json`))) for (const w of (r[1] + ' ' + r[2]).match(/[\u0e01-\u0e4e]+/g) || []) VOCAB.add(w);
const THAI = /[ใไโเแ][\u0e01-\u0e2e]|[\u0e31\u0e47\u0e48-\u0e4c]/;
// The PDF writes the niggahita as ำ (สำ + กม for สํ), and Thai ำ sometimes the same way (สำเร็จ): decide word by word.
const am = w => {
  if (!w.includes('ำ')) return w;
  const pali = w.replace(/ำ/g, 'ํ');
  if (VOCAB.has(w) && !VOCAB.has(pali)) return w;
  if (VOCAB.has(pali) && !VOCAB.has(w)) return pali;
  if (w.includes('ฺ')) return pali;
  return THAI.test(w.replace(/ำ/g, '')) || /ำ[\u0e01-\u0e2e]/.test(w) ? w : pali;
};
const letters = t => unfont(t).replace(/\ufffd/g, 'า').replace(/[\ue000-\uf8ff]/g, '')
  .replace(/ำา/g, 'ำ').replace(/ํา/g, 'ำ').replace(/([\u0e48-\u0e4b])ํ/g, 'ํ$1')
  .replace(/[\u0e01-\u0e4e]+/g, am).replace(/[ \t]+/g, ' ');
const marks = t => t.replace(/[ำํ]([\u0e48-\u0e4b])า/g, '$1ำ')                 // นำ้า, นํ้า -> น้ำ
  .replace(/([\u0e01-\u0e4e]) +(?=[\u0e30-\u0e3a\u0e45\u0e47-\u0e4e])/g, '$1')   // ผาณ ิต -> ผาณิต
  .replace(/([\u0e31\u0e34-\u0e3a\u0e47-\u0e4e])\1+/g, '$1');                     // กฏุุก -> กฏุก
const tidy = t => t.replace(/\s+/g, ' ').replace(/([\u0e01-\u0e4e])\.(?=[\u0e01-\u0e4e])/g, '$1. ').replace(/,(?=\S)/g, ', ').trim();   // น.,นปุ. -> น., นปุ.

/* ---------- entries ---------- */
const TAG = String.raw`(?=(?:น\.\s*(?:,|ปุ\.|อิต\.|นปุ\.|อ\.|\()|ว\.|ก\.|นิ\.|ส\.\s*,|สัพ\.))`;      // น., น. ปุ., น. (สัพพนาม)
const LINE = new RegExp(String.raw`^([\u0e01-\u0e2e\u0e40-\u0e44][\u0e01-\u0e4e]*)( [๑-๙])?\s+` + TAG, 'gm');
const NUM = new RegExp(String.raw`(?<=\s)([\u0e01-\u0e2e\u0e40-\u0e44][\u0e01-\u0e4e]*)( [๑-๙])\s+(?=(?:น|ว|ก|นิ|อ|ส|สัพ)\.)`, 'g');      // a numbered headword: any word class after it (สา ๑ น. สุนัข)
const ANY = new RegExp(String.raw`(?<=\s)([\u0e01-\u0e2e\u0e40-\u0e44][\u0e01-\u0e4e]*)( [๑-๙])?\s+` + TAG, 'g');
function entries(pages, known) {
  const heads = new Set(known);
  let ps = pages.map(letters);
  const appx = ps.findIndex((p, n) => n > ps.length / 2 && /^\s*ภาคผนวก\s*$/m.test(p.split('\n')[0]));
  if (appx > 0) ps = ps.slice(0, appx);                                      // the appendix is not part of the dictionary
  for (const p of ps) for (const m of p.matchAll(LINE)) heads.add(m[1]);
  const text = [];
  ps.forEach((p, n) => {
    let L = p.split('\n');
    if (L.length && /^\s*[\d๐-๙()]+\s*$/.test(L[0])) L = L.slice(1);          // page number
    if (L.length && L[L.length - 1].includes('.indd')) L = L.slice(0, -1);    // printer's footer
    for (let k = 0; k < 3 && L.length; k++) {                                // guide words and the letter of the section, at the foot
      const ws = L[L.length - 1].trim().split(/\s+/);
      if (ws[0] && ws.every(w => w.length === 1 || /^(อา|อิ|อี|อุ|อู|เอ|โอ|[๑-๙])$/.test(w) || heads.has(w))) L = L.slice(0, -1); else break;
    }
    let page = L.join('\n');
    const hs = [...page.matchAll(LINE)].map(m => m[1] + (m[2] || ''));
    if (hs.length) {                                                          // guide words printed inside the text
      const [a, b] = [hs[0], hs[hs.length - 1]];
      for (const g of [a + ' ' + b, b + ' ' + a]) page = page.replace(new RegExp(String.raw`\s` + g.split(/\s+/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(String.raw`\s+`) + String.raw`(?=\s)`), ' ');
    }
    text.push(`\u0002${n + 1}\u0002\n` + page);
  });
  const T = marks(text.join('\n'));
  const at = [];                                                             // where an entry starts
  for (const m of T.matchAll(LINE)) at.push(m);
  const near = m => at.some(x => Math.abs(x.index - m.index) < 3);
  for (const m of T.matchAll(ANY)) if (heads.has(m[1]) && !near(m)) at.push(m);
  for (const m of T.matchAll(NUM)) if (!near(m)) at.push(m);
  at.sort((x, y) => x.index - y.index);
  const out = [];
  at.forEach((m, k) => {
    const end = k + 1 < at.length ? at[k + 1].index : T.length, body = T.slice(m.index + m[0].length, end);
    const before = T.slice(0, m.index).match(/\u0002(\d+)\u0002[^\u0002]*$/);
    out.push({ head: m[1], num: (m[2] || '').trim(), page: before ? +before[1] : 0, text: tidy(body.replace(/\u0002\d+\u0002/g, ' ')) });
  });
  return out;
}

/* ---------- merge with the old file ---------- */
const nz = s => s.replace(/\s+/g, '').replace(/ํ([\u0e48-\u0e4b])า|ํา/g, (m, t) => (t || '') + 'ำ');
function merge(id, pdfPages) {
  const old = read(path.join(D, `th-${id}.json`));
  const split = r => { const m = r[1].match(/^(.*?)(?: ([๑-๙]))?$/), lead = r[2].match(/^\s*([๑-๙])\s+/);
    return { head: m[1], num: m[2] || (lead ? lead[1] : ''), text: lead && !m[2] ? r[2].slice(lead[0].length) : r[2] }; };
  const olds = old.map(split), known = new Set(olds.map(o => o.head));
  const pdf = entries(pdfPages, known);
  const byKey = new Map();
  for (const e of pdf) { const k = e.head + ' ' + e.num; if (!byKey.has(k)) byKey.set(k, e); }
  const used = new Set(), rows = [], check = [], count = { pdf: 0, kept: 0, old_only: 0, added: 0 };
  const row = (head, num, text) => { const h = num ? `${head} ${num}` : head, k = keysOf(head); return k.length ? [k.join('|'), h, text] : null; };
  olds.forEach((o, n) => {
    let k = o.head + ' ' + o.num;
    if (!byKey.has(k) && !o.num && byKey.has(o.head + ' ๑')) k = o.head + ' ๑';      // the first meaning: printed "อุสภ ๑", kept as "อุสภ"
    else if (!byKey.has(k) && o.num === '๑' && byKey.has(o.head + ' ')) k = o.head + ' ';
    if (used.has(k)) {                                       // the old file has this headword twice
      const b = nz(o.text).slice(0, 60);
      if (pdf.some(x => nz(x.text).includes(b))) return;     // ... and the PDF has the text elsewhere, or it is the same entry again
    }
    const e = used.has(k) ? null : byKey.get(k);
    if (e && k !== o.head + ' ' + o.num) o.num = e.num;
    if (!e) { rows.push(row(o.head, o.num, o.text) || old[n]); count.old_only++; return; }
    used.add(k);
    const a = nz(e.text), b = nz(o.text);
    if (a.length < 0.8 * b.length || !e.text) { rows.push(row(o.head, o.num, o.text) || old[n]); count.kept++; check.push({ kind: 'kept', head: k.trim(), page: e.page, pdf: e.text, old: o.text }); }
    else { rows.push(row(o.head, o.num, e.text) || old[n]); count.pdf++; }
  });
  // entries only in the PDF go after the entry that comes before them in the book
  const pos = new Map(rows.map((r, n) => [r && r[1], n]));
  const extra = [];
  let prev = null;
  for (const e of pdf) {
    const k = e.head + ' ' + e.num;
    if (used.has(k) || !e.text) { prev = (e.num ? `${e.head} ${e.num}` : e.head); continue; }
    if (byKey.get(k) !== e) continue;                         // the same headword twice in the reading: the first one counts
    if (/[\u0e31\u0e47-\u0e4c]/.test(e.head)) continue;       // a Thai word, not a Pali headword
    const r = row(e.head, e.num, e.text); if (!r) continue;
    extra.push([pos.has(prev) ? pos.get(prev) : rows.length, r]); count.added++;
    check.push({ kind: 'added', head: k.trim(), page: e.page, pdf: e.text });
    used.add(k); prev = r[1];
  }
  for (const [at, r] of extra.reverse()) rows.splice(at + 1, 0, r);
  const out = rows.filter(Boolean), base = r => r[1].replace(/ [๑-๙]$/, ''), no = r => '๐๑๒๓๔๕๖๗๘๙'.indexOf(r[1].slice(-1));
  const at = new Map();                                     // the meanings of one word in number order: ๑ ๒ ๓
  out.forEach((r, n) => { if (no(r) > 0) { const b = base(r); if (!at.has(b)) at.set(b, []); at.get(b).push(n); } });
  for (const ns of at.values()) { const rs = ns.map(n => out[n]).sort((x, y) => no(x) - no(y)); ns.forEach((n, k) => { out[n] = rs[k]; }); }
  return { rows: out, check, count };
}

if (require.main === module) {
  const [v14, v58] = process.argv.slice(2);
  if (!v14 || !v58) { console.error('usage: node build/make_dhp.js <pages ภาค ๑-๔.json> <pages ภาค ๕-๘.json>'); process.exit(1); }
  const md = ['# พจนานุกรมธรรมบท สร้างใหม่จาก PDF: รายการให้ครูตรวจ', '',
    '- **เพิ่มใหม่** = คำที่ไฟล์เดิมไม่มี ดึงจาก PDF', '- **ใช้ของเดิม** = ข้อความจาก PDF สั้นกว่าของเดิมมาก จึงยังใช้ของเดิมไว้ ควรดูว่าอันไหนถูก',
    '- หน้า = หน้าของไฟล์ PDF', ''];
  for (const [id, f, vol] of [['insan14', v14, '๑-๔'], ['insan58', v58, '๕-๘']]) {
    const { rows, check, count } = merge(id, read(f));
    fs.writeFileSync(path.join(D, `th-${id}.json`), JSON.stringify(rows));
    console.log(`${id}: ${rows.length} entries; text from the PDF ${count.pdf}, old text kept ${count.kept}, not found in the PDF ${count.old_only}, added ${count.added}`);
    md.push(`## ภาค ${vol}`, '', `ใช้ข้อความจาก PDF ${count.pdf} คำ · เพิ่มใหม่ ${count.added} คำ · ใช้ของเดิม ${count.kept} คำ · หาใน PDF ไม่เจอ (ใช้ของเดิม) ${count.old_only} คำ`, '');
    check.forEach((c, n) => md.push(`**${n + 1}. ${c.head}** · ${c.kind === 'added' ? 'เพิ่มใหม่' : 'ใช้ของเดิม'} · หน้า ${c.page}  `,
      c.kind === 'added' ? c.pdf : `PDF: ${c.pdf || '(ว่าง)'}  \nเดิม: ${c.old}`, ''));
  }
  fs.writeFileSync(path.join(__dirname, 'report', 'dhp-check.md'), md.join('\n'));
}
module.exports = { letters, marks, tidy, entries };
