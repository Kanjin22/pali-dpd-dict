// รูปวิเคราะห์ taken out of the Thai meanings (index.html vigs), run on the real dictionaries
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const a = html.indexOf('const VG_THAI'), b = html.indexOf('const VG_SRC');
const vigs = new Function(html.slice(a, b) + '\nreturn vigs;')();
const data = id => JSON.parse(fs.readFileSync(path.join(__dirname, `../../data/th-${id}.json`), 'utf8'));
const t14 = data('insan14'), t58 = data('insan58');
const of = (rows, h) => vigs(rows.find(r => r[1] === h)[2]);

test('รูปวิเคราะห์: each step with its compound label, ending at the word it makes', () => {
  assert.deepEqual(of(t14, 'กฏจฺฉุภิกฺขามตฺต').map(g => g.lab + ' | ' + g.pali), [
    'ฉ. ตุล. | กฏจฺฉุ มตฺโต ยสฺสา สา กฏจฺฉุมตฺตา (ภิกฺขา)',
    'วิ. บุพ. กัม. | กฏจฺฉุมตฺตา ภิกฺขา = กฏจฺฉุภิกฺขา',
    'สัม. บุพ. กัม. | กฏจฺฉุภิกฺขา อิติ มตฺโต = กฏจฺฉุภิกฺขามตฺโต (อุปกาโร)']);
  assert.equal(of(t14, 'กกุฏปาท')[0].pali, 'กกุฏสฺส ปาโท อิว ปาโท เยสํ ตานิ กกุฏปาทานิ (อจฺฉราสตานิ)');
  assert.equal(of(t14, 'มหลฺลกตนฺตวาโย')[0].pali, 'ตนฺตํ วายตีติ ตนฺตวาโย (ปุคฺคโล)');      // a word broken over two lines is joined
  assert.equal(of(t14, 'ปูติคตฺตติสฺสตฺเถรวตฺถุ')[1].pali, 'ปูติ คตฺตํ ยสฺส โส ปูติคตฺโต (ติสฺสตฺเถโร)');      // ปูติ is not an "iti" word
});
test('รูปวิเคราะห์: "วิ. บุพ. กัม." is a name, not a วิเคราะห์; the Thai after it is left out', () => {
  for (const g of of(t58, 'อุคฺคเสนเสฏฺฐิปุตฺตวตฺถุ')) assert.ok(!/[ัะ่้์แใไ]/.test(g.pali), g.pali);
  assert.equal(vigs('วิ. บุพ. กัม. ไม่ใช่').length, 0);
});
test('รูปวิเคราะห์: found in most Dhammapada entries that have one', () => {
  const n = rows => rows.filter(r => vigs(r[2]).length).length;
  assert.ok(n(t14) > 5000 && n(t58) > 5500, `${n(t14)} ${n(t58)}`);
});
test('ศัพท์วิเคราะห์ page: Dhammapada and general dictionaries only (ภูมิพโล "วิ." is the Vinaya); the entries themselves stay as they were', () => {
  assert.ok(html.includes("const VG_SRC = new Set(['insan14', 'insan58', 'general']);"));
  for (const s of ['id="openVig"', 'function vigOpen()', "view.k === 'vig' ? vigShow()", 'พบในรูปวิเคราะห์ของคำอื่น']) assert.ok(html.includes(s), s);
  assert.ok(!html.includes('vigBox(') && !html.includes('inflVig('));
});
