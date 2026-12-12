// the pages of สมนฺต. the yojanā explains (build/yojana.js -> data/yoj-map.json)
const test = require('node:test'), assert = require('node:assert');
const { footer, decode } = require('../yojana.js');
const M = require('../../data/yoj-map.json');

test('the font: 0x80 is ฐ and 0x90 is ญ', () => {
  assert.strictEqual(decode(Buffer.from([0x81 - 1, 0x90])), 'ฐญ');
});
test('a footer with Pāḷi and สมนฺต. pages', () => {
  assert.deepStrictEqual(footer('ฯ\n[ปา.๑ ฯ ส.๑๐๙...๑๑๑]\n'), [109, 111]);
  assert.deepStrictEqual(footer('x [ส.๑.๒]'), [1, 2]);
  assert.deepStrictEqual(footer('x [ส.๕๐๘๕๐๙]'), [508, 509]);
  assert.strictEqual(footer('no footer'), null);
});
test('สมนฺต. ๑ หน้า ๑ is explained by volume 1 of the yojanā from its first page', () => {
  assert.ok(M.sp1[1].some(([v, p]) => v === 1 && p <= 3));
});
test('the yojanā volume 2 ends at สมนฺต. ๓ หน้า ๖๓๖', () => {
  assert.ok(M.sp3[636].some(([v]) => v === 2));
});
test('almost every page of the three volumes is explained by some page', () => {
  for (const [id, total] of [['sp1', 630], ['sp2', 569], ['sp3', 636]]) assert.ok(Object.keys(M[id]).length > total * 0.95, id);
});
test('วิสุทฺธิ. ๑ and ๒ are explained by ปรมตฺถมญฺชุสา ๑ and ๒, อภิธมฺมตฺถ. by the yojanā ๑-๓, the pages in order', () => {
  assert.ok(M.vism1[1].some(([id]) => id === 'vmt1'));
  assert.ok(M.vism2[288].some(([id]) => id === 'vmt2'));
  assert.ok(M.abhi[279].some(([id]) => id === 'ayoj3'));
  for (const [b, total, min] of [['vism1', 291, 0.95], ['vism2', 288, 0.9], ['abhi', 279, 0.75]]) assert.ok(Object.keys(M[b]).length > total * min, b);
  const first = id => Math.min(...Object.keys(M.abhi).filter(n => M.abhi[n].some(([i]) => i === id)).map(Number));
  assert.ok(first('ayoj1') < first('ayoj2') && first('ayoj2') < first('ayoj3'));
});
