/* Corrections for printed typos: the form as printed -> the word that was meant. Pure logic, no DOM.
   Shared by the app (browser global PaliSpells), the book build and the tests (Node). A teacher's list ships with the app
   (data/spells-extra.json); a reader's own corrections live on the device. A correction is applied once, never chained. */
(function (root) {
  const P = typeof module !== 'undefined' ? require('./pali.js') : root.Pali;
  const S = typeof module !== 'undefined' ? require('./splits.js') : root.PaliSplits;
  const WORD = /^[abcdeghijklmnoprstuvyāīūṃṅñṭḍṇḷ]+$/,   // the Pali letters only: no f q w x z
    MAX_LETTERS = 240, MAX_INPUT = 600;

  const norm = S.norm;
  const okWord = w => w.length <= MAX_LETTERS && WORD.test(w);
  // one Pali word, Thai or Roman -> the normalised Roman word; null when it is not usable
  function parse(input) {
    if (typeof input !== 'string' || input.length > MAX_INPUT) return null;
    const t = input.trim();
    if (!t) return null;
    const w = norm(P.isThai(t) ? P.thaiToRoman(t) : t);
    return okWord(w) ? w : null;
  }
  // object {printed: 'intended'} -> Map(printed -> intended), keeping only the usable pairs
  function readMap(obj) {
    const m = new Map();
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return m;
    for (const k of Object.keys(obj)) { const key = norm(k), to = parse(obj[k]); if (okWord(key) && to && to !== key) m.set(key, to); }
    return m;
  }

  function create({ load, save }) {
    let loaded; try { loaded = load(); } catch (e) { loaded = null; }
    const mine = readMap(loaded); let teacher = new Map();
    const toObj = () => { const o = {}; for (const k of [...mine.keys()].sort()) o[k] = mine.get(k); return o; };
    const persist = () => { try { save(toObj()); } catch (e) { /* storage blocked or full: the correction still holds for this visit */ } };
    return {
      get(form) {
        const k = norm(form);
        if (mine.has(k)) return { to: mine.get(k), src: 'mine' };
        if (teacher.has(k)) return { to: teacher.get(k), src: 'teacher' };
        return null;
      },
      setMine(form, to) {
        const k = norm(form), t = parse(to);
        if (!okWord(k) || !t || t === k) return false;
        mine.set(k, t); persist(); return true;
      },
      clearMine(form) { if (mine.delete(norm(form))) persist(); },
      hasMine: form => mine.has(norm(form)),
      setTeacher(obj) { teacher = readMap(obj); },
      mine: toObj,
      size: () => mine.size,
      exportText: () => JSON.stringify(toObj(), null, 2)
    };
  }

  const api = { norm, parse, create };
  if (typeof module !== 'undefined') module.exports = api; else root.PaliSpells = api;
})(this);
