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


  /* ---- Two levels: sandhi first (words joined in the sentence, mark "-"), then compounds inside a word (mark "+").
     Every word of a sentence carries its own ending; members of a compound before the last are bare stems. ---- */
  const PARTICLE = /^(yeva|eva|pi|api|ca|iti|va|vā|hi|pana|kho|asi|pīti)$/;
  const ENDS_WORD = new Set(['pana', 'ettha', 'tattha', 'kho', 'hi', 'pi', 'ca', 'iti', 'eva', 'va', 'vā', 'nu', 'atha', 'tato', 'idāni', 'api', 'na', 'nāma', 'ito', 'kiṃ']);
  const IN_COMP = /^(yathā|du|su|a|an|dvi|ti|catu|mahā|saha|mano|ceto|vaco|tejo|tapo|ayo)$/;   // ends like a word but is a compound member
  const CASE = /(ṃ|ssa|ena|smiṃ|mhi|nā|āya|ehi|ānaṃ|āni|ūni|īni)$/;
  const FRAG = /^(itaṃ|ita|itā|ito|nena|māno|mānā|hāsi|ana|ena|esaṃ)$/;   // a word ending cut off its word: never a piece
  const PREFIX = /^(upa|abhi|adhi|anu|pari|pati|ati|apa|ava|saṃ|sam|nir|niṃ|ud|vi|pa|ā|ni|su|du|dur)$/;

  Object.assign(Decon.prototype, {
    _hits(p) { const c = this._hc || (this._hc = new Map()); let h = c.get(p); if (!h) { h = this.d.lookup(p).hits; c.set(p, h); } return h; },
    _exact(p) { return this._hits(p).some(h => h.how === 'exact'); },
    _full(w) { return this._hits(w).some(h => h.how === 'exact' || h.how === 'inflect' || (h.how === 'fold' && /ṃ$/.test(w))); },
    // is p a whole word of the sentence (it has its ending, or it is a particle, pronoun or finite verb), so a "-" follows it?
    endsWord(p) {
      if (ENDS_WORD.has(p) || PARTICLE.test(p)) return true;
      if (IN_COMP.test(p)) return false;
      if (/(ṃ|o|ena|ssa|smiṃ|ehi|āni|ānaṃ|īhi|ūhi)$/.test(p)) return true;
      const ex = this._hits(p).filter(h => h.how === 'exact');
      return ex.length > 0 && ex.every(h => /^(ind|pron|pr|perf|aor|opt|imp|fut|cond)$/.test(this.d.get(h.i, 'pos')));
    },
    // the marks between the pieces of a split that has none: '-' (sandhi) or '+' (compound)
    marks(parts) {
      return parts.slice(1).map((q, k) => PARTICLE.test(q) || (/^ād/.test(q) && parts[k] === 'iti') || q === 'āha' || this.endsWord(parts[k]) ? '-' : '+');
    },
    // ways to take the particles off the end of w: [[base, [particles]]]
    _peel(w, d = 0) {
      const o = [], add = (b, p) => { if (b.length >= 3) o.push([b, p]); };
      if (/mpi$/.test(w)) add(w.slice(0, -3) + 'ṃ', ['pi']);
      else if (/āpi$/.test(w)) { add(w.slice(0, -2), ['pi']); add(w.slice(0, -3) + 'a', ['api']); }
      else if (/[aāiīuūeo]pi$/.test(w)) add(w.slice(0, -2), ['pi']);
      if (/ñca$/.test(w)) add(w.slice(0, -3) + 'ṃ', ['ca']);
      else if (/[aāiīuūeo]ca$/.test(w)) add(w.slice(0, -2), ['ca']);
      if (/nti$/.test(w)) add(w.slice(0, -3) + 'ṃ', ['iti']);
      else if (/āti$/.test(w)) { add(w.slice(0, -3) + 'a', ['iti']); add(w.slice(0, -2), ['iti']); }
      else if (/īti$/.test(w)) { add(w.slice(0, -3) + 'i', ['iti']); add(w.slice(0, -2), ['iti']); }
      else if (/ūti$/.test(w)) { add(w.slice(0, -3) + 'u', ['iti']); add(w.slice(0, -2), ['iti']); }
      else if (/[eo]ti$/.test(w)) add(w.slice(0, -2), ['iti']);
      if (/yeva$/.test(w)) add(w.slice(0, -4), ['eva']);           // yeva is eva with a y put in front
      if (/meva$/.test(w)) add(w.slice(0, -4) + 'ṃ', ['eva']);
      if (/ceva$/.test(w)) add(w.slice(0, -4).replace(/ñ$/, 'ṃ'), ['ca', 'eva']);
      if (/ññeva$/.test(w)) add(w.slice(0, -5) + 'ṃ', ['eva']);
      else if (/āneva$/.test(w)) add(w.slice(0, -3) + 'i', ['eva']);
      else if (/[^aāiīuūeo]eva$/.test(w) && !/(y|m)eva$/.test(w)) add(w.slice(0, -3) + 'a', ['eva']);
      if (/ova$/.test(w)) add(w.slice(0, -2), ['eva']);
      const r = [];
      for (const [b, p] of o) {
        r.push([b, p]);
        if (d < 2) for (const [b2, p2] of this._peel(b, d + 1)) {
          const l2 = p2[p2.length - 1];
          if (l2 !== p[0] && !(l2 === 'iti' && p[0] === 'eva') && !(p2[0] === 'pi' && p[0] === 'iti' && !/([oeṃiu]|āya|ena|ssa|nā|tvā)$/.test(b2))) r.push([b2, [...p2, ...p]]);
        }
      }
      return r;
    },
    // the last piece before the particles must be a word by itself
    _tail(w) {
      return w.length >= 4 && this._hits(w).some(h => h.how === 'exact' || h.how === 'inflect' || h.how === 'fold') && !/^(atte|attena|atta|attā|osi)/.test(w) && !['kaṃ', 'tāya', 'akāsi', 'ayaṃ'].includes(w);
    },
    // level 1: the word w (cut as cur by split()) as one word plus the particles joined to it -> {b, ps, gain} or null
    _sandhi(w, cur) {
      let best = null;
      for (const [b, ps] of this._peel(w)) {
        const opts = this._full(b) ? [{ p: [b], w: 0 }] : this.split(b).filter(s => s.src !== 'manual' || true).slice(0, 3).map(s => ({ p: s.parts, w: Math.max(0, s.w) }));
        const frag = o => o.p.some(x => FRAG.test(x) || (x === 'anena' && /.anena$/.test(b)));
        const ok = o => !frag(o) && this._tail(o.p[o.p.length - 1]) && !o.p.some(p => p.length <= 2 && !cur.includes(p));
        if (!this._full(b) && !opts.some(ok) && b.length >= 8 && /([tnkblrvd]aṃ|o|ena|ssa|āni|ehi|ānaṃ)$/.test(b)) opts.push({ p: [b], w: 0, whole: true });
        for (const o of opts) {
          if (!o.whole && !ok(o)) continue;
          if (ps[0] === 'api' && ps[1] === 'iti' && !/(ena|ssa)$/.test(b)) continue;
          const last = o.p[o.p.length - 1];
          const sc = this.score({ p: o.p, w: o.w, r: [] }) + (o.whole ? 20 : 0) + ps.length * 15
            + (ps[0] === 'api' && this.d.lemma.has(last.replace(/a$/, 'ā')) ? 40 : 0)
            // -āti is mostly a word in -ā + iti (velā, katā), less often -a + iti
            + (/āti$/.test(w) && ps.length === 1 && ps[0] === 'iti' && /[^ā]a$/.test(b) && !/(āya|ena|ssa|ya)$/.test(b) && !/^(eva|va|ca|pana)$|ssa$|^a.../.test(last) ? 25 : 0)
            + (!this._full(b) && /^a/.test(last) && !b.endsWith(last) && b.endsWith(last.slice(1)) && this._full(last.slice(1)) ? 40 : 0);
          if (!best || sc < best.sc) best = { sc, b, ps, whole: o.whole };
        }
      }
      if (!best) return null;
      best.gain = this.score({ p: cur, w: 0, r: [] }) - best.sc;
      // a whole word that the teacher's list names, or one kept whole because every cut of it breaks a word: the particle is plain
      if ((best.whole || this._hits(best.b).some(h => h.set)) && /(nti|pi|ñca|ca|eva|ti)$/.test(cur[cur.length - 1]) && best.gain < 10) best.gain = 10;
      return best;
    },
    // level 2: the members of a compound word -> {parts} (members before the last as stems, the last as written) or null
    compound(pada) {
      const known = this._hits(pada).filter(h => h.how === 'exact' || h.how === 'inflect');
      if (known.length) {      // DPD has the word: its own members, or none
        const c = known.find(h => /\bcomp\b/.test(this.d.get(h.i, 'grammar')) && / \+ /.test(this.d.get(h.i, 'construction')));
        if (!c) return null;
        const m = this.d.get(c.i, 'construction').split(/\s*\+\s*/);
        if (m.some(x => /[^a-zāīūṃṅñṭḍṇḷ]/.test(x))) return null;
        const head = m.slice(0, -1).join(''), last = m[m.length - 1];
        if (pada.startsWith(head) && pada.slice(head.length, head.length + 2) === last.slice(0, 2)) m[m.length - 1] = pada.slice(head.length);
        return { parts: m };
      }
      const self = this, cd = Object.create(this);   // a splitter that makes a member with an ending cost a lot
      cd.score = function (x) { const mid = x.p.slice(0, -1); return self.score(x) + 60 * mid.filter(p => /ṃ$/.test(p) || (CASE.test(p) && !self._exact(p))).length + 25 * mid.filter(p => !self._exact(p)).length; };
      let best = null;
      for (const o of cd.split(pada).slice(0, 10)) {
        const p = o.parts, mid = p.slice(0, -1), last = p[p.length - 1];
        if (p.length < 2 || last.length < 3 || !this._hits(last).some(h => h.r === 0)) continue;
        if (ENDS_WORD.has(last) || /^(yeva|eva|itvā|tvā|anti|enti|ādi|atte|attena|atta|attā|attaṃ|taṃ|naṃ|yaṃ|ti)$/.test(last)) continue;
        if (p.some(x => FRAG.test(x) || /^(nena|asmiṃ)$/.test(x))) continue;
        if (mid.some(x => !this._exact(x) || x.length <= 2 || PREFIX.test(x) || /^(anti|enti|avi)$/.test(x) || this.endsWord(x))) continue;
        const sc = this.score({ p, w: Math.max(0, o.w), r: [] });
        if (!best || sc < best.sc) best = { sc, p };
      }
      return best && { parts: best.p };
    },
    // the split the app shows for a word that is not in DPD: {parts, seps} ('+' compound, '-' sandhi), from cur = split(w)[0].parts
    twoLevel(w, cur) {
      const fix = (parts, seps) => {   // yeva is eva; the negative a-/an- at the front is written as na
        parts = parts.map(x => x === 'yeva' ? 'eva' : x);
        if (/^(a|an)$/.test(parts[0]) && parts.length > 1 && seps[0] === '+') parts[0] = 'na';
        return { parts, seps };
      };
      const plain = () => fix(cur, this.marks(cur.map(x => x === 'yeva' ? 'eva' : x)));
      const s = this._sandhi(w, cur);
      let pada, ps = [];
      if (s && s.gain >= 10) { pada = s.b; ps = s.ps; }
      else {
        const last = cur[cur.length - 1];
        if (/^(yeva|eva|pi|api|ca|iti)$/.test(last) && cur.length === 2 && w === cur[0] + last) { pada = cur[0]; ps = [last === 'yeva' ? 'eva' : last]; }
        else if (cur.length > 1) return plain();
        else pada = w;
      }
      const c = this.compound(pada);
      if (!c && !ps.length) return cur.length > 1 ? plain() : null;
      const head = c ? c.parts : [pada], parts = [...head, ...ps];
      return fix(parts, [...this.marks(head), ...ps.map(() => '-')]);
    }
  });

  const api = { Decon };
  if (typeof module !== 'undefined') module.exports = api; else root.PaliDecon = api;
})(this);
