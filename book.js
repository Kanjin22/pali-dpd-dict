/* Pure logic for the set-book pages, shared by build/build_books.js (Node) and the app (browser global PaliBook).
   No DOM here. */
(function (root) {
  const P = typeof module !== 'undefined' ? require('./pali.js') : root.Pali;
  const RD_TOKEN = /([a-zāīūṃṅñṭḍṇḷ]+(?:['’][a-zāīūṃṅñṭḍṇḷ]+)*)/i;
  const JOIN = /[ก-๎]-\s*$/;       // a Thai letter then "-" at line end = word continues on the next line
  const TH_DIGITS = '๐๑๒๓๔๕๖๗๘๙';

  // Thai-script lines to roman, lowercased; the abbreviation ฯเปฯ is left as it is so that it yields no word
  function toRoman(text) {
    return text.split('\n').map(l => P.isThai(l) ? l.split('ฯเปฯ').map(P.thaiToRoman).join('ฯเปฯ') : l).join('\n').toLowerCase();
  }
  const normForm = f => f.replace(/ṁ/g, 'ṃ').replace(/['’]/g, '');
  function forms(text) {
    return toRoman(text).split(RD_TOKEN).filter((_, i) => i % 2).map(normForm);
  }

  // dictionary lookup, then DPD spelling fix, then the compound splitter (moved verbatim from the reader's rdInfo)
  // splits (optional): a store with get(form) -> {parts, src} for splits a reader or teacher chose; it wins over everything else
  function analyse(dpd, decon, raw, splits) {
    const form = normForm(raw.toLowerCase());
    const mine = splits && splits.get(form);
    if (mine) return { form, hits: [], split: { parts: mine.parts, src: mine.src, w: -2 }, fix: '' };
    let hits = dpd.lookup(form).hits, fix = '';
    if (!hits.length && decon && decon.spell[form]) { const h2 = dpd.lookup(decon.spell[form]).hits; if (h2.length) { hits = h2; fix = decon.spell[form]; } }
    const r = { form, hits, split: null, fix };
    if (!hits.length && decon) { const s = decon.split(form); if (s.length) r.split = s[0]; }
    else if (hits.length && hits.every(h => h.how === 'fold') && decon && form.length > 5) { const s = decon.split(form); if (s.length && s[0].src === 'manual') r.split = s[0]; }
    return r;
  }
  function lemmaKeys(dpd, info) {
    const key = h => P.cleanLemma(dpd.get(h.i, 'lemma_1'));
    if (info.hits.length) return { direct: [key(info.hits[0])], viaSplit: [] };
    const via = [];
    if (info.split) for (const part of info.split.parts) { const h = dpd.lookup(part).hits[0]; if (h && !via.includes(key(h))) via.push(key(h)); }
    return { direct: [], viaSplit: via };
  }

  // join words hyphenated across lines (the next line may start with a "*" marker)
  function resolveJoins(lines) {
    const out = lines.slice();
    for (let i = 0; i < out.length - 1; i++) {
      while (JOIN.test(out[i]) && i < out.length - 1) {
        const m = out[i + 1].match(/^(\s*)\*?\s*(\S+)(.*)$/);
        if (!m) break;
        out[i] = out[i].replace(/-\s*$/, '') + m[2];
        const rest = m[3].trim();
        if (rest) out[i + 1] = m[1] + rest; else out.splice(i + 1, 1);
      }
    }
    return out;
  }

  // k: 'p' paragraph, 'v' heading/verse line, 'rule' separator, 'line' (faithful view: one printed line, ind = its indent)
  function blocks(text, faithful) {
    const out = []; let cur = null;
    for (const l of resolveJoins(text.split('\n'))) {
      if (!l.trim()) continue;
      if (/^\s*-+\s*$/.test(l)) { out.push({ k: 'rule', t: '' }); cur = null; continue; }
      const ind = l.match(/^ */)[0].length, t = l.trim();
      if (faithful) { out.push({ k: 'line', t, ind }); continue; }
      if (ind >= 12) { out.push({ k: 'v', t }); cur = null; }
      else if (ind >= 4 || !cur) { cur = { k: 'p', t }; out.push(cur); }
      else cur.t += ' ' + t;
    }
    return out;
  }

  function clampPage(book, input) {
    if (!book.pages.length || !/^\s*[0-9๐-๙]+\s*$/.test(input)) return null;
    const n = parseInt(input.trim().replace(/[๐-๙]/g, d => TH_DIGITS.indexOf(d)), 10);
    return Math.min(book.pages[book.pages.length - 1].n, Math.max(book.pages[0].n, n));
  }
  function pageOf(book, n) {
    const p = book.pages.length ? book.pages[n - book.pages[0].n] : null;
    return p && p.n === n ? p : null;
  }
  function firstPages(book) {
    const m = new Map();
    for (const p of book.pages) for (const id of [...p.l, ...p.s]) { const k = book.lemmas[id]; if (!m.has(k) || p.n < m.get(k)) m.set(k, p.n); }
    return m;
  }
  function pagesFor(index, lemma) {
    if (!has(index.lem, lemma)) return [];
    const e = index.lem[lemma];
    return index.books.filter(b => has(e, b.id)).map(b => ({ id: b.id, short: b.short, total: e[b.id][0], pages: e[b.id].slice(1) }));
  }
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);   // old iPhones lack Object.hasOwn
  const thaiNum = n => String(n).replace(/\d/g, d => TH_DIGITS[d]);

  const api = { RD_TOKEN, toRoman, forms, analyse, lemmaKeys, resolveJoins, blocks, clampPage, pageOf, firstPages, pagesFor, thaiNum };
  if (typeof module !== 'undefined') module.exports = api; else root.PaliBook = api;
})(this);
