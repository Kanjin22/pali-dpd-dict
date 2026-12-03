const test = require('node:test'), assert = require('node:assert');
const { dpd } = require('../build_books.js').loadDeps();
const P = require('../../pali.js');
const look = w => dpd.lookup(w), forms = w => look(w).joins.map(j => j.form), lem = h => P.cleanLemma(dpd.get(h.i, 'lemma_1'));

test('a word whose number or case depends on the sentence gives both ways, short vowel first', () => {
  for (const [w, f] of [['ตาตาติ', ['tāta', 'tātā']], ['อมฺมาติ', ['amma', 'ammā']], ['ธมฺมาติ', ['dhamma', 'dhammā']], ['ภิกฺขูติ', ['bhikkhu', 'bhikkhū']], ['ตสฺสาปิ', ['tassa', 'tassā']]])
    assert.deepEqual(forms(w), f, w);
});
test('both ways of ตาตาติ are the headword tāta', () => {
  assert.equal(lem(look('ตาตาติ').hits[0]), 'tāta');
  assert.deepEqual(look('ตาตาติ').joins.map(j => lem(j.hit)), ['tāta', 'tāta']);
});
test('a word with one clear way gives no choice', () => {
  for (const w of ['กโรตีติ', 'วฏฺฏตีติ', 'นตฺถีติ', 'เทหีติ', 'นามาติ', 'ธมฺโมติ', 'ยถาติ', 'คจฺฉาติ', 'ราชาปิ', 'กโรติ', 'พลิเสน', 'สนฺนิสินฺนาติ', 'ชาตาติ', 'วุตฺตาติ', 'เทสนาติ', 'ภควาติ', 'สามีติ']) assert.deepEqual(forms(w), [], w);
});
test('a pronoun is not turned into a noun', () => {
  assert.equal(dpd.get(look('อสฺสาติ').joins[0].hit.i, 'pos'), 'pron');
  assert.notEqual(dpd.get(look('ตสฺสาปิ').hits[0].i, 'pos'), 'masc');
});
