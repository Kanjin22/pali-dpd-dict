// Two levels of splitting: words joined by sandhi ('-'), then the members of a compound inside a word ('+').
const test = require('node:test'), assert = require('node:assert');
const { dpd, decon, splits, spells } = require('../build_books.js').loadDeps();
const B = require('../../book.js'), P = require('../../pali.js');

const show = th => {      // the split the app shows for a word, with its marks: 'a + b - c'
  const info = B.analyse(dpd, decon, P.thaiToRoman(th), splits, spells), s = info.split;
  return s ? s.parts.map((p, k) => (k ? ` ${B.seps(decon, s)[k - 1]} ` : '') + P.romanToThai(p)).join('') : null;
};

test('a compound with a particle joined to it: + inside the word, - before the particle', () => {
  assert.strictEqual(show('อุปตฺถมฺภนสนฺธารณาทิมตฺตเมว'), 'อุปตฺถมฺภน + สนฺธารณ + อาทิ + มตฺตํ - เอว');
  assert.strictEqual(show('พีชคาเมเนว'), 'พีช + คาเมน - เอว');
});
test('a whole word is not cut at its ending (อาหราปิตํ, ปริเยสเนน)', () => {
  assert.strictEqual(show('อาหราปิตญฺจ'), 'อาหราปิตํ - จ');
});
test('yeva is shown as eva, and -āti as -ā + iti', () => {
  assert.strictEqual(show('ญาติปฺเปตาติ'), 'ญาติ + เปตา - อิติ');
  assert.strictEqual(show('มนสฺมึเยว'), 'มนสฺมิํ - เอว');
});
test('the negative a- of a compound is written na', () => {
  assert.strictEqual(show('อทฺวารรูปํ'), 'น + ทฺวาร + รูปํ');
});
test('marks guessed for a split that has none', () => {
  assert.deepStrictEqual(decon.marks(['vutta', 'nayaṃ', 'eva', 'iti']), ['+', '-', '-']);
  assert.deepStrictEqual(decon.marks(['kiṃ', 'nāma', 'etaṃ', 'iti']), ['-', '-', '-']);
  assert.deepStrictEqual(decon.marks(['yathā', 'lābha']), ['+']);
});
test('the teacher list wins, with its own marks', () => {
  assert.strictEqual(show('อาคมนเวลาติ'), 'อาคมน + เวลา - อิติ');
  assert.strictEqual(show('อสมฺพุธํ'), 'น + สมฺพุธํ');
});
