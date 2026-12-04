const test = require('node:test'), assert = require('node:assert');
const { dpd } = require('../build_books.js').loadDeps();
const P = require('../../pali.js');
const heads = w => { const hs = dpd.lookup(w).hits, f = hs[0].how === 'sandhi' ? hs[0].form : P.thaiToRoman(w); return dpd.headKeys(hs.filter(h => h.how !== 'sandhi' || h.form === f), f); };
test('Thai section: every reading gives its headword, once, the likeliest first, without the form itself', () => {
  assert.equal(heads('คณฺหโต')[0], 'gaṇhanta'); assert.ok(heads('คณฺหโต').includes('gaṇha'));
  assert.equal(heads('อาหราติ')[0], 'āharati'); assert.ok(!heads('อาหราติ').includes('āhara'));
  assert.equal(heads('ธมฺมํ')[0], 'dhamma'); assert.ok(heads('อิมํ').includes('ima'));
  for (const w of ['คณฺหโต', 'ธมฺมํ', 'สพฺเพปิ']) assert.equal(new Set(heads(w)).size, heads(w).length, w);
});
