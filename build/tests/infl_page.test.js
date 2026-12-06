// "ตารางแจก" page: the choices it offers for a typed word, run with the real DPD data
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { dpd } = require('../build_books.js').loadDeps();
const P = require('../../pali.js');
const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const tables = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/dpd-tables.json'), 'utf8'));
const hasTable = i => !!(tables[dpd.get(i, 'pattern')] && dpd.get(i, 'stem') !== '-');
const code = html.match(/const ifHits = [\s\S]*?return \[\.\.\.by\.values\(\)\]; \};/)[0];
const ifHits = new Function('dpd', 'P', 'hasTable', code + '\nreturn ifHits;')(dpd, P, hasTable);
const heads = w => ifHits(P.thaiToRoman(w)).map(h => P.cleanLemma(dpd.get(h.i, 'lemma_1')) + ' ' + dpd.get(h.i, 'pos'));

test('ตารางแจก: a declined form gives its headword, one choice per table (ธมฺม has many meanings, one table)', () => {
  const d = heads('ธมฺมสฺส');
  assert.equal(d[0], 'dhamma masc');
  assert.equal(d.filter(x => x === 'dhamma masc').length, 1);
  assert.ok(heads('ปุริสสฺส').includes('purisa masc'));
  assert.ok(heads('คจฺฉติ')[0].startsWith('gacchati'));
});
test('ตารางแจก: a word that does not decline has no table', () => {
  assert.deepEqual(heads('ปน'), []);
});
test('ตารางแจก: button and page are there', () => {
  for (const s of ['id="openInfl"', 'function inflOpen()', "view.k === 'infl' ? inflShow()", 'data-ifall']) assert.ok(html.includes(s), s);
});
test('tool pages fold the search leaf away; a magnifier brings it back; the title goes home', () => {
  assert.ok(html.includes('body:not(.sopen):has(#bkTitle,.tp,#bkPick,.bk-nav,.nosrch) :is(.leaf,#status){display:none}'));
  assert.ok(html.includes('<h2 class="nosrch"><span>บุ๊กมาร์ก'), 'the bookmark page has no search box');
  for (const x of ['id="cdOpen"', 'function cardsShow()', "view.k === 'cards' ? cardsShow()"]) assert.ok(html.includes(x), x);   // บัตรคำ from the bookmarks
  for (const t of ['ตารางธาตุ', 'ตารางแจกวิภัตติ / อาขยาต', 'คำที่มาจากธาตุ', 'ตัวช่วยอ่าน', 'ศัพท์วิเคราะห์']) assert.ok(html.includes(`<h2 class="tp"><span>${t}`), t);
  assert.equal((html.match(/\$\{TSRCH\}<\/h2>/g) || []).length, 5);
  assert.ok(html.includes('id="goHome"'));
});

// a word the student puts together: root + suffix ("กร+โอ"), the rest of the table filled in from DPD
const made = q => { const c = dpd.compose(q.split('+').map(P.thaiToRoman)); return c && [...new Set(c.hits.map(i => P.cleanLemma(dpd.get(i, 'lemma_1'))))]; };
test('ตารางแจก: root + suffix gives the verb built so; the root as Thai books write it; prefixes before the root', () => {
  assert.equal(made('กร+โอ')[0], 'karoti');
  assert.equal(made('กรฺ+โอ')[0], 'karoti');
  assert.deepEqual(made('อธิ+กร+โอ'), ['adhikaroti']);
  assert.deepEqual(made('คมุ+อ'), ['gacchati']);
  assert.deepEqual(made('จุร+เณ'), ['coreti'], 'เณ is DPD\'s *e');
  assert.deepEqual(made('กร+ณาเป'), ['kārāpeti']);
  assert.equal(made('ภุช+อ')[0], 'bhuñjati', 'the niggahita is an อาคม, not part of the suffix');
  assert.equal(made('กร+ต')[0], 'kata', 'a kita: √kar + ta, the participle first');
});
test('ตารางแจก: a suffix the root does not take gives none, and the ones it does take', () => {
  const c = dpd.compose(['pac', 'o']);
  assert.deepEqual(c.hits, []);
  assert.ok(c.other.some(([s, i]) => s === 'a' && P.cleanLemma(dpd.get(i, 'lemma_1')) === 'pacati'));
  assert.equal(P.signThai('*e'), 'เณ'); assert.equal(P.signThai('*āpe'), 'ณาเป');
  assert.equal(dpd.compose(['xyz', 'o']), null);
  assert.ok(html.includes("raw.includes('+')") && html.includes('dpd.compose(parts)'));
});
