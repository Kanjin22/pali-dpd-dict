const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const BB = require('../build_books.js');
const config = JSON.parse(fs.readFileSync(path.join(__dirname, '../books.config.json'), 'utf8'));
const deps = BB.loadDeps();
const fxPath = n => path.join(__dirname, 'fixtures', n);
const fx = n => fs.readFileSync(fxPath(n), 'utf8');
const bar = '='.repeat(40);
const mk = (title, body) => `${bar}\n อรรถกถาบาลี เล่มที่ 9\n${title} หน้า 1 \n${bar}\n${body}\n`;

test('buildBook(sp1 fixture): ids, footnotes, unresolved rate, lemma ids in range', () => {
  const { book, report } = BB.buildBook(fx('sp1.txt'), config, deps, 'sp1.txt');
  assert.equal(book.id, 'sp1');
  assert.equal(book.short, 'สมนฺต. ๑');
  assert.equal(book.pages.length, 10);
  assert.deepEqual(book.pages[4].f, ['๑. วิ. จุลฺ. ๗/๓๗๙. ๒. ที. มหา. ๑๐/๑๗๘.']);
  assert.ok(report.none / report.forms <= 0.03);
  for (const p of book.pages) for (const i of [...p.l, ...p.s]) assert.ok(i >= 0 && i < book.lemmas.length);
  for (const p of book.pages) assert.ok(p.l.every(i => !p.s.includes(i)));
});

test('buildIndex(sp1 fixture): known words list the expected pages', () => {
  const { book } = BB.buildBook(fx('sp1.txt'), config, deps, 'sp1.txt');
  const idx = BB.buildIndex([book], config);
  assert.deepEqual(idx.books, [{ id: 'sp1', short: 'สมนฺต. ๑', title: 'สมนฺตปาสาทิกา ภาค ๑', count: 10, file: 'data/book-sp1.json', use: { tr: [7], rev: [8] } }]);
  const pages = k => idx.lem[k].sp1.slice(1);
  assert.ok(idx.lem['vinaya'].sp1[0] >= 4);
  for (const n of [2, 3, 4, 5]) assert.ok(pages('vinaya').includes(n), `vinaya p${n}`);
  for (const n of [3, 5]) assert.ok(pages('dhamma').includes(n), `dhamma p${n}`);
  assert.ok(pages('ānanda').includes(5));
  assert.ok(pages('saṅgīti').includes(7));
  for (const e of Object.values(idx.lem)) assert.ok(e.sp1.length - 1 <= 12 && e.sp1.length - 1 <= e.sp1[0]);
});

test('buildBook(sp2 fixture) repairs ฐ written as U+0080', () => {
  const { book } = BB.buildBook(fx('sp2.txt'), config, deps, 'sp2.txt');
  assert.equal(book.id, 'sp2');
  const text = book.pages.map(p => p.t).join('\n');
  assert.ok(text.includes('ฐ'));
  assert.ok(!/[€\u0080\u0090]/.test(text));
});

test('buildBook stops on an unknown title and on an unknown character', () => {
  assert.throws(() => BB.buildBook(mk('ชื่อที่ไม่มี', 'ธมฺโม'), config, deps, 'a.txt'), /title/);
  assert.throws(() => BB.buildBook(mk('วิสุทฺธิมคฺค ๑ ข้อ 0', 'ธมฺโม ฯ'), config, deps, 'a.txt'), /U\+00A0/);
});

test('buildBook is deterministic', () => {
  const a = BB.buildBook(fx('sp1.txt'), config, deps, 'x').book, b = BB.buildBook(fx('sp1.txt'), config, deps, 'x').book;
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test('main writes the book files, the index and the report; rejects the same volume twice', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'books-'));
  const rep = path.join(out, 'report.md');
  const r = BB.main(['--out', out, '--report', rep, fxPath('sp2.txt'), fxPath('sp1.txt')], deps);
  assert.equal(r.code, 0);
  for (const f of ['book-sp1.json', 'book-sp2.json', 'book-index.json']) assert.ok(fs.statSync(path.join(out, f)).size > 100, f);
  const idx = JSON.parse(fs.readFileSync(path.join(out, 'book-index.json'), 'utf8'));
  assert.deepEqual(idx.books.map(b => b.id), ['sp1', 'sp2']);
  assert.ok(fs.readFileSync(rep, 'utf8').includes('sp1'));
  assert.throws(() => BB.main(['--out', out, '--report', rep, fxPath('sp1.txt'), fxPath('sp1.txt')], deps), /duplicate/);
});

// ---- teacher corrections of printed typos (1.6.0) ----
const Spells = require('../../spells.js');
const B = require('../../book.js');
const P = require('../../pali.js');
const TYPO = 'mahākaruṇikassa', RIGHT = 'mahākāruṇikassa';
const spellsWith = obj => { const s = Spells.create({ load: () => ({}), save() {} }); s.setTeacher(obj); return s; };
const mkPages = (pages, title = config[0].match) => pages.map(([n, body]) => `${bar}\n อรรถกถาบาลี เล่มที่ 1\n${title} หน้า ${n} \n${bar}\n${body}\n`).join('');

