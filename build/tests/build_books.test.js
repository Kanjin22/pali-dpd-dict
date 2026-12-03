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
  assert.deepEqual(idx.books, [{ id: 'sp1', short: 'สมนฺต. ๑', title: 'สมนฺตปาสาทิกา ภาค ๑', count: 10, file: 'data/book-sp1.json' }]);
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
