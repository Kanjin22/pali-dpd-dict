const test = require('node:test'), assert = require('node:assert');
const S = require('../../splits.js');

test('parse reads roman and Thai, with + in any spacing', () => {
  assert.deepStrictEqual(S.parse('a + sambudhaṃ'), ['a', 'sambudhaṃ']);
  assert.deepStrictEqual(S.parse('อ + สมฺพุธํ'), ['a', 'sambudhaṃ']);
  assert.deepStrictEqual(S.parse('a+sambudhaṃ'), ['a', 'sambudhaṃ']);
  assert.deepStrictEqual(S.parse('A + Sambudhaṃ'), ['a', 'sambudhaṃ']);
  assert.deepStrictEqual(S.parse('a ＋ sambudhaṃ'), ['a', 'sambudhaṃ']);
});
test('parse rejects junk', () => {
  for (const bad of ['', '   ', '+', 'a', 'a +', 'a + w', 'a + <img onerror=x>', 'a + b1', 'a+'.repeat(16) + 'b', 'a'.repeat(500), null, undefined, 42])
    assert.strictEqual(S.parse(bad), null, JSON.stringify(bad));
});
test('marks: - joins words (sandhi), + joins compound members; none written gives null', () => {
  assert.deepStrictEqual(S.parse('อุปตฺถมฺภน + อาทิ + มตฺตํ - เอว'), ['upatthambhana', 'ādi', 'mattaṃ', 'eva']);
  assert.deepStrictEqual(S.marks('อุปตฺถมฺภน + อาทิ + มตฺตํ - เอว'), ['+', '+', '-']);
  assert.deepStrictEqual(S.marks('kiṃ-nāma – etaṃ'), ['-', '-']);
  assert.strictEqual(S.marks('a + b'), null);
  assert.strictEqual(S.join(['a', 'b', 'c'], ['+', '-']), 'a + b - c');
  const { st, saved } = mk({ 'abc': 'a + b - c' });
  assert.deepStrictEqual(st.get('abc'), { parts: ['a', 'b', 'c'], seps: ['+', '-'], src: 'mine' });
  st.setMine('deva', ['d', 'e'], ['-']);
  assert.strictEqual(saved.at(-1).deva, 'd - e');
  st.setMine('devo', ['d', 'e'], ['-', '+']);          // marks that do not fit the pieces are dropped
  assert.strictEqual(st.get('devo').seps, null);
});
test('join and norm', () => {
  assert.strictEqual(S.join(['a', 'sambudhaṃ']), 'a + sambudhaṃ');
  assert.strictEqual(S.norm("Asambudhaṁ'"), 'asambudhaṃ');
});

const mk = (loaded, saveFn) => { const saved = []; const st = S.create({ load: () => loaded, save: o => { saved.push(o); if (saveFn) saveFn(o); } }); return { st, saved }; };

