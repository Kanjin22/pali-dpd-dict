/* A Thai textbook (Thai with Pali in Thai script), from the text of its PDF pages (build/pdf_thai.py), into book data
   read as text: { id, short, title, plain: 1, thai: 1, toc, pmap, lemmas: [], pages: [{ n, t, f, l: [], s: [] }] }.
   Pages are numbered as printed (printed page = PDF page - cfg.offset). On a page with the running head (cfg.head) the
   footnotes at its top or bottom go to f; a page without it (a chapter's first page) is all body. The printed lines are
   joined into paragraphs. The contents come from the book's own table of contents (PDF pages cfg.toc = [from, to]). */
'use strict';
const B = require('../book.js');

const PALI_ONLY = /^[กขคฆงจฉชฌญฏฐฑฒณตถทธนปผพภมยรลวสหฬอาิีุูเโํฺ]+$/;
const PUNCT = /^([("“‘'\[]*)(.*?)([)"”’'\].,;:?!…๐-๙]*)$/;
const FOOT = /^[๐-๙]{1,2}\.\s*\S/;
const REF = /[๐-๙]\s*\/\s*[๐-๙]|หน้า\s*[๐-๙]|(^|\s)(รู|นีติ|กจฺ|กจ|กัจ|โมค|โมคฺ|ปท|ปทวิจาร|วิ|อภิ|ที|สํ|องฺ|ขุ)[ก-๏ฺ.]*\.\s*[๐-๙]/;
const TH_DIGITS = '๐๑๒๓๔๕๖๗๘๙';
const thNum = s => parseInt(s.replace(/[๐-๙]/g, d => TH_DIGITS.indexOf(d)), 10);
const width = l => l.trim().replace(/\s+/g, ' ').replace(/[ัิ-ฺ็-๎]/g, '').length;
const paliShaped = c => { const m = (c || '').match(PUNCT); return !!m && !!m[2] && PALI_ONLY.test(m[2]); };

// the lines of one page -> { body lines, footnotes }; without the running head the whole page is body
function splitPage(text, head) {
  const lines = text.split('\n').map(l => l.replace(/\s+$/, ' '));   // one space kept: the print had a space at the line end
  if (!lines.length || !head.test(lines[0])) return { body: lines, foot: [] };
  let i = 1;
  const top = [];
  while (i < lines.length && FOOT.test(lines[i]) && REF.test(lines[i])) top.push(lines[i++]);
  let end = lines.length;
  while (end > i && (!lines[end - 1].trim() || (FOOT.test(lines[end - 1]) && REF.test(lines[end - 1])))) end--;
  const foot = [...top, ...lines.slice(end).filter(l => l.trim())].map(l => l.trim());
  return { body: lines.slice(i, end), foot };
}

// printed lines -> paragraphs: a line that starts at the margin goes on the line before it when that one was full.
// A Thai line breaks between words, so Thai joins without a space; a Pali word or punctuation at the break keeps one.
function paragraphs(lines) {
  const ws = lines.map(width).filter(w => w > 0).sort((a, b) => a - b), full = 0.85 * (ws[Math.floor(ws.length * 0.9)] || 0), out = [];
  let lastW = 0;
  for (const raw of lines) {
    const l = raw.replace(/\t/g, '  ');
    if (!l.trim()) { if (out.length && out[out.length - 1] !== '') out.push(''); lastW = 0; continue; }
    const prev = out.length ? out[out.length - 1] : '';
    if (prev && !/^\s/.test(l) && lastW >= full && !FOOT.test(l)) {
      const a = prev.split(/\s+/).pop(), b = l.split(/\s+/)[0];
      const gap = /\s$/.test(prev) ? '' : paliShaped(a) || paliShaped(b) || /[,.;:)]$/.test(a) ? ' ' : '';
      out[out.length - 1] = prev + gap + l.replace(/\s+$/, ' ');
    } else out.push(l);
    lastW = width(l) + (/^\s/.test(l) ? 4 * l.match(/^\s*/)[0].length : 0);   // an indented line is full sooner
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out.map(l => l.replace(/\s+$/, ''));
}

// the book's table of contents -> [{ t, n, lv }]: "บทที่ ..." and lines at the margin are level 1, lines indented with one
// tab level 2, with two tabs level 3. An entry whose page number went to the next line (or page) is joined to it.
function parseToc(pagesText) {
  const out = []; let pending = null;
  for (const raw of pagesText.join('\n').split('\n')) {
    const parts = raw.split('\t').map(x => x.trim()).filter(Boolean);
    if (!parts.length || /^(สารบัญ|หน้า)$/.test(parts.join(' '))) continue;
    const last = parts[parts.length - 1];
    const lv = pending ? pending.lv : /^บทที่/.test(parts[0]) || !/^\s/.test(raw) ? 1 : (raw.match(/^\s*/)[0].match(/\t/g) || []).length >= 2 ? 3 : 2;
    const words = (pending ? [pending.t] : []).concat(/^[๐-๙]+$/.test(last) ? parts.slice(0, -1) : parts);
    if (!/^[๐-๙]+$/.test(last)) { pending = { t: words.join(' '), lv }; continue; }
    pending = null;
    const t = words.join(' ').replace(/\s+/g, ' ').trim();
    if (t) out.push({ t, n: thNum(last), lv });
  }
  return out;
}

// the numbers of a page's footnotes, in order: each line's own, and "๒." further on in a line when it is the next one
function noteNums(foot) {
  const out = [];
  for (const l of foot) {
    const m = l.match(/^([๐-๙]+)\./); if (m) out.push(thNum(m[1]));
    const re = /\s([๐-๙]+)\.\s/g; let x;
    while ((x = re.exec(l))) { const v = thNum(x[1]); if (out.length && v === out[out.length - 1] + 1) out.push(v); }
  }
  return out;
}

// After a word a footnote mark is a number in the same size as the text ("ได้ ๑", "สั้น๓"). Each footnote number
// is looked for after the one before it; a number is not a mark when it starts a line ("๑. ", "๑) "), is a list in the
// line ("คือ ๑. ..."), a page/sutta ("๕/๔"), or counts something ("๓ ตัว", "มี ๒", "ข้อ ๒"); right after a letter it
// always is one. The marks found are written ⁽๑⁾ (the space before it dropped).
const COUNTED = /^ *(ตัว|อย่าง|ประการ|กรณี|ชนิด|ประเภท|บท|ศัพท์|คำ|ข้อ|ลักษณะ|วิธี|ชื่อ|อัน|พวก|หมวด|แบบ|ส่วน|ครั้ง|ฝ่าย|รูป|วิภัตติ|อักษร|อักขระ|เสียง|ฐาน|กาล|สูตร|นัย|คัมภีร์|เล่ม|ชั้น|ปี|เท่า|ชุด|นิ้ว|องค์|คน|ภาค|ตอน|พยางค์|ลิงค์|วจนะ|บุรุษ|อุปสัค|ธาตุ|หมู่|ระดับ|ขั้น|วรรค|แห่ง|สถาน|จำพวก|คู่|อุปสรรค|นิบาต)/;
const COUNTS = /(ที่|ข้อ|หน้า|มาตรา|เป็น|มี|จำนวน|ทั้ง)\s*$/;
function footMarks(text, foot) {
  const found = []; let pos = 0;
  for (const n of noteNums(foot)) {
    const d = String(n).replace(/\d/g, c => '๐๑๒๓๔๕๖๗๘๙'[c]), re = new RegExp(`(^|[^๐-๙/])${d}(?![๐-๙])`, 'g');
    re.lastIndex = pos; let m;
    while ((m = re.exec(text))) {
      const i = m.index + m[1].length, j = i + d.length, after = text.slice(j, j + 14), line = text.slice(text.lastIndexOf('\n', i - 1) + 1, i);
      const glued = /[ก-๏]$/.test(line) && !/[๐-๙]$/.test(line);
      if (/^\s*$/.test(line) || /^\s*\//.test(after)) continue;
      if (/^\./.test(after) && !/^\.\s*(\n|$)/.test(after)) continue;
      if (/^\)/.test(after) && !/\([^)]*$/.test(line)) continue;
      if (!glued && (COUNTED.test(after) || (COUNTS.test(line) && !/^\s*(\n|$)/.test(after)))) continue;
      found.push([i, j, d]); pos = j; break;
    }
  }
  for (const [i, j, d] of found.reverse()) {
    const k = text[i - 1] === ' ' ? i - 1 : i;
    text = text.slice(0, k) + `⁽${d}⁾` + text.slice(j);
  }
  return text;
}

function buildThai(pagesText, cfg) {
  const head = new RegExp(cfg.head), pages = [];
  pagesText.forEach((text, k) => {
    const n = k + 1 - cfg.offset; if (n < 1) return;
    const { body, foot } = splitPage(text, head);
    const t = paragraphs(body);
    if (!t.some(l => l.trim()) && !foot.length) return;
    pages.push({ n, t: footMarks(t.join('\n'), foot), f: foot, l: [], s: [] });
  });
  const toc = cfg.toc ? parseToc(pagesText.slice(cfg.toc[0] - 1, cfg.toc[1])) : [];
  // where each printed page of รู. and กจฺ. is, from the footnotes that give page/sutta: a page given alone opens its sutta
  const pmap = B.thaiPageMap(pages.flatMap(p => p.f));
  return {
    book: { id: cfg.id, short: cfg.short, title: cfg.title, plain: 1, thai: 1, toc, pmap, lemmas: [], pages },
    report: { id: cfg.id, pages: pages.length, forms: 0, ok: 0, split: 0, none: 0, noneList: [] }
  };
}

// a Thai grammar already cut into suttas (build/saddaniti_sm.py: { pages: [{ n, t }], toc }): page n is sutta n, page 0
// the book's opening. Read as text, one sutta to a page; book.sutta[n] = n so a footnote "นีติ. ๗๔/๖๓" opens sutta 63.
function buildSuttas(data, cfg) {
  const pages = data.pages.map(p => ({ n: p.n, t: p.t, f: [], l: [], s: [] }));
  return {
    book: { id: cfg.id, short: cfg.short, title: cfg.title, plain: 1, thai: 1, perSutta: 1, toc: data.toc, lemmas: [], pages,
      sutta: Object.fromEntries(pages.filter(p => p.n > 0).map(p => [String(p.n), p.n])) },
    report: { id: cfg.id, pages: pages.length, forms: 0, ok: 0, split: 0, none: 0, noneList: [] }
  };
}

// Kaccāyana read one sutta to a page: page n is sutta n ("38, 53. กฺวจิ โลปํ." begins it, with its vutti and examples).
// The book's first part, the bare list of suttas, is left out: the contents list every sutta instead, under the
// headings of the chapters and sections, and a heading goes on the page of the sutta after it. book.sutta[n] = n.
function perSutta(book) {
  // "38, 53." (and "271, 88, 308.": a second Rūpasiddhi number)
  const SU = /^(\d+)\s*,\s*(\d+)(?:\s*,\s*\d+)*\s*\.?\s+\S/, norm = s => s.replace(/[\s0-9.,]/g, '');
  const heads = new Map((book.toc || []).map(e => [norm(e.t), e]));
  const all = [], pageOf = [];
  for (const p of book.pages) for (const l of p.t.split('\n')) { all.push(l); pageOf.push(p.n); }
  // the explained part starts where the suttas start again from 1, with its headings (those of the contents from
  // that page on) and the verses before the first sutta
  const starts = all.map((l, i) => (l.match(SU) || [])[1] === '1' ? i : -1).filter(i => i >= 0);
  let from = starts[starts.length - 1];
  const later = new Set((book.toc || []).filter(e => e.n >= pageOf[from] - 1).map(e => norm(e.t)));
  for (let i = from - 1; i >= 0 && pageOf[i] >= pageOf[from] - 1; i--) if (later.has(norm(all[i])) && all[i].trim()) from = i;
  // the bare list gives each sutta's Rūpasiddhi number: a sutta misnumbered in the explained part ("138, 225." for
  // 130) is known by it
  const rupa = new Map();
  for (const l of all.slice(0, from)) { const m = l.match(SU); if (m && !rupa.has(+m[1])) rupa.set(+m[1], m[2]); }
  const pages = [], toc = [], wait = [];
  let cur = null, expect = 1;
  for (let l of all.slice(from)) {
    const m = l.match(SU);
    let n = m && +m[1];
    if (m && !(n >= expect && n <= expect + 3)) n = rupa.get(expect) === m[2] ? expect : null;
    if (n) {
      if (n !== +m[1]) l = l.replace(/^(\s*)\d+/, '$1' + n);   // a misprinted number (138 for 130): the one its place and Rūpasiddhi number give
      cur = { n, t: [...wait.map(h => h.l), l], f: [], l: [], s: [] }; pages.push(cur);
      for (const h of wait) if (h.e) toc.push({ t: h.e.t, n, lv: h.e.lv });
      toc.push({ t: l.replace(/^[\d\s,]+\.?\s*/, '').trim(), n, lv: 3, su: 1 });
      wait.length = 0; expect = n + 1; continue;
    }
    const e = heads.get(norm(l));
    if (e && l.trim()) { wait.push({ l, e }); continue; }
    if (cur) cur.t.push(l); else wait.push({ l, e: null });   // the verses before the first sutta
  }
  for (const p of pages) p.t = p.t.join('\n').replace(/\n+$/, '');
  book.pages = pages; book.toc = toc; book.perSutta = 1;
  book.sutta = Object.fromEntries(pages.map(p => [String(p.n), p.n]));
  return pages.length;
}

// ปทรูปสิทธิ (CST): a sutta is a line "17. ทีฆํ." -> one page a sutta (n: the sutta), in the order of the numbers, as the Thai
// book has them (CST puts 176-214 between 34 and 35). A numbered line is a sutta when it is the next number (or up to 3
// on: a sutta the edition lacks) or starts a run of the numbers that follow ("176." then "177."); one that is neither but
// is followed by the number after the next is that next one misprinted ("293." for 295, "493." for 403); any other is a
// sutta quoted. The headings of the contents (toc) and what comes before the first sutta go with the sutta after them.
function perSuttaDot(book) {
  const SU = /^(\d+)\.\s+\S/, norm = s => s.replace(/[\s0-9.,]/g, '');
  const heads = new Map((book.toc || []).map(e => [norm(e.t), e]));
  const all = []; for (const p of book.pages) for (const l of p.t.split('\n')) all.push(l);
  const nums = all.map((l, i) => { const m = l.match(SU); return m && !heads.has(norm(l)) ? [i, +m[1]] : null; }).filter(Boolean);
  const at = new Map(), used = new Set();
  let expect = 1;
  nums.forEach(([i, n], j) => {
    const next = nums[j + 1] ? nums[j + 1][1] : null;
    let k = null;
    if (!used.has(n) && n >= expect && n <= expect + 3) k = n;
    else if (!used.has(n) && next === n + 1) k = n;
    else if (!used.has(expect) && next === expect + 1) k = expect;
    if (k === null) return;
    at.set(i, k); used.add(k); expect = k + 1;
  });
  const pages = [], toc = [], wait = [];
  let cur = null;
  all.forEach((l, i) => {
    if (at.has(i)) {
      const n = at.get(i);
      if (n !== +l.match(SU)[1]) l = l.replace(/^\d+/, n);
      cur = { n, t: [...wait.map(h => h.l), l], f: [], l: [], s: [] }; pages.push(cur);
      for (const h of wait) if (h.e) toc.push({ t: h.e.t, n, lv: h.e.lv });
      toc.push({ t: l.replace(/^\d+\.\s*/, '').trim(), n, lv: 3, su: 1 });
      wait.length = 0; return;
    }
    const e = heads.get(norm(l));
    if (e && l.trim()) { wait.push({ l, e }); return; }
    if (cur) cur.t.push(l); else wait.push({ l, e: null });
  });
  for (const p of pages) p.t = p.t.join('\n').replace(/\n+$/, '');
  pages.sort((a, b) => a.n - b.n);
  const order = new Map(pages.map((p, i) => [p.n, i]));
  toc.sort((a, b) => order.get(a.n) - order.get(b.n));   // stable: the headings stay before their sutta
  book.pages = pages; book.toc = toc; book.perSutta = 1;
  book.sutta = Object.fromEntries(pages.map(p => [String(p.n), p.n]));
  return pages.length;
}

// A Thai translation of each sutta ({ "<sutta>": { t: [lines] } }, build/mahapali_kacc.py) put under the sutta, on the page
// where it is explained (book.sutta), as lines that start with "§" (a tab between the columns of an example).
function addTranslation(book, tr, source, atEnd) {
  let n = 0;
  for (const key of Object.keys(tr)) {
    const pg = book.sutta && book.pages.find(p => p.n === book.sutta[key]); if (!pg || !tr[key].t.length) continue;
    const lines = pg.t.split('\n'), re = new RegExp(`^\\s*${key}\\s*[,.]`), i = lines.findIndex(l => re.test(l));
    if (i < 0) continue;
    lines.splice(atEnd ? lines.length : i + 1, 0, ...tr[key].t.map(l => '§' + l));   // under the sutta, or after its Pali
    pg.t = lines.join('\n'); n++;
  }
  book.trSource = source;
  return n;
}

// The Saddanīti suttas a textbook's footnotes cite (นีติ. page/sutta) are numbered here as in สัททนีติ สุตตมาลา แปล,
// which now and then is a sutta or three off from the edition the footnote used. A footnote that cites Kaccāyana too
// and Rūpasiddhi too tell which: when the sutta cited is nothing like the Kaccāyana or Rūpasiddhi sutta beside it and
// one up to three away (not cited itself) is almost the same, the reference opens that one. -> { "<page>|<sutta>": sutta }
function niticheck(book, kacc, sdsm, rupa) {
  const first = (pg, re) => { const l = pg && pg.t.split('\n').find(x => re.test(x)); return l ? l.replace(re, '') : ''; };
  const K = new Map(kacc.pages.map(p => [p.n, first(p, /^\d+\s*,\s*\d+\s*\.?\s+/)]));
  const S = new Map(sdsm.pages.map(p => [p.n, first(p, /^[๐-๙]+\.\s+/)]));
  const R = new Map();   // Rūpasiddhi: "10. อํอิติ นิคฺคหีตํ." anywhere on a page
  if (rupa) for (const p of rupa.pages) for (const l of p.t.split('\n')) { const m = l.match(/^(\d+)\.\s+(\S.*)$/); if (m && !R.has(+m[1])) R.set(+m[1], m[2]); }
  const pairs = t => { t = t.replace(/[^ก-ฺเ-ํ]/g, ''); const o = new Set(); for (let i = 0; i + 1 < t.length; i++) o.add(t.slice(i, i + 2)); return o; };
  const sim = (a, b) => { const x = pairs(a), y = pairs(b); let n = 0; for (const q of x) if (y.has(q)) n++; return 2 * n / Math.max(1, x.size + y.size); };   // both whole: "พฺยญฺชเน จ" is not "เสสโต โม โท จ สเร พฺยญฺชเน วา"
  const fix = {};
  for (const p of book.pages) for (const f of p.f || []) {
    const refs = B.noteRefs(f).filter(x => x.ref && x.ref.sutta);
    // a Kaccāyana sutta of a word or two ("โส.") says too little to choose by
    const ks = refs.filter(x => x.ref.book === 'kacc' || x.ref.book === 'rupa').map(x => (x.ref.book === 'kacc' ? K : R).get(+x.ref.sutta))
      .filter(k => k && k.replace(/[^ก-ฮ]/g, '').length >= 4);
    const cited = new Set(refs.filter(x => x.ref.book === 'sdsm').map(x => +x.ref.sutta));
    if (!ks.length) continue;
    for (const n of cited) {
      const best = t => Math.max(...ks.map(k => sim(t || '', k)));
      // a short sutta that carries on from the one before ("อมานํ") is all inside the full one of Rūpasiddhi: it is right
      const inside = t => { const x = pairs(t || ''); return Math.max(...ks.map(k => { const y = pairs(k); let c = 0; for (const q of x) if (y.has(q)) c++; return c / Math.max(1, x.size); })); };
      const was = Math.max(best(S.get(n)), inside(S.get(n)) >= 0.8 ? 1 : 0);
      if (was >= 0.3) continue;
      const alt = [-1, 1, -2, 2, -3, 3].map(d => n + d).filter(m => S.has(m) && !cited.has(m)).map(m => [m, best(S.get(m))]).sort((a, b) => b[1] - a[1])[0];
      if (alt && alt[1] >= 0.75 && alt[1] - was >= 0.45) fix[`${p.n}|${n}`] = alt[0];
    }
  }
  return fix;
}

module.exports = { niticheck, buildSuttas, perSutta, perSuttaDot, addTranslation, buildThai, splitPage, paragraphs, parseToc, footMarks, noteNums, thNum };
