// data/grammar-links.json: every key is a real cell ending of its DPD table, every sutta a page of its book
const test = require('node:test'), assert = require('node:assert');
const path = require('path'), root = path.join(__dirname, '..', '..');
const g = require(path.join(root, 'data/grammar-links.json')), tables = require(path.join(root, 'data/dpd-tables.json'));
const { SUTTAS, ref } = require(path.join(root, 'build/grammar_links.js')), B = require(path.join(root, 'book.js'));

test('grammar links are built from build/grammar_links.js', () => {
  for (const [pat, t] of Object.entries(SUTTAS)) for (const [k, l] of Object.entries(t)) assert.deepStrictEqual(g.pat[pat][k], l.map(x => ref(x).join(':')), `${pat} ${k}`);
  assert.deepStrictEqual(Object.keys(g.pat), Object.keys(SUTTAS));
});
test('each key is an ending in its table', () => {
  for (const [pat, keys] of Object.entries(g.pat)) {
    const t = tables[pat]; assert.ok(t, pat);
    for (const k of Object.keys(keys)) {
      const [, label, num, end] = k.match(/^(.+) (sg|pl) (\S+)$/) || [];
      const row = t.r.find(r => r[0] === label), col = t.c.findIndex(c => c.trim().split(/\s+/).pop() === num);
      assert.ok(row && col >= 0, `${pat}: ${k}`);
      assert.ok(row[1][col].split(/,\s*/).includes(end), `${pat}: ${k} not in ${row[1][col]}`);
    }
  }
});
test('each sutta is in its book, with its heading', () => {
  const books = {};
  for (const keys of Object.values(g.pat)) for (const list of Object.values(keys)) for (const r of list) {
    const [bk, n] = r.split(':'); assert.ok(B.abbrOf(bk), bk);
    const b = books[bk] || (books[bk] = require(path.join(root, `data/book-${bk}.json`)));
    assert.ok(b.pages.some(p => p.n === +n), r); assert.ok(g.head[r], r);
  }
});
test('each example of a note is on its page', () => {
  for (const [pat, ns] of Object.entries(g.notes || {})) for (const n of ns) {
    for (const [w, , bk, pg, q] of [...n.ex, ...(n.ex2 || [])]) {
      const b = require(path.join(root, `data/tipi/${bk.slice(3)}.json`)), p = b.pages.find(p => p.n === pg);
      assert.ok(p && p.t.toLowerCase().includes(q), `${w} on ${bk} ${pg}`);
    }
  }
});