test('mine: set, get, save, clear', () => {
  const { st, saved } = mk({});
  st.setMine('asambudhaṃ', ['a', 'sambudhaṃ']);
  assert.deepStrictEqual(st.get('asambudhaṃ'), { parts: ['a', 'sambudhaṃ'], seps: null, src: 'mine' });
  assert.strictEqual(st.hasMine('asambudhaṃ'), true); assert.strictEqual(st.size(), 1);
  assert.deepStrictEqual(saved.at(-1), { 'asambudhaṃ': 'a + sambudhaṃ' });
  st.clearMine('asambudhaṃ');
  assert.strictEqual(st.get('asambudhaṃ'), null); assert.deepStrictEqual(saved.at(-1), {});
});
test('keys are normalised', () => {
  const { st } = mk({});
  st.setMine("Asambudhaṁ", ['a', 'sambudhaṃ']);
  assert.ok(st.get('asambudhaṃ'));
});
test('teacher entries, mine wins', () => {
  const { st } = mk({});
  st.setTeacher({ 'asambudhaṃ': 'a + sambudhaṃ' });
  assert.deepStrictEqual(st.get('asambudhaṃ'), { parts: ['a', 'sambudhaṃ'], seps: ['+'], src: 'teacher' });
  st.setMine('asambudhaṃ', ['asaṃ', 'budhaṃ']);
  assert.strictEqual(st.get('asambudhaṃ').src, 'mine');
  st.clearMine('asambudhaṃ'); assert.strictEqual(st.get('asambudhaṃ').src, 'teacher');
});
test('damaged saved data is ignored', () => {
  for (const loaded of ['junk', [1, 2], null, 7, { x: 5 }, { y: 'one' }, { z: 'a + <b>' }, JSON.parse('{"__proto__":"a + b"}')]) {
    const { st } = mk(loaded);
    assert.strictEqual(st.size(), 0, JSON.stringify(loaded));
    assert.strictEqual(st.get('__proto__'), null); assert.strictEqual(st.get('constructor'), null); assert.strictEqual(st.get('x'), null);
  }
  assert.strictEqual(S.create({ load: () => { throw new Error('blocked'); }, save() {} }).size(), 0);
});
test('good entries survive next to bad ones', () => {
  const { st } = mk({ 'asambudhaṃ': 'a + sambudhaṃ', bad: 5 });
  assert.strictEqual(st.size(), 1); assert.ok(st.get('asambudhaṃ'));
});
test('a failing save does not lose the choice for this visit', () => {
  const { st } = mk({}, () => { throw new Error('quota'); });
  st.setMine('asambudhaṃ', ['a', 'sambudhaṃ']);
  assert.ok(st.get('asambudhaṃ'));
});
test('bad teacher data is ignored without throwing', () => {
  const { st } = mk({});
  for (const t of [null, [], 'x', 5, { a: 1 }, { b: 'one' }, undefined]) { assert.doesNotThrow(() => st.setTeacher(t)); assert.strictEqual(st.get('a'), null); }
});
test('exportText lists mine, sorted', () => {
  const { st } = mk({});
  st.setMine('bbbā', ['bb', 'bā']); st.setMine('asambudhaṃ', ['a', 'sambudhaṃ']);
  assert.strictEqual(st.exportText(), 'asambudhaṃ → a + sambudhaṃ\nbbbā → bb + bā');
  assert.deepStrictEqual(st.mine(), { 'asambudhaṃ': 'a + sambudhaṃ', 'bbbā': 'bb + bā' });
});

test('note says how far to trust the listed splits', () => {
  const sp = src => ({ hits: [], split: { src }, fix: '' });
  assert.match(S.note(sp('auto'), 4), /๔ แบบ .*ไม่ได้ถูกทุกแบบ.*อาจไม่มีแบบที่ถูกเลย/);
  assert.match(S.note(sp('auto'), 1), /๑ แบบ .*อาจไม่ถูก/);
  for (const s of ['teacher', 'manual']) assert.match(S.note(sp(s), 4), /ตรวจแล้ว/);
  assert.match(S.note(sp('mine'), 4), /คุณเลือกแบบด้านบนไว้เอง/);
  assert.match(S.note({ hits: [{ how: 'inflect' }], split: null, fix: '' }, 4), /มีในพจนานุกรมแล้ว/);
  for (const r of [{ hits: [{ how: 'fold' }], split: null, fix: '' }, { hits: [{ how: 'exact' }], split: null, fix: 'x' }, { hits: [{ how: 'fold' }], split: { src: 'manual' }, fix: '' }]) assert.match(S.note(r, 4), /โปรแกรมเดาวิธีแยกไว้/);
});
test('a long compound may be split into up to 16 pieces', () => {
  const { parse } = require('../../splits.js'), p = 'manussa + hatthi + assa + sunakha + ahi + sīha + byaggha + dīpi + accha + taracchānaṃ';
  assert.equal(parse(p).length, 10);
  assert.equal(parse('a+'.repeat(15) + 'b').length, 16);
});
test('ไม่แยก: a reader keeps a word whole; saved as the word itself and read back; not for another word', () => {
  let saved = null;
  const s = S.create({ load: () => ({}), save: o => { saved = o; } });
  assert.strictEqual(s.setMine('vivaresuṃ', ['vivaresuṃ']), true);
  assert.deepStrictEqual(s.get('vivaresuṃ').parts, ['vivaresuṃ']);
  assert.deepStrictEqual(saved, { vivaresuṃ: 'vivaresuṃ' });
  const s2 = S.create({ load: () => saved, save() {} });
  assert.deepStrictEqual(s2.get('vivaresuṃ').parts, ['vivaresuṃ']);
  assert.strictEqual(s.setMine('vivaresuṃ', ['dhamma']), false);
  assert.match(S.note({ hits: [], whole: true }, 4), /ไม่แยก/);
  assert.match(S.note({ hits: [], split: null }, 0), /ไม่แยก/);
});
