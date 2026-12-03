const test = require('node:test'), assert = require('node:assert');
const S = require('../../spells.js');

const TYPO = 'mahākaruṇikassa', RIGHT = 'mahākāruṇikassa';

test('parse reads Thai and Roman single words', () => {
  assert.strictEqual(S.parse('มหาการุณิกสฺส'), RIGHT);
  assert.strictEqual(S.parse('Mahākāruṇikassa'), RIGHT);
  assert.strictEqual(S.parse('  mahākāruṇikassa  '), RIGHT);
  assert.strictEqual(S.parse("Mahākāruṇikassa'"), RIGHT);
  assert.strictEqual(S.parse('mahākāruṇikassaṁ'), 'mahākāruṇikassaṃ');
});
test('parse rejects junk', () => {
  for (const bad of ['', '   ', 'a b', 'a+b', 'w', 'a1', '<img onerror=x>', 'a'.repeat(241), null, undefined, 42, {}])
    assert.strictEqual(S.parse(bad), null, JSON.stringify(bad));
  assert.strictEqual(S.parse('a'.repeat(240)), 'a'.repeat(240));
});

const mk = (loaded, saveFn) => { const saved = []; const st = S.create({ load: () => loaded, save: o => { saved.push(o); if (saveFn) saveFn(o); } }); return { st, saved }; };

test('mine: set, get, save, clear', () => {
  const { st, saved } = mk({});
  assert.strictEqual(st.setMine(TYPO, RIGHT), true);
  assert.deepStrictEqual(st.get(TYPO), { to: RIGHT, src: 'mine' });
  assert.strictEqual(st.hasMine(TYPO), true); assert.strictEqual(st.size(), 1);
  assert.deepStrictEqual(saved.at(-1), { [TYPO]: RIGHT });
  st.clearMine(TYPO);
  assert.strictEqual(st.get(TYPO), null); assert.strictEqual(st.size(), 0); assert.deepStrictEqual(saved.at(-1), {});
});
test('keys and targets are normalised', () => {
  const { st } = mk({});
  assert.strictEqual(st.setMine('Mahākaruṇikassaṁ', 'Mahākāruṇikassaṁ'), true);
  assert.deepStrictEqual(st.get('mahākaruṇikassaṃ'), { to: 'mahākāruṇikassaṃ', src: 'mine' });
});
test('setMine refuses the same word and bad input and stores nothing', () => {
  const { st, saved } = mk({});
  for (const [f, t] of [[TYPO, TYPO], [TYPO, 'Mahākaruṇikassa'], [TYPO, 'xyzw'], [TYPO, 'a b'], [TYPO, ''], ['', RIGHT], ['w', RIGHT], [TYPO, null]])
    assert.strictEqual(st.setMine(f, t), false, JSON.stringify([f, t]));
  assert.strictEqual(st.size(), 0); assert.strictEqual(saved.length, 0);
});
test('teacher entries, mine wins, clearing mine shows the teacher one again', () => {
  const { st } = mk({});
  st.setTeacher({ [TYPO]: RIGHT });
  assert.deepStrictEqual(st.get(TYPO), { to: RIGHT, src: 'teacher' });
  assert.strictEqual(st.hasMine(TYPO), false); assert.strictEqual(st.size(), 0);
  st.setMine(TYPO, 'mahākāruṇika');
  assert.deepStrictEqual(st.get(TYPO), { to: 'mahākāruṇika', src: 'mine' });
  st.clearMine(TYPO);
  assert.deepStrictEqual(st.get(TYPO), { to: RIGHT, src: 'teacher' });
});
test('stored corrections are read back and the broken ones dropped', () => {
  const { st } = mk({ [TYPO]: RIGHT, bad: 5, 'two words': 'a', w: 'a', same: 'same' });
  assert.strictEqual(st.size(), 1); assert.deepStrictEqual(st.get(TYPO), { to: RIGHT, src: 'mine' });
});
test('broken storage and teacher shapes are ignored', () => {
  for (const loaded of [[], 'text', 7, null, undefined]) { const { st } = mk(loaded); assert.strictEqual(st.size(), 0); assert.strictEqual(st.get(TYPO), null); }
  const thrown = S.create({ load: () => { throw new Error('blocked'); }, save() {} });
  assert.strictEqual(thrown.size(), 0);
  const { st } = mk({});
  for (const t of [[], null, 'x', 5, { a: 5 }, { w: 'a' }, { aa: 'aa' }, { aa: 'a b' }, { aa: ['bb'] }]) { st.setTeacher(t); assert.strictEqual(st.get('aa'), null, JSON.stringify(t)); assert.strictEqual(st.get('w'), null); }
});
test('a blocked or full storage does not stop a correction from holding for this visit', () => {
  const st = S.create({ load: () => ({}), save() { throw new Error('quota'); } });
  assert.strictEqual(st.setMine(TYPO, RIGHT), true);
  assert.deepStrictEqual(st.get(TYPO), { to: RIGHT, src: 'mine' });
});
test('exportText is JSON ready for the teacher file, sorted by key', () => {
  const { st } = mk({});
  st.setMine('dhammoo', 'dhammo'); st.setMine(TYPO, RIGHT);
  const text = st.exportText();
  assert.deepStrictEqual(JSON.parse(text), st.mine());
  assert.deepStrictEqual(Object.keys(JSON.parse(text)), [TYPO, 'dhammoo'].sort());
  assert.strictEqual(mk({}).st.exportText(), '{}');
});
