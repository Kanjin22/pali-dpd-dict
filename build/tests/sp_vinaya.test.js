// สมันตฯ pages linked to the Vinaya Pāḷi they explain (build/sp_vinaya.js -> data/book-links.json)
const test = require('node:test'), assert = require('node:assert');
const { pageWords, words, PARA } = require('../sp_vinaya.js');
const L = require('../../data/book-links.json');

test('a word broken at the line end is joined, footnote marks dropped', () => {
  assert.deepStrictEqual(pageWords('วีมํสน-\n  สมฺปฏิจฺฉเนสุ ๑- เอเสว'), ['vīmaṃsanasampaṭicchanesu', 'eseva']);
});
test('CST quotes inside a word do not split it', () => {
  assert.deepStrictEqual(words('viharathā’’ti'), ['viharathāti']);
});
test('a paragraph number alone above a verse counts', () => {
  assert.ok(PARA.test('    269.'));
  assert.ok(!PARA.test('    1.5 kg'));
});
test('สมนฺต. ๓ หน้า ๙๓ (theyyasaṃvāsaka) explains Mahāvagga paragraph 110', () => {
  const [ab, , mb, paras] = L.sp3[93];
  assert.strictEqual(ab, 'tp-vin02a2'); assert.strictEqual(mb, 'tp-vin02m2');
  assert.ok(paras.some(([k]) => k === 110));
});
test('สมนฺต. ๒ หน้า ๗๔ (kuṭikāra) explains Pārājika paragraph 364', () => {
  assert.ok(L.sp2[74][3].some(([k]) => k === 364));
});
test('every page of the three volumes is linked but two', () => {
  const n = ['sp1', 'sp2', 'sp3'].reduce((a, id) => a + Object.keys(L[id]).length, 0);
  assert.ok(n >= 1833, n);
});
