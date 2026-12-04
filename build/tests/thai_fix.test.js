// Broken headwords of the Dhammapada dictionary ภาค ๕-๘: a stray space inside the word, or a numbered entry stuck to the one before it.
const test = require('node:test'), assert = require('node:assert');
const { fixHead, fixRows } = require('../thai_fix.js');
const th58 = require('../../data/th-insan58.json');
const find = h => th58.find(r => r[1] === h);

test('a stray space inside a headword is removed', () => {
  assert.strictEqual(fixHead('มห ากวี'), 'มหากวี');
  assert.strictEqual(fixHead('วสฺส าว าสิก ๒'), 'วสฺสาวาสิก ๒');
  assert.strictEqual(fixHead('ลา ภตณฺหา'), 'ลาภตณฺหา');
  assert.strictEqual(fixHead('อถ โข'), 'อถ โข');            // two real words stay apart
});
test('a numbered entry stuck to the entry before it becomes its own entry', () => {
  const out = fixRows('insan58', [['rasa', 'รส', 'น., ปุ. รส แจกเหมือน ปุริส ป. เอก. รโส อ. รส รสตณฺหา ๑ น., อิต. รสตัณหา รสตณฺหา ๒ น., อิต. ความทะยานอยากในรส']]).rows;
  assert.deepStrictEqual(out.map(r => r[1]), ['รส', 'รสตณฺหา ๑', 'รสตณฺหา ๒']);
  assert.strictEqual(out[0][2], 'น., ปุ. รส แจกเหมือน ปุริส ป. เอก. รโส อ. รส');
  assert.strictEqual(out[2][0], 'rasataṇhā');
});
test('the built file has them', () => {
  for (const h of ['รสตณฺหา ๒', 'มหานที ๑', 'กลิ ๒', 'วสฺสาวาสิก ๒', 'ลาภตณฺหา', 'มหากวี']) assert.ok(find(h), h);
  assert.ok(!th58.some(r => / [๑-๙] (น|ว|ก|นิ|อ|ส)\./.test(r[2])), 'no numbered entry left inside another');
});
test('font codes in the source become real Thai letters, so the word can be found', () => {
  const { unfont } = require('../thai_fix.js');
  assert.strictEqual(unfont('มหาเสฏฺฐ'), 'มหาเสฏฺฐี');
  assert.strictEqual(unfont('ปติฏา'), 'ปติฏฺฐา');
  const th14 = require('../../data/th-insan14.json');
  assert.ok(th14.some(r => r[1] === 'มหาเสฏฺฐี' && r[0] === 'mahāseṭṭhī'));
  for (const id of ['insan14', 'insan58', 'bhumibalo', 'jina', 'general', 'reverse'])
    assert.ok(!/[-]/.test(JSON.stringify(require(`../../data/th-${id}.json`))), id);
});
test('doubled and tripled พินทุ from the source fonts become one', () => {
  const { pinthu } = require('../thai_fix.js');
  assert.equal(pinthu('ทิฏฺฺฐิ'), 'ทิฏฺฐิ');
  assert.equal(pinthu('วิ. สพฺพ ฺฺฺญฺฺฺญุตา. สพฺพ ฺฺฺญฺฺฺญู + ตา'), 'วิ. สพฺพญฺญุตา. สพฺพญฺญู + ตา');
  assert.equal(pinthu('สพฺพฺฺฺญฺฺฺญุตญาณ'), 'สพฺพญฺญุตญาณ');
  assert.equal(pinthu('สพฺพญฺฺฺชห'), 'สพฺพญฺชห');
  assert.equal(pinthu('สุนฺทรา ปฺฺฺญฺฺฺญาย'), 'สุนฺทรา ปญฺญาย');
  assert.equal(pinthu('สพฺพ + ชห ซ้อน ฺฺฺญฺฺฺ.'), 'สพฺพ + ชห ซ้อน ญฺ.');
});
test('no doubled พินทุ left in the Thai dictionaries', () => {
  const fs = require('fs'), path = require('path');
  for (const id of ['general', 'bhumibalo', 'jina', 'insan14', 'insan58', 'reverse'])
    assert.ok(!fs.readFileSync(path.join(__dirname, `../../data/th-${id}.json`), 'utf8').includes('ฺฺ'), id);
});
test('พจนานุกรมทั่วไป: spellings written side by side ("ทยาลุ พยาลุก") are each a key', () => {
  const g = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../../data/th-general.json'), 'utf8'));
  assert.deepEqual(g.find(r => r[1] === 'อกฺโกธ อโกธ')[0].split('|'), ['akkodha akodha', 'akkodha', 'akodha']);
});
test('พจนานุกรมทั่วไป: พยาลุก is ทยาลุก (ทยาลุ + ก สกัด, as the entry says)', () => {
  const g = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../../data/th-general.json'), 'utf8'));
  const r = g.find(r => r[1].startsWith('ทยาลุ '));
  assert.equal(r[1], 'ทยาลุ ทยาลุก');
  assert.deepEqual(r[0].split('|'), ['dayālu dayāluka', 'dayālu', 'dayāluka']);
});
