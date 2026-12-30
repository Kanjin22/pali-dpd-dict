// ฉันท์: syllables (ครุ ลหุ) across the words of a line, and the check of a line against a metre (pali.js)
const test = require('node:test'), assert = require('node:assert');
const P = require('../../pali.js');
const pat = t => P.syllables(P.thaiToRoman(t)).map(x => x.g ? '●' : '○').join('');
test('long vowels, the niggahita and two consonants after make ครุ; aspirates are one consonant', () => {
  assert.strictEqual(pat('ลาภํ ลภนฺโต ลภเต อลาภํ'), '●●○●●○○●○●●');
  assert.strictEqual(pat('ขีณเสฺนโห'), '●●●●');
  assert.strictEqual(pat('ภควา'), '○○●');
  assert.strictEqual(pat('พุทฺโธ'), '●●');
  assert.strictEqual(pat('เอตฺถ'), '●○');
});
test('the letters of each syllable keep the closing consonant', () => {
  assert.deepStrictEqual(P.syllables('labhanto').map(s => s.t), ['la', 'bhan', 'to']);
  assert.deepStrictEqual(P.syllables('lābhaṃ labhanto').map(s => s.w), [0, 0, 1, 1, 1]);
});
test('อินทรวิเชียร: a right line passes, a short last syllable is ปาทันตครุ, a wrong syllable is named', () => {
  assert.ok(P.verse('indav', 1, P.thaiToRoman('ลาภํ ลภนฺโต ลภเต อลาภํ')).ok);
  const v = P.verse('indav', 2, P.thaiToRoman('นินฺทํ อนิจฺฉญฺจ ปสํสเมว'));
  assert.ok(v.ok); assert.ok(v.slots[10].end);
  const bad = P.verse('indav', 1, P.thaiToRoman('ลาภํ ลภติ'));
  assert.deepStrictEqual(bad.errs, [{ at: 4, why: '●' }, { at: 5, why: '●' }]); assert.ok(!bad.done);
});
test('ปัฐยาวัตร: ย คณะ in lines 1 and 3, ช คณะ in 2 and 4; น and ส not at 2–4', () => {
  assert.ok(P.verse('pathya', 1, P.thaiToRoman('เย อฏฺฐ โลกธมฺมาติ')).ok);
  assert.ok(P.verse('pathya', 2, P.thaiToRoman('สมฺพุทฺเธน ปกาสิตา')).ok);
  assert.ok(!P.verse('pathya', 1, P.thaiToRoman('สมฺพุทฺเธน ปกาสิตา')).ok);
  assert.ok(P.verse('pathya', 1, P.thaiToRoman('ส ภควติ')).errs.some(e => e.why === 'น'));
});
test('อินทรวงศ์ and the others are 11 or 12 syllables', () => {
  assert.ok(P.verse('indavam', 1, P.thaiToRoman('โย สิกฺขิตตฺโตริยสาวโก พุโธ')).ok);
  for (const k of ['indav', 'upendav']) assert.strictEqual(P.metrePat(k, 1).length, 11);
  for (const k of ['indavam', 'vamsat']) assert.strictEqual(P.metrePat(k, 1).length, 12);
});
test('วสันตดิลก: 14 syllables, ต ภ ช ช ค ค; the 12-syllable metres take no ปาทันตครุ', () => {
  assert.strictEqual(pat('วุตฺตา วสนฺตติลกา ตภชา ชคา โค'), '●●○●○○○●○○●○●●');
  assert.ok(P.verse('vasanta', 1, P.thaiToRoman('วุตฺตา วสนฺตติลกา ตภชา ชคา โค')).ok);
  assert.ok(P.verse('vasanta', 1, P.thaiToRoman('มาราริ มารชิ มุนินฺท มุนินฺท คาโค')).ok);
  assert.ok(P.verse('vasanta', 1, P.thaiToRoman('พาหุํ สหสฺสมภินิมฺมิตสาวุธนฺตํ')).ok);
  assert.deepStrictEqual(P.metreStarts('vasanta', 1, '○○○').map(o => o.n), [5]);
  assert.deepStrictEqual(P.metreStarts('indav', 1, '○●○').map(o => o.n + (o.star ? '*' : '')), ['7', '9*']);
  assert.deepStrictEqual(P.metreStarts('indavam', 1, '○○').map(o => o.n), [6]);
  assert.ok(!P.verse('indavam', 1, P.thaiToRoman('ลาภํ ลภนฺโต ลภเต ลภนฺต')).ok);
});
test('ปัฐยาวัตร: a left line of 9 syllables (นวักขริก, a proper name) is neither passed nor failed; a right line of 9 is too long', () => {
  const v = P.verse('pathya', 1, 'ayaṃ dhammo pakāsito ca');
  assert.strictEqual(v.syl.length, 9); assert.ok(v.nine); assert.ok(!v.ok); assert.deepStrictEqual(v.errs, []);
  assert.ok(P.verse('pathya', 2, 'ayaṃ dhammo pakāsito ca').errs.some(e => e.why === 'เกิน'));
});
test('the verses Thai students know by heart scan as their metres', () => {
  for (const [k, l, v] of [['pathya', 1, 'มโน ปุพฺพงฺคมา ธมฺมา'], ['pathya', 2, 'มโนเสฏฺฐา มโนมยา'], ['indav', 1, 'โย จกฺขุมา โมหมลา ปกฏฺโฐ'], ['upendav', 1, 'ย จกฺขุมา โมหมลา ปกฏฺโฐ'],
    ['indavam', 1, 'ยา เทวตา สนฺติวิหารวาสินี'], ['vamsat', 1, 'ย เทวตา สนฺติวิหารวาสินี']]) assert.ok(P.verse(k, l, P.thaiToRoman(v)).ok, v);
});
test('a gap "_" is an empty syllable: no error, the line is not done; a short syllable before it waits', () => {
  const v = P.verse('indav', 1, P.thaiToRoman('_ _ _ _ _ สิริสา'));   // ○○● at 6–8
  assert.deepStrictEqual(v.gaps, [1, 2, 3, 4, 5]); assert.deepStrictEqual(v.errs, []); assert.ok(!v.ok && !v.done);
  assert.ok(v.slots[0].empty); assert.strictEqual(v.syl.length, 8);
  assert.ok(P.verse('indav', 1, P.thaiToRoman('_ _ สิริสา')).errs.some(e => e.at === 4));   // ○○● at 3–5, where ○●● is asked
  const r = P.verse('indav', 1, P.thaiToRoman('ลาภํ ลภนฺโต ลภ อ _'));   // อ at 8 asks ●, short before a gap: it waits
  assert.ok(r.slots[7].wait); assert.deepStrictEqual(r.errs, []); assert.ok(!r.ok);
  assert.ok(P.verse('indav', 1, P.thaiToRoman('ลาภํ ลภนฺโต ลภเต อลาภํ')).ok);
});
