#!/usr/bin/env node
/* Where each DPD headword is in the Tipiṭaka volumes of the app (data/tipi/, build/cst_tipitaka.js): the volumes, how often
   in each, and its first pages there. The app shows it under "พบในพระไตรปิฎก" (the counts of DPD), its pages a tap away.
   Usage: node build/tipi_concord.js        (after build/build_dpd.py or build/cst_tipitaka.js: the row numbers and the
                                             volumes must be those of data/)
   A word is counted where it stands as the headword or one of its inflected forms (DPD's tables), as the app's search finds
   it; a word joined to the next by sandhi (อยุตฺตนฺติ) is not, so the counts can be lower than DPD's.
   Out: data/tipi-concord/<n>.json, n = row % SHARDS: { row: [lemma, [volume, count, page, page, page], ...] }, volume the
   place in data/tipi-index.json. The app loads one file when the person opens the counts; the lemma tells it the file
   belongs to these DPD rows. */
'use strict';
const fs = require('fs'), path = require('path');
const P = require('../pali.js'), B = require('../book.js');

const ROOT = path.join(__dirname, '..'), DATA = path.join(ROOT, 'data'), OUT = path.join(DATA, 'tipi-concord');
const SHARDS = 512, PAGES = 3;

function main() {
  const j = n => JSON.parse(fs.readFileSync(path.join(DATA, n), 'utf8'));
  const dpd = new P.DPD(j('dpd-core.json'), { tables: j('dpd-tables.json') });
  const ix = j('tipi-index.json');
  const cache = new Map(), occ = new Map();   // form -> rows; row -> Map(volume -> [volume, count, pages...])
  const rowsOf = f => {
    let r = cache.get(f); if (r) return r;
    r = [...new Set(dpd.lookup(f).hits.filter(h => h.how === 'exact' || h.how === 'inflect').map(h => h.i))];
    cache.set(f, r); return r;
  };
  let tokens = 0;
  ix.books.forEach((b, v) => {
    const book = JSON.parse(fs.readFileSync(path.join(ROOT, b.file), 'utf8'));
    for (const p of book.pages) {
      const onPage = new Set();
      for (const f of B.forms(p.t)) {
        tokens++;
        for (const i of rowsOf(f)) {
          let m = occ.get(i); if (!m) occ.set(i, m = new Map());
          let e = m.get(v); if (!e) m.set(v, e = [v, 0]);
          e[1]++;
          if (!onPage.has(i)) { onPage.add(i); if (e.length < 2 + PAGES) e.push(p.n); }
        }
      }
    }
  });
  const shards = Array.from({ length: SHARDS }, () => ({}));
  for (const [i, m] of occ) shards[i % SHARDS][i] = [dpd.get(i, 'lemma_1'), ...[...m.values()].sort((a, b) => a[0] - b[0])];
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  let bytes = 0, most = 0;
  shards.forEach((s, n) => { const t = JSON.stringify(s); bytes += t.length; most = Math.max(most, t.length); fs.writeFileSync(path.join(OUT, n + '.json'), t); });
  console.log(`${tokens} words, ${cache.size} forms, ${occ.size} headwords found; ${SHARDS} files, ${(bytes / 1048576).toFixed(1)} MiB, the largest ${(most / 1024).toFixed(0)} KiB`);
  return 0;
}
if (require.main === module) process.exitCode = main();
module.exports = { SHARDS };
