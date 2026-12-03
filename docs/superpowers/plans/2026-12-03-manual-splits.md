# Manual splits + teacher file Implementation Plan (v1.5.0)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline, Native) to implement this plan task-by-task.

**Goal:** Readers can pick one of the splitter's four candidates or type their own split for any word (reader, book pages, search page); a teacher file `data/splits-extra.json` ships checked splits to everyone.

**Architecture:** New pure module `splits.js` (parse + store, no DOM) → `PaliBook.analyse` gets an optional 4th argument `splits` whose answer wins over the splitter → `index.html` wires one store `SPL`, an editor inside the word sheet, labels, and loads the teacher file after the other data.

**Tech Stack:** Vanilla JS (UMD modules, Node 22 `node --test`), Playwright Python UI tests (as in `build/tests/ui_books.py`).

**Spec:** `docs/superpowers/specs/2026-12-03-manual-splits-design.md` (builds on branch `feat/book-pages`, v1.4.0)

## Global Constraints
- No new libraries; older iPhones: no `Object.hasOwn`, no `structuredClone`; use `Map` or `Object.prototype.hasOwnProperty.call`.
- Priority of a split: mine → teacher → DPD manual → computed. A user/teacher split replaces DPD hits for that form (`hits: []`).
- Keys are the printed (inflected) word: lowercase roman, `ṁ→ṃ`, apostrophes removed. Value text format `a + sambudhaṃ` (same as DPD manual).
- Labels (Thai, exact): `ไม่แน่ใจ` (computed), `ตรวจแล้ว` (DPD manual, existing), `ครูตรวจแล้ว` (teacher), `แยกเอง` (mine).
- localStorage key `pali-splits`; teacher file `data/splits-extra.json`; app/SW version `pali-v1.5.0`, label `เวอร์ชัน 1.5.0`.
- Never block on storage or network failure; never use `innerHTML` with unescaped user text (use `esc`).

## Review Focus
1. Junk typed splits: empty, `+` only, one piece, non-Pali letters, 500-character input, `<img onerror=…>` → rejected with a message, nothing saved, nothing injected.
2. Corrupt/blocked `pali-splits` (not an object, non-string values, `__proto__` key; `setItem` throws) → ignored / works for the visit.
3. Teacher file missing, `[]`, `null`, or with non-string values → silent, app works.
4. Saving/resetting in the sheet updates sheet, text and word list at once, and keeps the typed reader text and the book page.
5. A user split whose parts are not in DPD, or a word that already has DPD hits → saved and labelled; word list must not crash; a split row with no resolvable part lemma has **no** "รู้แล้ว" button (earlier deferred minor, now reachable).

---

### Task 1: `splits.js` — parsing and the store

**Files:** Create `splits.js`, `build/tests/splits.test.js`

**Interfaces:**
- Produces (browser `window.PaliSplits`, Node `module.exports`):
  - `norm(form: string): string` — lowercase, `ṁ→ṃ`, strip `'’‘`.
  - `parse(input: string): string[] | null` — split on `+`/`＋`, trim; Thai-script pieces via `Pali.thaiToRoman`; each piece must fully match `/^[a-zāīūṃṅñṭḍṇḷ]+$/` after `norm`; 2–8 pieces else `null`.
  - `join(parts: string[]): string` → `'a + sambudhaṃ'`.
  - `create({ load: () => any, save: (obj) => void }): Store` with `get(form) → {parts, src:'mine'|'teacher'} | null`, `setMine(form, parts)`, `clearMine(form)`, `hasMine(form)`, `setTeacher(obj)`, `mine(): object` (copy, `{form: 'a + b'}`), `exportText(): string` (lines `form → a + b`, sorted), `size()` (number of mine).
  - Loaded/teacher data are validated per entry (string value that `parse`s); everything else ignored; internal `Map`s so `__proto__`/`constructor` keys are harmless. `save` errors are swallowed.
- Consumes: `./pali.js` (`Pali.thaiToRoman`, `Pali.isThai`).

- [ ] **Step 1: Write `build/tests/splits.test.js`** (node:test) with: `parse('a + sambudhaṃ')` → `['a','sambudhaṃ']`; `parse('อ + สมฺพุธํ')` → same; `parse('a+sambudhaṃ')`; `parse('A + Sambudhaṃ')` lowercases; `parse('')`, `parse('+')`, `parse('a')`, `parse('a + w')` (w not Pali), `parse('a + <img onerror=x>')`, `parse('a+'.repeat(9)+'b')` (9 pieces) → all `null`; `join`; store: `setMine('asambudhaṃ',['a','sambudhaṃ'])` then `get` → `{parts, src:'mine'}`; `save` called with `{asambudhaṃ:'a + sambudhaṃ'}`; `clearMine`; teacher via `setTeacher({asambudhaṃ:'a + sambudhaṃ'})` → src `'teacher'`; mine wins over teacher; `create({load:()=>'junk',save})`, `load` returning `[1,2]`, `{x:5}`, `{'__proto__':'a + b'}` → `get('__proto__')` is `null`-safe and `size()===0` for junk; `load` that throws → empty store; `save` that throws → `setMine` still visible via `get`; `exportText()` exact text for two entries; `setTeacher(null)`, `setTeacher([])` no throw.
- [ ] **Step 2: Run** `node --test build/tests/splits.test.js` → FAIL (module missing).
- [ ] **Step 3: Implement `splits.js`** to the interface above (UMD like `book.js`).
- [ ] **Step 4: Run** the new test and `node --test build/tests/*.test.js` → PASS.
- [ ] **Step 5: Commit** `feat(splits): parsing and store for user/teacher splits`.

