const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');

// take the "ดู …" link code out of the page and run it with a stand-in word check
const pick = re => { const m = html.match(re); assert.ok(m, re); return m[0]; };
const code = [pick(/const SEE_W = .*;/), pick(/const SEE = new RegExp.*;/), pick(/const seeLinks = [\s\S]*?\}\)\);/)].join('\n');
const known = new Set(['อกต', 'อกฺขาตุ', 'ปนาลี', 'มหากจฺจายนตฺเถร', 'น2']);
const seeLinks = new Function('esc', 'seeWord', code + '\nreturn seeLinks;')(s => s, w => known.has(w));
const linked = h => [...seeLinks(h).matchAll(/data-w="([^"]+)"/g)].map(m => m[1]);

test('"ดู" links: the Pali word after ดู becomes a link', () => {
  assert.deepEqual(linked('ปรารถนาไว้ ดู อกต'), ['อกต']);
  assert.deepEqual(linked('(ดู อกฺขาตุ)'), ['อกฺขาตุ']);
  assert.deepEqual(linked('ข้อความ<br>ดู ปนาลี.'), ['ปนาลี']);
  assert.deepEqual(linked('ดู อกต, ปนาลี'), ['อกต', 'ปนาลี']);
});
test('"ดู" links: Thai words and unknown words stay plain text', () => {
  assert.deepEqual(linked('ดูก่อน ภิกษุ'), []);
  assert.deepEqual(linked('ไปดู ความงาม'), []);
  assert.deepEqual(linked('ดู ความงาม'), []);
});
test('"แจ้งคำผิด": button on Thai entries, a dialog, a saved list on the home page that can be sent', () => {
  for (const s of ['data-fix=', 'id="fixDlg"', 'id="fixIn"', "store.get('pali-fix'", 'data-sendfix', 'data-unfix', "data-clear=\"fix\""]) assert.ok(html.includes(s), s);
  assert.ok(/key\.startsWith\('t:'\) \? `<button[^`]*data-fix/.test(html), 'only Thai entries get the button');
});
test('˚ (stands for the headword) is drawn as its own coloured mark, in full meanings and in short ones', () => {
  assert.ok(html.includes('const repMark = h => h.replace(/\\u02da/g'));
  assert.ok(/const rich = [^\n]*repMark\(/.test(html));
  assert.ok(html.includes('${repMark(seeLinks(esc(m.replace('));
  assert.ok(/\.rep\{[^}]*color:var\(--saff\)/.test(html));
});
test('"แจ้งคำผิด" list uses its own class: .fx is the Pali-word style of the grammar lines and must stay inline', () => {
  assert.ok(!/\.fx\{display:flex/.test(html));
  assert.ok(html.includes('<div class="fxi">'));
});
