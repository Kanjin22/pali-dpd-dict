# Spelling corrections (v1.6.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a teacher (file) and a reader (device) map a printed typo to the intended word, so tapping the typo explains the intended word while the page still shows the print.

**Architecture:** A small store module `spells.js` (like `splits.js`) feeds `PaliBook.analyse` through a fifth argument; the app, the reading helper, the search box and the book build all call that one function. The sheet gets a second editor; `data/spells-extra.json` ships with the app and is read by the book build.

**Tech Stack:** Plain browser JS (no framework), Node 22 `node --test`, Playwright (Python) UI tests against `python3 -m http.server`.

**Spec:** `docs/superpowers/specs/2026-12-03-spelling-corrections-design.md`

## Global Constraints

- The printed text on a page is never rewritten; only the sheet, the page word list and the search note mention a correction.
- Commit trailers on every commit: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01MpkcQtjDPPXRdhi9Ndvr1R`.
- Version label `เวอร์ชัน 1.6.0`, `sw.js` `VERSION = 'pali-v1.6.0'`; every file the service worker lists must exist (`cache.addAll` fails on one 404): add `spells.js` and `data/spells-extra.json`.
- Test commands: `node --test build/tests/*.test.js`; UI tests `python3 build/tests/ui_*.py` with `python3 -m http.server 8765 --directory /tmp/pkg/pali-dpd-dict` running (restart if "connection refused").
- A correction applies once: the intended word is analysed with the splits store and without the corrections store.
- Storage key `pali-spells`; teacher file `data/spells-extra.json`.

## Review Focus

1. A target the app cannot explain (not a DPD word, not splittable), or equal to the printed word, must not be saved (UI), and bad entries in the teacher file or in `localStorage` must be ignored without an error.
2. Chains and loops: `a → b` with `b → c` stored must stop at `b`; a self-loop is ignored.
3. A hyphen-split word in the line view (one word, several buttons) must be correctable by tapping any piece.
4. The reader's own correction wins over the teacher's for the same word, and clearing it shows the teacher's again.
5. A correction for a printed word that is a real dictionary word must still apply in the book and the reader, but never in the search box.

---

### Task 1: The store and `analyse`

**Files:**
- Create: `spells.js`, `build/tests/spells.test.js`
- Modify: `book.js` (`analyse`), `build/tests/book.test.js`

**Interfaces:**
- Produces: `PaliSpells` (browser global; `module.exports` in Node), which requires `./splits.js` for `norm`:
  - `parse(input: string): string | null` — one Pali word, Thai or Roman in, normalised Roman out; `null` for empty, spaces, `+`, letters outside the Pali set, more than 240 letters, or a non-string.
  - `create({ load, save }): { get(form): {to, src: 'mine'|'teacher'} | null, setMine(form, to): boolean, clearMine(form): void, hasMine(form): boolean, setTeacher(obj): void, mine(): object, size(): number, exportText(): string }`. `setMine` returns `false` and stores nothing when `form` or `to` is invalid or both normalise to the same word. `load` may throw or return any shape; `save` may throw. `exportText()` is `JSON.stringify(mine sorted by key, null, 2)`.
- Produces: `PaliBook.analyse(dpd, decon, raw, splits, spells)` — when `spells.get(form)` gives `{to, src}` with `to !== form`, returns the analysis of `to` (calling itself with `splits` and no `spells`) with `form` set back to the printed form and an extra `typo: { to, src }`; otherwise exactly as before (no `typo` key).

- [ ] **Step 1: Write the failing tests.** `spells.test.js`: `parse reads Thai and Roman single words` (`'มหาการุณิกสฺส'` and `'Mahākāruṇikassa'` → `'mahākāruṇikassa'`); `parse rejects junk` (`''`, `' '`, `'a b'`, `'a+b'`, `'w'`, `'a1'`, `'<img onerror=x>'`, 241 × `'a'`, `null`, `undefined`, `42` → `null`); `mine: set, get, save, clear` (save receives `{ 'mahākaruṇikassa': 'mahākāruṇikassa' }`); `setMine refuses the same word and bad input`; `teacher entries, mine wins, clearing mine shows the teacher's`; `broken storage and teacher shapes are ignored` (load returns an array, a string, throws; teacher `[]`, `null`, `{a: 5}`, `{w: 'a'}`, `{a: 'a'}`) → `size() === 0`, `get` → `null`; `exportText is JSON ready for the teacher file` (`JSON.parse` equals `mine()`, keys sorted). `book.test.js`, with `const stubSp = (form, to, src = 'teacher') => ({ get: f => (f === form ? { to, src } : null) })`: `analyse follows a correction to the intended word` (`mahākaruṇikassa` → `form` printed, `typo` deep-equals `{to:'mahākāruṇikassa', src:'teacher'}`, `hits[0].how === 'inflect'`, `split === null`); `a correction applies to a word the dictionary knows and comes before a stored split` (`dhammo → kamma`: `typo.to`, hits' lemma `kamma`; with a split stub on `dhammo` too, still the correction); `corrections do not chain and a self-loop is ignored` (store `a→b`, `b→c` with real words: `typo.to === 'b'` and `b` analysed as itself; `dhammo → dhammo` gives no `typo`); `lemmaKeys counts the intended word as a direct hit` (`direct` includes `'mahākāruṇika'`); `a split of the intended word is honoured` (`x → asambudhaṃ` with a splits stub for `asambudhaṃ`).
- [ ] **Step 2: Run** `node --test build/tests/spells.test.js build/tests/book.test.js`. Expected: FAIL (`Cannot find module '../../spells.js'`; analyse tests fail on missing `typo`).
- [ ] **Step 3: Implement `spells.js`** per the Interfaces, reusing `S.norm` and the Pali letter pattern of `splits.js` (copy the regexp; do not export it from `splits.js`).
- [ ] **Step 4: Implement the correction branch in `analyse`** (`book.js`): first thing after `form` is computed, before the splits branch.
- [ ] **Step 5: Run** `node --test build/tests/*.test.js`. Expected: all pass (51 earlier tests + the new ones).
- [ ] **Step 6: Commit** `feat(spells): store for printed-typo corrections, used by analyse` with the trailers.

### Task 2: The sheet, the search box, the files

**Files:**
- Create: `data/spells-extra.json` (`{"mahākaruṇikassa": "mahākāruṇikassa"}`), `build/tests/ui_spells.py`
- Modify: `index.html`, `sw.js`, `build/tests/sw_files.test.js`

**Interfaces:**
- Consumes: `PaliSpells.create/parse`, `PaliBook.analyse(…, SPL, SPE)` from Task 1; the existing `SPL`, `rdInfo`, `wsShow`, `splitsChanged`, `splitEditor`, `bkRowHtml`, `search`.
- Produces in `index.html`: `<script src="spells.js">` after `splits.js`; `const SPE = PaliSpells.create({ load: () => store.get('pali-spells', {}), save: o => store.set('pali-spells', o) })`; `typoTag(src): 'ครูแก้แล้ว' | 'แก้เอง'`; `spellEditor(printed, info)` returning the collapsed `<details class="spl" id="scBox">แก้คำผิดพิมพ์</details>` (open when `info.typo`) with input `#scIn`, preview `#scPrev`, buttons `#scSave`, `#scReset` (only when `SPE.hasMine`), `#scCopy` (only when `SPE.size()`); `wsPrinted` (the printed form of the open sheet) beside `wsForm` (the form the split editor edits: the intended word when `info.typo`).

- [ ] **Step 1: Write the failing UI test** `ui_spells.py` (copy the `new_page`, `serve`, `open_book`, `check` scaffolding of `ui_splits.py`; the teacher route serves `{"mahākaruṇikassa": "mahākāruṇikassa"}` unless a check says otherwise). Checks, by name: `book p1: the printed word is unchanged` (`#bkText` has `มหากรุณิกสฺส`, not `มหาการุณิกสฺส`); `teacher correction: the word is found` (its `.tk` has class `ok`); `sheet: says printed, teacher and intended`; `sheet: the meaning is of mahākāruṇika` (`.hw .ro` contains `mahākāruṇika`, `.mean` is non-empty, no "ไม่พบ"); `sheet: the split editor works on the intended word` (`#spIn` value `มหาการุณิกสฺส`); `page list row has the badge`; `reader: same word corrected`; with an empty teacher file: `reader's own: the word is not found, then saved` (type `มหาการุณิกสฺส` in `#scIn`, preview shows the meaning, `#scSave`, label `แก้เอง`, `pali-spells` in `localStorage` is the JSON pair, survives a reload, `#scReset` brings the old result back); `mine wins over teacher` (teacher file `→ kamma`-like other word; mine different; after reset the teacher's shows); `refused: not a DPD word` (`xyzq` → toast, nothing stored); `refused: same word`; `search box: a typo without a hit is corrected with a note` (query `mahākaruṇikassa`; note text has `เป็นคำพิมพ์ผิดในหนังสือ`); `search box: a word that has a hit is not redirected` (teacher `dhammo → kamma`, query `dhammo` shows `dhamma`, no note); `book: a real word is corrected in the book` (same file, a page where `dhammo` occurs → sheet shows `kamma`); `hyphen word in the line view is corrected by tapping any piece` (sp1 p21 line view, tap the first piece of the word of 1.5.1's test, save a correction to `dhammo` for its whole form, tap the last piece → label `แก้เอง`, lemma `dhamma`); `copy-all button appears only with own corrections`; `no page errors`; `360px: the editor does not overflow sideways`. Also assert in `sw_files.test.js` that `spells.js` and `data/spells-extra.json` are in the cached list.
- [ ] **Step 2: Run** the UI test and `node --test build/tests/sw_files.test.js`. Expected: FAIL (no editor; files not listed).
- [ ] **Step 3: Implement in `index.html`:** script tag; `SPE`; `rdInfo` passes `SPE`; in `wsShow` compute `eff = info.typo ? info.typo.to : form`, show the label in the hit and split branches (replacing the "สะกดอีกแบบของ" text only for `info.typo`, DPD-spelling `info.fix` stays), run the inflection analysis on `eff`, set `wsForm = eff`, `wsPrinted = form`, render `splitEditor(eff, info)` and `spellEditor(form, info)`; handlers for the new buttons and a live preview (reuse `glossLi`); `spellSave(printed, to)` refuses with a toast when `SPE.setMine` is false or the target has no hits and no split (check with `PaliBook.analyse(dpd, decon, to, SPL)`); `splitsChanged` is reused for every change; the copy button uses `copyText(SPE.exportText(), 'คำที่แก้ไว้')`; in `bkRowHtml` add `<span class="bk-b ok">${typoTag(...)}</span>` when `info.typo`; in `search()` correct a typed word only when `!r.hits.length` and `SPE.get(r.roman)` gives a target with hits, before the DPD spelling list, with the note and `alt`-style variable; load `data/spells-extra.json` next to `splits-extra.json` with the same silent-failure and cache-clearing pattern; CSS for `#scBox` reuses `.spl` and must not overflow at 360 px.
- [ ] **Step 4: Implement `data/spells-extra.json`** and add both files to `sw.js` `FILES` (do not change `VERSION` yet).
- [ ] **Step 5: Run** the UI test, `ui_splits.py`, `ui_books.py`, `ui_hyphen.py` (they must still pass; `ui_books.py` still expects label 1.5.1 until Task 4) and `node --test build/tests/*.test.js`. Expected: all pass.
- [ ] **Step 6: Commit** `feat(app): correct a printed typo from the word sheet, with a teacher file`.

### Task 2b: Compound members show "รูปในสมาส" first

Reported on `ปญฺจสติกสงฺคีติกฺขนฺธเก` (sp1 p5, split `pañcasatika + saṅgīti + khandhake`): the line of the first piece says
อาลปนะ because `glossLi` prints only the first table cell that holds the form, and the DPD table lists the vocative before "in comps".

**Files:**
- Modify: `index.html` (`glossLi`), `build/tests/ui_spells.py`

**Interfaces:**
- Produces: `glossLi(form, k, parts)` (the `.map` arguments it already receives) prints up to three matching cells joined with ` / `; when the piece is not the last of its split (`k < parts.length - 1`) the cell that starts with `รูปในสมาส` comes first, when it is the last piece that cell comes last; the order of the other cells is unchanged.

- [ ] **Step 1: Write the failing UI check** in `ui_spells.py`: `compound member: รูปในสมาส comes before อาลปนะ` (sp1 page 5, tap `ปญฺจสติกสงฺคีติกฺขนฺธเก`; the `li` of `pañcasatika` has `.how` text where `รูปในสมาส` is before `อาลปนะ`); `last piece keeps its case ending first` (the `li` of `khandhake` does not start with `รูปในสมาส`, when it has any cell); `a whole word is unchanged` (the sheet of a word with hits shows the same `.how` as before).
- [ ] **Step 2: Run** `python3 build/tests/ui_spells.py`. Expected: FAIL on the first check.
- [ ] **Step 3: Implement** the ordering inside `glossLi` (a small local sort; the cells come from `analyse(h.i, form)`).
- [ ] **Step 4: Run** `ui_spells.py`, `ui_books.py`, `ui_splits.py`, `ui_hyphen.py`. Expected: all pass.
- [ ] **Step 5: Commit** `fix(ui): the first member of a compound shows the compound form before the vocative`.

### Task 3: The book build and the unresolved-words list

**Files:**
- Modify: `build/build_books.js`, `build/tests/build_books.test.js`, `data/book-*.json` and `build/report/books.md` (regenerated)
- Create: `build/report/unresolved.csv` (generated)

**Interfaces:**
- Consumes: `PaliBook.analyse(…, null, spells)`, `PaliSpells.create`.
- Produces: `loadDeps(dataDir)` returns `{ dpd, decon, spells }` where `spells` is a store with the teacher file of `dataDir` loaded (`{}` when the file is missing); `buildBook(text, config, deps, where)` analyses with `deps.spells` (absent → no corrections); each report's `noneList` entry is `[form, count, pages]` with at most 8 page numbers; `main` writes `unresolved.csv` next to the report (UTF-8 with BOM; header `book,thai,roman,count,pages`; one row per unresolved form of all books, most frequent first within a book).

- [ ] **Step 1: Write the failing tests** in `build_books.test.js`: `a teacher correction makes the build list the intended word` (a one-page book from the `mk` helper holding `มหากรุณิกสฺส`; with `deps.spells` carrying the pair, `book.lemmas` includes `mahākāruṇika` and the page's `l` points at it; without, `lemmas` does not include it); `a correction that leaves `l` and `s` disjoint` (no id in both); `buildBook stays deterministic with corrections`; `noneList entries carry pages` (fixture page numbers, at most 8); `main writes unresolved.csv` (BOM, header, a data row with its pages); `the shipped data: sp1 page 1 lists mahākāruṇika and the index points at page 1` (reads `data/book-sp1.json` and `data/book-index.json`).
- [ ] **Step 2: Run** `node --test build/tests/build_books.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** in `build_books.js` as in the Interfaces (the CSV text is written with the report; escape `"` by doubling).
- [ ] **Step 4: Regenerate the data:** `node build/build_books.js <the four source txt files in /mnt/user-data/uploads>` (18ff7c3b… = sp1, 3b0e3b57… = sp2, 30404994… = vism1, 310307a1… = vism2). Check with `git diff --stat` that only `l`/`s` lists of pages that hold a corrected word, the index entry and the reports changed, and that each page text is identical to before.
- [ ] **Step 5: Run** `node --test build/tests/*.test.js` and the UI tests of Task 2. Expected: all pass.
- [ ] **Step 6: Commit** `feat(build): the book build counts teacher corrections; list unresolved words with pages`.

### Task 4: Release 1.6.0

**Files:** Modify `index.html` (label), `sw.js` (`VERSION`), `README.md`, `build/tests/sw_files.test.js`, `build/tests/ui_books.py`, `build/tests/ui_hyphen.py` and `ui_splits.py` if they assert the label; the release folder `/tmp/rel160`.

- [ ] **Step 1: Update the tests first:** every assertion of `1.5.1` or `pali-v1.5.1` becomes `1.6.0` / `pali-v1.6.0`; run them. Expected: FAIL on the label.
- [ ] **Step 2: Bump** the label and `VERSION`, add a README bullet for the corrections, write the Thai `อ่านก่อน.txt` (what is new, upload steps, post-upload checks: version label, sp1 page 1 sheet shows `ครูแก้แล้ว`, own correction survives a reload, file sizes).
- [ ] **Step 3: Run the full regression:** `node --test build/tests/*.test.js`; `ui_books.py`, `ui_splits.py`, `ui_hyphen.py`, `ui_spells.py`, `ui_smoke.py`, `ui_v133.py`, `v133_test`; the offline service-worker check expecting one more cache entry than 1.5.1 (31).
- [ ] **Step 4: Build `/tmp/rel/pali-v1.6.0-full.zip`** (same layout as 1.5.1 with `อ่านก่อน.txt`), unzip it to a new folder, serve it on port 8768 and run the node and UI suites against the unzipped copy.
- [ ] **Step 5: Commit** `chore: v1.6.0 - printed-typo corrections`.
