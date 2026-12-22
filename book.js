/* Pure logic for the set-book pages, shared by build/build_books.js (Node) and the app (browser global PaliBook).
   No DOM here. */
(function (root) {
  const P = typeof module !== 'undefined' ? require('./pali.js') : root.Pali;
  const RD_TOKEN = /([a-zāīūṃṅñṭḍṇḷ]+(?:['’][a-zāīūṃṅñṭḍṇḷ]+)*)/i;
  const JOIN = /[ก-๎]-\s*$/;       // a Thai letter then "-" at line end = word continues on the next line
  const GAP_JOIN = /([ก-๎])-\s{2,}(?=[ก-๎])/g;   // a hyphen inside a verse line, before the gap between its two half-lines
  const RULE = /^\s*-+\s*$/;
  const TH_DIGITS = '๐๑๒๓๔๕๖๗๘๙';

  // Thai-script lines to roman, lowercased; the abbreviation ฯเปฯ is left as it is so that it yields no word
  function toRoman(text) {
    return text.split('\n').map(l => P.isThai(l) ? l.split('ฯเปฯ').map(P.thaiToRoman).join('ฯเปฯ') : l).join('\n').toLowerCase();
  }
  const normForm = f => f.replace(/ṁ/g, 'ṃ').replace(/['’]/g, '');
  function forms(text) {
    return toRoman(text).split(RD_TOKEN).filter((_, i) => i % 2).map(normForm);
  }

  // a commentary quotes the word it explains and closes it with iti: "เสยฺยนฺติ", or runs on into ādi: "เสยฺยนฺติอาทิ", "…ติอาทีสุ",
  // "…ติอาทินา". The word quoted (without -ti), or null when the form is not a quotation.
  function quoteBase(f) {
    const m = /^(.{4,}?)ti(?:ādi|ādī|ādayo|ādik).*$/.exec(f);
    if (m) return m[1];
    return f.length >= 6 && f.endsWith('ti') ? f.slice(0, -2) : null;
  }

  /* a word DPD has not got that starts with an upasagga (อุปสัค), whose rest DPD has: aticirāyante = ati + cirāyante (DPD has
     cirāyanta). The prefix as written: saṃ before a consonant may be written saṅ sañ saṇ san sam. whole: the full stems
     (ati + cirāyanta = aticirāyanta, ati + cirāyati), which a Thai dictionary may have. Longest prefix first; the rest is a verb
     or a word made from one (a tense, a participle, ตฺวา, ตุํ) as DPD has it (an exact form or an inflection, not a guess), of four
     letters or more. pa before n or r is left alone: pana, para (panetā = pana - etā) */
  const UPA = [['abhi'], ['adhi'], ['anu'], ['apa'], ['api'], ['ati'], ['ava'], ['upa'], ['pari'], ['pati'], ['parā'], ['vi'], ['ni'], ['pa'],
    ['saṃ', 'saṃ'], ['sam', 'saṃ'], ['saṅ', 'saṃ'], ['sañ', 'saṃ'], ['saṇ', 'saṃ'], ['san', 'saṃ']].map(([w, as]) => ({ w, as: as || w })).sort((a, b) => b.w.length - a.w.length);
  const UPA_HOW = new Set(['exact', 'inflect']), UPA_POS = new Set(['pr', 'imp', 'opt', 'aor', 'fut', 'cond', 'perf', 'prp', 'pp', 'ptp', 'abs', 'inf', 'ger']);
  function upaSplit(dpd, form) {
    for (const u of UPA) {
      if (!form.startsWith(u.w)) continue;
      const rest = form.slice(u.w.length);
      if (rest.length < 4 || (u.as === 'saṃ' && u.w !== 'saṃ' && !/^[kgcjṭḍtdnpbm]/.test(rest)) || (u.w === 'pa' && /^[nr]/.test(rest))) continue;
      const hits = dpd.lookup(rest).hits.filter(h => UPA_HOW.has(h.how) && UPA_POS.has(dpd.get(h.i, 'pos')));
      if (!hits.length) continue;
      const whole = [...new Set(hits.map(h => u.as + P.cleanLemma(dpd.get(h.i, 'lemma_1'))))];
      return { parts: [u.as, rest], seps: ['+'], src: 'upa', w: -1, whole };
    }
    return null;
  }
  // dictionary lookup, then DPD spelling fix, then the compound splitter (moved verbatim from the reader's rdInfo)
  // splits (optional): a store with get(form) -> {parts, src} for splits a reader or teacher chose; it wins over everything else
  // spells (optional): a store with get(form) -> {to, src} for a printed typo; the word that was meant is analysed instead (with the
  // splits, never with the corrections again), and the result keeps the printed form and says what it was corrected to (typo)
  function analyse(dpd, decon, raw, splits, spells) {
    const form = normForm(raw.toLowerCase());
    const fixed = spells && spells.get(form), to = fixed && normForm(fixed.to);
    if (fixed && to !== form) return { ...analyse(dpd, decon, to, splits), form, typo: { to, src: fixed.src } };
    const mine = splits && splits.get(form);
    if (mine && mine.parts.length === 1) return { form, hits: [], split: null, fix: '', whole: true };   // the reader keeps it whole (ไม่แยก)
    if (mine) return { form, hits: [], split: { parts: mine.parts, seps: mine.seps || null, src: mine.src, w: -2 }, fix: '' };
    let hits = dpd.lookup(form).hits, fix = '';
    if (!hits.length && decon && decon.spell[form]) { const h2 = dpd.lookup(decon.spell[form]).hits; if (h2.length) { hits = h2; fix = decon.spell[form]; } }
    const r = { form, hits, split: null, fix };
    if (!hits.length && decon) {
      const s = decon.split(form), up = !(s.length && s[0].src === 'manual') && upaSplit(dpd, form);   // a lexicographer's split wins
      if (up) r.split = up;
      else if (s.length) {   // an automatic cut is read in two levels: words joined by sandhi (-), then compound members (+)
        const t = s[0].src === 'auto' && decon.twoLevel ? decon.twoLevel(form, s[0].parts) : null;
        r.split = t ? { ...s[0], parts: t.parts, seps: t.seps } : s[0];
      }
    }
    else if (hits.length && hits.every(h => h.how === 'fold') && decon && form.length > 5) { const s = decon.split(form); if (s.length && s[0].src === 'manual') r.split = s[0]; }
    return r;
  }
  // the marks between the pieces of a split: the ones written with it, else the splitter's guess ('-' sandhi, '+' compound)
  function seps(decon, split) {
    if (!split) return [];
    if (split.seps && split.seps.length === split.parts.length - 1) return split.seps;
    return decon && decon.marks ? decon.marks(split.parts) : split.parts.slice(1).map(() => '+');
  }
  function lemmaKeys(dpd, info) {
    const key = h => P.cleanLemma(dpd.get(h.i, 'lemma_1'));
    if (info.hits.length) return { direct: [key(info.hits[0])], viaSplit: [] };
    const via = [];
    if (info.split) for (const part of info.split.parts) { const h = dpd.lookup(part).hits[0]; if (h && !via.includes(key(h))) via.push(key(h)); }
    return { direct: [], viaSplit: via };
  }

  // join words hyphenated across lines (the next line may start with a "*" marker) and inside a verse line (hyphen + gap)
  function resolveJoins(lines) {
    const out = lines.map(l => l.replace(GAP_JOIN, '$1'));
    for (let i = 0; i < out.length - 1; i++) {
      while (JOIN.test(out[i]) && i < out.length - 1) {
        const m = RULE.test(out[i + 1]) ? null : out[i + 1].match(/^(\s*)\*?\s*(\S+)(.*)$/);
        if (!m) break;
        out[i] = out[i].replace(/-\s*$/, '') + m[2];
        const rest = m[3].trim();
        if (rest) out[i + 1] = m[1] + rest; else out.splice(i + 1, 1);
      }
    }
    return out;
  }

  // pasted text: the same join. Copying may shrink the gap to one space or a tab, so one is enough here.
  const joinPasted = text => resolveJoins(text.split(/\r?\n/).map(l => l.replace(/([ก-๎])-\s+(?=[ก-๎])/g, '$1'))).join('\n');

  // the line view keeps the printed lines, so nothing is merged: the pieces of a word that a hyphen splits are tied instead.
  // A line gets lk = [{ g: group, pos: 'first' | 'mid' | 'last', whole: the whole word }]; 'last' (the first word of the line) comes before
  // 'first' (the last word) when one line both ends a word and starts another. The * marker of a continuation line is dropped.
  function linkLines(lines) {
    const o = lines.map(t => ({ t, lk: [] })); let g = 0;
    for (let i = 0; i < o.length - 1; i++) {
      if (!JOIN.test(o[i].t) || o[i].lk.some(x => x.pos === 'mid')) continue;
      const pieces = [i]; let whole = o[i].t.match(/(\S+)\s*$/)[1].replace(/-$/, ''), j = i;
      for (;;) {
        const nx = o[j + 1], m = nx && !RULE.test(nx.t) && nx.t.match(/^(\s*)\*?\s*(\S+)(.*)$/);
        if (!m) break;
        pieces.push(++j); whole += m[2].replace(/-$/, '');
        if (m[3].trim() || !JOIN.test(nx.t) || j >= o.length - 1) break;   // the word ends on this line
      }
      if (pieces.length < 2) continue;
      pieces.forEach((k, n) => { o[k].lk.push({ g, pos: n === 0 ? 'first' : n === pieces.length - 1 ? 'last' : 'mid', whole }); if (n) o[k].t = o[k].t.replace(/^(\s*)\*\s*/, '$1'); });
      g++;
    }
    return o;
  }

  // verse lines that are printed with a small indent (6-11 spaces) are moved to the verse indent (12), so that blocks() shows them as verse:
  // a wide gap between two half-lines says verse; a line without one is verse only next to a line set as deep (a heading is set
  // much deeper, so prose beside a heading stays prose). Run on the printed lines,
  // before the joins, because a join inside a verse line removes its gap.
  // lines that the indent alone gets wrong, as printed (trimmed)
  const PROSE_LINES = new Set(['สมเยนาติ เอตฺถ ปน สมยสทฺโท ตาว', 'อิมสฺมึ ปน ปกิณฺณเก อิทํ ติสมุฏฺฐานํ สาหตฺถิกํ กายโต', 'ราชวคฺคสฺส ปฐมสิกฺขาปเท ฯ โอรโกติ ปริตฺตโก ฯ']);
  const VERSE_LINES = new Set(['เอวํ มนุสฺสตฺตคตา สตฺตา  ชราภิเวเคน มิลายนฺตีติ', 'ตึส นิสฺสคฺคิยา ธมฺมา เย วุตฺตา สมิตาวินา', 'น รโห กโรติ ปาปานิ อรหํ เตน วุจฺจตีติ ฯ']);
  const COLOPHON = /(นิฏฺฐิตา|ปริจฺเฉโท|วคฺโค \S+) ฯ$/;   // the closing line of a section, centred like a heading
  const indentOf = l => l.match(/^ */)[0].length;
  // the first line of a paragraph: as wide as the page, with no gap between half-lines, and running on to a line at the margin
  const printedWidth = l => l.trimEnd().replace(/ {2,}(?=\S)/g, (m, o) => (o ? ' ' : m)).replace(/[ัิ-ฺ็-๎]/g, '').length;
  const opensPara = (l, next) => !/\S\s{3,}[ก-๎]/.test(l) && !!next && !!next.trim() && indentOf(next) < 5 && printedWidth(l) >= 46 && !/[ฯ.]\s*$/.test(l);
  function markVerse(lines) {
    const same = (l, ind) => !!l && !!l.trim() && !RULE.test(l) && Math.abs(indentOf(l) - ind) <= 1;
    return lines.map((l, i) => {
      const ind = indentOf(l);
      if (ind < 6 || ind >= 12 || !l.trim() || RULE.test(l)) return l;
      if (PROSE_LINES.has(l.trim())) return l;
      if (!VERSE_LINES.has(l.trim()) && opensPara(l, lines[i + 1])) return l;
      const verse = VERSE_LINES.has(l.trim()) || (ind >= 7 && COLOPHON.test(l.trim())) || /\S\s{3,}[ก-๎]/.test(l) || (ind >= 8 && (/\S\s{2,}[ก-๎]/.test(l) || same(lines[i - 1], ind) || same(lines[i + 1], ind)));
      return verse ? ' '.repeat(12) + l.trim() : l;
    });
  }

  // k: 'p' paragraph, 'v' heading/verse line, 'rule' separator, 'line' (faithful view: one printed line, ind = its indent)
  function blocks(text, faithful) {
    const out = []; let cur = null;
    const src = faithful ? linkLines(text.split('\n')) : resolveJoins(markVerse(text.split('\n'))).map(t => ({ t, lk: [] }));
    for (const { t: l, lk } of src) {
      if (!l.trim()) continue;
      if (/^\s*-+\s*$/.test(l)) { out.push({ k: 'rule', t: '' }); cur = null; continue; }
      const ind = l.match(/^ */)[0].length, t = l.trim();
      if (faithful) { const x = { k: 'line', t, ind }; if (lk.length) x.lk = lk; out.push(x); continue; }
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
  // pages are in order; a book may skip numbers (the blank pages of a printed book are left out)
  function pageOf(book, n) {
    const p = book.pages.length ? book.pages[n - book.pages[0].n] : null;
    return p && p.n === n ? p : book.pages.find(x => x.n === n) || null;
  }
  // the page to show for number n: n itself, else the next page after it (the one before it when going back), else the last
  function nearPage(book, n, back) {
    const ps = book.pages; if (!ps.length) return null;
    const p = pageOf(book, n); if (p) return p;
    if (back) { for (let i = ps.length - 1; i >= 0; i--) if (ps[i].n < n) return ps[i]; return ps[0]; }
    return ps.find(x => x.n > n) || ps[ps.length - 1];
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
  // a footnote of a Thai textbook -> pieces of text; a piece that names a sutta has ref:
  //   { book, sutta } for "page/sutta" after รู. or กจฺ. (and "kaṇḍa/sutta" after โมค.), with ed, the printed edition;
  //   { book, page, ed } for a page alone ("รู. ๑๒", "กจฺ. หน้า ๓") of that edition, found later through thaiPageSutta.
  // An abbreviation (letters with dots, or one of these without its dot: "กจฺ ๑") sets the book for the numbers after it;
  // "๒." in the middle of a line starts the next footnote.
  // นีติ. (นีติ.สุตฺ.): Saddanīti Suttamālā, whose sutta numbers are those of สัททนีติ สุตตมาลา แปล (sdsm); นีติ.ปท. and
  // นีติ.ธาตุ. (Padamālā, Dhātumālā) are not linked
  // the abbreviations of the grammar books, one set for the whole site, as บาลีไวยากรณ์ of อ.เวทย์ writes them:
  // a sutta is cited "กจฺ. ๑๐๓"; book: the book of the app it opens (none: not in the app)
  const ABBR = [
    { a: 'กจฺ.', t: 'กัจจายนะ (มหากัจจายนสัททาปาฐ)', book: 'kacc' },
    { a: 'รู.', t: 'ปทรูปสิทธิ', book: 'rupa' },
    { a: 'โมค.', t: 'โมคคัลลานะ (โมคคัลลานพยากรณ์)', book: 'mogg' },
    { a: 'นีติ.สุตฺ.', t: 'สัททนีติ สุตตมาลา', book: 'sdsm', also: 'นีติ.' },
    { a: 'นีติ.ปท.', t: 'สัททนีติ ปทมาลา', book: 'sdpm' },
    { a: 'นีติ.ธาตุ.', t: 'สัททนีติ ธาตุมาลา', book: 'sddm' },
    { a: 'กจฺ.สุต.', t: 'กัจจายนสุตตนิทเทส' },
  ];
  const abbrOf = book => (ABBR.find(x => x.book === book) || {}).a || '';
  const REF_ED = { 'รู': 'rupa', 'กจ': 'kacc', 'กัจ': 'kacc', 'กจสุต': 'kaccsut', 'กจสต': 'kaccsut', 'โมค': 'mogg', 'นีติ': 'niti', 'นีติสุต': 'niti' };
  const ED_BOOK = { rupa: 'rupa', kacc: 'kacc', kaccsut: 'kacc', mogg: 'mogg', niti: 'sdsm' };
  const thInt = s => parseInt(s.replace(/,/g, '').replace(/[๐-๙]/g, d => TH_DIGITS.indexOf(d)), 10);
  function noteRefs(line) {
    // a number may have commas ("๑,๐๓๗"); a sutta may be a range ("๑,๑๕๐-๖": its first is opened)
    const re = /([ก-ฺเ-๎]+(?:\.[ก-ฺเ-๎]+)*)(\.?)|([๐-๙]+(?:,[๐-๙]{3})*(?:\s*-\s*[๐-๙]+(?:,[๐-๙]{3})*)?)\s*\/\s*([๐-๙]+(?:,[๐-๙]{3})*)(?:\s*-\s*[๐-๙]+)?|([๐-๙]+(?:,[๐-๙]{3})*)(\s*-\s*[๐-๙]+(?:,[๐-๙]{3})*)?(\.(?![๐-๙]))?/g;
    const out = []; let at = 0, ed = null, m;
    const text = t => { if (!t) return; if (out.length && !out[out.length - 1].ref) out[out.length - 1].t += t; else out.push({ t }); };
    while ((m = re.exec(line))) {
      text(line.slice(at, m.index)); at = re.lastIndex;
      if (m[1]) {
        const k = m[1].replace(/[ฺ.]/g, '');
        if (m[2] || has(REF_ED, k)) ed = has(REF_ED, k) ? REF_ED[k] : null;   // a word without a dot (หน้า) leaves the book as it is
        text(m[0]);
      } else if (m[4]) {
        if (!ed) { text(m[0]); continue; }
        out.push({ t: m[0], ref: { book: ED_BOOK[ed], ed, sutta: ed === 'mogg' ? `${thInt(m[3])}.${thInt(m[4])}` : String(thInt(m[4])) } });
      } else if (m[7] || !ed || ed === 'mogg') { if (m[7]) ed = null; text(m[0]); }   // a footnote's number, or a page with no edition to look in
      else out.push({ t: m[0], ref: { book: ED_BOOK[ed], ed, page: thInt(m[5]) } });
    }
    text(line.slice(at));
    return out;
  }
  // the pairs page/sutta of every footnote -> for each edition [[page, first sutta, last sutta], ...] by page
  function thaiPageMap(notes) {
    const by = {};
    for (const line of notes) for (const x of noteRefs(line)) {
      if (!x.ref || !x.ref.sutta || x.ref.ed === 'mogg') continue;
      const page = thInt(x.t.split('/')[0].split('-')[0]), s = +x.ref.sutta, m = (by[x.ref.ed] ||= new Map()), e = m.get(page);
      m.set(page, e ? [page, Math.min(e[1], s), Math.max(e[2], s)] : [page, s, s]);
    }
    const out = {};
    for (const ed of Object.keys(by)) out[ed] = [...by[ed].values()].sort((a, b) => a[0] - b[0]);
    return out;
  }
  // a printed page of an edition -> the first sutta on it, or, for a page with none known, the last sutta before it
  // (sutta 1 before the first page known)
  function thaiPageSutta(map, page) {
    if (!map || !map.length) return null;
    let prev = null;
    for (const e of map) { if (e[0] === page) return e[1]; if (e[0] > page) break; prev = e; }
    return prev ? prev[2] : 1;
  }
  /* The CST Tipiṭaka numbers its paragraphs ("447. …", or "269." alone above a verse); a numbered heading
     ("2. saṅghādisesakaṇḍaṃ") goes back, so only numbers that go on count. A book -> Map(paragraph -> its page). */
  const PARA = /^\s*(\d+)(?:-\d+)?\.(?:\s|$)/;
  // "1. …vaggo" near the start begins the text: the few numbers before it count verses of homage, not paragraphs
  // (ธมฺมปท-อฏฺฐกถา numbers its ten 1-10, ปาจิตฺติย-อฏฺฐกถา its five)
  const PARA_START = /^\s*1\.\s+\S+vaggo\s*$/, HOMAGE_MAX = 12;
  // walk the lines of a book: each(line, page, the paragraph in force, whether the line begins it)
  function paraWalk(book, each) {
    let skip = false, top = 0;
    find: for (const p of book.pages) for (const line of p.t.split('\n')) {
      if (PARA_START.test(line)) { skip = top > 0 && top <= HOMAGE_MAX; break find; }
      const x = line.match(PARA); if (x) top = Math.max(top, +x[1]);
      if (top > HOMAGE_MAX) break find;
    }
    let cur = 0;
    for (const p of book.pages) for (const line of p.t.split('\n')) {
      if (skip && PARA_START.test(line)) skip = false;
      const x = !skip && line.match(PARA); if (x && +x[1] >= cur) cur = +x[1];
      each(line, p.n, cur, !!x && +x[1] === cur);
    }
  }
  function paraPages(book) {
    const m = new Map();
    paraWalk(book, (line, n, cur, at) => { if (at && !m.has(cur)) m.set(cur, n); });
    return m;
  }
  /* A CST reference in brackets, "(dī. ni. 1.447)", "(pārā. aṭṭha. 2.469; ma. ni. 1.20 ādayo)": the volume of the data
     (data/tipi/<id>.json) and the paragraph each part names. The first number picks the volume where a work has several
     (a. ni.: the nipāta), the last is the paragraph. Only the Pāḷi, the aṭṭhakathā and the Visuddhimagga: the ṭīkā are
     cited by the names of their chapters. */
  const vols = (pre, n) => Array.from({ length: n }, (_, i) => `${pre}${i + 1}`);
  const CST_WORKS = {
    'pārā.': ['vin01m'], 'pāci.': ['vin02m1'], 'mahāva.': ['vin02m2'], 'cūḷava.': ['vin02m3'], 'cuḷava.': ['vin02m3'], 'pari.': ['vin02m4'],
    'pārā. aṭṭha.': ['vin01a'], 'pāci. aṭṭha.': ['vin02a1'], 'mahāva. aṭṭha.': ['vin02a2'], 'cūḷava. aṭṭha.': ['vin02a3'], 'pari. aṭṭha.': ['vin02a4'],
    'dī. ni.': vols('s010', 3).map(x => x + 'm'), 'dī. ni. aṭṭha.': vols('s010', 3).map(x => x + 'a'),
    'ma. ni.': vols('s020', 3).map(x => x + 'm'), 'ma. ni. aṭṭha.': vols('s020', 3).map(x => x + 'a'),
    'saṃ. ni.': vols('s030', 5).map(x => x + 'm'), 'sa. ni.': vols('s030', 5).map(x => x + 'm'), 'saṃ. ni. aṭṭha.': vols('s030', 5).map(x => x + 'a'),
    'a. ni.': ['s0401m', 's0402m1', 's0402m2', 's0402m3', 's0403m1', 's0403m2', 's0403m3', 's0404m1', 's0404m2', 's0404m3', 's0404m4'],
    'a. ni. aṭṭha.': ['s0401a', 's0402a', 's0402a', 's0402a', 's0403a', 's0403a', 's0403a', 's0404a', 's0404a', 's0404a', 's0404a'],
    'khu. pā.': ['s0501m'], 'dha. pa.': ['s0502m'], 'udā.': ['s0503m'], 'itivu.': ['s0504m'], 'su. ni.': ['s0505m'], 'vi. va.': ['s0506m'], 'pe. va.': ['s0507m'],
    'theragā.': ['s0508m'], 'therīgā.': ['s0509m'], 'apa. thera': ['s0510m1', 's0510m2'], 'apa. therī': ['s0510m2'], 'bu. vaṃ.': ['s0511m'], 'cariyā.': ['s0512m'],
    'jā.': ['s0513m', 's0514m'], 'mahāni.': ['s0515m'], 'cūḷani.': ['s0516m'], 'paṭi. ma.': ['s0517m'], 'mi. pa.': ['s0518m'], 'netti.': ['s0519m'], 'peṭako.': ['s0520m'],
    'khu. pā. aṭṭha.': ['s0501a'], 'dha. pa. aṭṭha.': ['s0502a'], 'udā. aṭṭha.': ['s0503a'], 'itivu. aṭṭha.': ['s0504a'], 'su. ni. aṭṭha.': ['s0505a'],
    'vi. va. aṭṭha.': ['s0506a'], 'pe. va. aṭṭha.': ['s0507a'], 'theragā. aṭṭha.': ['s0508a1', 's0508a2'], 'therīgā. aṭṭha.': ['s0509a'], 'apa. aṭṭha.': ['s0510a'],
    'bu. vaṃ. aṭṭha.': ['s0511a'], 'cariyā. aṭṭha.': ['s0512a'], 'jā. aṭṭha.': ['s0513a1', 's0513a2', 's0513a3', 's0513a4', 's0514a1', 's0514a2', 's0514a3'],
    'mahāni. aṭṭha.': ['s0515a'], 'cūḷani. aṭṭha.': ['s0516a'], 'paṭi. ma. aṭṭha.': ['s0517a'], 'netti. aṭṭha.': ['s0519a'],
    'dha. sa.': ['abh01m'], 'vibha.': ['abh02m'], 'dhātu.': ['abh03m1'], 'pu. pa.': ['abh03m2'], 'kathā.': ['abh03m3'], 'yama.': ['abh03m4', 'abh03m5', 'abh03m6'],
    'paṭṭhā.': ['abh03m7', 'abh03m8', 'abh03m9', 'abh03m10', 'abh03m11'],
    'dha. sa. aṭṭha.': ['abh01a'], 'vibha. aṭṭha.': ['abh02a'], 'dhātu. aṭṭha.': ['abh03a'], 'pu. pa. aṭṭha.': ['abh03a'], 'kathā. aṭṭha.': ['abh03a'], 'yama. aṭṭha.': ['abh03a'], 'paṭṭhā. aṭṭha.': ['abh03a'],
    'visuddhi.': ['e0101n', 'e0102n'], 'visuddhi. mahāṭī.': ['e0103n', 'e0104n'], 'visuddhi. mahā.': ['e0103n', 'e0104n'],
  };
  const CST_REF = /\(([^()]*?\d[^()]*)\)/g;
  function cstRef(part) {
    const m = part.trim().toLowerCase().match(/^([a-zāīūṃṅñṭḍṇḷ.\s]+?)\s*(\d+(?:\.\d+)*)(?![\d.]*[a-zāīūṃṅñṭḍṇḷ])/);
    if (!m) return null;
    let ab = m[1].replace(/\s+/g, ' ').trim(); const nums = m[2].split('.').map(Number);
    if (!CST_WORKS[ab] && /^cūḷani\./.test(ab)) ab = 'cūḷani.';   // "cūḷani. ajitamāṇavapucchāniddesa 6": the chapter is in the book
    if (!CST_WORKS[ab] && /^dha\. sa\. [a-z]+mātikā$/.test(ab)) ab = 'dha. sa.';
    const ids = CST_WORKS[ab]; if (!ids) return null;
    const vol = nums.length > 1 ? nums[0] : 1, para = nums[nums.length - 1];
    return { id: 'tp-' + (ids[vol - 1] || ids[0]), para };
  }
  // a line of a CST book -> its text and its references: [{ t }, { t: '(…)', refs: [{ t, id, para } | { t }] }, …]
  function cstRefs(line) {
    const out = []; let at = 0;
    for (const m of line.matchAll(CST_REF)) {
      const parts = m[1].split(/(;\s*)/).map((t, i) => (i % 2 ? { t } : { t, ...cstRef(t) }));
      if (!parts.some(p => p.id)) continue;
      if (m.index > at) out.push({ t: line.slice(at, m.index) });
      out.push({ t: m[0], refs: parts }); at = m.index + m[0].length;
    }
    if (at < line.length) out.push({ t: line.slice(at) });
    return out;
  }
  const api = { ABBR, abbrOf, RD_TOKEN, toRoman, forms, quoteBase, analyse, upaSplit, seps, lemmaKeys, resolveJoins, joinPasted, markVerse, blocks, clampPage, pageOf, nearPage, firstPages, pagesFor, thaiNum, noteRefs, thaiPageMap, thaiPageSutta, PARA, paraWalk, paraPages, cstRef, cstRefs };
  if (typeof module !== 'undefined') module.exports = api; else root.PaliBook = api;
})(this);
