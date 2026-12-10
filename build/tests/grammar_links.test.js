// data/grammar-links.json: every key is a real cell ending of its DPD table, every sutta a page of its book
const test = require('node:test'), assert = require('node:assert');
const path = require('path'), root = path.join(__dirname, '..', '..');
const g = require(path.join(root, 'data/grammar-links.json')), tables = require(path.join(root, 'data/dpd-tables.json'));
const { build } = require(path.join(root, 'build/grammar_links.js')), B = require(path.join(root, 'book.js'));

test('grammar links are built from build/grammar_links.js', () => {
  const b = build(tables); assert.deepStrictEqual(g.pat, b.pat); assert.deepStrictEqual(g.notes, b.notes);
});
const cellOk = (pat, k) => {
  const t = tables[pat]; assert.ok(t, pat);
  const col = [...t.c].sort((a, b) => b.length - a.length).find(c => k.includes(` ${c.trim()} `)); assert.ok(col, `${pat}: ${k}`);
  const [label, end] = k.split(` ${col.trim()} `), row = t.r.find(r => r[0] === label);
  assert.ok(row, `${pat}: ${k}`); assert.ok(row[1][t.c.indexOf(col)].split(/,\s*/).includes(end), `${pat}: ${k}`);
};
test('each key is an ending in its table', () => {
  for (const [pat, keys] of Object.entries(g.pat)) for (const k of Object.keys(keys)) cellOk(pat, k);
  for (const [pat, ns] of Object.entries(g.notes)) for (const n of ns) for (const k of n.cells) cellOk(pat, k);
});
test('each sutta is in its book, with its heading', () => {
  const books = {}, refs = [...Object.values(g.pat).flatMap(t => Object.values(t).flat()), ...Object.values(g.notes).flat().flatMap(n => (n.suttas || []).map(x => 'kacc:' + x))];
  for (const r of refs) {
    const [bk, n] = r.split(':'); assert.ok(B.abbrOf(bk), bk);
    const b = books[bk] || (books[bk] = require(path.join(root, `data/book-${bk}.json`)));
    assert.ok(b.pages.some(p => p.n === +n), r); assert.ok(g.head[r], r);
  }
});
test('each example of a note is on its page', () => {
  for (const ns of Object.values(g.notes)) for (const n of ns) for (const [w, , bk, pg, q] of [...n.ex, ...(n.ex2 || [])]) {
    const b = require(path.join(root, `data/tipi/${bk.slice(3)}.json`)), p = b.pages.find(p => p.n === pg);
    assert.ok(p && p.t.toLowerCase().includes(q), `${w} on ${bk} ${pg}`);
  }
});
