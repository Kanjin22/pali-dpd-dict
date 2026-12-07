// A Thai textbook read as text (build/thaibook.js): footnotes apart, printed lines joined into paragraphs, the book's own contents.
const test = require('node:test'), assert = require('node:assert');
const T = require('../thaibook.js');

const HEAD = /หลักไวยากรณ์/;

test('a page without the running head is all body', () => {
  assert.deepStrictEqual(T.splitPage('บทที่ ๓\nนาม', HEAD), { body: ['บทที่ ๓', 'นาม'], foot: [] });
});

test('footnotes at the top and at the bottom of a page are taken out of the body', () => {
  const page = 'สนธิ หลักไวยากรณ์ ๒๙\n๑. รู. หน้า ๒ กจฺ. หน้า ๑\nบทที่ ๒. สนธิ ๑\n  สนธิ คือ การต่ออักขระ\n๑. อุปสัคค์ ๒. นิบาต\n๒. รู. ๒๘/๓๕ กจฺ. ๔๘/๒๔\n';
  const r = T.splitPage(page, HEAD);
  assert.deepStrictEqual(r.foot, ['๑. รู. หน้า ๒ กจฺ. หน้า ๑', '๒. รู. ๒๘/๓๕ กจฺ. ๔๘/๒๔']);
  assert.ok(r.body.some(l => l.startsWith('๑. อุปสัคค์')), 'a numbered list without references stays in the body');
});

test('a full line goes on with the next one; Thai joins without a space, a Pali word with one', () => {
  const full = 'เป็น'.repeat(20);   // Thai spelling (็), so not a Pali word
  assert.deepStrictEqual(T.paragraphs([full, 'ได้']), [full + 'ได้']);
  assert.deepStrictEqual(T.paragraphs([full + ' อุปาสกา', 'อิเธกจฺโจ ลบ']), [full + ' อุปาสกา อิเธกจฺโจ ลบ']);
  assert.deepStrictEqual(T.paragraphs([full, '  ย่อหน้าใหม่']), [full, '  ย่อหน้าใหม่'], 'an indented line starts a paragraph');
  assert.deepStrictEqual(T.paragraphs(['สั้น', 'หัวข้อ']), ['สั้น', 'หัวข้อ'], 'a short line ends its paragraph');
});

test('the table of contents: levels by indent, a page number on the next line joined', () => {
  const toc = T.parseToc(['สารบัญ\n\t \t หน้า\nบทที่\t๒\t สนธิ\t \t ๒๙\n\t ๑.\t สระสนธิ\t ๓๑\n\t \t ๒.\tภินนาธิกรณ\n พหุพพีหิสมาส\t ๖๖๙', 'บรรณานุกรม\t ๘๒๑']);
  assert.deepStrictEqual(toc, [
    { t: 'บทที่ ๒ สนธิ', n: 29, lv: 1 },
    { t: '๑. สระสนธิ', n: 31, lv: 2 },
    { t: '๒. ภินนาธิกรณ พหุพพีหิสมาส', n: 669, lv: 3 },
    { t: 'บรรณานุกรม', n: 821, lv: 1 }
  ]);
});

test('a book: pages numbered as printed, the front matter left out', () => {
  const pdf = ['ปก', 'สารบัญ\nบทที่\t๑\t สนธิ\t ๑', 'บทที่ ๑\nสนธิ', 'สนธิ หลักไวยากรณ์ ๒\nเนื้อความ\n๑. รู. ๒๘/๓๕'];
  const { book } = T.buildThai(pdf, { id: 'x', short: 'x', title: 'x', head: 'หลักไวยากรณ์', offset: 2, toc: [2, 2] });
  assert.deepStrictEqual(book.pages.map(p => p.n), [1, 2]);
  assert.deepStrictEqual(book.pages[1].f, ['๑. รู. ๒๘/๓๕']);
  assert.deepStrictEqual(book.toc, [{ t: 'บทที่ ๑ สนธิ', n: 1, lv: 1 }]);
  assert.strictEqual(book.plain, 1); assert.strictEqual(book.thai, 1);
});

