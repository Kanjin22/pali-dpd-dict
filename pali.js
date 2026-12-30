/* Pali script conversion (Thai <-> Roman) and DPD lookup. Works in browser and Node. */
(function (root) {
  const TH_C = {'ก':'k','ข':'kh','ค':'g','ฆ':'gh','ง':'ṅ','จ':'c','ฉ':'ch','ช':'j','ฌ':'jh','ญ':'ñ',
    'ฏ':'ṭ','ฐ':'ṭh','ฑ':'ḍ','ฎ':'ḍ','ฒ':'ḍh','ณ':'ṇ','ต':'t','ถ':'th','ท':'d','ธ':'dh','น':'n',
    'ป':'p','ผ':'ph','พ':'b','ภ':'bh','ม':'m','ย':'y','ร':'r','ล':'l','ฬ':'ḷ','ว':'v','ส':'s','ห':'h'};
  const TH_V = {'า':'ā','ิ':'i','ี':'ī','ุ':'u','ู':'ū','ึ':'iṃ'};   // ึ = ิ + ํ (สึ = siṃ)
  const TH_PRE = {'เ':'e','โ':'o'};
  const PHINTHU = 'ฺ', NIK = 'ํ';
  const isThai = s => /[฀-๿]/.test(s);

  function thaiToRoman(s) {
    s = s.normalize('NFC').replace(/[​-‍﻿\s]+/g, ' ').replace(/ำ/g, 'ํา');
    let out = '', pre = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (TH_PRE[ch]) { pre = TH_PRE[ch]; continue; }
      if (TH_C[ch] !== undefined || ch === 'อ') {
        const base = ch === 'อ' ? '' : TH_C[ch];
        const nx = s[i + 1] || '';
        if (nx === PHINTHU) { out += base; i++; continue; }      // dead consonant, keep pending pre-vowel
        if (pre) { out += base + pre; pre = ''; continue; }
        if (TH_V[nx]) { out += base + TH_V[nx]; i++; continue; }
        out += base + 'a'; continue;
      }
      if (ch === NIK) { out += 'ṃ'; continue; }
      if (TH_V[ch]) { out += TH_V[ch]; continue; }
      out += ch;
    }
    return out;
  }

  /* ---- What a search box may hold (v1.3.3). Nothing is blocked while typing; instead inspect() says which characters
     are not Pali (bad: warn) and which are only punctuation or digits (strip: dropped from the search, shown to the person). ---- */
  const OK_TH = new Set([...Object.keys(TH_C), 'อ', ...Object.keys(TH_V), ...Object.keys(TH_PRE), 'ำ', NIK, PHINTHU]);
  const OK_RO = /^[abcdeghijklmnoprstuvyāīūṅñṭḍṇḷṃṁ]$/;
  const STRIP_QUIET = /[​-‍⁠﻿]/g;      // zero-width characters: invisible, so never worth mentioning
  const STRIP_SHOWN = /[0-9๐-๙.,;:!?"“”„‘()\[\]{}<>«»…\/\\|*_+=#@%&^~`$ฯๆ]/;
  function inspect(s) {
    const str = s.normalize('NFC').replace(STRIP_QUIET, '');
    let clean = ''; const strip = [], bad = [];
    for (const raw of str) {
      const ch = raw.toLowerCase();
      if (/\s/.test(ch) || ch === '-' || ch === "'" || ch === '’') { clean += raw; continue; }
      if (STRIP_SHOWN.test(ch)) { if (!strip.includes(ch)) strip.push(ch); continue; }
      if (!OK_TH.has(ch) && !OK_RO.test(ch) && !bad.includes(ch)) bad.push(ch);
      clean += raw;
    }
    return { clean: clean.replace(/\s+/g, ' ').trim(), strip, bad };
  }

  /* Thai spelling of a Pali word, as people write it without phinthu: ธัมมะ = dhamma, นิพพาน = nibbāna, พุทธะ = buddha.
     ั and ะ stand for the vowel a, the consonant after ั is its final, and a consonant with no vowel sign may carry
     a or none (นิพพาน: พ may be "ba" or the first half of "bb"). Returns every reading, fewest "none" choices first,
     for the caller to check against the dictionary. */
  function thaiStyleCandidates(s, cap = 8) {
    s = s.normalize('NFC').replace(/[​-‍﻿\s]+/g, '').replace(/ำ/g, 'ํา').replace(/[็-์]/g, '');   // tone marks, ็ and ์ dropped
    if (s.length > 40) return [thaiToRoman(s)];
    const items = []; let pre = '', coda = false, free = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (TH_PRE[ch]) { pre = TH_PRE[ch]; continue; }
      if (TH_C[ch] !== undefined || ch === 'อ') {
        const base = ch === 'อ' ? '' : TH_C[ch], nx = s[i + 1] || '', isCoda = coda; coda = false;
        if (nx === PHINTHU) { items.push(base); i++; continue; }
        if (pre) { items.push(base + pre); pre = ''; continue; }
        if (nx === 'ั') { items.push(base + 'a'); i++; coda = true; continue; }
        if (nx === 'ะ') { items.push(base + 'a'); i++; continue; }
        if (TH_V[nx]) { items.push(base + TH_V[nx]); i++; continue; }
        if (isCoda) { items.push(base); continue; }
        if (ch === 'อ') { items.push('a'); continue; }
        items.push([base + 'a', base]); free++; continue;
      }
      if (ch === NIK) { items.push('ṃ'); continue; }
      if (TH_V[ch]) { items.push(TH_V[ch]); continue; }
      if (ch === PHINTHU || ch === 'ั' || ch === 'ะ') continue;
      items.push(ch);
    }
    if (free > cap) return [thaiToRoman(s)];
    const frees = []; items.forEach((x, i) => { if (Array.isArray(x)) frees.push(i); });
    const pop = m => { let c = 0; for (; m; m &= m - 1) c++; return c; };
    const masks = Array.from({ length: 1 << frees.length }, (_, m) => m).sort((a, b) => pop(a) - pop(b) || a - b);
    const out = [], seen = new Set();
    for (const m of masks) {
      const dead = new Set(frees.filter((_, k) => m >> k & 1));
      const r = items.map((x, i) => Array.isArray(x) ? (dead.has(i) ? x[1] : x[0]) : x).join('');
      if (!seen.has(r)) { seen.add(r); out.push(r); }
    }
    return out;
  }

  const RO_C = [['kh','ข'],['gh','ฆ'],['ch','ฉ'],['jh','ฌ'],['ṭh','ฐ'],['ḍh','ฒ'],['th','ถ'],['dh','ธ'],['ph','ผ'],['bh','ภ'],
    ['k','ก'],['g','ค'],['ṅ','ง'],['c','จ'],['j','ช'],['ñ','ญ'],['ṭ','ฏ'],['ḍ','ฑ'],['ṇ','ณ'],['t','ต'],['d','ท'],['n','น'],
    ['p','ป'],['b','พ'],['m','ม'],['y','ย'],['r','ร'],['l','ล'],['ḷ','ฬ'],['v','ว'],['s','ส'],['h','ห']];
  const RO_V = {'a':'','ā':'า','i':'ิ','ī':'ี','u':'ุ','ū':'ู','e':'e','o':'o'};
  const RO_IV = {'a':'อ','ā':'อา','i':'อิ','ī':'อี','u':'อุ','ū':'อู','e':'เอ','o':'โอ'};

  function romanToThai(s) {
    s = s.normalize('NFC').toLowerCase().replace(/ṁ/g, 'ṃ')
      .replace(/([bcdghjklmnprstvyṅñṭḍṇḷ])['’]([aāiīuūeo])/g, '$1$2');   // dukkham'idaṃ -> ทุกฺขมิทํ (Thai script joins elided sandhi)
    let out = '', cluster = [], atStart = true, i = 0;
    const flushCluster = (vowel) => {
      if (!cluster.length) {
        if (vowel !== null) out += RO_IV[vowel];
        return;
      }
      const onsetLen = vowel === null ? 0 : (atStart ? cluster.length : 1);
      const coda = cluster.slice(0, cluster.length - onsetLen), onset = cluster.slice(cluster.length - onsetLen);
      out += coda.map(c => c + PHINTHU).join('');
      if (vowel === null) { cluster = []; return; }
      const pv = vowel === 'e' ? 'เ' : vowel === 'o' ? 'โ' : '';
      out += pv + onset.map((c, k) => k < onset.length - 1 ? c + PHINTHU : c).join('') + (pv ? '' : RO_V[vowel]);
      cluster = [];
    };
    while (i < s.length) {
      let m = RO_C.find(([r]) => s.startsWith(r, i));
      if (m) { cluster.push(m[1]); i += m[0].length; continue; }
      const ch = s[i];
      if (RO_V[ch] !== undefined) { flushCluster(ch); atStart = false; i++; continue; }
      if (ch === 'ṃ') { flushCluster(null); out += NIK; i++; continue; }
      flushCluster(null); out += ch; atStart = true; i++;   // any other character (space, punctuation, quote) starts a new word
    }
    flushCluster(null);
    return out;
  }

  // Convert a DPD example (roman Pali with <b> tags) to Thai script, leaving tags untouched
  const exampleToThai = html => html.split(/(<[^>]*>)/).map(t => t.startsWith('<') ? t : romanToThai(t)).join('');

  const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ṃ|ṁ/g, 'm');
  const cleanLemma = l => l.replace(/\s+\d[\d.]*$/, '');

  // word class of a Thai dictionary entry from its own label: V finite verb (ก.), K participle (กิต., or ก. with a participle suffix), N noun, A adjective, I particle or adverb, '' no label
  function thaiClass(text) {
    const m = text.replace(/<[^>]+>/g, '').match(/^[\s(]*((?:[ก-๙]{1,5}\.)+)/); if (!m) return '';
    const t = m[1];
    if (/^\(?ก\.\s*วิ\./.test(text.trim()) || /^(ก\.วิ|กวิ|นิ|อัพ|อ|อัน)\./.test(t)) return 'I';
    if (/^กิต\./.test(t) || (/^ก\./.test(t) && /(^|[\s+])(ต|ตพฺพ|อนีย|อนฺต|มาน|ตวนฺตุ|ตาวี) ?ปัจจัย/.test(text))) return 'K';
    if (/^(ก|เหตุ|กัม)\./.test(t)) return 'V';
    if (/^(น|ป|ปุ|ปุํ|นป|นปุ|นปุํ|อิต|อิ|นาม)\./.test(t)) return 'N';
    if (/^(ว|วิ|ค|คุณ)\./.test(t)) return 'A';
    return '';
  }
  const POS_NOUN = /^(masc|nt|fem|adj)$/, POS_FINITE = /^(pr|aor|fut|opt|imp|cond|imperf|perf)$/;
  class DPD {
    // opt (used only to order the readings of an inflected word): tables = dpd-tables.json, thai = th-lemmas.json
    constructor(core, opt = {}) {
      this.forms = opt.forms || new Map();   // words.js: form -> {to, same}
      const th = Array.isArray(opt.thai) ? { all: opt.thai } : opt.thai || {};
      this.thaiLemmas = new Set(th.all || []);
      this.thaiVerb = new Set(th.verb || []);       // keys that the Thai dictionaries give only as a verb
      this.thaiNoNoun = new Set(th.nonoun || []);   // headwords that they have, but not as a noun or an adjective
      this.realEnds = new Map();           // pattern -> Set of endings that stand in a cell other than the vocative, "in comps" and the reflexive verb forms
      this.tables = opt.tables || {};
      for (const [pat, t] of Object.entries(opt.tables || {})) {
        const s = new Set(); this.realEnds.set(pat, s);
        for (const [label, cells] of t.r) if (!/\bvoc\b|^in comps$/.test(label)) cells.forEach((c, k) => { if (!/^reflexive/.test(t.c[k] || '')) for (const e of (c || '').split(',')) if (e.trim()) s.add(e.trim()); });
      }
      this.F = core.fields; this.rows = core.rows; this.roots = core.roots;
      const fi = {}; this.F.forEach((f, i) => fi[f] = i); this.fi = fi;
      this.lemma = new Map(); this.stem = new Map(); this.folded = new Map(); this.sorted = [];
      this.endings = new Map();            // ending -> Set(pattern)
      for (const [pat, ends] of Object.entries(core.templates))
        for (const e of ends) { if (!this.endings.has(e)) this.endings.set(e, new Set()); this.endings.get(e).add(pat); }
      this.rows.forEach((r, i) => {
        const lc = cleanLemma(r[0]);
        push(this.lemma, lc, i); push(this.folded, fold(lc), i);
        const st = r[fi.stem] || '', pat = r[fi.pattern] || '';
        if (st !== '-' && pat) push(this.stem, st, i);
      });
      this.sorted = [...this.lemma.keys()].sort();
      function push(m, k, v) { const a = m.get(k); a ? a.push(v) : m.set(k, [v]); }
    }
    get(i, f) { return this.rows[i][this.fi[f]] || ''; }
    // headword as Thai textbooks write it (roman): kattar -> kattu, bhagavant -> bhagavantu, manas -> mana
    thaiStem(i) {
      const l = cleanLemma(this.rows[i][0]), pat = this.get(i, 'pattern');
      if (/^(ar2?|mātar) (masc|fem)/.test(pat) && /ar$/.test(l)) return l.slice(0, -2) + 'u';
      if (/^arahant/.test(pat) && /nt$/.test(l)) return l + 'a';
      if (/^ant (adj|masc)/.test(pat) && /nt$/.test(l)) return l + 'u';
      if (/^as masc/.test(pat) && /as$/.test(l)) return l.slice(0, -1);
      return l;
    }
    lemmaThai(i) { return romanToThai(this.thaiStem(i)); }
    wordThai(w, affix) {
      const ids = affix ? null : this.lemma.get(w);
      if (ids) { const c = ids.find(i => this.thaiStem(i) !== cleanLemma(this.rows[i][0])); return this.lemmaThai(c ?? ids[0]); }
      // not a headword (e.g. a suffix in a construction): tar -> ตุ, vant/mant -> วนฺตุ/มนฺตุ, as in Thai grammar books
      return romanToThai(w === 'ant' ? 'anta' : w.replace(/ar$/, 'u').replace(/([vm]ant)$/, '$1u'));   // ant -> อนฺต ปัจจัย
    }
    rootIds() {                           // root_key -> [row ids], built on first use
      if (!this._roots) { this._roots = new Map(); const k = this.fi.root_key;
        this.rows.forEach((r, i) => { const rk = r[k]; if (rk) { const a = this._roots.get(rk); a ? a.push(i) : this._roots.set(rk, [i]); } }); }
      return this._roots;
    }
    // true when the entry is itself one inflected form of another headword (karissaṃ, bhagavatā)
    isFormEntry(i) {
      const g = this.get(i, 'grammar'), pat = this.get(i, 'pattern').split(' ');
      if (/\b(nom|acc|instr|dat|abl|gen|loc|voc)\b.*\bof \S/.test(g) || /\b(1st|2nd|3rd)\b.*\bof \S/.test(g)) return true;
      if (this.get(i, 'pos') === 'letter') return true;              // the name of a letter (da) is hardly ever meant
      return pat.includes('pr') && this.get(i, 'pos') !== 'pr';      // kareyya: an optative kept under the table of karoti
    }
    // the cells of a verb's table that hold a form, in table order; [] for a noun or a form the table does not have
    verbCells(i, form) {
      const t = this.tables[this.get(i, 'pattern')], st = this.get(i, 'stem'), out = [];
      if (!t || st === '-') return out;
      for (const [label, cells] of t.r) {
        const m = /^(pr|imp|opt|aor|fut|imperf|perf|cond)\s+(1st|2nd|3rd)$/.exec(label); if (!m) continue;
        t.c.forEach((col, k) => {
          if (!(cells[k] || '').split(/,\s*/).some(e => e.trim() && st + e.trim() === form)) return;
          out.push({ tense: m[1], person: m[2], num: col.trim().split(/\s+/).pop(), refl: /reflexive/.test(col) });
        });
      }
      return out;
    }
    // how likely an inflected reading is, smaller first: headword, then a real case ending, then a word the Thai dictionaries have
    readingRank(i, form) {
      const ends = this.realEnds.get(this.get(i, 'pattern')), st = this.get(i, 'stem');
      const weak = ends && !ends.has(form.slice(st.length)) ? 1 : 0;
      // one-syllable endings of compounds (da, ha, ra) and roots are hardly ever the word that is meant
      const bit = /^(root|suffix)$/.test(this.get(i, 'pos')) || (this.get(i, 'pos') === 'adj' && cleanLemma(this.rows[i][0]).length <= 2);
      return (this.isFormEntry(i) || bit ? 4 : 0) + weak * 2 + (this.thaiLemmas.size && !this.thaiLemmas.has(cleanLemma(this.rows[i][0])) ? 1 : 0);
    }
    inflected(word) {                     // [{i, base}] where word is an inflected form of row i
      const res = [];
      for (let k = 0; k <= word.length; k++) {
        const pats = this.endings.get(word.slice(k)); if (!pats) continue;
        const ids = this.stem.get(word.slice(0, k)); if (!ids) continue;
        for (const i of ids) if (pats.has(this.get(i, 'pattern'))) res.push(i);
      }
      return res;
    }
    // A word a student puts together: "กร+โอ" (root and the verb's suffix, prefixes before: "อธิ+กร+โอ") -> the present-
    // tense verbs of DPD built so (root_base "√kar + o > karo"), whose table holds all the other endings. The root may
    // be written as Thai books do (กร, กรฺ, คมุ, ภุช); a kārita suffix with ṇ (เณ ณย ณาเป ณาปย) is DPD's "*e" ...
    // With no such verb: a word made of the root and that suffix (กร+ต: "√kar + ta" kata), and the suffixes the root
    // takes in DPD. -> { root: [keys], hits: [i], other: [[sign, i], ...] } or null when no part is a root
    compose(parts) {
      parts = parts.map(p => p.trim()).filter(Boolean);
      if (!this.rootBare) {
        this.rootBare = new Map();
        for (const k of Object.keys(this.roots)) { const b = k.replace(/^√/, '').replace(/\s+\d+$/, ''); (this.rootBare.get(b) || this.rootBare.set(b, []).get(b)).push(k); }
      }
      const keysOf = p => { p = p.replace(/^√/, ''); for (const c of [p, p.replace(/a$/, ''), p.replace(/[uiū]$/, '')]) if (this.rootBare.has(c)) return this.rootBare.get(c); return null; };
      let at = -1, keys = null;
      for (let j = 0; j < parts.length && at < 0; j++) if ((keys = keysOf(parts[j]))) at = j;
      if (at < 0) return null;
      const pre = parts.slice(0, at).map(p => romanToThai(p)), want = parts.slice(at + 1).map(p => p.replace(/^ṇ(e|aya|āpe|āpaya|a)$/, '*$1'));
      // the niggahita Thai grammar counts as an อาคม (ภุช + อ = bhuñja, DPD "ṃa")
      const loose = s => s.replace(/\*/g, '').replace(/(^|\+ )ṃ/g, '$1'), sign = want.join(' + '), ks = new Set(keys);
      const pth = t => PFX_TH[t] || romanToThai(t);
      // the prefixes (and na) before the base: "adhi + karo + ti" with base karo -> อธิ; for a kita "adhi + √kar + ta"
      const samePre = (i, base) => {
        const ps = this.get(i, 'construction').split('\n')[0].split('+').map(t => t.trim()), w = [];
        for (const t of ps) { const a = t.split('>').map(x => x.trim()); if (t.startsWith('√') || a.includes(base) || a[a.length - 1] === base) break; w.push(pth(a[0])); }
        return w.length === pre.length && w.every((x, k) => x === pre[k]);
      };
      const baseOf = rb => rb.replace(/\s*\(.*\)\s*$/, '').split('>').pop().trim();
      const hits = [], near = [], other = new Map();
      this.rows.forEach((r, i) => {
        if (!ks.has(this.get(i, 'root_key')) || this.get(i, 'pos') !== 'pr') return;
        const rb = this.get(i, 'root_base'), m = rb.match(/√\S+(?:\s+\d+)?\s*\+\s*([^>]+?)\s*>/);
        if (!m || !samePre(i, baseOf(rb))) return;
        if (m[1] === sign) hits.push(i); else if (loose(m[1]) === loose(sign)) near.push(i);
        else if (!other.has(m[1])) other.set(m[1], i);
      });
      if (!hits.length && !near.length && sign) {   // a kita or a noun: "√kar + ta", "adhi + √kar > kār + *a"
        const tail = new RegExp(`√(?:${keys.map(k => k.replace(/^√/, '').replace(/\s+\d+$/, '')).join('|')})(?:\\s*>\\s*\\S+)?\\s*\\+\\s*(.+)$`);
        this.rows.forEach((r, i) => {
          if (!ks.has(this.get(i, 'root_key')) || !samePre(i, '')) return;
          const m = this.get(i, 'construction').split('\n')[0].match(tail);
          if (m && (m[1] === sign || loose(m[1]) === loose(sign))) near.push(i);
        });
      }
      // the regular verb first (karoti before kubbati, which DPD marks irreg)
      // (and a participle before a noun of the same make: kata "done" before kaṭa "winning dice")
      const order = i => (/irreg/.test(this.get(i, 'root_base')) ? 1 : 0) + (/^(pr|pp|ptp|prp|abs|inf|ger)$/.test(this.get(i, 'pos')) ? 0 : 2);
      return { root: keys, hits: (hits.length ? hits : near).sort((a, b) => order(a) - order(b)), other: [...other] };
    }
    lookup(raw) {
      let w = raw.trim().toLowerCase().replace(/ṁ/g, 'ṃ');
      if (!w) return { query: '', roman: '', hits: [], joins: [], suggest: [] };
      const roman = isThai(w) ? thaiToRoman(w) : w;
      const seen = new Map();
      const add = (ids, how, form) => ids.forEach(i => { if (!seen.has(i)) seen.set(i, { i, how, form }); });
      const tryForm = (f, how) => {
        add(this.lemma.get(f) || [], how || 'exact', f);
        add(this.inflected(f), how || 'inflect', f);
      };
      // Thai textbooks name some stems differently from DPD: กตฺตุ = kattar, ภควนฺตุ = bhagavant, มน = manas
      const conv = [];
      if (/ntu$/.test(roman)) conv.push(roman.slice(0, -1));
      if (/nta$/.test(roman)) conv.push(roman.slice(0, -1));
      if (/u$/.test(roman)) conv.push(roman.slice(0, -1) + 'ar');
      if (/a$/.test(roman)) conv.push(roman + 's');
      for (const c of conv) add((this.lemma.get(c) || []).filter(i => this.thaiStem(i) === roman), 'exact', c);
      tryForm(roman);
      if (!seen.size) {                    // particles joined by sandhi: -pi -ti -ca -va -hi -eva -iti
        // each way to read the word before the particle, the likeliest first; a headword may be reached in several ways: the best is kept
        const PART = { ti: 'iti', nti: 'iti', mpi: 'pi', 'ñca': 'ca' };
        for (const suf of ['eva', 'iti', 'api', 'pi', 'ti', 'ca', 'va', 'hi', 'ñca', 'nti', 'mpi']) {
          if (!roman.endsWith(suf) || roman.length <= suf.length + 1) continue;
          const b = roman.slice(0, -suf.length), nasal = /^(ñca|nti|mpi)$/.test(suf), m = b.replace(/[mñn]$/, 'ṃ');
          const short = b.replace(/ā$/, 'a').replace(/ī$/, 'i').replace(/ū$/, 'u');
          const cands = new Map(); const put = (c, pen) => { if (!cands.has(c)) cands.set(c, pen); };
          if (nasal) { put(b + 'ṃ', 0); put(m, 1); put(b, 3); put(short, 3); } else { if (short !== b && this.wasShort(b, short, suf)) put(short, -1); put(m, 0); put(b, 1); put(short, 2); put(b + 'ṃ', 3); }
          for (const [c, pen] of cands) {
            const ex = this.lemma.get(c) || [];
            for (const i of [...ex, ...this.inflected(c)]) {
              const r = pen * 100 + (ex.includes(i) ? 0 : 10 + this.readingRank(i, c)), old = seen.get(i);
              if (!old || r < old.r) seen.set(i, { i, how: 'sandhi', form: c, part: PART[suf] || suf, r });
            }
          }
        }
      }
      if (!seen.size) add(this.folded.get(fold(roman)) || [], 'fold', roman);
      const hits = [...seen.values()];
      const rank = { exact: 0, inflect: 1, sandhi: 2, fold: 3 };
      for (const h of hits) if (h.how !== 'sandhi') h.r = h.how === 'inflect' ? this.readingRank(h.i, h.form) : 0;
      hits.sort((a, b) => rank[a.how] - rank[b.how] || a.r - b.r || a.i - b.i);
      this.verbFirst(hits);
      const joins = this.joinWays(roman, hits);
      this.applyForm(roman, hits);
      return { query: raw, roman, hits, joins, suggest: this.prefix(roman, 24) };
    }
    // A noun or adjective on top that the Thai dictionaries do not have as one gives way to a verb form or participle that the word can
    // also be: when they have it only as a verb (gaṇhāhi: gaṇhāti, not gaṇha), or when it ends in -ato (gaṇhato: gaṇhanta).
    verbFirst(hits) {
      const top = hits[0]; if (!top || top.how === 'fold' || !this.thaiLemmas.size) return;
      const pos = i => this.get(i, 'pos'), lem = cleanLemma(this.rows[top.i][0]), st = this.thaiStem(top.i);
      if (!POS_NOUN.test(pos(top.i)) || this.isFormEntry(top.i)) return;
      const noun = [lem, st].some(l => this.thaiLemmas.has(l) && !this.thaiNoNoun.has(l));
      const verb = !noun && [lem, st, top.form].some(k => this.thaiVerb.has(k));
      const ato = /ato$/.test(top.form) && (!noun || pos(top.i) === 'adj'); if (!verb && !ato) return;   // vadato: vadanta, even though vada is an adjective
      if (/ā$/.test(top.form) && /^ar/.test(this.get(top.i, 'pattern'))) return;   // kappetā: the doer, not a participle
      const ok = verb ? p => POS_FINITE.test(p) || /^(prp|pp|ptp)$/.test(p) : p => p === 'prp';
      const pen = h => h.how === 'sandhi' ? Math.floor(h.r / 100) : 0;
      const same = hits.filter(h => h.how !== 'fold' && ok(pos(h.i)) && pen(h) === pen(top) && !this.isFormEntry(h.i) && this.readingRank(h.i, h.form) < 2 && ((ato && pos(h.i) === 'prp') || this.thaiLemmas.has(cleanLemma(this.rows[h.i][0]))));
      const k = hits.indexOf((ato && same.find(h => pos(h.i) === 'prp')) || same[0]);
      if (k > 0) hits.unshift(hits.splice(k, 1)[0]);
    }
    // A word joined to iti or api whose vowel may have been short or long (tātāti = tāta + iti or tātā + iti): only the sentence tells.
    // -> both ways [{form, part, hit}], short first; [] when one way is clear. The headword that both share becomes the main one.
    joinWays(roman, hits) {
      const top = hits[0]; if (!top || top.how !== 'sandhi' || !/^(iti|pi)$/.test(top.part) || !/[āīū](ti|pi)$/.test(roman)) return [];
      const long = roman.slice(0, -2), short = long.slice(0, -1) + { 'ā': 'a', 'ī': 'i', 'ū': 'u' }[long.slice(-1)], iti = top.part === 'iti';
      const VERB = /^(pr|aor|fut|opt|imp|cond|imperf|perf)$/, pos = i => this.get(i, 'pos');
      const read = f => {
        const ex = this.lemma.get(f) || [], seen = new Set();
        return [...ex, ...this.inflected(f)].filter(i => !seen.has(i) && seen.add(i)).map(i => ({ i, ex: ex.includes(i), r: this.readingRank(i, f), st: this.get(i, 'stem'), f }));
      };
      const S = read(short), L = read(long); if (!S.length || !L.length) return [];
      const pron = xs => xs.find(x => x.ex && pos(x.i) === 'pron' && !/\bbase\b/.test(this.get(x.i, 'grammar'))), sp = pron(S), lp = pron(L);
      let a, b;
      if (sp && lp) { a = sp; b = lp; }
      else {
        if (sp || lp || !iti) return [];                       // before api only a pronoun is really open (tassa, tassā)
        // clear cases: an indeclinable, or a finite verb as it stands, or (before ī ū) any finite verb
        if (S.some(x => (x.ex && pos(x.i) === 'ind') || (VERB.test(pos(x.i)) && !this.isFormEntry(x.i) && (x.ex || !/ā$/.test(long))))) return [];
        if (S.some(x => x.ex && pos(x.i) === 'imp') || L.some(x => x.ex && /^(ind|abs|opt)$/.test(pos(x.i)))) return [];
        // a noun whose own headword has the short vowel (dhamma, bhikkhu), or whose short vocative is listed (amma), and that is
        // the reading found anyway, or replaces a form of it / a long headword that the Thai dictionaries do not have
        const of = x => (this.get(x, 'grammar').match(/\bof ([^\s,;]+)/) || [])[1];
        const lem = x => cleanLemma(this.rows[x][0]), t = top.i;
        if (S.some(x => x.ex && /^(pp|ptp|card|ordin)$/.test(pos(x.i)))) return [];   // participles and numbers are not called out to
        const shared = S.filter(x => /^(masc|fem)$/.test(pos(x.i)) && !this.isFormEntry(x.i) && L.some(y => y.i === x.i))
          .filter(x => x.ex || S.some(y => y.ex && /\bvoc\b/.test(this.get(y.i, 'grammar')) && of(y.i) === lem(x.i)))
          .filter(x => lem(x.i) === lem(t) || (this.isFormEntry(t) && of(t) === lem(x.i)) || (lem(t) === long && !this.thaiLemmas.has(long)))
          .sort((x, y) => x.r - y.r || y.ex - x.ex || x.i - y.i)[0];
        if (!shared) return [];
        a = shared; b = L.find(x => x.i === shared.i);
      }
      const ways = [a, b].map(x => ({ form: x.f, part: top.part, hit: { i: x.i, how: 'sandhi', form: x.f, part: top.part, r: 0 } }));
      const k = hits.findIndex(h => h.i === (a.i === b.i ? a.i : -1));
      if (k > 0) hits.unshift(hits.splice(k, 1)[0]);
      if (k >= 0) { hits[0].form = ways.some(w => w.form === hits[0].form) ? hits[0].form : b.f; }
      return ways;
    }
    // Was the long vowel before a particle short in the word itself (karotīti = karoti + iti)?  Before iti, ī and ū mostly were:
    // yes when the short form is a headword or a finite verb. ā is often the word's own (rājā, dhammā): yes only for an indeclinable.
    wasShort(long, short, suf) {
      const ex = (this.lemma.get(short) || []).filter(i => !this.isFormEntry(i));
      if (/ā$/.test(long)) return /^(ti|pi)$/.test(suf) && (ex.some(i => this.get(i, 'pos') === 'ind') || (!this.lemma.has(long) && (this.lemma.get(short) || []).some(i => /^(pron|imp)$/.test(this.get(i, 'pos')))));
      if (suf !== 'ti') return false;
      return ex.length > 0 || this.inflected(short).some(i => /^(pr|aor|fut|opt|imp|cond|imperf|perf)$/.test(this.get(i, 'pos')));
    }
    // keys to try in the Thai dictionaries, in order: the headword, the form, then the headword that an inflected entry belongs to (imaṃ -> ima)
    thaiKeys(h, form) {
      const c = cleanLemma(this.rows[h.i][0]), out = [c, form, h.form, this.thaiStem(h.i)];
      if (this.isFormEntry(h.i)) {
        const m = this.get(h.i, 'grammar').match(/\bof ([^\s,;]+)/), base = m && cleanLemma(m[1]);
        if (base) { const i = (this.lemma.get(base) || [])[0]; out.push(base); if (i !== undefined) out.push(this.thaiStem(i)); if (/an$/.test(base)) out.push(base.slice(0, -1), base.slice(0, -2) + 'ā'); }
      }
      return [...new Set(out.filter(Boolean))];
    }
    // The headwords to look up in the Thai dictionaries for a word, next to the form itself: every reading, in order, each once.
    headKeys(hits, form) {
      const out = new Set();
      for (const h of hits) {
        if (h.fixed) {                     // words.txt: the headword it names, and the other spellings the list gives for it (สารีปุตฺต for DPD's sāriputta)
          const c = cleanLemma(this.rows[h.i][0]); if (c !== form) out.add(c);
          for (const [f, e] of this.forms) if (e.same && e.to === c && f !== form) out.add(f);
        }
        for (const k of this.thaiKeys(h, form)) if (k !== form && k !== h.form) out.add(k);
      }
      return [...out];
    }
    // The headwords that a word may come from, one reading each. An entry that is only a form of another one among them (sabbe of sabba)
    // gives way to it; indeclinables (kevalaṃ, tasmā) stay. -> { choices, forms: [{h, base}] } where forms are the entries that gave way
    choices(hits) {
      const lem = i => cleanLemma(this.rows[i][0]), by = new Map(), forms = [];
      hits.forEach((h, k) => { const l = lem(h.i); if (!by.has(l) && (k === 0 || !this.isFormEntry(h.i))) by.set(l, h); });
      const ind = l => hits.some(h => lem(h.i) === l && this.get(h.i, 'pos') === 'ind');
      let order = [...by.keys()];
      for (const [l, h] of by) {
        if (!this.isFormEntry(h.i) || ind(l)) continue;
        const m = this.get(h.i, 'grammar').match(/\bof ([^\s,;]+)/), base = m ? cleanLemma(m[1]) : '';
        if (!base || base === l || !order.includes(base)) continue;
        forms.push({ h, base });
        order = order.filter(x => x !== base).map(x => x === l ? base : x);      // the headword takes the place of its form (satthā: satthar)
      }
      return { choices: order.map(l => by.get(l)), forms };
    }
    // words.txt: put the headword that the teacher chose first (set); fixed = shown as printed
    applyForm(roman, hits) {
      const e = this.forms.get(roman); if (!e) return;
      const target = e.to || (hits.length ? cleanLemma(this.rows[hits[0].i][0]) : '');
      const ids = this.lemma.get(target) || []; if (!ids.length) return;
      const is = h => cleanLemma(this.rows[h.i][0]) === target;
      if (!hits.some(is)) for (const i of ids) hits.push({ i, how: 'exact', form: target, r: 0 });
      for (const h of hits) if (is(h)) { h.set = true; if (e.same) h.fixed = true; }
      hits.sort((a, b) => (b.set ? 1 : 0) - (a.set ? 1 : 0));
    }
    styleRead(s) {                        // Thai spelling of a Pali word (ธัมมะ): the reading that is a real DPD form, else null
      const m = this._sr ||= new Map();
      if (m.has(s)) return m.get(s);
      let res = null;
      // Not for short words (มัน, วัน, พระ, นะ are ordinary Thai; their readings man, van, bara, na are chance hits: three consonants at least),
      // nor for words with a tone mark or ใ ไ ฤ ฦ, which Pali never has.
      if (isThai(s) && s.length <= 40 && !/[\u0E48-\u0E4B\u0E43\u0E44\u0E24\u0E26]/.test(s) && [...s].filter(ch => TH_C[ch] !== undefined || ch === 'อ').length >= 3)
        for (const c of thaiStyleCandidates(s))
          if (this.lookup(c).hits.some(h => h.how === 'exact' || h.how === 'inflect')) { res = c; break; }
      if (m.size > 200) m.clear();
      m.set(s, res); return res;
    }
    prefix(p, n) {
      let lo = 0, hi = this.sorted.length;
      while (lo < hi) { const m = (lo + hi) >> 1; this.sorted[m] < p ? lo = m + 1 : hi = m; }
      const out = [];
      for (let k = lo; k < this.sorted.length && out.length < n && this.sorted[k].startsWith(p); k++) out.push(this.sorted[k]);
      if (!out.length && p.length > 3) {   // longest headword that the word starts with (helps with compounds)
        for (let L = p.length - 1; L >= 3 && out.length < 6; L--) if (this.lemma.has(p.slice(0, L))) out.push(p.slice(0, L));
      }
      return out;
    }
  }

  /* Match a DPD root (e.g. "√car 2") with entries of the Thai root database (keys like "จร", "คมุ", "ลพิ").
     roots: DPD roots {rk: [meaning, group, sign]}, TH: Thai roots {form: [[gaṇa, pali gloss, thai meaning, source]]},
     GL: DPD dhātupāṭha gloss words {rk: [...]}. Returns {use: [[gaṇa, pali, thai, source, form]], how, cands}. */
  const GS = { 1: 'ภู', 2: 'รุธ', 3: 'ทิว', 4: 'สุ', 5: 'กี', 6: 'คห', 7: 'ตน', 8: 'จุร' };
  // Pairings checked by reading both meanings, where the automatic rules cannot decide (อิ อนุพันธ์ roots whose
  // Pali gloss differs from DPD's). add: also use these Thai forms; replace: use only these.
  const ROOT_OVERRIDES = {
    '√saṃs 2': { forms: ['สสิ'], mode: 'add' },      // สสิ อาสิเส "ปรารถนา, มุ่งหวัง" = wish, desire
    '√vambh': { forms: ['วภิ'], mode: 'replace' },    // วภิ นินฺทายํ "นินทา, ติเตียน; ข่ม; เยาะเย้ย" = despise
    '√vand': { forms: ['วทิ'], mode: 'add' },         // วทิ วนฺทนถเว "กราบไหว้, สรรเสริญ" = bow, honour
    // one entry of a Thai form only (gloss): สุ has eight; สุ สนฺทชนิสฺสเร "ไหลไป" is √su 2 = flow (the teacher)
    '√su 2': { forms: ['สุ'], gloss: 'สนฺทชนิสฺสเร', mode: 'replace' }
  };
  // A Thai entry that names prefixes: "วิ บทหน้า …", "มี อา เป็นบทหน้า …", "ปติ, สํ บทหน้า …" -> ['วิ'], ['อา'], ['ปติ','สํ']
  const PREFIX_RE = /^(?:มี\s*)?((?:(?:อติ|อธิ|อนุ|อป|อปิ|อภิ|อว|อา|อุ|อุป|ทุ|นิ|นี|ป|ปฏิ|ปติ|ปรา|ปริ|วิ|สํ|สุ|โอ)[\s,]*)+?)\s*(?:เป็น\s*)?บทหน้า\s*/;
  function entryPrefixes(gloss) { const m = (gloss || '').match(PREFIX_RE); return m ? m[1].split(/[\s,]+/).filter(Boolean) : []; }
  // DPD prefixes as Thai writes them (vi -> วิ, saṃ -> สํ, ud -> อุ)
  const PFX_TH = { ā: 'อา', abhi: 'อภิ', adhi: 'อธิ', anu: 'อนุ', apa: 'อป', api: 'อปิ', ava: 'อว', ni: 'นิ', nī: 'นี', pa: 'ป', parā: 'ปรา',
    pari: 'ปริ', pati: 'ปติ', paṭi: 'ปฏิ', saṃ: 'สํ', sam: 'สํ', u: 'อุ', ud: 'อุ', upa: 'อุป', vi: 'วิ', ati: 'อติ', du: 'ทุ', su: 'สุ', o: 'โอ', nir: 'นิ', ni_: 'นิ' };
  function matchRoot(rk, roots, TH, GL) {
    let r = matchRootAuto(rk, roots, TH, GL); const ov = ROOT_OVERRIDES[rk];
    if (ov) {
      const extra = ov.forms.flatMap(k => (TH[k] || []).filter(e => !ov.gloss || e[1] === ov.gloss).map(e => [e[0], e[1], e[2], e[3], k, 'ตรวจความหมายแล้ว']));
      const once = extra.filter((x, n) => extra.findIndex(y => y[4] === x[4] && y[1] === x[1]) === n);   // วทิ วนฺทนถเว is in the dhatu data twice
      const use = ov.mode === 'replace' ? once : [...r.use, ...once.filter(x => !r.use.some(u => u[4] === x[4] && u[1] === x[1]))];
      r = { ...r, use, how: 'ตรวจความหมายแล้ว' + (ov.mode === 'add' && r.how ? ' + ' + r.how : '') };
    }
    // Split off meanings that hold only with a prefix (นิ + ธา "มอบให้"), unless the prefix is part of the DPD root itself (√ādā with อา)
    const bare = rk.replace(/^√/, '').replace(/\s+\d+$/, ''), bares = new Set(Object.keys(roots).map(k => k.replace(/^√/, '').replace(/\s+\d+$/, '')));
    const own = Object.keys(PFX_TH).filter(p => bare.startsWith(p) && bares.has(bare.slice(p.length))).map(p => PFX_TH[p]);
    const isPre = e => { const ps = entryPrefixes(e[1]); return ps.length && !ps.every(p => own.includes(p)); };
    const base = r.use.filter(e => !isPre(e));
    const grp = roots[rk] ? GS[roots[rk][1]] : '', forms = new Set(base.map(e => e[4]));
    // prefixed entries of the same Thai root form and gaṇa as the confirmed meaning belong to this root too
    const seen = new Set(), prefixed = [];
    // not when the root was pinned to one entry (√su 2): the other สุ entries are other roots
    for (const e of [...r.use.filter(isPre), ...(ov && ov.gloss ? [] : r.cands.filter(e => forms.has(e[4]) && e[0] === grp && isPre(e)))]) {
      const key = e[1] + '|' + e[2]; if (seen.has(key)) continue; seen.add(key);
      prefixed.push({ pre: entryPrefixes(e[1]), pali: e[1].replace(PREFIX_RE, ''), th: e[2], form: e[4] });
    }
    return { ...r, use: base.length ? base : r.use.filter(e => !isPre(e)), prefixed };
  }
  // the prefixes that open a DPD construction: "vi + ā + √dhā > dhe + ana" -> ['วิ','อา'], "ava + lamba + ti" -> ['อว']
  function wordPrefixes(construction) {
    const out = [];
    for (const t of (construction || '').split('\n')[0].split('+').map(t => t.split('>')[0].trim())) {
      if (PFX_TH[t]) out.push(PFX_TH[t]); else break;
    }
    return out;
  }
  function matchRootAuto(rk, roots, TH, GL) {
    const grp = roots[rk] ? roots[rk][1] : '', bare = rk.replace(/^√/, '').replace(/\s+\d+$/, '');
    // spellings Thai books use for the same root: ḍah = ทห, lamb = ลพิ (nasal shown by the ิ marker), ādā = ทา with อา
    const forms = new Map();
    const addForm = (r, how, needPrefix) => { const t = romanToThai(r).replace(/ฺ$/, '');
      for (const k of [t, t + 'ุ', t + 'ู', t + 'ิ', t + 'ี']) if (TH[k] && !forms.has(k)) forms.set(k, { how, needPrefix }); };
    addForm(bare, '');
    addForm(bare.replace(/ḍ/g, 'd').replace(/ṭ/g, 't').replace(/ḷ/g, 'l'), 'สะกด ฑ/ฏ/ฬ เป็น ท/ต/ล');
    // อิ อนุพันธ์: a nasal (or niggahita) right before the root's last consonant came from the ิ marker: kaṅkh = กขิ, hiṃs = หิสิ
    const denas = bare.replace(/[ṃṅñṇnm](?=(?:[kgcjṭḍtdpb]h?|[yrlvsḷ])$)/, '');
    if (denas !== bare) { const t = romanToThai(denas).replace(/ฺ$/, '') + 'ิ'; if (TH[t] && !forms.has(t)) forms.set(t, { how: 'นิคหิตอาคม (อิ อนุพันธ์)' }); }
    if (/^ā../.test(bare) && !forms.size) addForm(bare.slice(1), 'อา บทหน้า', 'อา');
    const cand = [];
    for (const [k, f] of forms) for (const e of TH[k]) if (!f.needPrefix || e[1].includes(f.needPrefix)) cand.push([e[0], e[1], e[2], e[3], k, f.how]);
    const g = (GL[rk] || []).map(fold);
    const near = (a, c) => { if (a === c) return true; const k = Math.min(a.length, c.length) - 2; return k >= 3 && Math.abs(a.length - c.length) <= 3 && a.slice(0, k) === c.slice(0, k); };
    const words = e => fold(thaiToRoman(e[1]).toLowerCase()).split(/[-\s;,.()]+/).filter(w => w.length >= 4);
    let use = cand.filter(e => words(e).some(w => g.some(x => near(w, x)))), how = use.length ? 'นิยามบาลีตรง' : '';
    const base = rk.replace(/\s+\d+$/, ''), homs = Object.keys(roots).filter(k => k.replace(/\s+\d+$/, '') === base);
    if (!use.length && g.length) {
      // one Thai entry may join several senses in a compound gloss: จร "คตฺยาจารภกฺเข" = gati + ācāra + bhakkha -> "ไป…; ประพฤติ; กิน"
      const stem = w => fold(w).slice(0, 3), mine = g.map(stem), all = [...new Set(homs.flatMap(k => (GL[k] || []).map(stem)))];
      for (const e of cand) {
        if (e[0] !== GS[grp]) continue;
        const comp = fold(thaiToRoman(e[1]).toLowerCase()).replace(/[^a-z]/g, '');
        const pos = all.map(st => [st, comp.indexOf(st)]).filter(([, i]) => i >= 0).sort((a, c) => a[1] - c[1]);
        const at = pos.map(([st], i) => mine.includes(st) ? i : -1).filter(i => i >= 0);
        const segs = e[2].split(';').map(x => x.trim()).filter(Boolean);
        if (at.length && pos.length > 1 && pos.length === segs.length) { use.push([e[0], e[1], at.map(i => segs[i]).join('; '), e[3], e[4], e[5]]); how = 'แยกจากนิยามสมาส'; }
        // by elimination: two homonyms, a gloss of two senses, and the other homonym claims the first part
        // (กงฺข "อิจฺฉาสํสเย" = ปรารถนา; สงสัย -> √kaṅkh 1 wish takes อิจฺฉา, so สํสย "สงสัย" is √kaṅkh 2 doubt)
        else if (!at.length && homs.length === 2 && segs.length === 2 && pos.length === 1 && pos[0][1] === 0) {
          const other = homs.find(k => k !== rk), otherStems = (GL[other] || []).map(stem);
          if (otherStems.includes(pos[0][0])) { use.push([e[0], e[1], segs[1], e[3], e[4], 'ตัดส่วนที่เป็นของ ' + other]); how = 'แยกจากนิยามสมาส'; }
        }
      }
    }
    if (!use.length && homs.length === 1) { use = cand.filter(e => e[0] === GS[grp]); if (use.length) how = 'คณะตรง (ธาตุเดียว)'; }
    // entries that say the prefix themselves ("มี อา เป็นบทหน้า …") are about this prefixed root even if the gaṇa differs
    if (!use.length && cand.length && cand.every(e => e[5] === 'อา บทหน้า')) { use = cand; how = 'มีบทหน้าตรงกัน'; }
    return { use, how, cands: cand, homs };
  }

  // a DPD suffix sign as Thai grammar names it: "*e" เณ, "*āpe" ณาเป, "ṃa" อ (with the niggahita อาคม)
  const SIGN_TH = { '*e': 'เณ', '*aya': 'ณย', '*āpe': 'ณาเป', '*āpaya': 'ณาปย', '*a': 'ณ' };
  const signThai = s => s.split(/\s*\+\s*/).map(x => SIGN_TH[x] || (x.startsWith('ṃ') ? romanToThai(x.slice(1)) + ' (ลงนิคหิตอาคม)' : romanToThai(x.replace(/\*/g, '')))).join(' + ');
  // ---------- ฉันท์: the syllables of a verse line and its check against a metre ----------
  // syllables(roman): each vowel makes one syllable, counted across the words of the line. A syllable is ครุ (heavy, g: true) when its
  // vowel is long (ā ī ū e o), when the niggahita follows it, or when two consonants follow it (the first closes it: la-bhan-to, and
  // across words: ... ca brahmā); else ลหุ. An aspirate (kh, bh ...) is one consonant. t: its letters, the closing consonant with it.
  // "_" is a syllable not yet written (gap: true), a word of its own; a short open syllable before it may yet turn ครุ (q: true), as
  // the word to come may start with two consonants.
  const SY_C = /^(kh|gh|ch|jh|ṭh|ḍh|th|dh|ph|bh|[kgṅcjñṭḍṇtdnpbmyrlḷvsh])/, SY_LONG = new Set(['ā', 'ī', 'ū', 'e', 'o']);
  function syllables(text) {
    const s = String(text).toLowerCase().replace(/ṁ/g, 'ṃ').normalize('NFC'), u = []; let w = 0, gap = false, m;
    for (let i = 0; i < s.length;) {
      const r = s.slice(i);
      if ((m = r.match(SY_C))) { if (gap && u.length) w++; gap = false; u.push({ k: 'c', t: m[0], w }); i += m[0].length; }
      else if (/^[aāiīuūeo]/.test(r)) { if (gap && u.length) w++; gap = false; u.push({ k: 'v', t: r[0], w }); i++; }
      else if (r[0] === 'ṃ') { u.push({ k: 'n', t: 'ṃ', w }); i++; }
      else if (r[0] === '_') { if (u.length) w++; u.push({ k: 'g', w }); gap = true; i++; }
      else { gap = true; i++; }
    }
    const out = []; let on = '';
    for (let i = 0; i < u.length; i++) {
      if (u[i].k === 'g') { out.push({ t: '', g: false, gap: true, w: u[i].w }); on = ''; continue; }
      if (u[i].k !== 'v') { if (!out.length || u[i].k === 'c') on += u[i].t; continue; }
      const v = u[i]; let t = on + v.t, g = SY_LONG.has(v.t), j = i + 1; on = '';
      if (u[j] && u[j].k === 'n') { t += 'ṃ'; g = true; j++; }
      const cs = []; while (u[j] && u[j].k === 'c') cs.push(u[j++].t);
      const next = u[j] && u[j].k === 'v';
      if (!next) { t += cs.join(''); if (cs.length) g = true; }
      else if (cs.length >= 2) { t += cs[0]; g = true; on = cs.slice(1).join(''); }
      else on = cs.join('');
      const o = { t, g, w: v.w }; if (!g && !cs.length && u[j] && u[j].k === 'g') o.q = true;
      out.push(o);
      i = j - 1;
    }
    return out;
  }
  // the metres: ● ครุ, ○ ลหุ, ? either. pg: the last syllable of a line may be short where ● is asked (ปาทันตครุ); คลังฉันท์ allows it
  // in the 11-syllable metres only. วสันตดิลก: ต ภ ช ช ค ค, a break after syllable 8 (วุตโตทัย: วุตฺตา วสนฺตติลกา ตภชา ชคา โค).
  // ปัฐยาวัตร: 8 syllables; 2–4 not ○○○ (น คณะ) nor ○○● (ส คณะ); 5–7 ○●● (ย) in lines 1 and 3, ○●○ (ช) in lines 2 and 4.
  const METRES = {
    pathya: { name: 'ปัฐยาวัตร', n: 8 },
    indav: { name: 'อินทรวิเชียร', pat: '●●○●●○○●○●●', pg: true },
    upendav: { name: 'อุเปนทรวิเชียร', pat: '○●○●●○○●○●●', pg: true },
    indavam: { name: 'อินทรวงศ์', pat: '●●○●●○○●○●○●' },
    vamsat: { name: 'วังสัฏฐะ', pat: '○●○●●○○●○●○●' },
    vasanta: { name: 'วสันตดิลก', pat: '●●○●○○○●○○●○●●', pg: true, yati: 8 },
  };
  const metrePat = (key, line) => key === 'pathya' ? '????' + (line % 2 ? '○●●' : '○●○') + '?' : METRES[key].pat;
  // verse(key, line, roman): { syl, need, slots: [{ s, need, ok, end, empty, wait }], ok, done, errs: [{ at, why }], gaps }; line counts
  // from 1. A gap ("_") is an empty slot, a short syllable before a gap where ● is asked waits for the next word: neither is an error.
  function verse(key, line, text) {
    const syl = syllables(text), need = metrePat(key, line), n = need.length, errs = [];
    // ปัฐยาวัตร: a left line (1, 3) of 9 syllables (นวักขริก) is allowed for a proper name found in the exam (a person, a place, a dhamma);
    // the page cannot tell a name, so such a line is neither passed nor failed: nine: true
    const gaps = syl.reduce((a, s, i) => (s.gap && a.push(i + 1), a), []);
    if (key === 'pathya' && line % 2 && syl.length === 9 && !gaps.length) return { syl, need: '?'.repeat(9), slots: syl.map(s => ({ s, need: '?', ok: true })), ok: false, done: true, nine: true, errs };
    const slots = syl.map((s, i) => {
      if (i >= n) { errs.push({ at: i + 1, why: 'เกิน' }); return { s, need: '', ok: false }; }
      const nd = need[i], end = i === n - 1;
      if (s.gap) return { s, need: nd, ok: false, empty: true };
      if (s.q && nd === '●' && !end) return { s, need: nd, ok: false, wait: true };
      const pg = end && !!METRES[key].pg, ok = nd === '?' || (nd === '●' ? s.g || pg : !s.g);
      if (!ok) errs.push({ at: i + 1, why: nd });
      return { s, need: nd, ok, end: pg && nd === '●' && !s.g };
    });
    if (key === 'pathya' && syl.length >= 4 && !syl.slice(1, 4).some(s => s.gap || s.q)) {
      const g = syl.slice(1, 4).map(s => s.g ? '●' : '○').join('');
      if (g === '○○○' || g === '○○●') errs.push({ at: 2, why: g === '○○○' ? 'น' : 'ส' });
    }
    const open = slots.some(x => x.empty || x.wait);
    return { syl, need, slots, ok: !errs.length && !open && syl.length === n, done: syl.length >= n && !gaps.length, errs, gaps };
  }
  // metreStarts(key, line, '●○●'): the syllables a word of that weight may start at, [{ n, star }] (star: with ปาทันตครุ)
  function metreStarts(key, line, w) {
    const need = metrePat(key, line), out = [];
    for (let n = 1; n + w.length - 1 <= need.length; n++) {
      let ok = true, star = false;
      for (let k = 0; k < w.length && ok; k++) {
        const nd = need[n - 1 + k];
        if (nd === '?' || nd === w[k]) continue;
        if (nd === '●' && METRES[key].pg && n + k === need.length) star = true; else ok = false;
      }
      if (ok) out.push({ n, star });
    }
    return out;
  }
  const api = { syllables, verse, METRES, metrePat, metreStarts, signThai, thaiToRoman, romanToThai, inspect, thaiStyleCandidates, exampleToThai, matchRoot, wordPrefixes, entryPrefixes, isThai, fold, cleanLemma, thaiClass, DPD };
  if (typeof module !== 'undefined') module.exports = api; else root.Pali = api;
})(this);
