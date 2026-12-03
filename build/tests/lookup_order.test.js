const test = require('node:test'), assert = require('node:assert');
const { dpd } = require('../build_books.js').loadDeps();
const P = require('../../pali.js');
const first = w => P.cleanLemma(dpd.get(dpd.lookup(w).hits[0].i, 'lemma_1'));

test('a real case ending comes before the vocative and the compound form', () => {
  assert.equal(first('พลิเสน'), 'balisa');
});
test('between equal endings, a word that the Thai dictionaries have comes first', () => {
  for (const [w, l] of [['āgato', 'āgata'], ['taṇhāya', 'taṇhā'], ['gāthaṃ', 'gāthā']]) assert.equal(first(w), l, w);
});
test('a dictionary word comes before an entry that is itself one inflected form', () => {
  for (const [w, l] of [['karomi', 'karoti'], ['karonto', 'karonta'], ['jānanti', 'jānāti'], ['bhagavantaṃ', 'bhagavant'], ['sīlavā', 'sīlavant'], ['mahantaṃ', 'mahanta'], ['parisāya', 'parisā']]) assert.equal(first(w), l, w);
});
test('an exact headword still comes first', () => {
  for (const [w, l] of [['tena', 'tena'], ['bhikkhave', 'bhikkhave'], ['bhante', 'bhante'], ['dhamma', 'dhamma']]) assert.equal(first(w), l, w);
});
test('no reading is dropped', () => {
  const ls = dpd.lookup('balisena').hits.map(h => P.cleanLemma(dpd.get(h.i, 'lemma_1')));
  assert.deepEqual(ls, ['balisa', 'balisenā']);
});
test('indeclinables and verb forms that DPD lists as they stand are used as they stand', () => {
  for (const w of ['atha', 'pi', 'eva', 'ca', 'vā', 'karoti', 'bhāsissati', 'kathesi', 'ahosi', 'gantvā', 'kātuṃ']) assert.equal(first(w), w);
});
test('a letter name does not beat a word', () => {
  for (const [w, l] of [['dehi', 'deti'], ['dānaṃ', 'dāna']]) assert.equal(first(w), l, w);
});
