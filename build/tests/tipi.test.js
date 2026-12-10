'use strict';
// The CST Tipiṭaka volumes (build/cst_tipitaka.js): data/tipi-index.json and data/tipi/*.json
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { convert } = require('../cst_tipitaka.js');
const B = require('../../book.js');

const root = path.join(__dirname, '..', '..');
const idx = JSON.parse(fs.readFileSync(path.join(root, 'data', 'tipi-index.json'), 'utf8'));

test('every volume of the list has its file, under 20 MiB, and one id', () => {
  assert.strictEqual(idx.books.length, 217);
  assert.strictEqual(new Set(idx.books.map(b => b.id)).size, idx.books.length);
  for (const b of idx.books) {
    assert.match(b.id, /^tp-[a-z0-9]+$/);
    assert.strictEqual(b.file, `data/tipi/${b.id.slice(3)}.json`);   // where index.html's bkLoad looks
    assert.ok(fs.statSync(path.join(root, b.file)).size < 20 * 1024 * 1024, b.file);
    assert.ok(idx.sections.some(s => s.k === b.sec), b.id);
  }
});
test('names in one zone are not given twice', () => {
  const seen = new Set();
  for (const b of idx.books) { const k = b.sec + '|' + b.title; assert.ok(!seen.has(k), k); seen.add(k); }
});
test('pages: paragraphs at an indent of 4, verses at 12; headings and variant readings in Thai script', () => {
  const xml = `<body><p rend="nikaya">Khuddakanikāye</p><head rend="chapter">1. Uragasuttaṃ</head>
    <p rend="hangnum"><hi rend="paranum">1</hi><hi rend="dot">.</hi></p>
    <p rend="gatha1">Yo uppatitaṃ vineti kodhaṃ<note>kopaṃ (sī.)</note>,</p><pb ed="M" n="1.0002" />
    <p rend="bodytext">Atha kho bhagavā</p></body>`;
  const { heads, toc, pages } = convert(xml);
  assert.strictEqual(heads.nikaya, 'khuddakanikāye');
  assert.deepStrictEqual(toc, [{ t: '1. อุรคสุตฺตํ', n: 1, lv: 1 }]);
  assert.strictEqual(pages.length, 1);   // fewer than 3 page breaks: cut by length, all on one page here
  assert.deepStrictEqual(B.blocks(pages[0].t, false).map(b => b.k), ['p', 'p', 'p', 'v', 'p']);
  assert.deepStrictEqual(pages[0].f, ['โกปํ (สี.)']);
});
test('the page lists of the headwords (build/tipi_concord.js) belong to these DPD rows and these volumes', () => {
  const core = JSON.parse(fs.readFileSync(path.join(root, 'data', 'dpd-core.json'), 'utf8'));
  const P = require('../../pali.js'), dpd = new P.DPD(core);
  const { SHARDS } = require('../tipi_concord.js');
  assert.strictEqual(fs.readdirSync(path.join(root, 'data', 'tipi-concord')).length, SHARDS);
  for (const n of [0, 7, SHARDS - 1]) {
    const sh = JSON.parse(fs.readFileSync(path.join(root, 'data', 'tipi-concord', n + '.json'), 'utf8'));
    for (const [i, [lemma, ...vols]] of Object.entries(sh)) {
      assert.strictEqual(+i % SHARDS, n);
      assert.strictEqual(lemma, dpd.get(+i, 'lemma_1'), `row ${i}: rebuild with node build/tipi_concord.js`);
      for (const [v, c, ...pages] of vols) { assert.ok(idx.books[v], `volume ${v}`); assert.ok(c >= pages.length && pages.length >= 1 && pages.length <= 3); }
    }
  }
});