test('footnote references open the sutta: รู. and กจฺ. by the sutta number, โมค. by kaṇḍa and sutta, นีติ. (Saddanīti Suttamālā) by its sutta', () => {
  const B = require('../../book.js');
  const refs = l => B.noteRefs(l).filter(x => x.ref).map(x => x.ref.sutta ? `${x.ref.book}:${x.ref.sutta}` : `${x.ref.ed}@${x.ref.page}`);
  assert.deepStrictEqual(refs('๑. รู. ๔๓๓/๕๙๓ กจฺ. ๒๕๘/๕๓๕ นีติ. ๑๐๓๑/๑๑๑๙ กจฺ.สุต. ๒๕๘/๕๓๕'), ['rupa:593', 'kacc:535', 'sdsm:1119', 'kacc:535']);
  assert.deepStrictEqual(refs('๖. รู. ๑๖๐/๒๘๒ กจ. ๑๒๑/๒๒๑ โมค. ๒/๑๑๘ หน้า ๓๑'), ['rupa:282', 'kacc:221', 'mogg:2.118']);
  assert.deepStrictEqual(refs('๒. รู. ๒๘/๓๕ นีติ. ๗๔/๖๓'), ['rupa:35', 'sdsm:63']);
  assert.deepStrictEqual(refs('นีติ. ๙๗๕/๑,๐๓๗ นีติ. ๑,๐๕๔/๑,๑๕๐-๖ รู. ๑๒/๓๔-๕'), ['sdsm:1037', 'sdsm:1150', 'rupa:34'], 'commas, and a range of suttas');
  const line = '๒. รู. ๒๘/๓๕ นีติ. ๗๔/๖๓';
  assert.strictEqual(B.noteRefs(line).map(x => x.t).join(''), line, 'the text is kept whole');
});

test('a printed page alone ("รู. ๑", "กจฺ ๑" without its dot, "รู. หน้า ๒๘-๒๙") is a page of that edition; "๒." starts the next footnote', () => {
  const B = require('../../book.js');
  const refs = l => B.noteRefs(l).filter(x => x.ref).map(x => x.ref.sutta ? `${x.ref.book}:${x.ref.sutta}` : `${x.ref.ed}@${x.ref.page}`);
  assert.deepStrictEqual(refs('๑. รู. ๑ กจฺ ๑'), ['rupa@1', 'kacc@1']);
  assert.deepStrictEqual(refs('๔. รู. หน้า ๒๘-๒๙ กจฺ.สุต. หน้า ๑'), ['rupa@28', 'kaccsut@1']);
  assert.deepStrictEqual(refs('๑. รู. ๒๔ ๒. นีติ. หน้า ๖๐๒'), ['rupa@24', 'niti@602']);
  assert.deepStrictEqual(refs('โมค. ๒/๑๑๘ หน้า ๓๑'), ['mogg:2.118'], 'no pages for Moggallāna');
});

test('the pages of an edition from the footnotes that give page/sutta: a page gives its first sutta, a page not given the last before it', () => {
  const B = require('../../book.js');
  const map = B.thaiPageMap(['๑. รู. ๒๘/๓๕ กจฺ. ๔๘/๒๔', '๒. รู. ๒๘/๓๔ รู. ๓๐/๔๐', '๓. รู. ๓๐/๓๘']);
  assert.deepStrictEqual(map.rupa, [[28, 34, 35], [30, 38, 40]]);
  assert.strictEqual(B.thaiPageSutta(map.rupa, 28), 34);
  assert.strictEqual(B.thaiPageSutta(map.rupa, 29), 35);
  assert.strictEqual(B.thaiPageSutta(map.rupa, 1), 1);
  assert.strictEqual(B.thaiPageSutta(map.kacc, 48), 24);
});

test('a book that skips page numbers: a page is found by its number, a missing one gives the next (or, going back, the one before)', () => {
  const B = require('../../book.js');
  const book = { pages: [{ n: 1 }, { n: 3 }, { n: 4 }, { n: 7 }] };
  assert.strictEqual(B.pageOf(book, 4).n, 4);
  assert.strictEqual(B.pageOf(book, 2), null);
  assert.strictEqual(B.nearPage(book, 2).n, 3);
  assert.strictEqual(B.nearPage(book, 6, true).n, 4);
  assert.strictEqual(B.nearPage(book, 9).n, 7);
});

