// The Dhammapada dictionaries rebuilt from the PDF of the printed books (build/make_dhp.js).
const test = require('node:test'), assert = require('node:assert');
const { letters, marks, tidy } = require('../make_dhp.js');
const th14 = require('../../data/th-insan14.json'), th58 = require('../../data/th-insan58.json');
const has = (d, h) => d.find(r => r[1] === h);

test('the letters of the PDF become plain Thai', () => {
  assert.strictEqual(letters('ขนฺธฏฺิก'), 'ขนฺธฏฺฐิก');            // ฐ kept as a font code
  assert.strictEqual(letters('ว่�'), 'ว่า');                           // า lost by the reader
  assert.strictEqual(letters('ลำาดับ'), 'ลำดับ');
  assert.strictEqual(marks('นำ้า'), 'น้ำ');
  assert.strictEqual(tidy('น.,นปุ. ทุ.เอก.'), 'น., นปุ. ทุ. เอก.');
});
test('every meaning of a word is there, in number order', () => {
  const us = th14.filter(r => /^อุสภ( |$)/.test(r[1])).map(r => r[1]);
  assert.deepStrictEqual(us, ['อุสภ ๑', 'อุสภ ๒', 'อุสภ ๓']);
  for (const h of ['ขนฺธ ๑', 'ขนฺธ ๒', 'ขนฺธ ๓', 'อานนฺท ๑', 'ภิกฺขุ ๑']) assert.ok(has(th58, h), h);
});
test('a meaning that the old file cut short is whole', () => {
  assert.match(has(th58, 'เอกรตฺติ')[2], /เอกา รตฺติ = เอกรตฺติ/);
});
test('no headword twice, no empty entry', () => {
  for (const d of [th14, th58]) {
    assert.strictEqual(new Set(d.map(r => r[1])).size, d.length);
    assert.ok(d.every(r => r[0] && r[2]));
  }
});
