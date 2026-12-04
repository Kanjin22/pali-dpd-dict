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
  // marks and words that only Thai has (กระทำ, ย่อมกระทำ, ความดำ): the old files have some of these wrong, so ask them later
  if (/[\u0e30\u0e31\u0e47-\u0e4c\u0e41\u0e43\u0e44]/.test(w.replace(/ำ/g, '')) || /^(?:ความ|ผู้|ย่อม|จัก|จง|อัน…|ด้วย|ตาม)/.test(w)) return w;
  if (VOCAB.has(w) && !VOCAB.has(pali)) return w;
  if (VOCAB.has(pali) && !VOCAB.has(w)) return pali;
  if (w.includes('ฺ')) return pali;
  return THAI.test(w.replace(/ำ/g, '')) || /ำ[\u0e01-\u0e2e]/.test(w) ? w : pali;
};
const letters = t => unfont(t).replace(/\ufffd/g, 'า').replace(/[\ue000-\uf8ff]/g, '')
  .replace(/ำา/g, 'ำ').replace(/ํา/g, 'ำ').replace(/([\u0e48-\u0e4b])ํ/g, 'ํ$1')
  .replace(/[\u0e01-\u0e4e]+/g, am).replace(/[ \t]+/g, ' ');
const marks = t => t.replace(/[ำํ]([\u0e48-\u0e4b])า/g, '$1ำ')                 // นำ้า, นํ้า -> น้ำ
  .replace(/(^|\s)น,\s*(ปุ|นปุ|อิต)\./gm, '$1น.,$2.')                               // น,ปุ. and น, นปุ. -> น.,ปุ.
  .replace(/(^|\s)(น|ว|ก|นิ|อัพ|วิ) \.(?=[\s,])/gm, '$1$2.')                      // อภพฺพ ว . ไม่ควร -> ว.
  .replace(/^([\u0e01-\u0e2e\u0e40-\u0e44][\u0e01-\u0e4e]*\u0e3a)[ \t]*\n/gm, '$1')        // a word never ends in ฺ: a headword alone on its line runs on (อาโปเตโช...อุสภจฺ / ฉินฺน...)
  .replace(/([\u0e01-\u0e2e]\u0e3a)[ \t]*\n(?![\u0e01-\u0e2e\u0e40-\u0e44][\u0e01-\u0e4e]*(?:,\s*\S+)?(?: [๑-๙])?\s+(?:น|ว|ก|นิ|ส|สัพ|อัพ|วิ)[.,])/g, '$1')   // ... and so does a word in the text, unless a new entry starts there
  .replace(/^ออ(?=[\u0e01-\u0e2e])/gm, 'อ')                                         // ออคฺคิชาลา -> อคฺคิชาลา: no Pali word starts with อ + อ
  .replace(/([\u0e01-\u0e4e]) +(?=[\u0e30-\u0e3a\u0e45\u0e47-\u0e4e])/g, '$1')   // ผาณ ิต -> ผาณิต
  .replace(/([\u0e31\u0e34-\u0e3a\u0e47-\u0e4e])\1+/g, '$1');                     // กฏุุก -> กฏุก
const tidy = t => t.replace(/\s+/g, ' ').replace(/([\u0e01-\u0e4e])\.(?=[\u0e01-\u0e4e])/g, '$1. ').replace(/,(?=\S)/g, ', ').trim();   // น.,นปุ. -> น., นปุ.