test('a footnote mark in the text, after a word with or without a space, is written ⁽๑⁾; list numbers and counts are not marks', () => {
  const t = '  ๑. อักขระ ออกเสียงได้ ๑\n  ๒. สระ ๘ ตัวนี้ พยัญชนะ ๒ บรรดา\n  ๓. สระ ๓ ตัว คือ สั้น๓ เหมือน\n แบ่งเป็น ๒ ชนิด คือ ๑. สทิส ๒. อสทิส ไม่ได้ ๔.';
  assert.strictEqual(T.footMarks(t, ['๑. รู. หน้า ๔', '๒. นีติ. หน้า ๒๘', '๓. รู. ๕/๔ ๔. รู. ๕/๕']),
    '  ๑. อักขระ ออกเสียงได้⁽๑⁾\n  ๒. สระ ๘ ตัวนี้ พยัญชนะ⁽๒⁾ บรรดา\n  ๓. สระ ๓ ตัว คือ สั้น⁽๓⁾ เหมือน\n แบ่งเป็น ๒ ชนิด คือ ๑. สทิส ๒. อสทิส ไม่ได้⁽๔⁾.');
});

test('a Thai translation goes under its sutta, on the page where the sutta is explained', () => {
  const book = { sutta: { 24: 2 }, pages: [{ n: 1, t: '24, 35. สเร กฺวจิ.' }, { n: 2, t: 'ตติยกณฺฑ\n24, 35. สเร กฺวจิ.\nสรา โข สเร ปเร' }] };
  assert.strictEqual(T.addTranslation(book, { 24: { t: ['เพราะสระหลัง ...', 'เช่น ตว\t= ตุมฺห + ส\tแก่ท่าน'] }, 99: { t: ['x'] } }, 'src'), 1);
  assert.strictEqual(book.pages[1].t, 'ตติยกณฺฑ\n24, 35. สเร กฺวจิ.\n§เพราะสระหลัง ...\n§เช่น ตว\t= ตุมฺห + ส\tแก่ท่าน\nสรา โข สเร ปเร');
  assert.strictEqual(book.pages[0].t, '24, 35. สเร กฺวจิ.', 'only on the page of the sutta');
  assert.strictEqual(book.trSource, 'src');
});

test('one sutta to a page: the headings before a sutta on its page, a misprinted number put right by its Rūpasiddhi number, the translation after the Pali', () => {
  const list = '1, 1. อตฺโถ อกฺขรสญฺญาโต.\n2, 2. อกฺขราปาทโย.\n3, 5. ตตฺโถ.';
  const book = { pages: [{ n: 1, t: list }, { n: 2, t: 'สนฺธิกปฺป\n1, 1. อตฺโถ อกฺขรสญฺญาโต.\nวุตฺติ ๑\n12, 2. อกฺขราปาทโย.\nวุตฺติ ๒' }, { n: 3, t: '3, 5. ตตฺโถ.\nวุตฺติ ๓' }],
    toc: [{ t: 'สนฺธิกปฺป', n: 2, lv: 1 }] };
  assert.strictEqual(T.perSutta(book), 3);
  assert.deepStrictEqual(book.pages.map(p => p.n), [1, 2, 3]);
  assert.strictEqual(book.pages[0].t, 'สนฺธิกปฺป\n1, 1. อตฺโถ อกฺขรสญฺญาโต.\nวุตฺติ ๑');
  assert.strictEqual(book.pages[1].t, '2, 2. อกฺขราปาทโย.\nวุตฺติ ๒', '12 is a misprint of 2');
  assert.deepStrictEqual(book.toc[0], { t: 'สนฺธิกปฺป', n: 1, lv: 1 });
  assert.strictEqual(T.addTranslation(book, { 2: { t: ['แปล'] } }, 'src', true), 1);
  assert.strictEqual(book.pages[1].t, '2, 2. อกฺขราปาทโย.\nวุตฺติ ๒\n§แปล');
});

test('a นีติ. sutta a little off is put right by the Kaccāyana or Rūpasiddhi sutta beside it; one that carries on from the sutta before is kept', () => {
  const { niticheck } = require('../thaibook.js');
  const kacc = { pages: [{ n: 616, t: '616, 587. วิทนฺเต อู.' }, { n: 188, t: '188, 115. พฺรหฺมตฺตสขราชาทิโต อมานํ.' }] };
  const rupa = { pages: [{ n: 1, t: '115. พฺรหฺมตฺตสขราชาทิโต อมานํ.' }] };
  const sdsm = { pages: [[390, 'พฺรหฺมตฺตสขราชาทิโต สฺยา.'], [393, 'อมานํ.'], [1221, 'ภุชสฺส กฺวจิ โลโป ตฺวาตฺวาเนสุ.'], [1222, 'วิทนฺเต อู.']]
    .map(([n, t]) => ({ n, t: `${String(n).replace(/\d/g, d => '๐๑๒๓๔๕๖๗๘๙'[d])}. ${t}\nคำแปล` })) };
  const book = { pages: [{ n: 383, f: ['๑. รู. ๔๒๘/๕๘๗ กจฺ. ๒๘๕/๖๑๖ นีติ. ๑๐๙๔/๑๒๒๑'] }, { n: 124, f: ['๒. รู. ๗๕/๑๑๕ กจฺ. ๑๑๑/๑๘๘ นีติ. ๒๘๑/๓๙๓'] }] };
  assert.deepStrictEqual(niticheck(book, kacc, sdsm, rupa), { '383|1221': 1222 });
});

