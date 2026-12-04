const test = require('node:test'), assert = require('node:assert');
const { dpd } = require('../build_books.js').loadDeps();
const P = require('../../pali.js');
const top = w => P.cleanLemma(dpd.get(dpd.lookup(w).hits[0].i, 'lemma_1'));

test('the label of a Thai entry gives its word class', () => {
  for (const [t, c] of [['ก. (ตฺวํ อ. ท่าน) จงเรียนเอา', 'V'], ['ก. อัน…ถวายดีแล้ว สุ บทหน้า + ทา ธาตุ + ต ปัจจัย แปลง', 'K'], ['กิต. ไปสูง', 'K'], ['น. ธรรม', 'N'], ['ว. ทั้งปวง', 'A'], ['นิ. แม้', 'I'], ['ป. คน', 'N'], ['ค. ขาว', 'A'], ['(นปุํ.) ผล', 'N'], ['(ก.วิ.) [เวท. เอว]', 'I'], ['(อัพ.) เพราะ', 'I'], ['บ้างหรือ', '']])
    assert.equal(P.thaiClass(t), c, t);
});
test('only a clear clash of class does not fit', () => {
  assert.ok(!P.thaiFits('masc', 'V')); assert.ok(!P.thaiFits('pr', 'N'));
  for (const [p, c] of [['pp', 'V'], ['ptp', 'V'], ['prp', 'V'], ['inf', 'N'], ['masc', 'N'], ['adj', 'N'], ['nt', ''], ['ind', 'I'], ['adj', 'K']]) assert.ok(P.thaiFits(p, c), p + c);
});
test('a noun that Thai books have only as a verb gives way to the verb or participle', () => {
  for (const [w, l] of [['คณฺหโต', 'gaṇhanta'], ['คณฺหาหิ', 'gaṇhati'], ['คณฺหาหีติ', 'gaṇhati'], ['กเถหิ', 'katheti'], ['วทโต', 'vadanta'], ['ชานโต', 'jānanta'], ['รกฺขโต', 'rakkhanta']]) assert.equal(top(w), l, w);
});
test('real nouns stay', () => {
  for (const [w, l] of [['พีชโต', 'bīja'], ['ผลโต', 'phala'], ['ธมฺมโต', 'dhamma'], ['กปฺเปตา', 'kappetar'], ['ธมฺเม', 'dhamma']]) assert.equal(top(w), l, w);
});
test('a finite verb form is looked up before its headword, a noun form is not', () => {
  const vf = w => { const h = dpd.lookup(w).hits[0], l = P.cleanLemma(dpd.get(h.i, 'lemma_1')); return P.verbForm(dpd.get(h.i, 'pos'), h, l); };
  for (const [w, f] of [['อาหราติ', 'āhara'], ['อาหร', 'āhara'], ['เทหีติ', 'dehi'], ['กริสฺสามีติ', 'karissāmi'], ['กโรติ', ''], ['กโรตีติ', ''], ['เทวาติ', ''], ['ธมฺมํ', ''], ['วุตฺตํ', '']]) assert.equal(vf(w), f, w);
});
