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
test('entries the first reading missed are there (อัพ., วิ., "น. ขน", two spellings, no word class)', () => {
  for (const h of ['ยทา', 'กทา', 'โลม', 'โกฏฺฐาส', 'องฺคุลิ, องฺคุลี', 'อคฺคิชาลา', 'อนฺโตวีณายํ', 'อภพฺพ', 'จริสฺสาม']) assert.ok(has(th14, h), h);
  for (const h of ['ปริภาส', 'กตฺตพฺพรูป', 'เลณ, เลน', 'ชนฺนุ, ชนฺนุก', 'ตโยชนวตฺถุ', 'มียนฺตุ']) assert.ok(has(th58, h), h);
  assert.ok(!has(th58, 'อก') && !has(th58, 'สำรวม'), 'scraps of other entries are gone');
});
test('page headers and section letters are not in the text', () => {
  assert.doesNotMatch(has(th58, 'ชาร')[2], /ชาล ชิณฺณ/);
  assert.doesNotMatch(has(th58, 'กณฺฐ')[2], / ก$/);
  assert.match(has(th58, 'นิพฺพตฺตติ')[2], /สำเร็จรูปเป็น นิพฺพตฺตติ$/);       // a real last word is kept
});
test('an ending the PDF lost, or put in the next entry, comes back from the old file', () => {
  assert.match(has(th58, 'ปริภวิ')[2], /สำเร็จรูปเป็น ปริภวิ$/);
  assert.match(has(th14, 'จุนฺท')[2], /จุนฺโท อ\. จุนทะ$/);
  assert.doesNotMatch(has(th14, 'จาลา')[2], /ทวีป/);
});
test('a meaning from outside the book is kept next to the book text', () => {
  assert.match(has(th14, 'มาร')[2], /^น\., ปุ\. มาร .* · ไฟล์เดิม: ปุ\. สภาพผู้ฆ่า/);
});
test('Thai ำ and Pali ํ are told apart', () => {
  assert.match(has(th58, 'กาฬก')[2], /ความดำ/);
  assert.ok(has(th14, 'อกํสุ'));
  const all = [...th14, ...th58].map(r => r[2]).join(' ');
  assert.doesNotMatch(all, /กระทํ|สํเร็จ|ํา|ํ[่-๋]า/);
});
test('the Thai -> Pali index has the new Dhammapada rows', () => {
  const rev = require('../../data/th-reverse.json');
  assert.ok(rev.some(r => r[0] === 'insan14' && r[1] === 'ยทา' && r[2] === 'อัพ.' && /ในกาลใด/.test(r[3])));
  assert.strictEqual(rev.filter(r => r[0] === 'insan58').length, th58.length);
});
test('two entries with the same first spelling stay apart, and a headword wrapped over two lines is whole', () => {
  assert.match(has(th58, 'ฉาต')[2], /^ก\. หิวแล้ว/);
  assert.match(has(th58, 'ฉาต, ฉาตก')[2], /ความหิว/);
  assert.match(has(th58, 'มูล, มูลก')[2], /มัน, เผือก/);
  assert.ok(has(th14, 'อาโปเตโชวาโยรโชหรณจณฺฑาลกุมารกอุสภจฺฉินฺนวิสาณสมจิตฺตตํ'));
  assert.ok(!has(th14, 'ฉินฺนวิสาณสมจิตฺตตํ'));
  for (const h of ['ตถานิปนฺน', 'เตปิฏกภิกฺขุ', 'ปริพฺพยาหรณ']) assert.ok(has(th58, h), h);
});
