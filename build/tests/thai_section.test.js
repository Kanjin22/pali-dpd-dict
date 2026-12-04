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
test('choices: headwords, not their inflected forms; indeclinables stay', () => {
  const c = w => { const r = dpd.choices(dpd.lookup(w).hits), l = h => P.cleanLemma(dpd.get(h.i, 'lemma_1')); return [r.choices.map(l), r.forms.map(x => l(x.h))]; };
  assert.deepEqual(c('สพฺเพปิ'), [['sabba'], ['sabbe']]);
  assert.deepEqual(c('อิมํ'), [['ima'], ['imaṃ']]);
  assert.deepEqual(c('อิสฺสํ'), [['issa', 'issā', 'issi'], []]);
  assert.deepEqual(c('เกวลญฺจ'), [['kevalaṃ', 'kevala'], []]);
  assert.deepEqual(c('คณฺหโต'), [['gaṇhanta', 'gaṇha'], []]);
  assert.equal(c('ตสฺมา')[0][0], 'tasmā');
  assert.equal(c('สตฺถา')[0][0], 'satthar');
});
test('Thai section: a form of words.txt also looks under the other spellings the list gives for its headword', () => {
  for (const w of ['สารีปุตฺโต', 'สารีปุตฺตํ', 'สารีปุตฺตสฺส', 'สารีปุตฺตา']) assert.ok(heads(w).includes('sārīputta'), w);
  assert.ok(heads('ภาสิสฺสํ').includes('bhāsati'));
  assert.ok(!heads('สาริปุตฺโต').includes('sārīputta'));
});
