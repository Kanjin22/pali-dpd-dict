// ศัพท์วิเคราะห์ (พระธรรมกิตติวงศ์): data/th-savi.json from build/sv_extract.py + build/make_sv.js, read back by index.html svVigs
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const rows = JSON.parse(fs.readFileSync(path.join(root, 'data/th-savi.json'), 'utf8'));
const a = html.indexOf('const svVigs'), b = html.indexOf('const svHtml');
const svVigs = new Function(html.slice(a, b) + '\nreturn svVigs;')();
const row = h => rows.find(r => r[1] === h);

test('ศัพท์วิเคราะห์: every headword of the book, keyed by roman Pali', () => {
  assert.ok(rows.length > 5300, rows.length);
  for (const [k] of rows) assert.ok(k && !/[฀-๿]/.test(k), k);
  assert.equal(row('กรุณา')[0], 'karuṇā');
  assert.ok(row('อํส ๑') && row('อํส ๒'), 'homonyms keep their numbers');
  assert.equal(row('สุจก, สูจก')[0], 'sucaka|sūcaka');
});
test('ศัพท์วิเคราะห์: each วิเคราะห์ splits into Pali, Thai and the grammar note', () => {
  const g = svVigs(row('กรุณา')[2]);
  assert.equal(g.length, 6);
  assert.deepEqual(g[1], { lab: '', pali: 'กํ สุขํ รุนฺธตีติ กรุณา', th: 'ธรรมชาติที่กั้นความสุขไว้ คือห้ามความสุขตัวเองเพื่อช่วยคนอื่น',
    note: 'ก บทหน้า รุธิ ธาตุในความหมายว่าปิด,กั้น อ ปัจจัย, แปลง ธฺ เป็น ณฺ, อา อิตฺ.' });
  assert.deepEqual(svVigs(row('อจฺจนา')[2])[0].th, 'การบูชา');      // a Thai meaning with no tone mark still splits off
  assert.ok(row('กรุณา')[2].includes('ไวพจน์: ทยา อนุกมฺปา'));
});
test('ศัพท์วิเคราะห์: the old font is decoded cleanly (no stray marks, no doubled พินทุ, no space before a vowel)', () => {
  let n = 0;
  for (const [, h, t] of rows) {
    const s = h + t;
    assert.ok(!/[ฺ]{2}|[�{}]| [ัิ-ฺ็-๎]/.test(s), h + ': ' + s.slice(0, 80));
    n += svVigs(t).filter(g => !g.pali || /[ศษซฝฟฮฦฤะัำื็่้๊๋์แใไๆ]/.test(g.pali)).length;
  }
  assert.ok(n < 10, `${n} วิเคราะห์ with Thai left in the Pali`);
});
test('ศัพท์วิเคราะห์: a Thai dictionary of the app, cached offline, first on the วิเคราะห์ page', () => {
  assert.ok(html.includes("{ id: 'savi', label: 'ศัพท์วิเคราะห์ (พระธรรมกิตติวงศ์ ทองดี สุรเตโช)'"));
  assert.ok(fs.readFileSync(path.join(root, 'sw.js'), 'utf8').includes("'data/th-savi.json'"));
  assert.ok(html.includes("ents.sort((a, b) => (b[0] === 'savi') - (a[0] === 'savi'))"));
  assert.ok(!html.includes('(${n}/5)'), 'the loading count follows SOURCES');
});
test('ศัพท์วิเคราะห์: each ไวพจน์ is a button (search on the main page, its วิเคราะห์ on the วิเคราะห์ page)', () => {
  assert.ok(html.includes('const svMean = (ls, at) =>'));
  assert.ok(html.includes("return svMean(rest, 'w')") && html.includes("svMean(mean, 'vgw')"));
});
