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

test('footnote references open the sutta: รู. and กจฺ. by the sutta number, โมค. by kaṇḍa and sutta; นีติ. not linked', () => {
  const B = require('../../book.js');
  const refs = l => B.noteRefs(l).filter(x => x.ref).map(x => x.ref.sutta ? `${x.ref.book}:${x.ref.sutta}` : `${x.ref.ed}@${x.ref.page}`);
  assert.deepStrictEqual(refs('๑. รู. ๔๓๓/๕๙๓ กจฺ. ๒๕๘/๕๓๕ นีติ. ๑๐๓๑/๑๑๑๙ กจฺ.สุต. ๒๕๘/๕๓๕'), ['rupa:593', 'kacc:535', 'kacc:535']);
  assert.deepStrictEqual(refs('๖. รู. ๑๖๐/๒๘๒ กจ. ๑๒๑/๒๒๑ โมค. ๒/๑๑๘ หน้า ๓๑'), ['rupa:282', 'kacc:221', 'mogg:2.118']);
  const line = '๒. รู. ๒๘/๓๕ นีติ. ๗๔/๖๓';
  assert.strictEqual(B.noteRefs(line).map(x => x.t).join(''), line, 'the text is kept whole');
});

test('a printed page alone ("รู. ๑", "กจฺ ๑" without its dot, "รู. หน้า ๒๘-๒๙") is a page of that edition; "๒." starts the next footnote', () => {
  const B = require('../../book.js');
  const refs = l => B.noteRefs(l).filter(x => x.ref).map(x => x.ref.sutta ? `${x.ref.book}:${x.ref.sutta}` : `${x.ref.ed}@${x.ref.page}`);
  assert.deepStrictEqual(refs('๑. รู. ๑ กจฺ ๑'), ['rupa@1', 'kacc@1']);
  assert.deepStrictEqual(refs('๔. รู. หน้า ๒๘-๒๙ กจฺ.สุต. หน้า ๑'), ['rupa@28', 'kaccsut@1']);
  assert.deepStrictEqual(refs('๑. รู. ๒๔ ๒. นีติ. หน้า ๖๐๒'), ['rupa@24']);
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