test('a teacher correction makes the build list the intended word', () => {
  const text = fx('sp1.txt');   // page 1 prints นโม มหากรุณิกสฺส ตสฺส ฯ
  const fixed = BB.buildBook(text, config, { ...deps, spells: spellsWith({ [TYPO]: RIGHT }) }, 'sp1.txt');
  const i = fixed.book.lemmas.indexOf('mahākāruṇika');
  assert.ok(i >= 0, 'lemma listed');
  assert.ok(fixed.book.pages[0].l.includes(i), 'as a direct hit of page 1');
  assert.ok(!fixed.book.pages[0].s.includes(i));
  for (const pg of fixed.book.pages) assert.ok(pg.l.every(x => !pg.s.includes(x)), 'l and s stay apart');
  const plain = BB.buildBook(text, config, { ...deps, spells: undefined }, 'sp1.txt');
  assert.ok(!plain.book.lemmas.includes('mahākāruṇika'));
  assert.equal(fixed.report.ok, plain.report.ok + 1);
  assert.equal(fixed.report.split, plain.report.split - 1);
  const idx = BB.buildIndex([fixed.book], config);
  assert.ok(idx.lem['mahākāruṇika'].sp1.slice(1).includes(1), 'the index points at page 1');
});

test('buildBook stays deterministic with corrections', () => {
  const d = { ...deps, spells: spellsWith({ [TYPO]: RIGHT }) };
  assert.equal(JSON.stringify(BB.buildBook(fx('sp1.txt'), config, d, 'x').book), JSON.stringify(BB.buildBook(fx('sp1.txt'), config, d, 'x').book));
});

test('loadDeps reads the teacher file; a missing or broken file means no corrections', () => {
  assert.deepEqual(BB.loadDeps().spells.get(TYPO), { to: RIGHT, src: 'teacher' });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deps-'));
  for (const f of ['dpd-core.json', 'dpd-decon.json', 'dpd-freq.json']) fs.symlinkSync(path.join(__dirname, '../../data', f), path.join(dir, f));
  assert.equal(BB.loadDeps(dir).spells.get(TYPO), null);                       // no file
  fs.writeFileSync(path.join(dir, 'spells-extra.json'), 'not json');
  assert.equal(BB.loadDeps(dir).spells.get(TYPO), null);                       // broken file
  fs.writeFileSync(path.join(dir, 'spells-extra.json'), '[1,2]');
  assert.equal(BB.loadDeps(dir).spells.get(TYPO), null);                       // wrong shape
});

const NONSENSE = 'ฎฎฎฎฎ';   // ḍaḍaḍaḍaḍa: not a word, and no way to cut it
test('noneList entries carry the pages of the word, at most eight', () => {
  const pages = [[1, `${NONSENSE} ธมฺโม`], [2, `ธมฺโม ${NONSENSE}`], [3, NONSENSE]];
  for (let n = 4; n <= 10; n++) pages.push([n, NONSENSE]);
  const { report } = BB.buildBook(mkPages(pages), config, deps, 'a.txt');
  const e = report.noneList.find(x => x[0] === B.forms(NONSENSE)[0]);
  assert.ok(e, 'the nonsense word is unresolved');
  assert.equal(e[1], 10);
  assert.deepEqual(e[2], [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('main writes unresolved.csv next to the report: BOM, header, one row per unresolved word with its pages', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'books-')), rep = path.join(out, 'report.md'), src = path.join(out, 'a.txt');
  fs.writeFileSync(src, mkPages([[1, `${NONSENSE} ธมฺโม`], [2, NONSENSE]]));
  BB.main(['--out', out, '--report', rep, src], deps);
  const csv = fs.readFileSync(path.join(out, 'unresolved.csv'), 'utf8');
  assert.ok(csv.startsWith('﻿book,thai,roman,count,pages\n'));
  const form = B.forms(NONSENSE)[0];
  assert.ok(csv.split('\n').includes(`${config[0].id},${P.romanToThai(form)},${form},2,1 2`), csv);
});

test('the shipped data: sp1 page 1 lists mahākāruṇika and the index points at page 1', () => {
  const D = n => JSON.parse(fs.readFileSync(path.join(__dirname, '../../data', n), 'utf8'));
  const b = D('book-sp1.json'), i = b.lemmas.indexOf('mahākāruṇika');
  assert.ok(i >= 0 && b.pages[0].l.includes(i));
  assert.ok(D('book-index.json').lem['mahākāruṇika'].sp1.slice(1).includes(1));
});

test('main refuses to write the app data from some of the volumes', () => {
  assert.throws(() => BB.main([fxPath('sp1.txt')], deps), /missing: dhp1/);
});
