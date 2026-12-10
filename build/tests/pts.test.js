// The PTS Pāli–English data: only safe tags, and the keys the app looks up are there.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const { clean } = require('../build_pts.js');
const pts = JSON.parse(fs.readFileSync(path.join(root, 'data', 'pts.json'), 'utf8'));

test('clean keeps bold, italic and breaks, and drops links, pictures and page numbers', () => {
  assert.strictEqual(clean('<p><b>Kusala</b> <a href="x">see</a> <img src="y.png" /> <a id="pre224" href="#pre224"><span class="f2"><b>{224}</b></span></a><br />good</p>'),
    '<p><b>Kusala</b> see <br>good</p>');
});
test('the file holds only the allowed tags, with no attributes', () => {
  const bad = new Set();
  for (const v of Object.values(pts.e)) for (const m of v.matchAll(/<\/?([^>]*)>/g)) if (!/^(b|i|br|p|sup|sub|hr)$/.test(m[1])) bad.add(m[1]);
  assert.deepStrictEqual([...bad], []);
});
test('common headwords are there, and the licence is named', () => {
  for (const k of ['dhamma', 'kusala', 'karoti', 'saṃsāra', 'bhikkhu']) assert.ok(pts.e[k], k);
  assert.match(pts.license, /Pali Text Society/);
  assert.match(pts.license, /by-nc\/3\.0/);
});
test('the service worker keeps it offline after the first opening', () => {
  assert.match(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), /\(book-\[a-z0-9\]\+\|pts\|tipi\\\/\[a-z0-9\]\+\)\\\.json/);
});
