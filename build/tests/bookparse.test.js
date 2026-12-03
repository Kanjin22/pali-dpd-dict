const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const B = require('../bookparse.js');
const fx = n => fs.readFileSync(path.join(__dirname, 'fixtures', n), 'utf8');
const bar = '='.repeat(40);
const mk = specs => specs.map(([title, n]) => `${bar}\n อรรถกถาบาลี เล่มที่ 9\n${title} หน้า ${n} \n${bar}\n  ธมฺโม ฯ\n`).join('');

test('repairLegacy maps €, U+0080 to ฐ and U+0090 to ญ and normalises CRLF', () => {
  assert.equal(B.repairLegacy('€า\u0090า\u0080'), 'ฐาญาฐ');
  assert.equal(B.repairLegacy('ก\r\nข'), 'ก\nข');
});

test('assertKnownChars accepts Thai, digits, quotes and rejects others naming code and place', () => {
  assert.doesNotThrow(() => B.assertKnownChars('ธมฺโม ฯ ๑- “x” …', 't'));
  assert.throws(() => B.assertKnownChars('ก ข', 'sp9 p4'), /U\+00A0.*sp9 p4/);
});

test('parseBook reads the sp1 fixture: title, 10 consecutive pages, repaired text', () => {
  const b = B.parseBook(fx('sp1.txt'), 'sp1.txt');
  assert.equal(b.title, 'วินยฏฺฐกถา (สมนฺตปาสาทิกา ๑)');
  assert.equal(b.pages.length, 10);
  assert.equal(b.pages[0].n, 1);
  assert.equal(b.pages[9].n, 10);
  const all = b.pages.flatMap(p => p.lines).join('\n');
  assert.ok(!/[€\u0090\u0080]/.test(all));
  assert.ok(all.includes('ฐ') && all.includes('ญ'));
});

test('parseBook repairs U+0080 in the sp2 fixture (title and body)', () => {
  const b = B.parseBook(fx('sp2.txt'), 'sp2.txt');
  assert.equal(b.title, 'วินยฏฺฐกถา (สมนฺตปาสาทิกา ๒)');
  assert.equal(b.pages.length, 3);
  assert.ok(!/[€\u0090\u0080]/.test(b.pages.flatMap(p => p.lines).join('\n')));
});

test('parseBook reads the vism1 fixture title', () => {
  assert.equal(B.parseBook(fx('vism1.txt'), 'vism1.txt').title, 'วิสุทฺธิมคฺค ๑ ข้อ 0');
});

test('parseBook rejects a gap, a duplicate, mixed titles and a file without headers', () => {
  assert.throws(() => B.parseBook(mk([['ก', 1], ['ก', 2], ['ก', 4]]), 'x'), /page 2/);
  assert.throws(() => B.parseBook(mk([['ก', 1], ['ก', 2], ['ก', 2]]), 'x'), /page 2/);
  assert.throws(() => B.parseBook(mk([['ก', 1], ['ข', 2]]), 'x'), /title/);
  assert.throws(() => B.parseBook('ไม่มีหัว\n', 'x'), /header/);
});

test('pageParts separates footnote lines from the body', () => {
  const sp1 = B.parseBook(fx('sp1.txt'), 'sp1.txt');
  assert.deepEqual(B.pageParts(sp1.pages[4].lines).notes, ['๑. วิ. จุลฺ. ๗/๓๗๙. ๒. ที. มหา. ๑๐/๑๗๘.']);
  const vi = B.parseBook(fx('vism1.txt'), 'vism1.txt');
  const p3 = B.pageParts(vi.pages[2].lines);
  assert.deepEqual(p3.notes, ['๑. ขุ. ธ. ๒๕/๕๑ ฯ ๒. ขุ. ธ. ๒๕/๖๕ ฯ ๓. สํ. ส. ๑๕/๗๘ ฯ', '๔. สํ. ส. ๑๕/๗๔ ฯ']);
  assert.ok(p3.body.every(l => !/^\s*@/.test(l)));
  assert.notEqual(p3.body[p3.body.length - 1].trim(), '');
});

test('parseBook accepts wide spaces and a changing section number, and drops the bars between the pieces of a volume', () => {
  const b = B.parseBook(`${bar}\n  ก  เล่มที่  9\nมงฺคล  ๑  ข้อ  0  หน้า  1  \n${bar}\n  ธมฺโม ฯ\n\n${'='.repeat(50)}\n\n\n${bar}\n ก\n มงฺคล ๑ ข้อ 2 หน้า 2 \n${bar}\n  สงฺโฆ ฯ\n`, 'x');
  assert.equal(b.title, 'มงฺคล ๑ ข้อ 0');
  assert.deepEqual(b.pages.map(p => p.lines.filter(l => l.trim())), [['  ธมฺโม ฯ'], ['  สงฺโฆ ฯ']]);
});
