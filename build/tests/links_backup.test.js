// Links to a book page or a word (#b=dhp3&p=45, #w=ธมฺมํ) and the backup file of what the app keeps on the phone
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const grab = re => { const m = html.match(re); assert.ok(m, String(re)); return m[0]; };
const linkParse = new Function(grab(/const SET_MAX = [\s\S]*?: null; };/) + '\nreturn linkParse;')();
const setHashOf = new Function(grab(/const SET_MAX = \d+;/) + grab(/const setHashOf = [^\n]*/) + '\nreturn setHashOf;')();
const linkHashOf = new Function(grab(/const linkHashOf = [\s\S]*?: '';/) + '\nreturn linkHashOf;')();
const backupMerge = new Function(grab(/function backupMerge\(here, file\) \{[\s\S]*?\n  return out;\n\}/) + '\nreturn backupMerge;')();

test('a link names a book page or a word', () => {
  assert.deepEqual(linkParse('#b=dhp3&p=45'), { b: 'dhp3', p: 45 });
  assert.deepEqual(linkParse('#b=tp-s0101m'), { b: 'tp-s0101m', p: 0 });
  assert.deepEqual(linkParse('#w=' + encodeURIComponent('ธมฺมํ')), { w: 'ธมฺมํ' });
  assert.deepEqual(linkParse('#w=dhamma'), { w: 'dhamma' });
});
test('a link that names nothing, or a book id that could not be one, opens nothing', () => {
  for (const h of ['', '#', '#foo', '#w=', '#w=%20', '#b=../x', '#b=DHP3', null]) assert.equal(linkParse(h), null, String(h));
});
test('the address follows the screen: a book page, the word searched, or nothing', () => {
  assert.equal(linkHashOf({ k: 'book', id: 'dhp3', n: 45 }, ''), '#b=dhp3&p=45');
  assert.equal(linkHashOf({ k: 'book', id: 'dhp3', list: 1 }, ''), '');
  assert.equal(linkHashOf({ k: 'book', id: 'dhp3', n: 1, toc: 1 }, ''), '');
  assert.equal(linkHashOf({ k: 'book', id: 'dhp3', n: 1, find: 1 }, ''), '');
  assert.equal(linkHashOf(null, 'ธมฺมํ'), '#w=' + encodeURIComponent('ธมฺมํ'));
  assert.equal(linkHashOf(null, ''), '');
  assert.equal(linkHashOf({ k: 'roots' }, 'ธมฺมํ'), '');
  const h = linkHashOf(null, 'ธมฺมํ'); assert.deepEqual(linkParse(h), { w: 'ธมฺมํ' });   // what is written is read back
});
test('a word set: its title and words go into the link and come back the same', () => {
  const keys = ['D:dhamma 1.01', 'W:bhikkhave', 'D:purisa 1'];
  const h = setHashOf('ศัพท์ธรรมบท ภาค ๑ เรื่องที่ ๑', keys);
  assert.deepEqual(linkParse(h), { s: 'ศัพท์ธรรมบท ภาค ๑ เรื่องที่ ๑', i: keys });
  assert.equal(linkHashOf({ k: 'set', hash: h, set: {} }, ''), h);                   // the address stays on the set
  assert.equal(linkHashOf({ k: 'cards', set: { hash: h } }, ''), h);                 // and on its cards
  assert.equal(linkHashOf({ k: 'cards', set: null }, ''), '');                       // the bookmarks' cards have no link
});
test('a word set link: no title gives a default, odd keys are dropped, repeats once, at most 150 words', () => {
  assert.deepEqual(linkParse('#s=&i=W:a~X:b~W:a~D:'), { s: 'ชุดศัพท์', i: ['W:a'] });
  assert.equal(linkParse('#s=x&i='), null);
  const many = Array.from({ length: 200 }, (_, i) => 'W:w' + i);
  assert.equal(linkParse(setHashOf('x', many)).i.length, 150);
});
test('importing a backup joins the bookmarks and history, and takes the file for the rest', () => {
  const here = { 'pali-bm': JSON.stringify([{ k: 'd:1' }, { k: 'd:2' }]), 'pali-hist': JSON.stringify(['a', 'b']), 'pali-book-pos': '{"id":"dhp1","n":3}', 'pali-fix': '[1]' };
  const file = { 'pali-bm': JSON.stringify([{ k: 'd:2' }, { k: 'd:9' }]), 'pali-hist': JSON.stringify(['b', 'c']), 'pali-book-pos': '{"id":"dhp5","n":7}' };
  const out = backupMerge(here, file);
  assert.deepEqual(JSON.parse(out['pali-bm']).map(b => b.k), ['d:1', 'd:2', 'd:9']);
  assert.deepEqual(JSON.parse(out['pali-hist']), ['a', 'b', 'c']);
  assert.equal(out['pali-book-pos'], '{"id":"dhp5","n":7}');
  assert.equal(out['pali-fix'], '[1]');   // a key the file does not have stays
});
test('a broken list in the file or on the phone does not stop the import', () => {
  const out = backupMerge({ 'pali-bm': 'not json' }, { 'pali-bm': '{"x":1}' });
  assert.deepEqual(JSON.parse(out['pali-bm']), []);
});
test('the page has the share button, the backup buttons, and LINE keeps the link', () => {
  for (const s of ['id="bkLink"', 'id="bkupSave"', 'id="bkupLoad"', 'data-setshare="1"', 'id="setCards"', 'id="setKeep"', "'?openExternalBrowser=1' + location.hash", 'if (linkWait) linkOpen(location.hash)']) assert.ok(html.includes(s), s);
});
test('โหมดสอน: the button on a book page, the keys that turn the page, and Esc that closes a word first', () => {
  for (const s of ['id="bkTeach"', "k === 'ArrowRight' || k === 'PageDown'", "k === 'ArrowLeft' || k === 'PageUp'", "if (!$('#wsheet').hidden) wsHide(); else teachStop();", 'body.teach #bkText{zoom:var(--tz,1.5)', "['fullscreenchange', 'webkitfullscreenchange']"]) assert.ok(html.includes(s), s);
  const z = html.match(/const TEACH_Z = \[([^\]]+)\]/)[1].split(',').map(Number);
  assert.ok(z.every((x, i) => !i || x > z[i - 1]), 'sizes go up'); assert.equal(z[3], 1.5, 'the first size is 1.5');
});
test('โหมดสอน on an iPad: the button shows on a tablet, a tap shades a word, a swipe turns the page', () => {
  for (const s of ["@media(max-width:700px),(pointer:coarse) and (max-height:500px){.bk-teach{display:none}}", "body.teach .tk.pt", 'el.webkitRequestFullscreen', "teachStep(dx < 0 ? 1 : -1)"]) assert.ok(html.includes(s), s);
});
test('โหมดสอน keeps the links to โยชนา and the other books, and a ‹ กลับ button to the page left', () => {
  for (const s of ['body.teach .bk-vin{font-size:14px', 'data-teach="back" hidden>‹ กลับ</button>', "back: () => { const r = $('#bkRet'); if (r) { wsHide(); r.click(); } }", "view.list || view.toc || view.find) { teachStop(); return; } teachBar(); }).observe($('#out'), { childList: true });"]) assert.ok(html.includes(s), s);
  assert.ok(!/body\.teach :is\([^)]*\.bk-vin[,)]/.test(html), 'the link bar is not hidden');
});
test('a DPD headword that is a sandhi shows its pieces on the word card', () => {
  const src = html.match(/function dpdSandhiParts\(i\) \{[\s\S]*?\n\}/)[0];
  const row = { evamidaṃ: ['sandhi', 'evaṃ + idaṃ'], icceva: ['sandhi', 'iti > ity > icc + eva'], attānaṃyeva: ['sandhi', 'attānaṃ + [y] + eva'], empty: ['sandhi', ''], dhamma: ['masc', 'dham + ma'] };
  const dpd = { get: (i, f) => f === 'pos' ? row[i][0] : row[i][1] };
  const f = new Function('dpd', src + '; return dpdSandhiParts;')(dpd);
  assert.deepEqual(f('evamidaṃ'), ['evaṃ', 'idaṃ']); assert.deepEqual(f('icceva'), ['iti', 'eva']); assert.deepEqual(f('attānaṃyeva'), ['attānaṃ', 'eva']);
  assert.equal(f('empty'), null); assert.equal(f('dhamma'), null);
  assert.ok(html.includes("${esc(dpd.get(h.i, 'meaning'))}</div>${dpdSandhiHtml(h.i)}"), 'on the card');
});
test('one colour for each source, the same on every page: the word card, the search page and the settings', () => {
  for (const s of ['--s-th:light-dark(', '--s-dpd:light-dark(', '--s-pts:light-dark(', '<section class="sec secth s-th"><h4><span class="srcl">พจนานุกรมบาลี–ไทย</span>', '<section class="sec secdpd s-dpd"><h4><span class="srcl">DPD</span>', 'class="sec secpts s-pts"', '<h2 class="srch s-th"><span class="srcl">พจนานุกรมบาลี–ไทย</span>', '<h2 id="j-dpd" class="srch s-dpd"><span class="srcl">DPD</span>', 'data-jump="j-dpd" style="--c:var(--s-dpd)"', '<h3 id="setTitle" class="s-th">']) assert.ok(html.includes(s), s);
});
test('ศัพท์ในหน้านี้: a short Thai gloss from a dictionary entry', () => {
  const src = html.match(/function bkwShort\(t\) \{[\s\S]*?\n\}/)[0], f = new Function(src + '; return bkwShort;')();
  assert.equal(f('ปุ. พ่อค้า แจกเหมือน ปุริส เช่น ป. เอก.'), 'พ่อค้า');
  assert.equal(f('ก. (ตฺวํ อ. ท่าน) ย่อมถาม ปุจฺฉ ธาตุ ใน ความถาม'), 'ย่อมถาม');
  assert.equal(f('นิ. ว่า…ดังนี้'), 'ว่า…ดังนี้');
  assert.equal(f('(อัพ. นิบาต) อะไรหนอ, อะไรหรือ.'), 'อะไรหนอ, อะไรหรือ');
  assert.equal(f('คำพูด (หน้า ๙๐) · ถ้อยคำ (หน้า ๑๔๘)'), 'คำพูด · ถ้อยคำ');
  assert.equal(f(''), '');
  assert.ok(f('ก'.repeat(80)).endsWith('…'));
});
test('ศัพท์ในหน้านี้: the button, the panel kept open from page to page, hidden in teach mode', () => {
  for (const s of ['id="bkWordsGo"', '<details class="bk-wds" id="bkWords"${bkwOpen ? \' open\' : \'\'}>', "store.get('pali-bkw-open', false)", "bkMarkStars(); bkApplyFit(); bkwFill();", ".bk-words,.bk-wds,.bk-hint,#bkFit", "['sandhi', 'สนธิ'], ['samasa', 'สมาส'], ['taddhita', 'ตัทธิต'], ['kita', 'กิตก์'], ['akhyata', 'อาขยาต']"]) assert.ok(html.includes(s), s);
});
test('ศัพท์ในหน้านี้: one group at a time on tabs, the last one kept, ← → between them', () => {
  for (const s of ['role="tablist" aria-label="กลุ่มศัพท์"', 'role="tabpanel"', "store.get('pali-bkw-tab', 'sandhi')", "function bkwPick(k, focus)", "['ArrowLeft', 'ArrowRight', 'Home', 'End']", '.bkw-tabs{display:flex']) assert.ok(html.includes(s), s);
  assert.ok(/\.bkw-tabs\{[^}]*position:sticky/.test(html), 'the tabs stay in view');
});
test('ไม่แน่ใจ is a button to แก้การแยกคำ on the word card; ศัพท์ในหน้านี้ shows the words only', () => {
  assert.ok(!html.includes('<span class="bkw-h">'), 'no breakdown in the list'); assert.ok(!html.includes('<span class="bkw-m">'), 'no meaning in the list'); assert.ok(!html.includes('data-spgo="${w.n}"'));
  for (const s of ["${info.split.src === 'auto' || info.split.src === 'upa' ? SP_UNSURE :", 'function spGo()', "const i = $('#spIn'); if (i) setTimeout(() => i.focus({ preventScroll: true }), 300);", '.bk-b.sp-go{']) assert.ok(html.includes(s), s);
});
test('the phone\'s back button stays in the app: a new screen gets an entry, back closes the sheet and the settings first', () => {
  for (const s of ["function navCheck()", "window.history.pushState({ paliS: 1 }, '');", "async function navRestore(s)", "function ovPush(n)", "function ovDone(n)", "ovPush('ws');", "ovDone('ws'); }", "ovPush('set'); };", "function drawerClose()", "if (retInHist()) navBack();", "if (ovOpen) { const n = ovOpen; ovOpen = null;"]) assert.ok(html.includes(s), s);
  const navKey = new Function(html.match(/const navKey = [^\n]*;/)[0] + '; return navKey;')();
  assert.equal(navKey(null), 'home'); assert.equal(navKey({ k: 'book' }), 'book:lib'); assert.equal(navKey({ k: 'book', id: 'dhp1', n: 4 }), navKey({ k: 'book', id: 'dhp1', n: 5 }), 'a page turned is the same screen');
  assert.notEqual(navKey({ k: 'root', rk: 'a' }), navKey({ k: 'root', rk: 'b' })); assert.equal(navKey({ k: 'roots' }), 'roots');
});
test('a Thai word in the Pali box: รร and letters Pali never uses are Thai; nothing found offers both ways out', () => {
  const looks = new Function('P', html.match(/const looksThaiWord = [^\n]*;/)[0] + '; return looksThaiWord;')({ isThai: q => /[\u0E00-\u0E7F]/.test(q) });
  assert.ok(looks('ธรรม')); assert.ok(looks('ซื่อ')); assert.ok(looks('ภิกษุ'));
  assert.ok(!looks('ธมฺม')); assert.ok(!looks('ภิกขุ')); assert.ok(!looks('ธมม'));
  for (const s of ['class="nf-help"', 'หมายถึง <b>', 'เป็นคำไทย: หาศัพท์บาลีที่แปลว่า', "e[0] !== 'tp' && e[0] !== 'sd'"]) assert.ok(html.includes(s), s);
});
test('one tap on a book\'s word opens its meaning; เก็บคำ is on the sheet; teach mode keeps its small menu', () => {
  for (const s of ["if (teachOn()) tkMenuOpen(t); else wsShow(+t.dataset.tk);", 'id="wsStar"', 'function wsStarSync()', '.ws-star{']) assert.ok(html.includes(s), s);
});
test('names a newcomer understands: ☰ เล่ม, the size switch, the icons\' names, what each menu does, what the lines under words mean', () => {
  for (const s of ['☰ <span class="bl">เล่ม</span>', "'ขยายตัวอักษร' : 'ย่อให้พอดีจอ'", '<span class="il">บุ๊กมาร์ก</span>', '<span class="il">พจนานุกรม</span>', 'แต่ละเมนูใช้ทำอะไร', 'data-open="${id}"', 'const BK_HINT =', "store.get('pali-bk-hint', true)", '.bk-hint,#bkFit', '.tk.star .t,.lg.st{text-decoration:underline solid']) assert.ok(html.includes(s), s);
  assert.ok(!html.includes('aria-label="เลือกเล่มอื่น">☰</button>'));
  assert.ok(/\.hbtns \.ml\{display:block;font-size:13px/.test(html), 'menu names 13px on a phone');
});
test('pieces are joined as the split joins them: + between the members of a สมาส, - between the words of a สนธิ', () => {
  const f = new Function(html.match(/const sepJoin = .*?\.join\(''\);/)[0] + '; return sepJoin;')();
  assert.equal(f(['มหา', 'ปุริโส'], ['+']), 'มหา + ปุริโส'); assert.equal(f(['อถ', 'อสฺส'], ['-']), 'อถ - อสฺส');
  assert.equal(f(['ก', 'ข', 'ค'], ['+', '-']), 'ก + ข - ค'); assert.equal(f(['ก'], []), 'ก');
  assert.ok(html.includes("how: ps.map(x => P.romanToThai(x)).join(' - ')"), 'a DPD sandhi with -');
  assert.ok(html.includes("how: `${P.romanToThai(h.form)} - ${P.romanToThai(h.part)}`"), 'a word with its enclitic with -');
});
test('an upasagga cut: the full stem\'s Thai entries first, the app\'s guess (ไม่แน่ใจ · แยกเอง), a verb in ศัพท์ในหน้านี้', () => {
  for (const s of ["const upaWhole = info =>", "[...thaiWhole(info, eff).map(k => ({ form: k, hits: [] })), ...info.split.parts.map(look)]", "info.split.src === 'auto' || info.split.src === 'upa' ? SP_UNSURE", "if (sp.src === 'upa') {"]) assert.ok(html.includes(s), s);
});
test('the suffix of a กิตก์ named as the school books name it, next to DPD\'s construction; none for a finite verb or a suffix not in the list', () => {
  const src = html.match(/const SFX_TH = [\s\S]*?\]\]\);/)[0] + '\n' + html.match(/const sfxTh = [^\n]*/)[0];
  const f = new Function('VERB_POS', src + '; return sfxTh;')(new Set(['pr', 'aor', 'fut', 'opt', 'imp']));
  assert.equal(f('pa + √dhā > (da)h + ita', 'pp'), 'ต ปัจจัย, อิ อาคม');
  assert.equal(f('ni + √vas > vās + *a', 'masc'), 'ณ ปัจจัย');
  assert.equal(f('ni + √vas + a', 'masc'), 'อ ปัจจัย');
  assert.equal(f('√gam + tuṃ', 'inf'), 'ตุํ ปัจจัย');
  assert.equal(f('√ruh + ta > rūḍha > rūḷha', 'pp'), 'ต ปัจจัย');
  assert.equal(f('√dā + *aka', 'masc'), 'ณฺวุ ปัจจัย, แปลง ณฺวุ เป็น อก');
  assert.equal(f('√gam + a + ti', 'pr'), '', 'ti of a finite verb is a วิภัตติ');
  assert.equal(f('√dā + ṇa', 'nt'), '', 'not in the list: no guess');
  assert.equal(f('sahāya + ka', 'masc'), '', 'no root');
  for (const s of ["sfxParts(g('construction'), pos, g('derivative'), lemma)", "bkwTh(con[0]) + sfxNote(con[0], pos)", '.sfx{']) assert.ok(html.includes(s), s);
});
test('ศัพท์ในหน้านี้: DPD\'s <b> in a compound goes, the word is written whole (ธมฺมสฺส + เทสนา)', () => {
  const P = require('../../pali.js');
  const f = new Function('P', 'dpd', html.match(/const arTh = [^\n]*/)[0] + '\n' + html.match(/const bkwTh = [^\n]*/)[0] + '; return bkwTh;')(P, null);
  assert.equal(f('dhamm<b>assa</b> + desanā'), 'ธมฺมสฺส + เทสนา');
  assert.equal(f('ek<b>aṃ</b> + divas<b>aṃ</b>'), 'เอกํ + ทิวสํ');
  assert.equal(f('ni + √vas > vās + *a'), 'นิ + √วสฺ > วาสฺ + อ');
});
test('a word DPD has not got that a Thai dictionary has as printed (วิวเรสุํ in อินสันฯ): its entry, not the app\'s guess; found, not dotted', () => {
  for (const s of ["const thaiWhole = (info, eff) =>", "พจนานุกรมไทยมีคำนี้", "if (own && sp.src === 'auto') return /^ก\\./.test(own[2])", "((!info.split || info.split.src === 'auto') && thaiEntries(info.form).length) ? 'ok'"]) assert.ok(html.includes(s), s);
});
test('แก้การแยกคำ: ไม่แยก is a choice for a word DPD has not got', () => {
  for (const s of ['data-whole="1"', 'ไม่แยก · ${esc(P.romanToThai(form))}', "SPL.setMine(wsForm, [wsForm])", "(!info.split || info.split.src === 'auto') && thaiEntries(eff).length"]) assert.ok(html.includes(s), s);
});
test('a stem in -ar written as the Thai school books write it in a compound\'s analysis and in ศัพท์ในหน้านี้: ปิตุ, not ปิตรฺ', () => {
  const P = require('../../pali.js');
  const dpd = { wordThai: w => P.romanToThai(w.replace(/ar$/, 'u')) };
  const arTh = new Function('P', 'dpd', html.match(/const arTh = [^\n]*/)[0] + '; return arTh;')(P, dpd);
  assert.equal(arTh('pitar'), 'ปิตุ'); assert.equal(arTh('satthar'), 'สตฺถุ'); assert.equal(arTh('ca'), 'จ');
  for (const s of ["/^\\s+$/.test(t) ? ' ' : arTh(t)).join('')", ": arTh(w))"]) assert.ok(html.includes(s), s);
});
test('ศัพท์ในหน้านี้: a root in -ar keeps its letters (√kar + i = √กรฺ + อิ, not √กุ), a stem in -ar still reads -u', () => {
  const P = require('../../pali.js');
  const dpd = { wordThai: w => P.romanToThai(w.replace(/ar$/, 'u')) };
  const f = new Function('P', 'dpd', html.match(/const arTh = [^\n]*/)[0] + '\n' + html.match(/const bkwTh = [^\n]*/)[0] + '; return bkwTh;')(P, dpd);
  assert.equal(f('√kar + i'), '√กรฺ + อิ');
  assert.equal(f('√car + a'), '√จรฺ + อ');
  assert.equal(f('mātā + pitar'), 'มาตา + ปิตุ');
});
test('ศัพท์ในหน้านี้: the ending of an ākhyāta verb named as the school books name it, วิภัตติ only (วสิ = √วสฺ + อิ (อี วิภัตติ อัชชัตตนี, รัสสะเป็น อิ))', () => {
  const src = html.match(/const VIB_TH = [\s\S]*?\]\]\);/)[0] + '\n' + html.match(/const vibNote = [^\n]*/)[0] + '; return vibNote;';
  const f = new Function(src)();
  assert.equal(f('√vas + i', 'aor'), ' (อี อัช., รัสสะเป็น อิ)');
  assert.equal(f('√kar + o + ti', 'pr'), ' (ติ วัต.)');
  assert.equal(f('√gam + issa + ti', 'fut'), ' (สฺสติ ภวิ.)');
  assert.equal(f('√bandh + iṃsu', 'aor'), '', 'not in the list: no guess');
  assert.equal(f('kālaṃ akāsi', 'aor'), '', 'no pieces');
  assert.ok(html.includes("if (eff === P.cleanLemma(dpd.get(i, 'lemma_1'))) return { kind: 'akhyata', how: akhTh(rootIn(i, con[0])) + vibNote(con[0], pos)"), 'the headword itself');
  assert.ok(!html.includes('อัชชตนี'), 'spelt อัชชัตตนี throughout');
});
test('ศัพท์ในหน้านี้: a form kept in another headword\'s table takes the ending of its own cell (พนฺธิํสุ = √พนฺธฺ + อิํสุ (อุํ วิภัตติ…), not พนฺธิ\'s √พนฺธฺ + อิ)', () => {
  const P = require('../../pali.js');
  const tab = { 'i aor': [['aor 3rd', ['i, ī', 'iṃsu, uṃ']], ['aor 2nd', ['i, o', 'ittha']], ['aor 1st', ['iṃ', 'imha, imhā']]], 'ati pr': [['pr 3rd', ['ati', 'anti']], ['pr 1st', ['āmi', 'āma']]] };
  const rows = { 1: { pattern: 'i aor', stem: 'bandh' }, 2: { pattern: 'ati pr', stem: 'gacch' } };
  const dpd = { wordThai: w => P.romanToThai(w), get: (i, k) => rows[i][k], verbCells(i, form) {
    const st = rows[i].stem, out = [];
    for (const [label, cells] of tab[rows[i].pattern]) { const [tense, person] = label.split(' ');
      cells.forEach((c, k) => { if (c.split(/,\s*/).some(e => st + e === form)) out.push({ tense, person, num: k ? 'pl' : 'sg', refl: false }); }); }
    return out; } };
  const src = [/const arTh = [^\n]*/, /const bkwTh = [^\n]*/, /const VIB_CELL = [\s\S]*?\]\]\]\);/, /const VIB_HEAD = [^\n]*/, /const akhTh = [^\n]*/, /function vibCell[\s\S]*?\n\}/].map(r => html.match(r)[0]).join('\n');
  const f = new Function('P', 'dpd', src + '; return vibCell;')(P, dpd);
  assert.deepEqual(f(1, 'bandhiṃsu', '√bandh + i'), { how: 'พนฺธ + อิํสุ', note: ' (อุํ อัช., อิ อาคม, แปลง อุํ เป็น อํสุ)' });
  assert.deepEqual(f(1, 'bandhi', '√bandh + i'), { how: 'พนฺธ + อิ', note: ' (อี อัช., รัสสะเป็น อิ)' }, '3rd and 2nd sg: both อี, said once');
  assert.deepEqual(f(2, 'gacchanti', 'gaccha + ti'), { how: 'คจฺฉ + อนฺติ', note: ' (อนฺติ วัต.)' });
  assert.equal(f(2, 'gacchanti', 'gaccha'), null, 'headword not ending in + ti: no guess');
});
test('ศัพท์ในหน้านี้: an ākhyāta as ธาตุ + ปัจจัย + วิภัตติ (สํ + ปท + ย + ติ, พนฺธ + อ + อิ), the root with no √ or final พินทุ', () => {
  const P = require('../../pali.js');
  const row = { 1: { root_base: '√pad + ya > pajja' }, 2: { root_base: '√gam + a > gama > gaccha (irreg)' }, 3: { grammar: 'aor of bandhati' },
    4: { root_base: '√bandh + a > bandha' }, 5: {}, 6: { root_base: '√kar + o > karo' } };
  const dpd = { wordThai: w => P.romanToThai(w), get: (i, k) => row[i][k] || '', lemma: new Map([['bandhati', [4]]]) };
  const src = [/const arTh = [^\n]*/, /const bkwTh = [^\n]*/, /function rootIn\(i, con\)[\s\S]*?\n\}/, /const akhTh = [^\n]*/].map(r => html.match(r)[0]).join('\n');
  const f = new Function('P', 'dpd', src + '; return (i, c) => akhTh(rootIn(i, c));')(P, dpd);
  assert.equal(f(1, 'saṃ + pajja + ti'), 'สํ + ปท + ย + ติ');
  assert.equal(f(2, 'gaccha + ti'), 'คม + อ + ติ');
  assert.equal(f(3, '√bandh + i'), 'พนฺธ + อ + อิ', 'an aorist takes the วิกรณปัจจัย of its present verb');
  assert.equal(f(6, 'karo + ti'), 'กร + โอ + ติ');
  assert.equal(f(5, 'ho + ti'), 'โห + ติ', 'no ฐานธาตุ');
  assert.equal(f(5, 'a + √kar > kā + si'), 'อ + กร > กา + สิ', 'DPD\'s own ">" kept; the root still as the books write it');
  assert.ok(html.includes("const VIB_TH = new Map([['pr ti', 'ติ วัต.']"));
});
test('the word card: each row DPD\'s Roman line, and under it the สนามหลวง one in Thai (√dhar + *e > dhāre / √ธรฺ + เณ > ธาเร)', () => {
  const P = require('../../pali.js');
  const src = [/const VERB_POS = [^\n]*/, /const SFX_TH = [\s\S]*?\]\]\);/, /const TAD_TH = [^\n]*/, /const VIB_TH = [\s\S]*?\]\]\);/, /const VIB_FULL = [^\n]*/, /const vibFull = [^\n]*/,
    /const vibNote = [^\n]*/, /const BASE_SL = [\s\S]*?\]\]\);/, /const baseSub = [^\n]*/, /const FEM_A = [^\n]*/, /const KHA = [^;]*;/, /const sfxName = [\s\S]*?\n\};/, /const KITA_POS = [^\n]*/, /const sfxSub = [\s\S]*?\n\};/, /const verbSub = [^\n]*/,
    /const GROUP_SFX = [\s\S]*?\]\]\);/, /const groupSfx = [^\n]*/].map(r => html.match(r)[0]).join('\n');
  const f = new Function('P', src + '\n; return { baseSub, sfxSub, verbSub, groupSfx };')(P);
  assert.equal(f.baseSub('*e', '+'), 'เณ'); assert.equal(f.baseSub('iya', '+'), 'อิย (ย ปัจจัย, อิ อาคม)'); assert.equal(f.baseSub('īya', '+'), 'อีย (ย ปัจจัย, อี อาคม)'); assert.equal(f.baseSub('ṃa', '+'), 'ํอ (อ ปัจจัย, นิคคหิต อาคม)');
  assert.equal(f.baseSub('kāre', '>'), null, 'what it makes stays'); assert.equal(f.baseSub('ṭhā', '+'), null, 'no checked name: DPD\'s letters');
  const at = (l, pos, d, lem) => { const s = f.sfxSub(l, pos, d, lem), ts = l.split(/(\s*[+>]\s*)/); return s && ts.map((t, k) => k % 2 ? t : (s(t.trim(), (ts[k - 1] || '').trim(), k === ts.length - 1, k, ts) || t.trim())).join(''); };
  assert.equal(at('vi + hara + nta', 'prp', 'kita', 'viharanta'), 'vi + hara + อนฺต', 'a กิตก์ suffix on a verb stem'); assert.equal(at('ud + gahe + tvāna', 'abs', '', 'uggahetvāna'), 'ud + gahe + ตฺวาน'); assert.equal(at('ā + puccha + iya', 'ger', '', 'āpucchiya'), 'ā + puccha + อิย (ตูนาทิ ปัจจัย, แปลง ตูนาทิ เป็น ย, อิ อาคม)'); assert.equal(at('na > a + kāre + tvā', 'abs', '', 'akāretvā'), 'na > a + kāre + ตฺวา');
  assert.equal(at('pa + √dhā > (da)h + ita', 'pp', 'kita'), 'pa + √dhā > (da)h + อิต (ต ปัจจัย, อิ อาคม)');
  assert.equal(at('√sam > sām + aṇa + *era', 'masc', 'taddhita'), '√sam > sām + ยุ (แปลง ยุ เป็น อน, น เป็น ณ) + เณร');
  assert.equal(at('samaṇa + *era', 'masc', 'taddhita'), 'samaṇa + เณร'); assert.equal(at('sa > sā + *mī', 'masc', 'taddhita'), 'sa > sā + อามี');
  assert.equal(at('tela + *ika', 'adj', 'taddhita'), 'tela + ณิก'); assert.equal(at('paṇḍita + *ya', 'nt', 'taddhita'), 'paṇḍita + ณฺย');
  assert.equal(at('pitar > pettar + *eyya', 'masc', 'taddhita'), 'pitar > pettar + เณยฺย'); assert.equal(at('go > gav + *a', 'masc', 'taddhita'), 'go > gav + ณ');
  assert.equal(at('dhamma + ika', 'adj', 'taddhita'), 'dhamma + ณิก'); assert.equal(at('paṇḍita + ya', 'nt', 'taddhita'), 'paṇḍita + ณฺย');
  assert.equal(at('gotama + a', 'masc', 'taddhita'), 'gotama + ณ'); assert.equal(at('√dhar + ma + ika', 'adj', 'taddhita'), '√dhar + รมฺม + ณิก');
  assert.equal(at('√kar + a', 'masc', 'kita'), '√kar + อ', 'a กิตก์ a stays อ');
  assert.equal(at('na > a + √jut > jot + *aka + tta', 'nt', 'taddhita'), 'na > a + √jut > jot + ณฺวุ (แปลง ณฺวุ เป็น อก) + ตฺต');
  assert.equal(f.sfxSub('deva + putta', 'masc', ''), null, 'a compound: no names');
  assert.equal(at('√dā + ana', 'nt', 'kita'), '√dā + ยุ (แปลง ยุ เป็น อน)'); assert.equal(at('√kar > kā + tabba', 'ptp', 'kicca'), '√kar > kā + ตพฺพ');
  assert.equal(f.sfxSub('dhamma + ika', 'adj'), null, 'no root: not a กิตก์ line');
  // the names the teacher checked on 2026-12-23
  assert.equal(at('√kas + i', 'fem', 'kita', 'kasi'), '√kas + อิ'); assert.equal(at('√car + itar', 'masc', 'kita', 'caritar'), '√car + อิตรฺ (ตุ ปัจจัย, อิ อาคม)');
  assert.equal(at('√ud > od + *ana', 'masc', 'kita', 'odana'), '√ud > od + ยุ'); assert.equal(at('√ku > kav + *i', 'masc', 'kita', 'kavi'), '√ku > kav + ณิ');
  assert.equal(at('√ñā + eyya', 'ptp', 'kicca', 'ñeyya'), '√ñā + ณฺย');
  assert.equal(at('√chid + na', 'pp', 'kita', 'chinna'), '√chid + ต (แปลง ต เป็น อินฺน)'); assert.equal(at('na > a + √tar > tir + na', 'pp', 'kita', 'atiṇṇa'), 'na > a + √tar > tir + ต (แปลง ต เป็น อิณฺณ)');
  assert.equal(at('√ji + na', 'masc', 'kita', 'jina 1'), '√ji + อิน'); assert.equal(at('ā + √dī + na', 'adj', 'kita', 'ādīna'), 'ā + √dī + na', 'na in no checked word: DPD\'s letters');
  assert.equal(at('√chad + na', 'pp', 'kita', 'channa'), '√chad + ต (แปลง ต เป็น อนฺน)'); assert.equal(at('√khī + na', 'pp', 'kita', 'khīṇa'), '√khī + ต (แปลง ต เป็น อีณ)');
  assert.equal(at('pari + √pūr + na', 'pp', 'kita', 'paripuṇṇa'), 'pari + √pūr + ต (แปลง ต เป็น อิณฺณ)'); assert.equal(at('√rud + na', 'pp', 'kita', 'ruṇṇa'), '√rud + na', 'uṇṇa of a root not ปูร: no name');
  assert.equal(at('su + √var + na', 'nt', 'kita', 'suvaṇṇa'), 'su + √var + na'); assert.equal(at('√hā > hī + na', 'pp', 'kita', 'hīna'), '√hā > hī + na');
  assert.equal(at('dur + √kar + a', 'adj', 'kita', 'dukkara 1'), 'dur + √kar + ข'); assert.equal(at('su + dur + √labh + a', 'adj', 'kita', 'sudullabha'), 'su + dur + √labh + ข');
  assert.equal(at('na > a + dur + √thūl > thull + a', 'adj', 'kita', 'aduṭṭhulla'), 'na > a + dur + √thūl > thull + อ', 'not "อัน…ได้โดยยาก": อ');
  assert.equal(at('dur + √jīv + a', 'adj', 'kita', 'dujjīva'), 'dur + √jīv + อ', 'ภาวสาธนะ: อ'); assert.equal(at('su + √man + a', 'adj', 'kita', 'sumana'), 'su + √man + อ');
  assert.equal(at('dur + √kar + a + tā', 'fem', 'taddhita', 'dukkaratā'), 'dur + √kar + ข + ตา'); assert.equal(at('ni + √vas + a', 'masc', 'kita', 'nivāsa'), 'ni + √vas + อ', 'no ทุ สุ: อ');
  // round 2 (docs/suffix-names-round2.md)
  assert.equal(at('√lī > le + *aṇa', 'nt', 'kita', 'leṇa'), '√lī > le + ยุ (แปลง ยุ เป็น อน, น เป็น ณ)');
  assert.equal(at('√vac > vāc + *ā', 'fem', 'kita', 'vācā'), '√vac > vāc + ณ + อา (อิต.ปัจจัย)'); assert.equal(at('√dar > dār + *u', 'nt', 'kita', 'dāru'), '√dar > dār + ณุ');
  assert.equal(at('dalidda > dālidda + *iya', 'nt', 'taddhita', 'dāliddiya'), 'dalidda > dālidda + อิย (ณฺย ปัจจัย, อิ อาคม)');
  assert.equal(at('nara > nāra + *ī', 'fem', 'taddhita', 'nārī'), 'nara > nāra + อี');
  assert.equal(at('anu + √tap > tāp + *iya', 'ptp', 'kicca', 'anutāpiya'), 'anu + √tap > tāp + อิย (ณฺย ปัจจัย, อิ อาคม)');
  assert.equal(at('√kar + ma', 'nt', 'kita', 'kamma 1'), '√kar + รมฺม'); assert.equal(at('√dā + ma', 'masc', 'kita', 'dāma'), '√dā + ม');
  assert.equal(at('√kar > kir + iya', 'nt', 'kita', 'kiriya'), '√kar > kir + ริริย'); assert.equal(at('√aggh + iya', 'adj', 'kita', 'agghiya'), '√aggh + iya', 'ริริย on √kar only');
  assert.equal(at('√es + anā', 'fem', 'kita', 'esanā'), '√es + ยุ (แปลง ยุ เป็น อน) + อา (อิต.ปัจจัย)'); assert.equal(at('anu + √kamp + ā', 'fem', 'kita', 'anukampā'), 'anu + √kamp + อ + อา (อิต.ปัจจัย)');
  assert.equal(at('eka + ikā', 'fem', 'taddhita', 'ekikā'), 'eka + ณิก + อา (อิต.ปัจจัย)'); assert.equal(at('miga + ā', 'fem', 'taddhita', 'migā'), 'miga + อา (อิต.ปัจจัย)');
  assert.equal(at('dvi > du + ka', 'adj', 'taddhita', 'duka'), 'dvi > du + ก'); assert.equal(at('yāva + vant', 'adj', 'taddhita', 'yāvant'), 'yāva + วนฺตุ');
  assert.equal(at('√dhī + mant', 'adj', 'taddhita', 'dhīmant'), '√dhī + มนฺตุ', 'a ตัทธิต suffix on a root word: not a กิตก์ name, the ตัทธิต one');
  assert.equal(at('na > a + √chid + na + ka', 'adj', 'taddhita', 'acchinnaka'), 'na > a + √chid + ต (แปลง ต เป็น อินฺน) + ก');
  assert.equal(f.verbSub('dhāre + ti', 'pr')('ti', '+', true), 'ติ (ติ วิภัตติ วัตตมานา)');
  assert.equal(f.verbSub('√kar + i', 'aor')('i', '+', true), 'อี (อี วิภัตติ อัชชัตตนี, รัสสะเป็น อิ)');
  assert.equal(f.groupSfx('e, aya'), 'เณ, ณย'); assert.equal(f.groupSfx('ṇo, ṇā'), 'ณุ, ณา');
  for (const s of ["['หมวด/ปัจจัย', root ?", "parts(g('root_base'), () => baseSub, true)", 'const slTwo = ', ".dl-sl{", "8: 'curādigaṇa'"]) assert.ok(html.includes(s), s);
  const re = new Function('return ' + html.match(/\[(\/\\\((?!\(\?!\\\*)[^\n]*?\/), '\( \) = อักษรที่ถูกลบ'\]/)[1])();
  assert.ok(re.test('√dhā > (da)h + ita'), 'letters dropped'); assert.ok(!re.test('√kar + *e > kāre (caus)')); assert.ok(!re.test('√vac > vuc + ya > vucca (pass, irreg)'));
});
test('the word card: after the สนามหลวง line, the มูลกัจจายน์ sutta of each suffix (ทุกฺกร: ข 560; ยุ 548, แปลง ยุ เป็น อน 622)', () => {
  const src = [/const FEM_A = [^\n]*/, /const SUT_KITA = [\s\S]*?\]\]\);/, /const SUT_TAD = [\s\S]*?\]\]\);/, /const sfxSuttas = [\s\S]*?\n  return [^\n]*/].map(r => html.match(r)[0]).join('\n');
  const f = new Function(src + '\n; return sfxSuttas;')();
  assert.deepEqual(f([['ข ปัจจัย', true]]), [560]);
  assert.deepEqual(f([[['ยุ ปัจจัย, แปลง ยุ เป็น อน', 'อา (อิต.ปัจจัย)'], true]]), [237, 548, 622]);
  assert.deepEqual(f([['ณฺย ปัจจัย', true]]), [541]); assert.deepEqual(f([['ณฺย ปัจจัย, อิ อาคม', false]]), [360], 'ตัทธิต ณฺย: another sutta');
  assert.deepEqual(f([['ณ ปัจจัย', true]]), [], 'no sutta checked: no button');
  assert.deepEqual(f([['ณุ ปัจจัย', true, '√i']]), [650], 'อายุ'); assert.deepEqual(f([['ณุ ปัจจัย', true, '√bhā']]), [671], 'ภาณุ');
  assert.deepEqual(f([['ตูนาทิ ปัจจัย, แปลง ตูนาทิ เป็น ย, แปลง ภ กับ ย เป็น พฺภ', true]]), [597, 600], 'อารพฺภ');
  assert.deepEqual(f([['โต ปัจจัย', false]]), [248]); assert.deepEqual(f([['โส, แปลง นา เป็น โส', false]]), [105]); assert.deepEqual(f([['โส, แปลง สฺมา เป็น โส', false]]), [106]);
  assert.ok(html.includes("k => suttaBtns(sfxSuttas(used[k]))"));
});
test('the word card: a กิตก์ line DPD leaves open gets its last suffix from the word (paṭisaṃvedita: pati + saṃ + vede + ita), on the สนามหลวง line only', () => {
  const f = new Function([/const TAIL = [^\n]*/, /const fillTail = [\s\S]*?: null; \};/].map(r => html.match(r)[0]).join('\n') + ';return fillTail')();
  assert.equal(f('pati + saṃ + vede +', 'pp', 'paṭisaṃvedita'), 'pati + saṃ + vede + ita');
  assert.equal(f('pati + saṃ + vede +', 'abs', 'paṭisaṃvedetvā'), 'pati + saṃ + vede + tvā');
  assert.equal(f('ava + lamba +', 'prp', 'olambamāna'), 'ava + lamba + māna');
  assert.equal(f('ud + jote +', 'pr', 'ujjoteti'), null, 'not a กิตก์ form: left as it is');
  assert.equal(f('apa + √har +', 'pp', 'apahaṭa'), null, 'an end the word does not show: left as it is');
  assert.ok(html.includes("l => fillTail(l, pos, lem)"));
});
test('index.html: the page\'s own script parses (a test that takes pieces out cannot see a bracket too many)', () => {
  const big = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];
  assert.doesNotThrow(() => new Function(big));
});
test('a root may take one entry of a Thai form: √su 2 = สุ สนฺทชนิสฺสเร "ไหลไป" only, not all eight สุ; no entry twice', () => {
  const P = require('../../pali.js'), d = require('../../data/dpd-core.json'), th = require('../../data/th-roots.json'), gl = require('../../data/dpd-root-gloss.json');
  assert.deepEqual(P.matchRoot('√su 2', d.roots, th, gl).use.map(e => e[1]), ['สนฺทชนิสฺสเร']);
  assert.deepEqual(P.matchRoot('√su 2', d.roots, th, gl).prefixed, [], 'วิ บทหน้า วิขฺยาเต is another สุ');
  const v = P.matchRoot('√vand', d.roots, th, gl).use.map(e => e[1]); assert.equal(v.length, new Set(v).size);
});
