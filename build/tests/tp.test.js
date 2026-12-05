// พจนานุกรมไทย-บาลี (พระมหาโพธิวงศาจารย์): data/tp-thai.json and data/th-tp.json from build/tp_extract.py + build/make_tp.js,
// read by index.html tpBody / tpSection / tpPHtml
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const read = f => JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8'));
const book = read('tp-thai.json'), pali = read('th-tp.json');
const ent = h => book.find(r => r[0] === h);

test('ไทย-บาลี: every Thai word of the book, with its page, decoded from the misread fonts', () => {
  assert.ok(book.length > 33000 && book.length < 33600, book.length);
  assert.deepEqual(ent('ช้างทรง'), ['ช้างทรง', 193, 'น. โอปวยฺห. ราชวยฺห. มงฺคลหตฺถี.']);
  assert.ok(ent('กก')[2].startsWith('(โคนไม้) น. มูล., ปาท. (ต้นกก) น. เวตส.'));
  assert.ok(ent('น้ำ'), 'สระอำ of the headword font');
  let bad = 0;
  for (const [h, , b] of book) if (/[Ā-ſ� -ÿ]/.test(h + b)) bad++;
  assert.ok(bad < 300, `${bad} entries with letters left unread`);
});
test('ไทย-บาลี: a Pali word lists the Thai words the book gives it for, not the words of a phrase', () => {
  const row = w => pali.find(r => r[1] === w);
  assert.equal(row('หตฺถี')[0], 'hatthī');
  assert.ok(row('หตฺถี')[2].startsWith('ช้าง (หน้า ๑๙๓)'));
  assert.ok(row('คจฺฉติ')[2].includes('ไป (หน้า ๔๒๕)'), 'verbs under ก. are listed with spaces');
  assert.ok(!(row('เสเทติ') || ['', '', ''])[2].includes('กก'), 'เสเทติ of "อณฺฑานิ เสเทติ" is a phrase');
  for (const [k, h] of pali) assert.ok(k && !/[฀-๿]/.test(k), h);
});
test('ไทย-บาลี: one line per sense, the gender only of a noun, the page of the book', () => {
  assert.ok(html.includes("{ id: 'tp', label: 'พจนานุกรมไทย-บาลี (พระมหาโพธิวงศาจารย์)'"));
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(sw.includes("'data/th-tp.json'") && sw.includes("'data/tp-thai.json'"));
  const a = html.indexOf('const TP_TOK'), b = html.indexOf('let tpBook');
  const esc = s => String(s), SRC = { tp: { color: '#000', short: 'ไทย-บาลี' } };
  const [tpBody, tpCard, tpPHtml] = new Function('esc', 'SRC', html.slice(a, b) + '\nreturn [tpBody, tpCard, tpPHtml];')(esc, SRC);
  const h = tpBody(ent('กก')[2]);
  assert.equal(h.match(/<div>/g).length, 4, h);
  assert.ok(h.includes('<button type="button" class="see" data-w="มูล">มูล</button><sub class="tpg">นปุ.</sub>'));
  assert.ok(h.includes('<span class="tpc" title="กิริยา">ก.</span> <button type="button" class="see" data-w="อธิเสติ">อธิเสติ</button> '), 'no gender under ก.');
  assert.ok(!tpBody('น. รญฺโญ นาโค, ราชโภคฺโค หตฺถี.').includes('อิต.'), 'a comma after a phrase only parts it');
  assert.ok(tpBody('ดู ก้น, ตูด').includes('data-tw="ตูด"'));
  assert.ok(tpCard(ent('ช้างทรง')).includes('หน้า ๑๙๓'));
  assert.ok(tpPHtml('ช้าง (หน้า ๑๙๓)').includes('data-tw="ช้าง"'));
});
