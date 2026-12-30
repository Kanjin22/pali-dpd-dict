// The service worker must precache exactly the files the app needs, or the first offline start fails (cache.addAll rejects on any 404).
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const files = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);

test('service worker version is 1.75.2', () => {
  assert.match(sw, /const VERSION = 'pali-v1\.75\.2';/);
});
test('every cached file exists on disk', () => {
  for (const f of files) if (f !== './') assert.ok(fs.existsSync(path.join(root, f)), `${f} is listed in FILES but missing`);
});
test('no file is listed twice', () => {
  assert.deepStrictEqual(files.filter((f, i) => files.indexOf(f) !== i), []);
});
// books that are kept only when a reader opens them, so that the first visit stays small
const ON_OPEN = ['abhi', 'dhp1', 'dhp2', 'dhp3', 'dhp4', 'dhp5', 'dhp6', 'dhp7', 'dhp8', 'mg1', 'mg2', 'kacc', 'rupa', 'mogg', 'sdpm', 'sddm', 'sdsm', 'vet', 'sp3', 'yoj1', 'yoj2', 'ayoj1', 'ayoj2', 'ayoj3', 'vmt1', 'vmt2'].map(id => `data/book-${id}.json`);
ON_OPEN.push('data/pts.json');      // the PTS dictionary too: loaded when it is first opened
test('the books kept on opening are on disk and not in FILES', () => {
  for (const f of ON_OPEN) { assert.ok(fs.existsSync(path.join(root, f)), f); assert.ok(!files.includes(f), f); }
});
test('every other data file and every app script is cached', () => {
  const need = [...fs.readdirSync(path.join(root, 'data')).filter(f => f.endsWith('.json')).map(f => 'data/' + f).filter(f => !ON_OPEN.includes(f)),
    ...fs.readdirSync(root).filter(f => f.endsWith('.js') && f !== 'sw.js'), 'index.html'];
  for (const f of need) assert.ok(files.includes(f), `${f} is not in FILES`);
});
test('the book files are cached', () => {
  for (const f of ['book.js', 'data/book-index.json', 'data/book-sp1.json', 'data/book-sp2.json', 'data/book-vism1.json', 'data/book-vism2.json']) assert.ok(files.includes(f), f);
});
test('the split files are cached', () => {
  for (const f of ['splits.js', 'words.js', 'data/words.txt', 'spells.js', 'data/spells-extra.json']) assert.ok(files.includes(f), f);
});
test('the version at the foot of the page is the service worker version', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '../../index.html'), 'utf8');
  const v = sw.match(/const VERSION = 'pali-v([\d.]+)'/)[1];
  assert.ok(html.includes(`$('#ver').textContent = 'เวอร์ชัน ${v}'`), 'footer shows ' + v);
});
test('the verse-making tables (คลังฉันท์) are cached and their file is there', () => {
  assert.ok(files.includes('data/chanda.json'));
  assert.ok(files.includes('data/chanda-vev.json'));
  const T = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../../data/chanda.json'), 'utf8'));
  assert.ok(T.length >= 8 && T.every(t => t.name && t.blocks.length));
  assert.ok(T.some(t => t.blocks.some(b => b.tb && b.pc && b.pc.length)), 'some table has Pali columns');
});
