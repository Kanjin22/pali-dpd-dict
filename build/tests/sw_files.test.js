// The service worker must precache exactly the files the app needs, or the first offline start fails (cache.addAll rejects on any 404).
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const files = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);

test('service worker version is 1.10.0', () => {
  assert.match(sw, /const VERSION = 'pali-v1\.10\.0';/);
});
test('every cached file exists on disk', () => {
  for (const f of files) if (f !== './') assert.ok(fs.existsSync(path.join(root, f)), `${f} is listed in FILES but missing`);
});
test('no file is listed twice', () => {
  assert.deepStrictEqual(files.filter((f, i) => files.indexOf(f) !== i), []);
});
test('every data file and every app script is cached', () => {
  const need = [...fs.readdirSync(path.join(root, 'data')).filter(f => f.endsWith('.json')).map(f => 'data/' + f),
    ...fs.readdirSync(root).filter(f => f.endsWith('.js') && f !== 'sw.js'), 'index.html'];
  for (const f of need) assert.ok(files.includes(f), `${f} is not in FILES`);
});
test('the book files are cached', () => {
  for (const f of ['book.js', 'data/book-index.json', 'data/book-sp1.json', 'data/book-sp2.json', 'data/book-vism1.json', 'data/book-vism2.json']) assert.ok(files.includes(f), f);
});
test('the split files are cached', () => {
  for (const f of ['splits.js', 'data/splits-extra.json', 'spells.js', 'data/spells-extra.json']) assert.ok(files.includes(f), f);
});
