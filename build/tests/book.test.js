const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const P = require('../../pali.js');
const { Decon } = require('../../decon.js');
const BP = require('../bookparse.js');
const B = require('../../book.js');
const D = n => JSON.parse(fs.readFileSync(path.join(__dirname, '../../data', n), 'utf8'));
const dpd = new P.DPD(D('dpd-core.json'));
const decon = new Decon(dpd, D('dpd-decon.json'), D('dpd-freq.json'));
const fx = n => BP.parseBook(fs.readFileSync(path.join(__dirname, 'fixtures', n), 'utf8'), n);
const sp1 = fx('sp1.txt');
const body = (book, i) => BP.pageParts(book.pages[i].lines).body;

test('resolveJoins appends the first word of the next line and drops the * marker', () => {
  assert.deepEqual(B.resolveJoins(['  เอเกนูนปญฺจ-', '  *อรหนฺตสตานิ อุจฺจินีติ ฯ']), ['  เอเกนูนปญฺจอรหนฺตสตานิ', '  อุจฺจินีติ ฯ']);
  assert.deepEqual(B.resolveJoins(['ก-', '*ข-', '*ค ง']), ['กขค', 'ง']);
  assert.deepEqual(B.resolveJoins(['            --------', '   นโม']), ['            --------', '   นโม']);
});

test('toRoman leaves ฯเปฯ alone and lowercases', () => {
  assert.equal(B.toRoman('ธมฺโม'), 'dhammo');
  assert.equal(B.toRoman('ฯเปฯ'), 'ฯเปฯ');
});

test('forms lists the roman words of a page in order and ignores ฯเปฯ and empty text', () => {
  const f = B.forms(B.resolveJoins(body(sp1, 4)).join('\n'));
  assert.deepEqual(f.slice(0, 8), ['pañcasatikasaṅgītikkhandhake', 'vuttā', 'nidānakosallatthaṃ', 'pana', 'idhāpi', 'iminā', 'nayena', 'veditabbā']);
  assert.deepEqual(B.forms('ฯเปฯ'), []);
  assert.deepEqual(B.forms(''), []);
});

test('blocks builds paragraphs, verse lines and rules; faithful view keeps printed lines', () => {
  assert.ok(B.blocks(body(sp1, 0).join('\n'), false).some(b => b.k === 'rule'));
  const b5 = B.blocks(body(sp1, 4).join('\n'), false);
  assert.deepEqual(b5.slice(0, 3).map(b => b.k), ['p', 'v', 'p']);
  assert.equal(b5[1].t, 'พาหิรนิทานวณฺณนา');
  const f5 = B.blocks(body(sp1, 4).join('\n'), true);
  assert.ok(f5.length > b5.length && f5.every(b => b.k === 'line' && typeof b.ind === 'number'));
  assert.deepEqual(B.blocks('', false), []);
});

test('analyse and lemmaKeys: direct hit, split-only form, unknown form', () => {
  assert.deepEqual(B.lemmaKeys(dpd, B.analyse(dpd, decon, 'dhammo')), { direct: ['dhamma'], viaSplit: [] });
  const all = sp1.pages.flatMap((_, i) => B.forms(B.resolveJoins(body(sp1, i)).join('\n')));
  const splitOnly = all.map(f => B.analyse(dpd, decon, f)).find(i => !i.hits.length && i.split);
  assert.ok(splitOnly, 'fixture has a split-only form');
  const k = B.lemmaKeys(dpd, splitOnly);
  assert.deepEqual(k.direct, []);
  assert.ok(k.viaSplit.length >= 2);
  const none = B.analyse(dpd, decon, 'etka');
  assert.equal(none.hits.length, 0);
  assert.deepEqual(B.lemmaKeys(dpd, none), { direct: [], viaSplit: [] });
});

test('clampPage accepts Thai/Arabic digits, clamps, and returns null for junk', () => {
  const book = { pages: Array.from({ length: 630 }, (_, i) => ({ n: i + 1 })) };
  for (const bad of ['abc', '', '5.7', '-3']) assert.equal(B.clampPage(book, bad), null, bad);
  assert.equal(B.clampPage(book, '๑๒'), 12);
  assert.equal(B.clampPage(book, '0'), 1);
  assert.equal(B.clampPage(book, '99999'), 630);
  assert.equal(B.clampPage(book, ' 7 '), 7);
});

test('pageOf, firstPages, pagesFor on a small book and index', () => {
  const book = { lemmas: ['a', 'b'], pages: [{ n: 3, l: [0], s: [] }, { n: 4, l: [1], s: [0] }] };
  assert.equal(B.pageOf(book, 4).n, 4);
  assert.equal(B.pageOf(book, 5), null);
  assert.equal(B.pageOf(book, 3.5), null);
  assert.deepEqual([...B.firstPages(book)], [['a', 3], ['b', 4]]);
  const idx = { books: [{ id: 'x', short: 'X' }, { id: 'y', short: 'Y' }], lem: { a: { y: [2, 3, 4], x: [1, 9] } } };
  assert.deepEqual(B.pagesFor(idx, 'a'), [{ id: 'x', short: 'X', total: 1, pages: [9] }, { id: 'y', short: 'Y', total: 2, pages: [3, 4] }]);
  assert.deepEqual(B.pagesFor(idx, 'zzz'), []);
  assert.deepEqual(B.pagesFor(idx, 'constructor'), []);
  assert.deepEqual(B.pagesFor(idx, '__proto__'), []);
});

test('thaiNum writes Thai numerals', () => {
  assert.equal(B.thaiNum(630), '๖๓๐');
});

// ---- user and teacher splits win over the splitter ----
const stub = (form, parts, src = 'mine') => ({ get: f => (f === form ? { parts, src } : null) });

test('analyse uses a split from the store instead of the splitter', () => {
  const info = B.analyse(dpd, decon, 'asambudhaṃ', stub('asambudhaṃ', ['a', 'sambudhaṃ']));
  assert.deepEqual(info.split.parts, ['a', 'sambudhaṃ']);
  assert.equal(info.split.src, 'mine');
  assert.equal(info.hits.length, 0);
  assert.deepEqual(B.analyse(dpd, decon, 'asambudhaṃ').split.parts, ['asaṃ', 'budhaṃ']);   // without a store: unchanged
  assert.equal(B.analyse(dpd, decon, 'asambudhaṃ', stub('other', ['x', 'y'])).split.src, 'auto');
});

test('a store split also replaces DPD hits for a word the dictionary knows', () => {
  assert.ok(B.analyse(dpd, decon, 'dhammo').hits.length > 0);
  const info = B.analyse(dpd, decon, 'dhammo', stub('dhammo', ['dhamma', 'o'], 'teacher'));
  assert.equal(info.hits.length, 0);
  assert.equal(info.split.src, 'teacher');
});

test('lemmaKeys follows the stored split and skips parts that are not in DPD', () => {
  const info = B.analyse(dpd, decon, 'asambudhaṃ', stub('asambudhaṃ', ['xyzq', 'sambudhaṃ']));
  assert.deepEqual(B.lemmaKeys(dpd, info), { direct: [], viaSplit: ['sambudha'] });
  const none = B.analyse(dpd, decon, 'asambudhaṃ', stub('asambudhaṃ', ['xyzq', 'qqq']));
  assert.deepEqual(B.lemmaKeys(dpd, none), { direct: [], viaSplit: [] });
});
