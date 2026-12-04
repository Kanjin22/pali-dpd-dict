/* Splits (สนธิ/สมาส) that a reader typed or picked, and the ones a teacher checked. Pure logic, no DOM.
   Shared by the app (browser global PaliSplits) and the tests (Node). A split is keyed by the word as printed
   (already inflected) and holds the pieces: ['a', 'sambudhaṃ']. */
(function (root) {
  const P = typeof module !== 'undefined' ? require('./pali.js') : root.Pali;
  const WORD = /^[abcdeghijklmnoprstuvyāīūṃṅñṭḍṇḷ]+$/,   // the Pali letters only: no f q w x z
     MAX_INPUT = 400, MAX_PARTS = 16;

  const norm = f => String(f).toLowerCase().replace(/ṁ/g, 'ṃ').replace(/['’‘]/g, '');
  const join = parts => parts.join(' + ');
  // 'อ + สมฺพุธํ' or 'a+sambudhaṃ' -> ['a', 'sambudhaṃ']; null when it is not a usable split
  function parse(input) {
    if (typeof input !== 'string' || input.length > MAX_INPUT) return null;
    const parts = input.split(/[+＋]/).map(x => x.trim()).map(x => norm(P.isThai(x) ? P.thaiToRoman(x) : x));
    return parts.length >= 2 && parts.length <= MAX_PARTS && parts.every(x => WORD.test(x)) ? parts : null;
  }
  const okParts = p => Array.isArray(p) && p.length >= 2 && p.length <= MAX_PARTS && p.every(x => typeof x === 'string' && WORD.test(x));
  // object {form: 'a + b'} -> Map(form -> parts), keeping only the valid entries
  function readMap(obj) {
    const m = new Map();
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return m;
    for (const k of Object.keys(obj)) { const key = norm(k), parts = parse(obj[k]); if (WORD.test(key) && parts) m.set(key, parts); }
    return m;
  }

  function create({ load, save }) {
    let loaded; try { loaded = load(); } catch (e) { loaded = null; }
    const mine = readMap(loaded); let teacher = new Map();
    const persist = () => { try { save(toObj()); } catch (e) { /* storage blocked or full: the choice still holds for this visit */ } };
    const toObj = () => { const o = {}; for (const [k, v] of mine) o[k] = join(v); return o; };
    return {
      get(form) {
        const k = norm(form);
        if (mine.has(k)) return { parts: mine.get(k).slice(), src: 'mine' };
        if (teacher.has(k)) return { parts: teacher.get(k).slice(), src: 'teacher' };
        return null;
      },
      setMine(form, parts) { const k = norm(form); if (!WORD.test(k) || !okParts(parts)) return false; mine.set(k, parts.map(norm)); persist(); return true; },
      clearMine(form) { if (mine.delete(norm(form))) persist(); },
      hasMine: form => mine.has(norm(form)),
      setTeacher(obj) { teacher = readMap(obj); },
      mine: toObj,
      size: () => mine.size,
      exportText: () => [...mine.keys()].sort().map(k => `${k} → ${join(mine.get(k))}`).join('\n')
    };
  }

  // the line above the candidates (HTML, fixed text only): they are guesses, so a reader must not take them all as right.
  // info: what PaliBook.analyse gave; n: how many candidates are listed
  function note(info, n) {
    const src = info.split && info.split.src, direct = info.hits.length && !info.fix && info.hits.some(h => h.how !== 'fold');
    if (direct) return 'คำนี้มีในพจนานุกรมแล้ว โดยทั่วไปไม่ต้องแยก รายการข้างล่างเป็นแบบที่โปรแกรมเดา';
    if (!info.hits.length && (src === 'teacher' || src === 'manual')) return 'คำนี้<b>ตรวจแล้ว</b> ใช้แบบที่แสดงด้านบน แบบอื่นในรายการข้างล่างเป็นเพียงแบบที่โปรแกรมเดา';
    if (!info.hits.length && src === 'mine') return 'คุณเลือกแบบด้านบนไว้เอง แบบอื่นในรายการข้างล่างเป็นแบบที่โปรแกรมเดา <b>ไม่ได้ถูกทุกแบบ</b>';
    if (n === 1) return 'โปรแกรมเดาวิธีแยกไว้ ๑ แบบ <b>อาจไม่ถูก</b> โปรดตรวจกับความหมายในประโยค หรือพิมพ์เอง';
    return `โปรแกรมเดาวิธีแยกไว้ ${String(n).replace(/\d/g, d => '๐๑๒๓๔๕๖๗๘๙'[d])} แบบ <b>ไม่ได้ถูกทุกแบบ</b> และอาจไม่มีแบบที่ถูกเลย โปรดดูความหมายในประโยคแล้วเลือกแบบที่ถูก หรือพิมพ์เอง`;
  }

  const api = { norm, parse, join, create, note };
  if (typeof module !== 'undefined') module.exports = api; else root.PaliSplits = api;
})(this);
