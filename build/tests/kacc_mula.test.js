// Pali the OCR misread in กัจจายนมูลแปล (build/kacc_mula.js): ุ for ฺ and ์ for ํ, put right; Thai words left alone
const test = require('node:test'), assert = require('node:assert');
const K = require('../kacc_mula.js');

const known = new Set(['อริยสจฺจาน', 'ทสฺสนํ', 'ปุริโส', 'มนุสฺโส', 'กฺวจิ']);
const deps = { dpd: { lookup: w => ({ hits: known.has(w) ? [{ how: 'inflect' }] : [] }) }, decon: { split: () => [] } };

test('a ุ is tried as ฺ and the spelling DPD knows is kept; ์ in a Pali word is ํ', () => {
  const f = K.fixer(deps);
  assert.strictEqual(K.fixLine('อริยสจุจาน ทสุสน์ = อริยสจุจาน + ทสุสน์. ลบนิคคหิต', f), 'อริยสจฺจาน ทสฺสนํ = อริยสจฺจาน + ทสฺสนํ. ลบนิคคหิต');
  assert.strictEqual(K.fixLine('ปุริโส มนุสุโส กุวจิ', f), 'ปุริโส มนุสฺโส กฺวจิ', 'a real u stays; สุโส is สฺโส');
});

test('a word nothing knows gets ฺ only in a Pali cluster; never after อ; Thai words untouched', () => {
  const f = K.fixer(deps);
  assert.strictEqual(K.fixLine('ภควนุตสุส อุสส', f), 'ภควนฺตสฺส อุสส');
  assert.strictEqual(K.fixLine('บุรุษ ทุกคน ภิกษุ สัมพันธ์', f), 'บุรุษ ทุกคน ภิกษุ สัมพันธ์');
});
