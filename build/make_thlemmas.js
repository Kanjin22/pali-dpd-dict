// List the DPD headwords that a Thai dictionary also has: data/th-lemmas.json. Run after make_thai.js. lookup() uses it to order readings.
const fs = require('fs'), path = require('path'), P = require('../pali.js');
const D = path.join(__dirname, '..', 'data'), j = f => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
// the keys of an entry; an entry for a phrase (aniyatā dhammā) also has its words as keys to be found by, but those
// pieces are not words the dictionary explains
const keysOf = ks => { const a = ks.split('|'); return a.some(k => / /.test(k)) ? a.filter(k => / /.test(k)) : a; };
const th = new Map();                        // key -> the word classes that its entries are labelled with
for (const s of ['insan14', 'insan58', 'bhumibalo', 'jina', 'general']) for (const [ks, , mean] of j(`th-${s}.json`)) for (const k of keysOf(ks)) { if (!th.has(k)) th.set(k, new Set()); th.get(k).add(P.thaiClass(mean)); }
const noun = k => { const c = th.get(k); return !!c && (c.has('N') || c.has('A')); };
const dpd = new P.DPD(j('dpd-core.json')), out = new Set(), nonoun = new Set(), forms = [];
dpd.rows.forEach((r, i) => { const l = P.cleanLemma(r[0]); if (th.has(l) || th.has(dpd.thaiStem(i))) { out.add(l); if (!noun(l) && !noun(dpd.thaiStem(i))) nonoun.add(l); } });
for (const [k, c] of th) if ((c.has('V') || c.has('K')) && !noun(k)) forms.push(k);
fs.writeFileSync(path.join(D, 'th-lemmas.json'), JSON.stringify({ all: [...out].sort(), verb: forms.sort(), nonoun: [...nonoun].sort() }));
console.log('th-lemmas', out.size, 'only verbs', forms.length, 'not nouns', nonoun.size);
