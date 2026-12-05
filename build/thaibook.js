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

module.exports = { buildThai, splitPage, paragraphs, parseToc, footMarks, noteNums, thNum };
