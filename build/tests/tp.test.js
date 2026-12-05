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
  const [tpBody, tpCard, tpPHtml] = new Function('esc', 'SRC', 'fixFlag', html.slice(a, b) + '\nreturn [tpBody, tpCard, tpPHtml];')(esc, SRC, k => `<flag ${k}>`);
  const h = tpBody(ent('กก')[2]);
  assert.equal(h.match(/<div>/g).length, 4, h);
  assert.ok(h.includes('<button type="button" class="see" data-w="มูล">มูล</button><sub class="tpg">นปุ.</sub>'));
  assert.ok(h.includes('<span class="tpc" title="กิริยา">ก.</span> <button type="button" class="see" data-w="อธิเสติ">อธิเสติ</button> '), 'no gender under ก.');
  assert.ok(!tpBody('น. รญฺโญ นาโค, ราชโภคฺโค หตฺถี.').includes('อิต.'), 'a comma after a phrase only parts it');
  assert.ok(tpBody('ดู ก้น, ตูด').includes('data-tw="ตูด"'));
  assert.ok(tpCard(ent('ช้างทรง')).includes('หน้า ๑๙๓</span><flag t:tp|ช้างทรง>'), 'a flag to report a mistake');
  assert.ok(tpPHtml('ช้าง (หน้า ๑๙๓)').includes('data-tw="ช้าง"'));
});

// พจนานุกรม ไทย-บาลี (วัดสวนดอก): data/sd-thai.json and data/th-sd.json from build/sd_extract.py + build/make_sd.js
test('ไทย-บาลี วัดสวนดอก: Thai words with their Pali and its tag; the Pali found from its stem too', () => {
  const sd = read('sd-thai.json'), rows = read('th-sd.json');
  assert.ok(sd.length > 5400 && sd.length < 5800, sd.length);
  const e = sd.find(r => r[0] === 'ช้างตัวผู้');
  assert.equal(e[1], 114);
  assert.ok(e[2].startsWith('หตฺถี(ปุํ.) มาตงฺโค(ปุํ.)'), e[2]);
  assert.ok(!sd.some(r => /ํา/.test(r[0] + r[2])), 'สระอำ written ํา is mended');
  assert.equal(rows.find(r => r[1] === 'ปญฺโห')[0], 'pañho|pañha');
  assert.equal(rows.find(r => r[1] === 'ทานํ')[0], 'dānaṃ|dāna');
  assert.ok(html.includes("{ id: 'sd', label: 'พจนานุกรมไทย-บาลี (วัดสวนดอก)'"));
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(sw.includes("'data/th-sd.json'") && sw.includes("'data/sd-thai.json'"));
  const a = html.indexOf('const sdBody'), b = html.indexOf('const sdCard');
  const sdBody = new Function('esc', html.slice(a, b) + '\nreturn sdBody;')(s => String(s));
  assert.equal(sdBody('อหํ(ปุํ.)(นปุํ.) อตฺตโน สุขํ จชติ (สำนวน)'),
    '<button type="button" class="see" data-w="อหํ">อหํ</button><sub class="tpg">ปุํ. นปุํ.</sub> <button type="button" class="see" data-w="อตฺตโน">อตฺตโน</button> <button type="button" class="see" data-w="สุขํ">สุขํ</button> <button type="button" class="see" data-w="จชติ">จชติ</button> <sub class="tpg">สำนวน</sub>');
});
test('the search box waits until typing stops, so "หว" on the way to "หวัง" is not searched', () => {
  assert.ok(/const TYPE_WAIT = (\d+)/.test(html) && +html.match(/const TYPE_WAIT = (\d+)/)[1] >= 400);
  assert.ok(html.includes('setTimeout(search, TYPE_WAIT)') && !html.includes('setTimeout(search, 120)'));
});
test('a Thai search: one row per Pali word with the books as tags, not one row per entry', () => {
  const a = html.indexOf('function reverseHtml'), b = html.indexOf('/* ---------- bookmarks');
  const src = html.slice(a, b);
  assert.ok(src.includes("groups.set(k, g = { w: k, srcs: new Set()"), 'rows grouped by the Pali word');
  assert.ok(src.includes(".replace(/\\u0e4d$/, '').replace(/\\u0e42([\\u0e01-\\u0e2e])$/, '$1')"), 'คโช and คช, ทานํ and ทาน are one word');
  assert.ok(src.includes('b.srcs.size - a.srcs.size'), 'the words most books give come first');
});
test('a Thai search, one card per book: only the words that mean the Thai word itself are its buttons', () => {
  const a = html.indexOf('function meansQ'), b = html.indexOf('/* a Thai search shows its Pali words either');
  const meansQ = new Function(html.slice(a, b) + '\nreturn meansQ;')();
  assert.ok(meansQ('ช้าง, ช้างพลาย แจกเหมือน เสฏฺฐี', 'ช้าง'));
  assert.ok(meansQ('น. ปุ. ช้าง แจกเหมือน ปุริส', 'ช้าง'), 'after the grammar marks');
  assert.ok(meansQ('[จาก กร] “ผู้มีมือ”, ช้าง (เทียบ หตฺถินฺ)', 'ช้าง'), 'after ภูมิพโล\'s origin in [ ]');
  assert.ok(!meansQ('(เช่น หตฺถี อ. ช้าง) ย่อมโยนไป ขิป ธาตุ', 'ช้าง'), 'an example in brackets');
  assert.ok(!meansQ('มาตังคะ (ชื่อของช้าง) แจกเหมือน ปุริส', 'ช้าง'));
  assert.ok(html.includes('data-rvv="book"') && html.includes('data-rvv="word"'), 'both views, chosen by the reader');
});
test('แจ้งคำผิด: the list goes to the teacher\'s LINE OA, the text already typed in', () => {
  assert.ok(html.includes("const TEACHER_OA = '@669eglmc';"));
  const a = html.indexOf('const fixLineUrl'), b = html.indexOf('const fixFlag');
  const url = new Function('TEACHER_OA', 'fixes', 'fixListText', html.slice(a, b) + '\nreturn fixLineUrl;')('@669eglmc', [1], () => '1. ช้าง')();
  assert.equal(url, 'https://line.me/R/oaMessage/%40669eglmc/?' + encodeURIComponent('แจ้งคำผิดในพจนานุกรมบาลี 1 รายการ\n\n1. ช้าง'));
  assert.ok(html.includes('>ส่งเข้าไลน์ครู</a>'));
});
test('results on a phone: a "ค้นคำใหม่" button once the search field is scrolled away; status and roman keys give their room', () => {
  assert.ok(html.includes('id="toSearch" class="fab" hidden'));
  assert.ok(html.includes("body.ready.hasq #status{display:none}") && html.includes('.leaf.nokeys .keys{display:none}'));
  assert.ok(!/<div class="th tp"/.test(html), 'the Thai–Pali cards must not take the class .tp, which folds the search leaf away on tool pages');
});
test('a Pali search: a bar of the books found that jumps to each, very tall cards folded, the icons kept top right', () => {
  assert.ok(html.includes('<nav class="jump"') && html.includes('id="j-dpd"') && html.includes('data-jump="j-${src}"'));
  assert.ok(html.includes('function foldTall') && html.includes('foldTall(out);'));
  assert.ok(html.includes('.thh>.acts,.tpk .thh>.ib{position:absolute'));
  assert.ok(html.includes('--mute:light-dark(#5e4935,#c2b09a)'), 'the secondary text a shade darker');
});
