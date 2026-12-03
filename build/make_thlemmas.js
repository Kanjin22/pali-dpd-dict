// List the DPD headwords that a Thai dictionary also has: data/th-lemmas.json. Run after make_thai.js. lookup() uses it to order readings.
const fs = require('fs'), path = require('path'), P = require('../pali.js');
const D = path.join(__dirname, '..', 'data'), j = f => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
const th = new Set();
for (const s of ['insan14', 'insan58', 'bhumibalo', 'jina', 'general']) for (const [ks] of j(`th-${s}.json`)) for (const k of ks.split('|')) th.add(k);
const dpd = new P.DPD(j('dpd-core.json')), out = new Set();
dpd.rows.forEach((r, i) => { const l = P.cleanLemma(r[0]); if (th.has(l) || th.has(dpd.thaiStem(i))) out.add(l); });
fs.writeFileSync(path.join(D, 'th-lemmas.json'), JSON.stringify([...out].sort()));
console.log('th-lemmas', out.size);
