const test = require('node:test'), assert = require('node:assert');
const { dpd } = require('../build_books.js').loadDeps();
const P = require('../../pali.js');
const cells = w => { const h = dpd.lookup(w).hits[0]; return dpd.verbCells(h.i, h.form || P.thaiToRoman(w)).map(c => [c.tense, c.person, c.num, c.refl].join(' ')); };
test('verb cells: tense, person, number and voice of a finite form', () => {
  assert.deepEqual(cells('คจฺฉนฺตุ'), ['imp 3rd pl false']);
  assert.deepEqual(cells('วฏฺเฏยฺย'), ['opt 3rd sg false']);
  assert.deepEqual(cells('คจฺฉติ'), ['pr 3rd sg false']);
});
test('verb cells: every possible cell is listed', () => {
  assert.deepEqual(cells('ฆฏเย'), ['pr 1st sg true', 'imp 1st sg true', 'opt 3rd sg false', 'opt 2nd sg false', 'opt 1st sg false']);
});
test('verb cells: none for nouns and for forms the table does not have', () => {
  const i = dpd.lookup('คจฺฉติ').hits[0].i;
  assert.deepEqual(cells('ธมฺมํ'), []); assert.deepEqual(dpd.verbCells(i, 'xyz'), []); assert.deepEqual(new P.DPD.prototype.constructor(require('../../data/dpd-core.json')).verbCells(i, 'gacchati'), []);
});
