/* The teacher's own word list (data/words.txt): words for which the automatic reading is not used. Pure logic, no DOM.
   Shared by the app (browser global PaliWords), the book build and the tests (Node). One line per word, Thai or Roman:
     form = a + b - c      split like this: '+' between the members of a compound, '-' between words joined by sandhi
     form = form           kept as printed; "form = form (head)" names the headword that gives the meaning
     form = head           shown and looked up as that headword */
(function (root) {
  const node = typeof module !== 'undefined';
  const P = node ? require('./pali.js') : root.Pali, S = node ? require('./splits.js') : root.PaliSplits;
  const WORD = /^[abcdeghijklmnoprstuvyāīūṃṅñṭḍṇḷ]+$/;
  const word = t => { const x = t.trim(), w = x && S.norm(P.isThai(x) ? P.thaiToRoman(x) : x); return w && WORD.test(w) ? w : ''; };

  // -> { splits: {form: 'a + b'}, forms: Map(form -> {to, same}), lines: Map(form -> line number), errors: [{line, text, why}] }
  function parse(text) {
    const splits = {}, forms = new Map(), lines = new Map(), errors = [];
    String(text == null ? '' : text).replace(/^﻿/, '').split(/\r?\n/).forEach((raw, i) => {
      const t = raw.trim(); if (!t || t[0] === '#') return;
      const bad = why => errors.push({ line: i + 1, text: t, why });
      const m = t.match(/^([^=→]+)[=→]([^=→]+)$/), form = m && word(m[1]);
      if (!form) return bad('อ่านบรรทัดนี้ไม่ได้');
      let split = '', entry = null;
      if (/[+＋\-–]/.test(m[2])) {
        const parts = S.parse(m[2].trim()); if (!parts) return bad('ส่วนที่แยกใช้ไม่ได้');
        split = S.join(parts, S.marks(m[2]));
      } else {
        const r = m[2].trim().match(/^([^()]+?)\s*(?:\(([^()]+)\))?$/), to = r && word(r[1]), head = r && r[2] ? word(r[2]) : '';
        if (!to || (r[2] && !head)) return bad('คำทางขวาใช้ไม่ได้');
        if (r[2] && to !== form) return bad('วงเล็บใช้ได้เมื่อซ้ายกับขวาเป็นคำเดียวกัน');
        entry = to === form ? { to: head, same: true } : { to, same: false };
      }
      if (lines.has(form)) { bad(`คำนี้มีแล้วที่บรรทัด ${lines.get(form)} จะใช้บรรทัดหลัง`); delete splits[form]; forms.delete(form); }
      lines.set(form, i + 1);
      if (split) splits[form] = split; else forms.set(form, entry);
    });
    return { splits, forms, lines, errors };
  }
  // words of the list that the dictionary does not have (for the build to report)
  function check(list, dpd) {
    const out = [], known = w => dpd.lookup(w).hits.some(h => h.set || h.how === 'exact' || h.how === 'inflect');      // set: named by the teacher in this list
    const add = (form, w) => out.push({ line: list.lines.get(form), text: form, why: `ไม่พบ ${P.romanToThai(w)} (${w}) ในพจนานุกรม` });
    for (const form of Object.keys(list.splits)) for (const p of S.parse(list.splits[form])) if (!known(p)) add(form, p);
    for (const [form, e] of list.forms) { const w = e.to || form; if (e.to ? !dpd.lemma.has(w) : !known(w)) add(form, w); }
    return out.sort((a, b) => a.line - b.line);
  }

  const api = { parse, check };
  if (node) module.exports = api; else root.PaliWords = api;
})(this);
