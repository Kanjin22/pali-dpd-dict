const test = require('node:test'), assert = require('node:assert');
const { dpd } = require('../build_books.js').loadDeps();
const P = require('../../pali.js');
const keys = w => { const f = P.isThai(w) ? P.thaiToRoman(w) : w; return dpd.thaiKeys(dpd.lookup(f).hits[0], f); };
test('Thai look-up keys: the headword and the form first, then what the entry is a form of', () => {
  assert.deepEqual(keys('พลิเสน').slice(0, 2), ['balisa', 'balisena']);
  assert.ok(keys('อิมํ').includes('ima')); assert.ok(keys('ตสฺมึ').includes('ta')); assert.ok(keys('รญฺโญ').includes('rājā') || keys('รญฺโญ').includes('rāja'));
  assert.ok(keys('กโรตีติ').includes('karoti'));
});
test('the source of a participle is not taken as its meaning', () => {
  const h = dpd.lookup('gata').hits.find(x => dpd.get(x.i, 'pos') === 'pp'); assert.ok(h);
  assert.ok(!dpd.thaiKeys(h, 'gata').includes('gacchati'));
});
