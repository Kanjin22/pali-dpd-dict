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
test('รูปวิเคราะห์: a stray period does not cut it short, and its Thai meaning comes along', () => {
  const g = vigs(data('general').find(r => r[1].startsWith('ทยาลุ '))[2], 'general');
  assert.deepEqual(g.map(x => x.pali), ['ทยา อสฺส ปกติ ทยาลุ', 'ทยา อสฺส พหุลา ทยาลุ', 'ทยา กรุณา ยสฺสตฺถิ โส ทยาลุ']);
  assert.equal(g[0].th, 'ผู้มีความเอ็นดูเป็นปกติ');      // พจนานุกรมทั่วไป: written before วิ.
  const s = vigs(t58.find(r => r[1] === 'สคฺค ๒')[2], 'insan58')[0];      // ธรรมบท: after it; the Thai before is a declined example (ในโลก…)
  assert.equal(s.pali, 'สห อคฺเคน โย วตฺตตีติ สคฺโค (โลโก)');
  assert.ok(s.th.startsWith('โลกใด ย่อมเป็นไป') && s.th.includes('ชื่อว่า'), s.th);
  assert.equal(vigs(t58.find(r => r[1] === 'ปุริสปฺปมาณ')[2], 'insan58')[0].th, '');
});
test('รูปวิเคราะห์: the compound name written out before วิ. becomes its label; labels show the full name', () => {
  assert.equal(vigs(t58.find(r => r[1] === 'สคฺค ๒')[2], 'insan58')[0].lab, 'สหบุพพบทพหุพพิหิสมาส');
  assert.ok(html.includes('esc(VG_LAB[g.lab] || g.lab)'));
});
test('รูปวิเคราะห์ that is not a compound: ปัจจัย · รูป · สาธนะ (กิตก์) or ปัจจัย · ตัทธิต, as the entry says', () => {
  const lab = (rows, h, src) => vigs(rows.find(r => r[1] === h)[2], src).map(g => g.lab);
  assert.deepEqual(lab(t14.concat(t58), 'ทูรงฺคม', 'insan58'), ['อ ปัจจัย · กัตตุรูป · กัตตุสาธนะ']);
  assert.deepEqual(lab(t14.concat(t58), 'อนฺตลิกฺข', 'insan58'), ['อ ปัจจัย · กัตตุรูป · อธิกรณสาธนะ']);
  assert.deepEqual(lab(t14.concat(t58), 'สามเณร', 'insan58'), ['เณร ปัจจัย · โคตตตัทธิต']);
  assert.equal(lab(data('general'), 'ทยาลุ ทยาลุก', 'general')[2], 'อาลุ ปัจจัย · พหุลตัทธิต');
});
test('รูปวิเคราะห์ of the Dhammapada dictionaries: a short meaning after it, or the กิตก์ meaning before it ("แปลว่า …"); "หรือ วิ." keeps the label', () => {
  const g = vigs(t14.find(r => r[1] === 'สมาธิ')[2], 'insan14');
  assert.deepEqual(g.map(x => [x.lab, x.pali, x.th]), [
    ['อิ ปัจจัย · ภาวรูป · ภาวสาธนะ', 'สมาธานํ = สมาธิ', 'ความตั้งมั่น (ของจิต)'],
    ['อิ ปัจจัย · ภาวรูป · ภาวสาธนะ', 'เอการมฺมเณ สุฏฺฐุ อาธานํ = สมาธิ', 'ความตั้งมั่นด้วยดีในอารมณ์เดียว (ของจิต)']]);
  for (const rows of [t14, t58]) for (const r of rows) for (const x of vigs(r[2], 'insan14'))
    assert.ok(!/^\S{1,4}$|[ฺํ]|ธาตุ|ปัจจัย/.test(x.th) || /ชื่อว่า/.test(x.th), r[1] + ': ' + x.th);
});
test('รูปวิเคราะห์ of the Dhammapada dictionaries: how the word is made, in a small line under it', () => {
  const g = vigs(t14.find(r => r[1] === 'สมาธิ')[2], 'insan14');
  assert.equal(g[0].note, 'สํ + อา บทหน้า + ธา ธาตุ ในความทรงไว้ + อิ ปัจจัย สระ อยู่หลัง, แปลงนิคคหิตเป็น ม, ลบ อา ที่ ธา ธาตุ');
  assert.equal(g[1].note, '');      // written once, for the first
  assert.ok(html.includes('.vig .vgn.open{-webkit-line-clamp:unset}'));
});
test('รูปวิเคราะห์: "… หรือ …" with no วิ. of its own is a second วิเคราะห์; the compound named where the entry begins labels it', () => {
  const g = vigs(t14.concat(t58).find(r => r[1] === 'อเวจฺจปฺปสนฺน')[2], 'insan14');
  assert.deepEqual(g.slice(0, 2).map(x => [x.lab, x.pali]), [
    ['ฉัฏฐีตุลยาธิกรณพหุพพิหิสมาส', 'อเวจฺจํ ปสนฺนํ ยสฺส ตํ อเวจฺจปฺปสนฺนํ (กุลํ)'],
    ['ฉัฏฐีตุลยาธิกรณพหุพพิหิสมาส', 'อจโล ปสาโท ยสฺส ตํ อเวจฺจปฺปสนฺนํ (กุลํ)']]);
  assert.ok(g[1].th.startsWith('ความเลื่อมใส ของตระกูลใด'));
});
