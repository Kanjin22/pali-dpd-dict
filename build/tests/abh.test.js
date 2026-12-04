// อภิธานัปปทีปิกานิสสยะ: data/th-abh.json, data/abh-gatha.json and the "abh" rows of data/th-reverse.json from
// build/abh_extract.py + build/make_abh.js, read by index.html abHtml
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const read = f => JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8'));
const rows = read('th-abh.json'), gs = read('abh-gatha.json');
const row = h => rows.find(r => r[1].split(' ')[0] === h);

test('อภิธานัปปทีปิกา: every gāthā, decoded from the misread font', () => {
  assert.equal(gs.length, 1203);
  assert.equal(gs[36][1], 'อโถ’ภาโส ปกาโส จา \'โลโก’โชฺชตา’ตปา สมา\nมาลุโต ปวโน วายุ วาโต’นิล สมีรณา\nคนฺธวาโห ตถา วาโย สมีโร จ สทาคติ.');
  assert.ok(gs[36][2].includes('ลม ๑๐ คำ : มาลุต ปวน วายุ วาต'));
  let bad = 0;
  for (const g of gs) { const s = g.join(' '); if (/[๏๎๊](?![ก-ฮ])|ศัพท์ศ|๒ศ|ภ่|�/.test(s)) bad++; }
  assert.ok(bad < 5, `${bad} gāthās with letters of the broken font left`);
});
test('อภิธานัปปทีปิกา: a word gives its meaning, its gāthā and the other words of its group', () => {
  assert.ok(rows.length > 4300, rows.length);
  assert.equal(row('วาต')[0], 'vāta');
  assert.equal(row('วาต')[2], 'ลม (คาถา ๓๗)\nไวพจน์: มาลุต ปวน วายุ อนิร สมีรณ คนฺธวาห วาย สมีร สทาคติ');
  assert.equal(row('ภูรี')[0], 'bhūrī|bhūri', 'a spelling in brackets is a key too');
  assert.ok(row('โน')[2].startsWith('นิเสเธ นิบาตในอรรถการปฏิเสธ (คาถา ๑๑๔๗): ไม่ใช่'), 'a นิบาต keeps its gloss');
  assert.ok(row('สมาธิ')[2].includes('อเนกัตถ ๒ อย่าง (คาถา ๘๕๘)\n๑. สมตฺถเน ในการตกลง'));
  for (const [k, h] of rows) assert.ok(k && !/[฀-๿]/.test(k), h);
});
test('อภิธานัปปทีปิกา: a Thai word finds the Pali words of that meaning', () => {
  const rv = read('th-reverse.json').filter(r => r[0] === 'abh');
  assert.ok(rv.length > 4000);
  assert.ok(rv.some(r => r[1] === 'วาต' && r[3] === 'ลม'));
});
test('อภิธานัปปทีปิกา: a Thai dictionary of the app, cached offline, its gāthās opened from an entry', () => {
  assert.ok(html.includes("{ id: 'abh', label: 'อภิธานัปปทีปิกานิสสยะ (แปลยกศัพท์)'"));
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(sw.includes("'data/th-abh.json'") && sw.includes("'data/abh-gatha.json'"));
  const a = html.indexOf('const AB_G'), b = html.indexOf('let abGatha');
  const esc = s => String(s), svMean = ls => ls.join('');
  const abHtml = new Function('esc', 'svMean', html.slice(a, b) + '\nreturn abHtml;')(esc, svMean);
  const h = abHtml('ลม (คาถา ๓๗)\nไวพจน์: มาลุต ปวน');
  assert.ok(h.includes('<b>ลม</b> <button type="button" class="see" data-abg="๓๗">คาถา ๓๗</button>'), h);
  assert.ok(h.includes('<div>ไวพจน์: มาลุต ปวน</div>'));
});
