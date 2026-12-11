// CST references in brackets, "(dī. ni. 1.447)", opened as links to that paragraph (book.js cstRef, cstRefs, paraPages)
const test = require('node:test'), assert = require('node:assert');
const B = require('../../book.js');

test('a reference names the volume and the paragraph', () => {
  assert.deepStrictEqual(B.cstRef('dī. ni. 1.447'), { id: 'tp-s0101m', para: 447 });
  assert.deepStrictEqual(B.cstRef('pārā. aṭṭha. 2.469'), { id: 'tp-vin01a', para: 469 });
  assert.deepStrictEqual(B.cstRef('mahāva. 110'), { id: 'tp-vin02m2', para: 110 });
  assert.deepStrictEqual(B.cstRef('saṃ. ni. 4.241'), { id: 'tp-s0304m', para: 241 });
});
test('Aṅguttara: the first number is the nipāta', () => {
  assert.deepStrictEqual(B.cstRef('a. ni. 4.51'), { id: 'tp-s0402m3', para: 51 });
  assert.deepStrictEqual(B.cstRef('a. ni. 10.2'), { id: 'tp-s0404m3', para: 2 });
});
test('a list or a range opens its first paragraph; ādayo is left over', () => {
  assert.deepStrictEqual(B.cstRef('dha. sa. 63, 65'), { id: 'tp-abh01m', para: 63 });
  assert.deepStrictEqual(B.cstRef('pari. aṭṭha. 495-496'), { id: 'tp-vin02a4', para: 495 });
  assert.deepStrictEqual(B.cstRef('ma. ni. aṭṭha. 1.105 ādayo'), { id: 'tp-s0201a', para: 105 });
});
test('a chapter name after the number, a ṭīkā or an unknown work gives no link', () => {
  assert.strictEqual(B.cstRef('khu. pā. 3.dvatiṃsākāra'), null);
  assert.strictEqual(B.cstRef('sārattha. ṭī. 1.vinayānisaṃsakathāvaṇṇanā'), null);
  assert.strictEqual(B.cstRef('pāṇini 3.2.5'), null);
});
test('a chapter of the Cūḷaniddesa before the number is in the same book', () => {
  assert.deepStrictEqual(B.cstRef('cūḷani. ajitamāṇavapucchāniddesa 6'), { id: 'tp-s0516m', para: 6 });
});
test('a line splits into its text and its references', () => {
  const xs = B.cstRefs('upasaṅkameyyāmāti (dī. ni. 1.447; sārattha. ṭī. 1.x). evaṃ');
  assert.deepStrictEqual(xs.map(x => x.t), ['upasaṅkameyyāmāti ', '(dī. ni. 1.447; sārattha. ṭī. 1.x)', '. evaṃ']);
  assert.deepStrictEqual(xs[1].refs.map(r => r.id || null), ['tp-s0101m', null, null]);
  assert.deepStrictEqual(B.cstRefs('(pāṇini 3.2.5) only'), [{ t: '(pāṇini 3.2.5) only' }]);
});
test('paragraph numbers that go back (numbered headings) are not paragraphs', () => {
  const m = B.paraPages({ pages: [{ n: 1, t: '    1. idāni\n    2. puna' }, { n: 2, t: '    1. pārājikakaṇḍaṃ\n    3. ito\n    269.' }] });
  assert.deepStrictEqual([...m], [[1, 1], [2, 1], [3, 2], [269, 2]]);
});
test('numbered verses of homage before "1. …vaggo" are not paragraphs; a later vaggo heading starts nothing again', () => {
  const m = B.paraPages({ pages: [{ n: 1, t: '    1.\n    2.\n    10.' }, { n: 2, t: '    1. yamakavaggo\n    1. cakkhupālattheravatthu\n    1.\n    2.' }, { n: 3, t: '    1. dutiyavaggo\n    3.' }] });
  assert.deepStrictEqual([...m], [[1, 2], [2, 2], [3, 3]]);
});