/* ---------- entries ---------- */
const W = String.raw`[\u0e01-\u0e2e\u0e40-\u0e44][\u0e01-\u0e4e]*`;
const HEAD = String.raw`(?<h>${W})(?<alt>(?:,\s*${W})*)`;                                     // องฺคุลิ, องฺคุลี
const TAG = String.raw`(?=(?:น\.\s*(?:,|ปุ\.|อิต\.|นปุ\.|อ\.|\()|ว\.|ก\.|นิ\.|ส\.\s*,|สัพ\.|อัพ\.|วิ\.\s*,))`;      // น., น. ปุ., น. (สัพพนาม), อัพ., วิ., ปุ.
// at the start of a line the book also writes "โลม น. ขน" and "กตฺตพฺพรูป วิ. มีรูป..." (but "วิ. ว่า" is an analysis)
const LTAG = String.raw`(?=(?:น\.\s*(?:,|ปุ\.|อิต\.|นปุ\.|อ\.|\(|[\u0e01-\u0e2e\u0e40-\u0e44])|ว\.|ก\.|นิ\.|ส\.\s*,|สัพ\.|อัพ\.|วิ\.\s+(?!ว่า)))`;
const LINE = new RegExp(String.raw`^${HEAD}(?<n> [๑-๙])?\s+` + LTAG, 'gm');
const NUM = new RegExp(String.raw`(?<=\s)${HEAD}(?<n> [๑-๙])\s+(?=(?:น|ว|ก|นิ|อ|ส|สัพ|อัพ)\.)`, 'g');      // a numbered headword: any word class after it (สา ๑ น. สุนัข)
const ANY = new RegExp(String.raw`(?<=\s)${HEAD}(?<n> [๑-๙])?\s+` + TAG, 'g');
const SPLIT = new RegExp(String.raw`(?<=\s)(?<a>${W}) (?<b>${W})(?<n> [๑-๙])?\s+` + TAG, 'g');   // อนฺโตวีณา ยํ น., อิต.: a stray space in the headword
const PAREN = new RegExp(String.raw`(?<=\s)(?<h>${W})(?<n> [๑-๙])?\s+(?=\(\s*(?:เช่น\s|[^()\s]+\s+อ\.))`, 'g');   // คณาเปถ (ตุมฺเห อ. ...): a verb printed without ก.
const NOT_PALI = /[\u0e30\u0e31\u0e47-\u0e4c\u0e41\u0e43\u0e44]/;      // marks no Pali word has: a Thai word is never a headword
function entries(pages, known) {
  const heads = new Set(known);
  let ps = pages.map(letters);
  const appx = ps.findIndex((p, n) => n > ps.length / 2 && /^\s*ภาคผนวก\s*$/m.test(p.split('\n')[0]));
  if (appx > 0) ps = ps.slice(0, appx);                                      // the appendix is not part of the dictionary
  for (const p of ps) for (const m of p.matchAll(LINE)) if (!NOT_PALI.test(m.groups.h)) heads.add(m.groups.h);
  const text = [];
  ps.forEach((p, n) => {
    let L = p.split('\n');
    if (L.length && /^\s*[\d๐-๙()]+\s*$/.test(L[0])) L = L.slice(1);          // page number
    if (L.length && L[L.length - 1].includes('.indd')) L = L.slice(0, -1);    // printer's footer
    for (let k = 0; k < 3 && L.length; k++) {                                // guide words and the letter of the section, at the foot
      const ws = L[L.length - 1].trim().split(/\s+/);
      if (ws[0] && ws.every(w => w.length === 1 || /^(อา|อิ|อี|อุ|อู|เอ|โอ|[๑-๙])$/.test(w) || heads.has(w))) L = L.slice(0, -1); else break;
    }
    const SEC = /^(อา|อิ|อี|อุ|อู|เอ|โอ|[ก-ฮ])$/;
    for (let k = 0; k < 3 && L.length; k++) {                                // the same, printed at the head of the page
      const ws = L[0].trim().split(/\s+/);
      if (ws[0] && ws.length <= 3 && (ws.length > 1 || SEC.test(ws[0])) && ws.every(w => SEC.test(w) || heads.has(w))) L = L.slice(1); else break;
    }
    L = L.filter(l => !SEC.test(l.trim()));                                  // the letter of the section, alone on a line
    let page = L.join('\n');
    const hs = [...page.matchAll(LINE)].map(m => m.groups.h + (m.groups.n || ''));
    if (hs.length) {                                                          // guide words printed inside the text
      const [a, b] = [hs[0], hs[hs.length - 1]];
      for (const g of [a + ' ' + b, b + ' ' + a]) page = page.replace(new RegExp(String.raw`\s` + g.split(/\s+/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(String.raw`\s+`) + String.raw`(?=\s)(?!\s*(?:[๑-๙]\s+)?(?:น|ว|ก|นิ|ส|สัพ|อัพ|วิ)[.,])`), ' ');   // not when an entry starts there
    }
    text.push(`\u0002${n + 1}\u0002\n` + page);
  });
  const T = marks(text.join('\n'));
  const at = [];                                                             // where an entry starts
  for (const m of T.matchAll(LINE)) if (!NOT_PALI.test(m[0])) at.push(m);
  const near = m => at.some(x => Math.abs(x.index - m.index) < 3);
  for (const m of T.matchAll(ANY)) if (heads.has(m.groups.h) && !NOT_PALI.test(m[0]) && !near(m)) at.push(m);
  for (const m of T.matchAll(NUM)) if (!NOT_PALI.test(m[0]) && !near(m)) at.push(m);
  const old = new Set(known);
  for (const m of T.matchAll(SPLIT)) {
    const h = m.groups.a + m.groups.b;
    if (old.has(h) && !NOT_PALI.test(h)) { const x = Object.assign([m[0]], { index: m.index, groups: { h, alt: '', n: m.groups.n } }); if (!near(x)) at.push(x); }
  }
  for (const m of T.matchAll(PAREN)) if (old.has(m.groups.h) && !NOT_PALI.test(m[0]) && !near(m)) at.push(m);
  at.sort((x, y) => x.index - y.index);
  const out = [];
  at.forEach((m, k) => {
    const end = k + 1 < at.length ? at[k + 1].index : T.length, body = T.slice(m.index + m[0].length, end);
    const before = T.slice(0, m.index).match(/\u0002(\d+)\u0002[^\u0002]*$/);
    const alt = (m.groups.alt || '').split(',').map(x => x.trim()).filter(Boolean);
    out.push({ head: m.groups.h.replace(/ำ/g, 'ํ'), alt: alt.map(x => x.replace(/ำ/g, 'ํ')), num: (m.groups.n || '').trim(), page: before ? +before[1] : 0, foot: /\u0002\d+\u0002\s*$/.test(body), text: tidy(body.replace(/\u0002\d+\u0002/g, ' ')) });
  });
  return out;
}

/* ---------- merge with the old file ---------- */
// remove from t the longest piece that reads as the start of mz when spaces and hyphens are ignored
function cutNz(t, mz) {
  const at = [], flat = [];
  for (let i = 0; i < t.length; i++) if (!/[\s\-–]/.test(t[i])) { at.push(i); flat.push(t[i]); }
  const f = flat.join(''), start = f.indexOf(mz.slice(0, 40));
  if (start < 0) return t;
  let end = start; while (end < f.length && end - start < mz.length && f[end] === mz[end - start]) end++;
  const bare = x => x.replace(/[;:,.]/g, '');
  if (end < f.length && bare(mz).includes(bare(f.slice(end)))) end = f.length;   // the rest is the same piece, but for punctuation
  return (t.slice(0, at[start]) + ' ' + t.slice(at[end - 1] + 1)).replace(/\s+/g, ' ').trim();
}
const THAIW = /[\u0e30\u0e31\u0e47-\u0e4c\u0e41\u0e43\u0e44]/;        // marks that Thai words use and Pali words do not
// drop the page headers at the end of a text: a section letter, and two or three headwords in a row
const first = w => (w.match(/[ก-ฮ]/) || [''])[0];
function cutGuides(t, heads, head) {
  let w = t.trim().split(/\s+/);
  const sec = x => /^(อา|อิ|อี|อุ|อู|เอ|โอ|[ก-ฮ])$/.test(x), g = x => sec(x) || heads.has(x) || /^[๑-๙]$/.test(x);
  let k = w.length; while (k > 0 && g(w[k - 1])) k--;
  if (w.length - k >= 2 && w.slice(k).some(x => !sec(x))) w = w.slice(0, Math.max(k, 1));
  else if (w.length - k === 1 && (sec(w[w.length - 1]) || (w.length > 1 && head && first(w[w.length - 1]) === first(head) && !/(?:เป็น|ดู|=|[^ก]ว่า|^ว่า|\+|คือ|เหมือน)$/.test(w[w.length - 2]) && THAIW.test(w[w.length - 2])))) w = w.slice(0, -1);
  return w.join(' ');
}
const nz = s => s.replace(/\s+/g, '').replace(/ํ([\u0e48-\u0e4b])า|ํา/g, (m, t) => (t || '') + 'ำ').replace(/[-–]/g, '');
function merge(id, pdfPages) {
  const old = read(path.join(D, `th-${id}.json`));
  const split = r => { const m = r[1].match(/^(.*?)(?: ([๑-๙]))?$/), lead = r[2].match(/^\s*([๑-๙])\s+/);
    const hs = m[1].replace(/([\u0e31\u0e34-\u0e3a\u0e47-\u0e4e])\1+/g, '$1').split(/,\s*/);                                                // ชนฺนุ, ชนฺนุก: match on the first spelling
    return { head: hs[0], alt: hs.slice(1), full: m[1], num: m[2] || (lead ? lead[1] : ''), text: lead && !m[2] ? r[2].slice(lead[0].length) : r[2] }; };
  const lab = e => (e.alt.length ? [e.head, ...e.alt].join(', ') : e.head) + (e.num ? ' ' + e.num : '');
  const olds = old.map(split), known = new Set(olds.map(o => o.head));
  const pdf = entries(pdfPages, known);
  const heads = new Set([...known, ...pdf.map(x => x.head)]);
  const oldText = new Map(olds.map(o => [o.num ? `${o.head} ${o.num}` : o.head, o.text]));
  // the key holds both spellings: the book has "ฉาต ก. หิวแล้ว" and "ฉาต, ฉาตก น. ความหิว" as two entries
  const fk = e => e.head + (e.alt.length ? ',' + e.alt.join(',') : '') + ' ' + e.num;
  const byKey = new Map(), byHead = new Map();
  for (const e of pdf) { const k = fk(e); if (!byKey.has(k)) byKey.set(k, e); }
  for (const [k, e] of byKey) { const h = e.head + ' ' + e.num; if (!byHead.has(h)) byHead.set(h, []); byHead.get(h).push(k); }
  const used = new Set(), moved = [], rows = [], check = [], count = { pdf: 0, kept: 0, both: 0, tail: 0, old_only: 0, added: 0, scrap: 0 };
  const pdfText = pdf.map(x => nz(x.text)).join('\u0001');
  const row = (head, num, text) => { const h = num ? `${head} ${num}` : head, k = keysOf(head); return k.length ? [k.join('|'), h, text] : null; };
  // which PDF entry an old row is: both spellings first, then the second spelling at the start of the text
  // (insan14 wrote "องฺคุลิ | องฺคุลี น., ..."), then the first spelling alone; "อุสภ" is the printed "อุสภ ๑"
  function pick(o) {
    const w = o.text.trim().split(/\s+/)[0], first = o.head + (o.alt.length ? ',' + o.alt.join(',') : '') + ' ' + o.num;
    for (const num of o.num === '' ? ['', '๑'] : o.num === '๑' ? ['๑', ''] : [o.num]) {
      const tries = [o.head + (o.alt.length ? ',' + o.alt.join(',') : '') + ' ' + num];
      if (!o.alt.length && w) tries.push(o.head + ',' + w + ' ' + num);
      for (const t of tries) if (byKey.has(t) && !used.has(t)) return t;
      const hs = (byHead.get(o.head + ' ' + num) || []).filter(t => !used.has(t));
      const plain = hs.find(t => !byKey.get(t).alt.length) || hs[0];
      if (plain) return plain;
    }
    for (const num of o.num === '' ? ['', '๑'] : o.num === '๑' ? ['๑', ''] : [o.num]) {    // all taken: the old file has it twice
      const hs = byHead.get(o.head + ' ' + num); if (hs) return hs[0];
    }
    return first;
  }
  olds.forEach((o, n) => {
    const k = pick(o);
    if (used.has(k)) {                                       // the old file has this headword twice
      const b = nz(o.text).slice(0, 60);
      if (pdf.some(x => nz(x.text).includes(b))) return;     // ... and the PDF has the text elsewhere, or it is the same entry again
    }
    const e = used.has(k) ? null : byKey.get(k);
    if (e) o.num = e.num;
    if (e) {                                                  // a second spelling: in the head, not at the start of the text (insan14 wrote "องฺคุลี น., ...")
      const alts = [...new Set([...o.alt, ...e.alt])].filter(x => x !== o.head);
      for (const x of alts) if (o.text.startsWith(x + ' ')) o.text = o.text.slice(x.length).trim();
      if (alts.length) o.head = [o.head, ...alts].join(', ');
    }
    if (!e) {
      const b = nz(o.text), probe = b.slice(0, 120);                     // the whole text, or its first 120 letters
      // a scrap of another entry that the old file took for a headword ("พพิหิสมาส", "= ติโณทกํ", "ผล]"): its text is in the PDF entry
      if ((probe.length >= 12 && pdfText.includes(probe)) || /[\]=()]|สมาส$|รร|[\u0e31\u0e33\u0e47-\u0e4b]/.test(o.head) || (b.length < 12 && b.includes(']'))
        || /^\s*(?:อิต\.\s+ลง|ท\.\s|วิ\.\s+(?:นุต|ว่า|บุพ|ตุล|ฉ\.|กัม))/.test(o.text)) { count.scrap++; return; }      // text that starts in the middle of an analysis
      rows.push(row(o.full, o.num, o.text) || old[n]); count.old_only++; return;      // not in the book: kept (กทาหํ = กทา + อหํ)
    }
    used.add(k);
    const a = nz(e.text), b = nz(o.text);
    if (a && b.startsWith(a.slice(0, -3))) {
      // the old text is the PDF text and more. The more is either page headers (Pali words only: drop it)
      // or the end of the entry that the PDF lost at the foot of a page (Thai words in it: keep the old text)
      let i = 0; while (i < o.text.length && nz(o.text.slice(0, i)).length < a.length) i++;
      const more = o.text.slice(i);
      const next = [...more.matchAll(/(?:^|\s)(\S+)\s+(?:[๑-๙]\s+)?(?:น\.|ว\.|ก\.|นิ\.|ส\.|สัพ\.)/g)].some(m => heads.has(m[1]));   // the next entry, glued on
      const word = more.trim().split(/\s+/)[0], mz = nz(more);
      // pages whose lines are stored out of order: the end of this entry was read into an entry on the same or the next page
      const host = mz.length >= 15 && THAIW.test(more) ? pdf.find(x => x !== e && Math.abs(x.page - e.page) <= 1 && nz(x.text).includes(mz.slice(0, 40))) : null;
      const tail = text => { rows.push(row(o.head, o.num, text) || old[n]); count.tail++; check.push({ kind: 'tail', head: k.trim(), page: e.page, pdf: e.text, old: o.text });
        if (host) moved.push([host.num ? `${host.head} ${host.num}` : host.head, mz]); };
      if ((e.foot || host) && !next && /(?:เป็น|ดู|=|[^ก]ว่า|\+)$/.test(e.text.trim()) && word && !THAIW.test(word)) return tail(`${e.text.trim()} ${word}`);
      if ((e.foot || host) && !next && b.length > a.length + 8 && THAIW.test(more)) return tail(cutGuides(o.text, heads, o.head));
      rows.push(row(o.head, o.num, e.text) || old[n]); count.pdf++; return;
    }
    let same = 0; while (same < a.length && same < b.length && a[same] === b[same]) same++;
    if (e.text && same < 25 && a.length < 0.8 * b.length) {      // the old text is another meaning, from outside the book (วส: the verb): keep both
      rows.push(row(o.head, o.num, `${e.text} · ไฟล์เดิม: ${o.text}`) || old[n]); count.both++;
      check.push({ kind: 'both', head: k.trim(), page: e.page, pdf: e.text, old: o.text }); return;
    }
    if (a.length < 0.8 * b.length || !e.text) { rows.push(row(o.head, o.num, o.text) || old[n]); count.kept++; check.push({ kind: 'kept', head: k.trim(), page: e.page, pdf: e.text, old: o.text }); }
    else { rows.push(row(o.head, o.num, e.text) || old[n]); count.pdf++; }
  });
  // take the misplaced ends out of the entries they were read into
  for (const [label, mz] of moved) {
    const r = rows.find(x => x && (x[1] === label || x[1] === label.replace(/ ๑$/, '')));
    if (!r) continue;
    r[2] = cutGuides(cutNz(r[2], mz), heads, label);
    // its own line went the other way: the old file still has it
    const ot = oldText.get(label) || oldText.get(label.replace(/ ๑$/, '')), oz = ot && nz(ot), rz = nz(r[2]);
    let i = 0; while (ot && i < ot.length && nz(ot.slice(0, i)).length < rz.length) i++;
    if (oz && oz.length > rz.length + 3 && oz.startsWith(rz.slice(0, -3)) && THAIW.test(ot.slice(i))) { r[2] = cutGuides(ot, heads, label); count.tail++; }
  }
  // entries only in the PDF go after the entry that comes before them in the book
  const pos = new Map(rows.map((r, n) => [r && r[1], n]));
  const extra = [];
  let prev = null;
  for (const e of pdf) {
    const k = fk(e);
    if (used.has(k) || !e.text) { prev = lab(e); continue; }
    if (byKey.get(k) !== e) continue;                         // the same headword twice in the reading: the first one counts
    if (/[\u0e31\u0e47-\u0e4c]/.test(e.head)) continue;       // a Thai word, not a Pali headword
    const r = row(lab({ ...e, num: '' }), e.num, e.text); if (!r) continue;
    const p = pos.has(prev) ? pos.get(prev) : pos.has(String(prev).replace(/ ๑$/, '')) ? pos.get(String(prev).replace(/ ๑$/, '')) : rows.length;
    extra.push([p, r]); count.added++;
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

/* ---------- ำ or ํ, once more, over the finished rows (the old texts have both mistakes) ---------- */
const THAI_ONLY = /[\u0e30\u0e31\u0e47-\u0e4c\u0e41\u0e43\u0e44]/, THAI_LEAD = /^(?:ความ|ผู้|ย่อม|จัก|จง|ใน|เป็นที่|ด้วย|อัน…|มีวิเคราะห์|ตาม|การจอง|ประจ|สํเร็จ)/;
function fixAm(all) {
  const n = new Map(), words = t => t.match(/[\u0e01-\u0e4e…]+/g) || [];
  for (const rows of all) for (const r of rows) for (const w of words(r[2])) n.set(w, (n.get(w) || 0) + 1);
  const to = new Map();
  for (const [w, c] of n) {
    if (w.includes('ํ')) { const t = w.replace(/ํ/g, 'ำ'); if ((n.get(t) || 0) > c && (THAI_ONLY.test(w) || THAI_LEAD.test(w))) to.set(w, t); }
    if (w.includes('ำ')) { const t = w.replace(/ำ/g, 'ํ'); if ((n.get(t) || 0) > 2 * c && !THAI_ONLY.test(w.replace(/ำ/g, '')) && !THAI_LEAD.test(w)) to.set(w, t); }
  }
  // the old texts also bring "สําเร็จ", "พรํ่า" and Thai words ending in ํ inside longer runs ("อัน…กระทํ")
  const thaiEnd = w => THAI_ONLY.test(w.replace(/ํ/g, '')) && !w.includes('ฺ') ? w.replace(/(กระท|ท|น|ง|ล|บ|ร|จ|หน)ํ$/, '$1ำ') : w;
  for (const rows of all) for (const r of rows) r[2] = r[2].replace(/[\u0e01-\u0e4e…]+/g, w => thaiEnd(to.get(w) || w))
    .replace(/ํ([\u0e48-\u0e4b])า/g, '$1ำ').replace(/ํา/g, 'ำ').replace(/ปํจจัย/g, 'ปัจจัย');
  return to.size;
}

/* ---------- Thai -> Pali search: the Dhammapada rows of data/th-reverse.json ---------- */
const POS = /^\s*((?:(?:น|ว|ก|นิ|ส|สัพ|ปุ|อิต|นปุ|วิ|กิ|อัพ)\.\s*,?\s*)+)/;
function reverseRows(id, rows) {
  const out = [];
  for (const [, head, text] of rows) {
    const m = text.match(POS), pos = m ? m[1].replace(/,/g, ' ').replace(/\s+/g, ' ').trim() : '';
    let g = (m ? text.slice(m[0].length) : text).replace(/\s+/g, ' ').trim();
    if (!g) continue;
    if (g.length > 160) g = g.slice(0, 160).replace(/\s\S*$/, '') + '…';
    out.push([id, head, pos, g]);
  }
  return out;
}

if (require.main === module) {
  const [v14, v58] = process.argv.slice(2);
  if (!v14 || !v58) { console.error('usage: node build/make_dhp.js <pages ภาค ๑-๔.json> <pages ภาค ๕-๘.json>'); process.exit(1); }
  const md = ['# พจนานุกรมธรรมบท สร้างใหม่จาก PDF: รายการให้ครูตรวจ', '',
    '- **เพิ่มใหม่** = คำที่ไฟล์เดิมไม่มี ดึงจาก PDF', '- **ใช้ของเดิม** = ข้อความจาก PDF อ่านออกมาไม่ครบ ของเดิมขึ้นต้นตรงกับหนังสือ จึงใช้ของเดิม',
    '- **ใส่ทั้งสองข้อความ** = ของเดิมเป็นอีกความหมาย ไม่ได้มาจากหนังสือเล่มนี้ จึงใส่ข้อความหนังสือก่อน ตามด้วย "ไฟล์เดิม:"',
    '- **PDF ขาดท้าย ใช้ของเดิม** = ท้ายคำอธิบายหายไปใน PDF (ตกหน้า) ของเดิมมีครบ',
    '- หน้า = หน้าของไฟล์ PDF', ''];
  const built = [['insan14', v14, '๑-๔'], ['insan58', v58, '๕-๘']].map(([id, f, vol]) => [id, vol, merge(id, read(f))]);
  console.log(`ำ/ํ fixed in ${fixAm(built.map(b => b[2].rows))} words`);
  for (const [id, vol, { rows, check, count }] of built) {
    fs.writeFileSync(path.join(D, `th-${id}.json`), JSON.stringify(rows));
    console.log(`${id}: ${rows.length} entries; text from the PDF ${count.pdf}, old text kept ${count.kept}, both texts ${count.both}, PDF lost the end ${count.tail}, not in the book (kept) ${count.old_only}, scraps removed ${count.scrap}, added ${count.added}`);
    md.push(`## ภาค ${vol}`, '', `ใช้ข้อความจาก PDF ${count.pdf} คำ · เพิ่มใหม่ ${count.added} คำ · ใช้ของเดิม ${count.kept} คำ · ใส่ทั้งสองข้อความ ${count.both} คำ · PDF ขาดท้าย (ใช้ของเดิม) ${count.tail} คำ · หาใน PDF ไม่เจอ (ใช้ของเดิม) ${count.old_only} คำ`, '');
    check.forEach((c, n) => md.push(`**${n + 1}. ${c.head}** · ${c.kind === 'added' ? 'เพิ่มใหม่' : c.kind === 'both' ? 'ใส่ทั้งสองข้อความ' : c.kind === 'tail' ? 'PDF ขาดท้าย ใช้ของเดิม' : 'ใช้ของเดิม'} · หน้า ${c.page}  `,
      c.kind === 'added' ? c.pdf : `PDF: ${c.pdf || '(ว่าง)'}  \nเดิม: ${c.old}`, ''));
  }
  fs.writeFileSync(path.join(__dirname, 'report', 'dhp-check.md'), md.join('\n'));
  // the Thai -> Pali index: put the new rows where the old Dhammapada rows were
  const rf = path.join(D, 'th-reverse.json'), rev = read(rf), at = rev.findIndex(r => r[0] === 'insan14' || r[0] === 'insan58');
  const keep = rev.filter(r => r[0] !== 'insan14' && r[0] !== 'insan58');
  const fresh = ['insan14', 'insan58'].flatMap(id => reverseRows(id, read(path.join(D, `th-${id}.json`))));
  keep.splice(at < 0 ? keep.length : at, 0, ...fresh);
  fs.writeFileSync(rf, JSON.stringify(keep));
  console.log(`th-reverse: ${fresh.length} Dhammapada rows (was ${rev.length - keep.length + fresh.length}), ${keep.length} in all`);
}
module.exports = { letters, marks, tidy, entries, reverseRows, cutGuides, cutNz };