test('ปทรูปสิทธิ: one page a sutta, in the order of the numbers; a quoted sutta and a misprinted number', () => {
  const book = { toc: [{ t: 'คนฺถารมฺภ', n: 1, lv: 3 }, { t: 'อิตฺถิลิงฺค', n: 2, lv: 2 }], pages: [
    { n: 1, t: 'คนฺถารมฺภ\nวนฺทิย.\n1. อตฺโถ.\nก\n2. อกฺขรา.\nข\n9. สเร.\nค' },
    { n: 2, t: 'อิตฺถิลิงฺค\n20. อิตฺถิยํ.\nง\n21. อา.\nจ\n3. ตตฺถ.\nฉ\n4. ลหุ.\nช\n50. ทีฆํ.\nซ\n6. เสสา.' }] };
  assert.strictEqual(T.perSuttaDot(book), 8);
  assert.deepStrictEqual(book.pages.map(p => p.n), [1, 2, 3, 4, 5, 6, 20, 21]);
  assert.strictEqual(book.pages[0].t, 'คนฺถารมฺภ\nวนฺทิย.\n1. อตฺโถ.\nก');
  assert.strictEqual(book.pages[1].t, '2. อกฺขรา.\nข\n9. สเร.\nค', 'a sutta quoted is text of the sutta it is in');
  assert.strictEqual(book.pages[4].t, '5. ทีฆํ.\nซ', 'printed 50 for 5');
  assert.strictEqual(book.pages[6].t, 'อิตฺถิลิงฺค\n20. อิตฺถิยํ.\nง', '176-214 of CST come between 34 and 35');
  assert.deepStrictEqual(book.toc.filter(e => !e.su).map(e => [e.t, e.n]), [['คนฺถารมฺภ', 1], ['อิตฺถิลิงฺค', 20]]);
  assert.strictEqual(book.sutta['20'], 20);
});

test('ปทรูปสิทธิ read by eye: the main text and the notes of each sutta', () => {
  const fs = require('fs'), os = require('os'), path = require('path');
  const R = require('../rupa_read.js');
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rupa-')), 'v1.txt');
  fs.writeFileSync(f, ['=== 1/0047 น.1', '## คนฺถารมฺภ', '---', 'คำอธิบายคันถารัมภะ',
    '=== 1/0053 น.7', '# ๑. อตฺโถ อกฺขรสญฺญาโต.', '> อตฺโถ อ.เนื้อความ', '---', '~ ต่อจากหน้าก่อน', '๑. สูตรนี้',
    '=== 1/0057 น.11', '# ๒. อกฺขราปาทโย.', '> อาทโย อ.วัณณะ', '---', '~ ของสูตร ๑', '๒. สูตรนี้เป็นสัญญาสูตร', '> ๑. รายการ',
    '=== 1/0058 น.12', 'ปทจฺเฉโท อ.การตัดบท', '> สรา นิสฺสยา,'].join('\n'));
  const out = R.read([f]);
  assert.deepStrictEqual(Object.keys(out), ['1', '2']);
  assert.deepStrictEqual(out[1].t, ['#คนฺถารมฺภ', '>อตฺโถ อ.เนื้อความ', '', '#คำอธิบาย', 'คำอธิบายคันถารัมภะ ต่อจากหน้าก่อน', '๑. สูตรนี้ ของสูตร ๑']);
  assert.deepStrictEqual(out[2].t, ['>อาทโย อ.วัณณะ', 'ปทจฺเฉโท อ.การตัดบท', '·สรา นิสฺสยา,', '', '#คำอธิบาย', '๒. สูตรนี้เป็นสัญญาสูตร', '>๑. รายการ']);
  assert.strictEqual(out[2].p, '1/0057');
});
