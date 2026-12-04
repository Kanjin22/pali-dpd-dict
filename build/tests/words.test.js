const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const W = require('../../words.js'), P = require('../../pali.js'), B = require('../../book.js'), S = require('../../splits.js');
const deps = require('../build_books.js').loadDeps();
const mk = text => { const w = W.parse(text); return { w, d: new P.DPD({ fields: deps.dpd.F, rows: deps.dpd.rows, roots: {}, templates: require('../../data/dpd-core.json').templates }, { forms: w.forms }) }; };
const lem = (d, h) => P.cleanLemma(d.get(h.i, 'lemma_1'));

test('reads the three kinds of line, Thai or Roman, = or →, and skips comments', () => {
  const r = W.parse('﻿# x\r\n\r\nเนตํ = น + เอตํ\r\nokāse → okāsa\nภาสิสฺสํ = ภาสิสฺสํ (ภาสติ)\nกเถมิ = กเถมิ');
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.splits, { 'netaṃ': 'na + etaṃ' });
  assert.deepEqual([...r.forms], [['okāse', { to: 'okāsa', same: false }], ['bhāsissaṃ', { to: 'bhāsati', same: true }], ['kathemi', { to: '', same: true }]]);
});
test('a bad line is reported with its number and changes nothing', () => {
  for (const bad of ['เนตํ', '= น', 'เนตํ =', 'เนตํ = น +', 'เนตํ = wxyz', 'เนตํ = โอกาส (โอก)']) {
    const r = W.parse('# c\n' + bad); assert.equal(r.errors.length, 1, bad); assert.equal(r.errors[0].line, 2); assert.equal(r.forms.size + Object.keys(r.splits).length, 0, bad);
  }
  for (const v of [null, undefined, 5]) assert.doesNotThrow(() => W.parse(v));
});
test('the same word twice is reported; the last line counts, also across kinds', () => {
  const r = W.parse('เนตํ = น + เอตํ\nเนตํ = เนติ');
  assert.equal(r.errors.length, 1); assert.deepEqual(r.splits, {}); assert.equal(r.forms.get('netaṃ').to, 'neti');
});
test('a split wins over the automatic reading', () => {
  const { w, d } = mk('เนตํ = น + เอตํ'), st = S.create({ load: () => ({}), save() {} }); st.setTeacher(w.splits);
  assert.deepEqual(B.analyse(d, null, 'netaṃ', st).split.parts, ['na', 'etaṃ']);
});
test('another headword: shown and looked up as that word', () => {
  const { d } = mk('โอกาเส = โอกาส'), h = d.lookup('okāse').hits[0];
  assert.equal(lem(d, h), 'okāsa'); assert.equal(h.set, true); assert.ok(!h.fixed);
});
test('the same word: kept as printed, with the meaning of the word in brackets', () => {
  let { d } = mk('ภาสิสฺสํ = ภาสิสฺสํ (ภาสติ)'), h = d.lookup('bhāsissaṃ').hits[0];
  assert.equal(lem(d, h), 'bhāsati'); assert.equal(h.fixed, true);
  ({ d } = mk('กเถมิ = กเถมิ')); h = d.lookup('kathemi').hits[0];
  assert.equal(lem(d, h), 'katheti'); assert.equal(h.fixed, true);
});
test('a headword that the form cannot come from is still used', () => {
  const { d } = mk('โอกาเส = ธมฺม'), h = d.lookup('okāse').hits[0];
  assert.equal(lem(d, h), 'dhamma');
});
test('a headword that is not in DPD changes nothing and is reported by the build check', () => {
  const { w, d } = mk('โอกาเส = ฎฎฎ\nเนตํ = น + ฎฎฎ');
  assert.ok(!d.lookup('okāse').hits[0].set);
  assert.deepEqual(W.check(w, d).map(e => e.line), [1, 2]);
});
test('data/words.txt has no bad line and every word in it is found', () => {
  const w = W.parse(fs.readFileSync(path.join(__dirname, '../../data/words.txt'), 'utf8'));
  assert.deepEqual(w.errors, []); assert.deepEqual(W.check(w, deps.dpd), []);
});
test('the book lists and the index follow the splits in words.txt', () => {
  assert.deepEqual(deps.splits.get('asambudhaṃ').parts, ['na', 'sambudhaṃ']);
});
test('a part of a split may be a spelling the list itself names (สารีปุตฺต, DPD สาริปุตฺต)', () => {
  const { dpd, words } = require('../build_books.js').loadDeps(), h = dpd.lookup('สารีปุตฺต').hits[0];
  assert.equal(dpd.get(h.i, 'lemma_1'), 'sāriputta'); assert.ok(h.fixed);
  assert.equal(words.splits['sārīputtattheropi'], 'sārīputta + thero - pi');
});