### Task 2: `PaliBook.analyse` honours splits

**Files:** Modify `book.js`, `build/tests/book.test.js`

**Interfaces:**
- Consumes: `Store.get(form)` from Task 1 (duck-typed, optional).
- Produces: `analyse(dpd, decon, raw, splits?)` — if `splits && splits.get(form)` returns `{parts, src}` → `{form, hits: [], split: {parts, src, w: -2}, fix: ''}`; otherwise unchanged. `lemmaKeys` unchanged (uses `info.split.parts`).

- [ ] **Step 1: Add tests** to `book.test.js` using its existing real-data helpers: a stub store `{get: f => f==='asambudhaṃ' ? {parts:['a','sambudhaṃ'], src:'mine'} : null}`: `analyse(dpd, decon, 'asambudhaṃ', stub).split.parts` equals `['a','sambudhaṃ']`, `.split.src==='mine'`, `.hits.length===0`; without the 4th argument → still `asaṃ+budhaṃ` (unchanged); `lemmaKeys(dpd, thatInfo)` → `{direct:[], viaSplit:['sambudha']}` (and `a`'s lemma key if DPD has one — assert only that `viaSplit` includes `'sambudha'`); a stub for a word that **has** DPD hits (`dhammo`) → still returns the override with `hits: []`; a part not in DPD (`['xyz','sambudhaṃ']`) → `viaSplit` has only `'sambudha'`, no throw.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** the 4th parameter. **Step 4: Run** all node tests → PASS. **Step 5: Commit** `feat(splits): analyse accepts user and teacher splits`.

### Task 3: Editor, labels and wiring in `index.html`

**Files:** Modify `index.html` (script tag after `book.js`, `SPL` store, `rdInfo`, `wsShow`, `bkRowHtml`, `deconHtml`, CSS, handlers); Create `build/tests/ui_splits.py`

**Interfaces:**
- Consumes: `PaliSplits.create/parse/join`, `PaliBook.analyse(…, SPL)`, existing `wsShow(n)`, `readerRefresh()`, `bookShow(id, n)`, `splitChips`, `glossLi`, `copyText`, `toast`, `esc`.
- Produces DOM contract (used by tests):
  - In `#wsheet` for every word: `details.spl` (open when the word is `cp` or `no`) with summary `แก้การแยกคำ`; inside: up to 4 `button.spc[data-parts]` (computed candidates from `decon.split(form)`, Thai chips text) , `input#spIn` (prefilled with the current split in Thai script joined by ` + `, empty for unsplit words), live preview `#spPrev` (one `glossLi` per part, via `PaliSplits.parse`), `button#spSave`, `button#spReset` (only when `SPL.hasMine(form)`), `button#spCopy` (only when `SPL.size()>0`; copies `SPL.exportText()`).
  - Tap `button.spc` = save that candidate as mine; `#spSave` with unparsable input → `toast('พิมพ์ส่วนที่แยกคั่นด้วย + อย่างน้อย ๒ ส่วน เช่น อ + สมฺพุธํ')`, nothing saved; after any save/reset: `rdCache.clear()`, re-render the current screen (reader → `readerRefresh()`, book → `bookShow(view.id, view.n)`), then `wsShow` the same token again.
  - Tag helper `splitTag(src)`: `manual→ตรวจแล้ว`, `teacher→ครูตรวจแล้ว`, `mine→แยกเอง`, else `ไม่แน่ใจ`; used in the sheet's split block, in book rows (`span.bk-b`, class `ok` for non-computed), and in `deconHtml` cards.
  - Book split rows with no resolvable part lemma (`keys.length===0`) render no `.bk-known` button; the click handler ignores empty keys.
  - `deconHtml` cards get `button.spc[data-form][data-parts]` `ใช้การแยกนี้` → saves as mine + `toast('จดการแยกนี้ไว้แล้ว ใช้ในตัวช่วยอ่านและหน้าหนังสือ')`.

- [ ] **Step 1: Write `build/tests/ui_splits.py`** (same harness style as `ui_books.py`): on sp1 p1, tap `asambudhaṃ`'s token → sheet shows `details.spl` with ≥3 `button.spc` and one of them has `data-parts="a + sambudhaṃ"`; tap it → the token now has class `cp` and the word-list row for it shows `แยกเอง` and no `ไม่แน่ใจ`; the sheet re-opens on the same word; reload → still `แยกเอง`; `#spReset` → back to `ไม่แน่ใจ`; typed Thai `อ+สมฺพุธํ` in `#spIn` + `#spSave` → `แยกเอง`; junk inputs (`''`, `+`, `a`, `<img src=x onerror=window.__pwn=1>`, 500 `a`s) → toast shown, `localStorage['pali-splits']` unchanged, `window.__pwn` undefined; part not in DPD (`xyzq + sambudhaṃ`) → saved, row labelled `แยกเอง`, row has **no** `.bk-known`, no page errors; reader screen (`#openRead`, `#rdSample`): tap a word → editor present, saving re-renders and the textarea text is unchanged; search page: `asambudhaṃ` → card `button.spc[data-form]` → toast, and in the book it is `แยกเอง`; corrupt storage (`pali-splits` = `'{bad'`, `'[1]'`, `'{"__proto__":"a + b"}'`) and blocked `setItem` → app and book work, saving works for the visit; 360px width: sheet and editor do not overflow; all existing `ui_books.py` checks still pass.
- [ ] **Step 2: Run** `python3 build/tests/ui_splits.py` → FAIL (no editor).
- [ ] **Step 3: Implement** to the contract (script tag, `const SPL = PaliSplits.create({ load: () => store.get('pali-splits', {}), save: o => store.set('pali-splits', o) })`, `rdInfo` passes `SPL`, editor in `wsShow`, `splitTag`, handlers on `#wsheet` and `document`, CSS `.spl`, `.spc`, `#spIn`, `#spPrev`, `.bk-b.ok`).
- [ ] **Step 4: Run** `ui_splits.py`, `ui_books.py`, `/home/claude/audit/ui_smoke.py`, `ui_v133.py` → PASS.
- [ ] **Step 5: Commit** `feat(splits): pick or type a split for any word`.

### Task 4: Teacher file

**Files:** Create `data/splits-extra.json` (`{"asambudhaṃ": "a + sambudhaṃ"}`); Modify `index.html` (load after the book index), `build/tests/ui_splits.py`

**Interfaces:** Consumes `SPL.setTeacher`. Produces: file `data/splits-extra.json` (object, key → `a + b`); startup `fetchJSON('data/splits-extra.json').then(x => { SPL.setTeacher(x); rdCache.clear(); search(true); }).catch(() => {})`.

- [ ] **Step 1: Extend `ui_splits.py`:** sp1 p1 `asambudhaṃ` → token `cp`, row label `ครูตรวจแล้ว` (no stored data); choosing another candidate → `แยกเอง` wins; reset → back to `ครูตรวจแล้ว`; with `**/data/splits-extra.json` aborted → `ไม่แน่ใจ`, no console error; with the file served as `[]` / `null` / `{"x":5}` via `page.route(...fulfill)` → no error, label `ไม่แน่ใจ`; `button#spCopy` copies text containing `asambudhaṃ → a + sambudhaṃ` after saving (read via `navigator.clipboard` stub installed with `add_init_script`).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** file + loading. **Step 4: Run** `ui_splits.py` → PASS. **Step 5: Commit** `feat(splits): teacher file data/splits-extra.json`.

### Task 5: Release 1.5.0

**Files:** Modify `sw.js` (`VERSION 'pali-v1.5.0'`, FILES += `'splits.js'`, `'data/splits-extra.json'`), `build/tests/sw_files.test.js` (version 1.5.0; new files listed), `index.html` (`เวอร์ชัน 1.5.0`), `README.md` (feature bullet "แยกคำเอง (1.5.0)" + how teachers add to `data/splits-extra.json`), `build/tests/ui_books.py` (version label check → `1.5.0`)

- [ ] **Step 1:** update `sw_files.test.js` expectations → run → FAIL. **Step 2:** edit `sw.js`, label, README, ui_books label check. **Step 3: Full regression:** `node --test build/tests/*.test.js`; `node /home/claude/audit/v133_test.js --dpd`; `python3 build/tests/ui_books.py`; `python3 build/tests/ui_splits.py`; `/home/claude/audit/ui_smoke.py`; `ui_v133.py`; offline check script (`/tmp/offline.py` adapted: cache name `pali-v1.5.0`, ≥30 entries). **Step 4: Package** `/tmp/rel/pali-v1.5.0-full.zip` (same layout as 1.4.0 with updated Thai `อ่านก่อน.txt`), verify unzip + node tests, commit `chore: v1.5.0 - manual splits`, send with `SendUserFile`.
