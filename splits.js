/* Splits (สนธิ/สมาส) that a reader typed or picked, and the ones a teacher checked. Pure logic, no DOM.
   Shared by the app (browser global PaliSplits) and the tests (Node). A split is keyed by the word as printed
   (already inflected) and holds the pieces: ['a', 'sambudhaṃ'], and the marks between them when they were written:
   '+' joins the members of a compound (สมาส), '-' joins whole words (สนธิ): 'upatthambhana + ādi + mattaṃ - eva'. */
(function (root) {
  const P = typeof module !== 'undefined' ? require('./pali.js') : root.Pali;
  const WORD = /^[abcdeghijklmnoprstuvyāīūṃṅñṭḍṇḷ]+$/,   // the Pali letters only: no f q w x z
     MAX_INPUT = 400, MAX_PARTS = 16;

  const norm = f => String(f).toLowerCase().replace(/ṁ/g, 'ṃ').replace(/['’‘]/g, '');
  const MARK = /\s*([+＋\-–])\s*/;
  // the pieces with their marks: join(['a', 'b'], ['-']) -> 'a - b'; with no marks every piece is joined by '+'
  const join = (parts, seps) => parts.map((p, k) => (k ? ` ${seps && seps[k - 1] === '-' ? '-' : '+'} ` : '') + p).join('');
  // 'อ + สมฺพุธํ' or 'a+sambudhaṃ' -> ['a', 'sambudhaṃ']; null when it is not a usable split
  function parse(input) {
    if (typeof input !== 'string' || input.length > MAX_INPUT) return null;
    const parts = input.split(MARK).filter((_, k) => k % 2 === 0).map(x => x.trim()).map(x => norm(P.isThai(x) ? P.thaiToRoman(x) : x));
    return parts.length >= 2 && parts.length <= MAX_PARTS && parts.every(x => WORD.test(x)) ? parts : null;
  }
  // the marks written between the pieces: ['+', '-']; null when there is no '-' (an old split, or one typed with '+' only: the app guesses)
  function marks(input) {
    if (typeof input !== 'string' || !/[\-–]/.test(input)) return null;
    return input.split(MARK).filter((_, k) => k % 2 === 1).map(m => /[+＋]/.test(m) ? '+' : '-');
  }
  const okParts = p => Array.isArray(p) && p.length >= 2 && p.length <= MAX_PARTS && p.every(x => typeof x === 'string' && WORD.test(x));
  // "ไม่แยก": the reader keeps the word whole (a Thai dictionary may have it as printed); kept as the word itself: {form: 'form'}
  const isWhole = (key, parts) => Array.isArray(parts) && parts.length === 1 && norm(parts[0]) === key;
  // object {form: 'a + b'} -> Map(form -> parts), keeping only the valid entries
  // explicit: the marks are as written, '+' where none (the teacher's list); else a split with no '-' gets the app's guess
  function readMap(obj, explicit) {
    const m = new Map();
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return m;
    for (const k of Object.keys(obj)) { const key = norm(k), parts = typeof obj[k] === 'string' && norm(obj[k].trim()) === key ? [key] : parse(obj[k]); if (WORD.test(key) && parts) m.set(key, { parts, seps: marks(obj[k]) || (explicit ? parts.slice(1).map(() => '+') : null) }); }
    return m;
  }

  function create({ load, save }) {
    let loaded; try { loaded = load(); } catch (e) { loaded = null; }
    const mine = readMap(loaded); let teacher = new Map();
    const persist = () => { try { save(toObj()); } catch (e) { /* storage blocked or full: the choice still holds for this visit */ } };
    const toObj = () => { const o = {}; for (const [k, v] of mine) o[k] = join(v.parts, v.seps); return o; };
    const out = (v, src) => ({ parts: v.parts.slice(), seps: v.seps ? v.seps.slice() : null, src });
    return {
      get(form) {
        const k = norm(form);
        if (mine.has(k)) return out(mine.get(k), 'mine');
        if (teacher.has(k)) return out(teacher.get(k), 'teacher');
        return null;
      },
      setMine(form, parts, seps) {
        const k = norm(form); if (!WORD.test(k) || !(okParts(parts) || isWhole(k, parts))) return false;
        mine.set(k, { parts: parts.map(norm), seps: Array.isArray(seps) && seps.length === parts.length - 1 ? seps.map(m => m === '-' ? '-' : '+') : null }); persist(); return true;
      },
      clearMine(form) { if (mine.delete(norm(form))) persist(); },
      hasMine: form => mine.has(norm(form)),
      setTeacher(obj) { teacher = readMap(obj, true); },
      mine: toObj,
      size: () => mine.size,
      exportText: () => [...mine.keys()].sort().map(k => `${k} → ${join(mine.get(k).parts, mine.get(k).seps)}`).join('\n')
    };
  }

  // the line above the candidates (HTML, fixed text only): they are guesses, so a reader must not take them all as right.
  // info: what PaliBook.analyse gave; n: how many candidates are listed
  function note(info, n) {
    const src = info.split && info.split.src, direct = info.hits.length && !info.fix && info.hits.some(h => h.how !== 'fold');
    if (direct) return 'คำนี้มีในพจนานุกรมแล้ว โดยทั่วไปไม่ต้องแยก รายการข้างล่างเป็นแบบที่โปรแกรมเดา';
    if (!info.hits.length && (src === 'teacher' || src === 'manual')) return 'คำนี้<b>ตรวจแล้ว</b> ใช้แบบที่แสดงด้านบน แบบอื่นในรายการข้างล่างเป็นเพียงแบบที่โปรแกรมเดา';
    if (!info.hits.length && src === 'mine') return 'คุณเลือกแบบด้านบนไว้เอง แบบอื่นในรายการข้างล่างเป็นแบบที่โปรแกรมเดา <b>ไม่ได้ถูกทุกแบบ</b>';
    if (!info.hits.length && info.whole) return 'คุณเลือก<b>ไม่แยก</b>คำนี้ไว้เอง ถ้าจะแยก เลือกแบบข้างล่างหรือพิมพ์เอง';
    if (!n) return 'โปรแกรมเดาวิธีแยกคำนี้ไม่ได้ ถ้าคำนี้ไม่ต้องแยก เลือก <b>ไม่แยก</b> หรือพิมพ์การแยกเอง';
    if (n === 1) return 'โปรแกรมเดาวิธีแยกไว้ ๑ แบบ <b>อาจไม่ถูก</b> โปรดตรวจกับความหมายในประโยค หรือพิมพ์เอง';
    return `โปรแกรมเดาวิธีแยกไว้ ${String(n).replace(/\d/g, d => '๐๑๒๓๔๕๖๗๘๙'[d])} แบบ <b>ไม่ได้ถูกทุกแบบ</b> และอาจไม่มีแบบที่ถูกเลย โปรดดูความหมายในประโยคแล้วเลือกแบบที่ถูก หรือพิมพ์เอง`;
  }

  const api = { norm, parse, marks, join, create, note };
  if (typeof module !== 'undefined') module.exports = api; else root.PaliSplits = api;
})(this);
