/* Sandhi / compound splitter (deconstructor) for Pali words that are not in the dictionary as they stand.
   A re-implementation, in the browser, of the idea behind DPD's deconstructor: cut the word into pieces that are
   all known (inflected) DPD forms, undoing sandhi with DPD's sandhi_rules.tsv (chA+chB on the surface = ch1 | ch2 in the
   original words). Splits that a lexicographer has checked (manual_corrections.tsv) win over computed ones. */
(function (root) {
  const MAX_PARTS = 6, TOP = 6;
  const MAX_WORD = 240;   // six pieces of at most forty letters; a longer string is a run of compounds that cannot be read, and trying it takes seconds
  // pieces of one or two letters that are real words/particles; any other tiny piece is a sign of a wrong cut
  const SMALL_OK = new Set(['a', 'ā', 'e', 'o', 'u', 'i', 'na', 'ca', 'pi', 'ti', 'hi', 'va', 'eva', 'ce', 'ni', 'ñu', 'su', 'ku', 'ka', 'ko', 'kā', 'sa', 'so', 'sā', 'te', 'ta', 'to', 'tā', 'ya', 'yo', 'yā', 'ye',
    'ma', 'me', 'mā', 'no', 'vā', 'vo', 've', 'ha', 'ho', 'bho', 'yaṃ', 'taṃ', 'ete', 'ime', 'ahu', 'pa', 'ni', 'vi', 'ā', 'ū', 'ī', 'atha', 'ati', 'api', 'iti', 'ito', 'ibha', 'ṭhi']);

  class Decon {
    constructor(dpd, data, freq) {
      this.d = dpd; this.freq = freq || [];
      this.P = { parts: 50, small: 60, weight: 4, avg: 10, lenN: 4, lenK: 0 };   // ranking weights (see score)
      this.idx = new Map();                          // chA -> chB -> [rule]
      (data.rules || []).forEach((r, n) => {
        const [a, b, c1, c2, w] = r;
        if (!this.idx.has(a)) this.idx.set(a, new Map());
        const m = this.idx.get(a); if (!m.has(b)) m.set(b, []);
        m.get(b).push({ n: n + 1, c1, c2, w });
      });
      this.manual = new Map(Object.entries(data.manual || {}));
      this.spell = data.spell || {};
      this._known = new Map();
    }
    /* -1 if w is not a DPD form, otherwise how common it is (ln of the count in the CST Tipitaka) */
    fq(w) {
      if (!w) return -1;
      let k = this._known.get(w);
      if (k === undefined) {
        const ids = [...(this.d.lemma.get(w) || []), ...this.d.inflected(w)];
        k = ids.length ? Math.max(...ids.map(i => Math.log(1 + (this.freq[i] || 0)))) : -1;
        this._known.set(w, k);
      }
      return k;
    }
    known(w) { return this.fq(w) >= 0; }
    /* All the ways to cut `word` into known pieces, best first: [{parts:[..], w:weight, src:'manual'|'auto'}] */
    split(word) {
      word = word.toLowerCase().replace(/ṁ/g, 'ṃ').replace(/['’‘]/g, '');
      if (word.length < 3) return [];
      const out = [];
      const man = this.manual.get(word);
      if (man) out.push({ parts: man.split(/\s*\+\s*/).map(x => x.trim()).filter(Boolean), w: -1, src: 'manual' });
      if (word.length > MAX_WORD) return out;
      this._memo = new Map(); this._steps = 0;
      const auto = this.solve(word, MAX_PARTS, true);
      for (const s of auto) {
        const key = s.p.join('+');
        if (!out.some(o => o.parts.join('+') === key)) out.push({ parts: s.p, w: s.w, rules: s.r, src: 'auto' });
      }
      return out.slice(0, TOP);
    }
    score(s) {   // smaller is better: few pieces, few sandhi changes, common words
      const small = s.p.filter(x => x.length <= 2 && !SMALL_OK.has(x)).length, P = this.P;
      const avg = s.p.reduce((a, x) => a + this.fq(x) * Math.min(1, (x.length + P.lenK) / (P.lenN + P.lenK)), 0) / s.p.length;
      return s.p.length * P.parts + small * P.small + s.w * P.weight - avg * P.avg;
    }
    solve(rest, budget, top) {
      const key = rest + '#' + budget;
      const hit = this._memo.get(key); if (hit) return hit;
      const res = [];
      if (++this._steps > 60000) return res;       // never hang on a very long, unreadable word
      if (!top && rest.length > 1 && this.known(rest)) res.push({ p: [rest], w: 0, r: [] });
      if (budget > 1) {
        const n = rest.length;
        for (let i = 1; i < n; i++) {
          const A = rest.slice(0, i), B = rest.slice(i);
          if (this.known(A) && (A.length > 2 || SMALL_OK.has(A))) {
            for (const s of this.solve(B, budget - 1, false)) res.push({ p: [A, ...s.p], w: s.w + 2, r: s.r });
          }
          const rules = this.idx.get(rest[i - 1]) && this.idx.get(rest[i - 1]).get(rest[i]);
          if (rules) for (const r of rules) {
            const A2 = rest.slice(0, i - 1) + r.c1;
            if (!this.known(A2) || !(A2.length > 2 || SMALL_OK.has(A2))) continue;
            const B2 = r.c2 + rest.slice(i + 1);
            if (!B2) continue;
            for (const s of this.solve(B2, budget - 1, false)) res.push({ p: [A2, ...s.p], w: s.w + r.w, r: [r.n, ...s.r] });
          }
        }
      }
      res.sort((a, b) => this.score(a) - this.score(b));
      const seen = new Set(), keep = [];
      for (const s of res) { const k = s.p.join('+'); if (!seen.has(k)) { seen.add(k); keep.push(s); if (keep.length >= TOP) break; } }
      this._memo.set(key, keep);
      return keep;
    }
  }

  const api = { Decon };
  if (typeof module !== 'undefined') module.exports = api; else root.PaliDecon = api;
})(this);
