// สมันตฯ pages linked to the Vinaya Pāḷi they explain (build/cst_links.js -> data/book-links.json)
const test = require('node:test'), assert = require('node:assert');
const { pageWords, words, PARA } = require('../cst_links.js');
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
test('ธมฺมปท. ๑: the homage verses link to no verse, หน้า ๓ (Cakkhupāla) to verse 1, หน้า ๖๐ (pare ca na vijānanti) to verse 6', () => {
  assert.deepStrictEqual(L.dhp1[1][3], []);
  assert.deepStrictEqual(L.dhp1[3][3].map(([k]) => k), [1]);
  const [ab, , mb, paras] = L.dhp1[60];
  assert.strictEqual(ab, 'tp-s0502a'); assert.strictEqual(mb, 'tp-s0502m');
  assert.deepStrictEqual(paras.map(([k]) => k), [6]);
});
test('วิสุทฺธิ. and อภิธมฺมตฺถ. link to the CST text only', () => {
  assert.strictEqual(L.vism1[100][0], 'tp-e0101n'); assert.strictEqual(L.vism1[100][2], null);
  assert.strictEqual(L.abhi[50][0], 'tp-abh07t');
});
test('the ṭīkā: วิสุทฺธิ. ๑ หน้า ๗๗ (ปํสุกูลิกงฺคกถา, CST หน้า ๕๙) -> มหาฏีกา ๑ ข้อ ๒๔ หน้า ๙๑', () => {
  const x = L.vism1[77];
  assert.strictEqual(x[1], 59);
  assert.ok(x[4].some(([k, id, pg]) => k === 24 && id === 'tp-e0103n' && pg === 91));
});
test('the ṭīkā: สมนฺต. ๓ หน้า ๙๓ -> สารตฺถทีปนี ๓ ข้อ ๑๑๐ in its มหาวคฺค part (theyyasaṃvāsaka)', () => {
  assert.deepStrictEqual(L.sp3[93][4], [[110, 'tp-vin02t', 256]]);
});
test('the ṭīkā on the Pārājika comes from สารตฺถทีปนี ๑-๒, never from ๓ (สมนฺต. ๒ หน้า ๗๔)', () => {
  assert.ok(L.sp2[74][4].every(([, id]) => id === 'tp-vin01t1' || id === 'tp-vin01t2'));
});
test('ปรมตฺถมญฺชุสา ๑-๒ (the textbook มหาฏีกา) are linked to the CST วิสุทฺธิมคฺค-มหาฏีกา, every page', () => {
  assert.strictEqual(Object.keys(L.vmt1).length, 415); assert.strictEqual(Object.keys(L.vmt2).length, 350);
  assert.strictEqual(L.vmt1[1][0], 'tp-e0103n'); assert.strictEqual(L.vmt2[350][0], 'tp-e0104n');
});
