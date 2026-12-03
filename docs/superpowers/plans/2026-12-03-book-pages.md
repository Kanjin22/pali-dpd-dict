# Book Pages (หน้าศัพท์ประจำหน้า) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "หนังสือ" screen to the Pali dictionary PWA that shows each printed page of four set books (สมนฺตปาสาทิกา ภาค ๑–๒, วิสุทฺธิมคฺค ภาค ๑–๒) with tappable text, a per-page word list (new-in-book filter, "รู้แล้ว" marks), and back-links from dictionary entries to the pages where a word occurs (app v1.4.0).

**Architecture:** A build script (`build/build_books.js`, Node, run by the assistant, not by the user) repairs and parses the four txt files into `data/book-<id>.json` (page text, footnotes, per-page lemma ids) and `data/book-index.json` (lemma → first pages per book), using the same `pali.js`/`decon.js`/`data/dpd-*.json` the app uses. A shared UMD module `book.js` holds the pure logic used by both the build and the browser (tokenising, analysing a form, joining hyphenated words, paragraph blocks, page helpers). `index.html` reuses the reading helper (`rdInfo`, `wsShow`, token buttons) for the page text and word rows.

**Tech Stack:** Vanilla JS (no bundler), Node 22 `node:test`, Playwright (Python, headless Chromium) for UI checks, existing PWA service worker.

**Spec:** `docs/superpowers/specs/2026-12-03-book-pages-design.md`

## Global Constraints

- App version becomes `1.4.0`: `sw.js` `VERSION = 'pali-v1.4.0'`, version label in `index.html` "เวอร์ชัน 1.4.0", README feature section.
- Static site on Cloudflare Workers assets: every data file < 25 MiB (build fails above 20 MiB). Build outputs: `data/book-index.json` + `data/book-sp1.json`, `book-sp2.json`, `book-vism1.json`, `book-vism2.json`.
- `sw.js` uses `cache.addAll(FILES)`: one 404 fails the whole install. Every new file the app needs (`book.js`, the five data files) must be in `FILES` and exist.
- Reuse the reading helper (`rdInfo`, `wsShow`, `.tk` token buttons); do not write a second tokenizer or word-analysis path.
- Legacy characters: `€` (U+20AC) and U+0080 → ฐ; U+0090 → ญ. Any other character outside Thai block, ASCII, whitespace and ‘ ’ “ ” … stops the build with a report; never dropped silently.
- Unresolved forms (no DPD hit, no spelling fix, no split) ≤ 3% of distinct forms per book (measured on the full books: 0.41–0.64%).
- Compound splits are always labelled "ไม่แน่ใจ" (top-1 splitter accuracy ≈ 68%); never present a split as certain.
- Source txt files stay out of the repo; only processed data and trimmed test fixtures (pages 1–10 of sp1 and vism1, pages 1–3 of sp2) are committed. `build/` is already in `.assetsignore`.
- Existing behaviour must not change: `v133_test.js`, `decon_test.js`, `ui_smoke.py`, `ui_v133.py` (in `/home/claude/audit`) keep passing.
- UI text is Thai. Page numbers display as Thai numerals, and input accepts Thai or Arabic digits.

## Review Focus

1. **Page box gets junk** ("abc", empty, "0", "99999", "๑๒", "5.7"): keep the current page, never throw; out of range clamps. (Task 2 `clampPage`, Task 4 UI test)
2. **Bad source files**: unknown character, missing/duplicated page number, header title not in config → build stops with a message naming file, page and character code. (Task 1, Task 3)
3. **Forms with no answer** (typos like `etka`, `itocītoca`): the word stays in the text as a tappable token and appears in the list marked "ไม่พบ"; split compounds marked "ไม่แน่ใจ". (Task 4 UI test)
4. **Book file fails to load** (404, offline before first cache): the book screen shows a message with a retry button; the rest of the app keeps working. (Task 4 UI test)
5. **Known-marks storage unusable or corrupt** (`localStorage` throws, value is `{bad`): page still renders, "รู้แล้ว" works in memory for the session. (Task 4 UI test)

---

## File Structure

| File | Responsibility |
|---|---|
| `build/bookparse.js` (create) | Build-only. Legacy-character repair, character check, page splitting and validation, footnote separation. |
| `book.js` (create, shipped) | UMD `PaliBook` (browser global) / `module.exports` (Node). Pure logic shared by build and app. |
| `build/books.config.json` (create) | Maps the header title line of each volume to `id`, `short`, `title`. |
| `build/build_books.js` (create) | CLI + exported functions: parse → analyse → write `data/book-*.json`, `data/book-index.json`, quality report. |
| `build/report/books.md` (create, generated) | Counts, top unresolved forms, sizes. Not served. |
| `build/tests/*.test.js`, `build/tests/ui_books.py`, `build/tests/fixtures/*.txt` (create) | Tests and trimmed fixtures. |
| `data/book-index.json`, `data/book-<id>.json` (create, generated) | Shipped data. |
| `index.html` (modify) | Script tag, `#openBook` button, shared token renderer, book screen, back-links in `entry()`. |
| `sw.js`, `README.md`, `.assetsignore` (modify) | Cache list, version, docs. |

Data formats (fixed here; later tasks rely on them):

```
data/book-<id>.json = {
  "id": "sp1", "short": "สมนฺต. ๑", "title": "สมนฺตปาสาทิกา ภาค ๑",
  "lemmas": ["dhamma", "vinaya", ...],       // clean lemma keys, ordered by first occurrence in the book
  "pages": [ { "n": 1,                        // printed page number (consecutive)
               "t": "<body lines joined by \n, repaired, footnote lines removed, hyphen joins NOT resolved>",
               "f": ["<footnote line without the leading ' @ '>", ...],
               "l": [lemmaId, ...],           // found directly (lookup or spelling fix), first-occurrence order on the page
               "s": [lemmaId, ...] } ]        // found only inside split compounds, not already in "l"
}
data/book-index.json = {
  "books": [ { "id": "sp1", "short": "สมนฺต. ๑", "title": "...", "count": 630, "file": "data/book-sp1.json" }, ... ],
  "lem": { "dhamma": { "sp1": [totalPages, p1, p2, ...up to 12 ascending page numbers] } }   // pages = union of "l" and "s"
}
```

---

### Task 1: Source parsing (`build/bookparse.js`)

**Files:**
- Create: `build/bookparse.js`, `build/tests/bookparse.test.js`
- Create fixtures: `build/tests/fixtures/sp1.txt` (pages 1–10 of the สมนฺต. ๑ file), `vism1.txt` (pages 1–10 of วิสุทฺธิ. ๑), `sp2.txt` (pages 1–3 of สมนฺต. ๒; raw bytes unchanged so U+0080 stays). Cut each at the header of the next page.

**Interfaces:**
- Produces:
  - `repairLegacy(text: string): string` — U+20AC, U+0080 → `ฐ`; U+0090 → `ญ`; also normalises `\r\n` → `\n`.
  - `assertKnownChars(text: string, where: string): void` — throws `Error` whose message contains `U+XXXX` (4+ hex digits, uppercase) and `where` for the first character outside: U+0E01–U+0E3A, U+0E40–U+0E5B, U+0020–U+007E, `\n`, `\t`, ‘ ’ “ ” …
  - `parseBook(text: string, where: string): { title: string, pages: { n: number, lines: string[] }[] }` — runs repair + char check, splits on the 4-line header (`====…`, series line, `<title> หน้า N`, `====…`); `title` is the third header line minus `หน้า N` and trailing spaces; throws if titles differ across pages, if page numbers are not consecutive (message names the page before the gap/duplicate), or if no header is found.
  - `pageParts(lines: string[]): { body: string[], notes: string[] }` — lines matching `/^\s*@/` go to `notes` with `^\s*@ ?` removed; trailing empty lines of `body` trimmed.

- [ ] **Step 1: Write failing tests** in `build/tests/bookparse.test.js` (`node:test`, `assert/strict`):
  - `repairLegacy('€า\u0090า\u0080')` equals `'ฐาญาฐ'`.
  - `assertKnownChars('ธมฺโม ฯ ๑- “x” …', 't')` does not throw; `assertKnownChars('ก ข', 'sp9 p4')` throws matching `/U\+00A0.*sp9 p4/`.
  - `parseBook(fixture sp1)`: `title === 'วินยฏฺฐกถา (สมนฺตปาสาทิกา ๑)'`, 10 pages, `pages[0].n === 1`, last `n === 10`, no `€`/`\u0090` in any line.
  - `parseBook(fixture sp2)`: title `'วินยฏฺฐกถา (สมนฺตปาสาทิกา ๒)'`, 3 pages, no `\u0080` left.
  - `parseBook(fixture vism1)`: title `'วิสุทฺธิมคฺค ๑ ข้อ 0'`.
  - Synthetic text with headers for pages 1, 2, 4 throws matching `/page 2/`; pages 1, 2, 2 throws; two different titles throws.
  - `pageParts` on sp1 page 5 gives `notes` deep-equal `['๑. วิ. จุลฺ. ๗/๓๗๙. ๒. ที. มหา. ๑๐/๑๗๘.']`; on vism1 page 3 gives `['๑. ขุ. ธ. ๒๕/๕๑ ฯ ๒. ขุ. ธ. ๒๕/๖๕ ฯ ๓. สํ. ส. ๑๕/๗๘ ฯ', '๔. สํ. ส. ๑๕/๗๔ ฯ']`; no body line starts with `@`.
- [ ] **Step 2: Run** `node --test build/tests/bookparse.test.js` → FAIL (module missing).
- [ ] **Step 3: Implement** the four functions above in `build/bookparse.js` (CommonJS). Header regex: `/={10,}\n([^\n]*)\n([^\n]*?)หน้า (\d+) *\n={10,}\n/` — the series line is group 1, title is group 2 trimmed.
- [ ] **Step 4: Run** the test file → PASS.
- [ ] **Step 5: Commit** `git add build/bookparse.js build/tests && git commit -m "feat(books): parse and validate book txt files"`.

---

### Task 2: Shared logic (`book.js`)

**Files:**
- Create: `book.js`, `build/tests/book.test.js`

**Interfaces:**
- Consumes: `pali.js` (`thaiToRoman`, `isThai`, `cleanLemma`, `DPD`), `decon.js` (`Decon`); in Node `require('./pali.js')`, in the browser `root.Pali`. UMD export name `PaliBook`.
- Produces (all pure, no DOM):
  - `RD_TOKEN: RegExp` — exactly `/([a-zāīūṃṅñṭḍṇḷ]+(?:['’][a-zāīūṃṅñṭḍṇḷ]+)*)/i` (moved from `index.html`).
  - `toRoman(text: string): string` — per line: Thai line → `thaiToRoman`, applied separately to each piece around the literal `ฯเปฯ` (which is left untouched so it yields no token); lowercased.
  - `forms(text: string): string[]` — ordered roman forms with repeats: `toRoman(text).split(RD_TOKEN)` odd items, `ṁ`→`ṃ`, apostrophes removed (same normalisation `rdInfo` uses). Callers must pass text after `resolveJoins`.
  - `analyse(dpd, decon | null, raw: string): { form: string, hits: Hit[], split: Split | null, fix: string }` — the body of today's `rdInfo` minus its cache, verbatim in behaviour (lookup → `decon.spell` fix → `decon.split(form)[0]`; fold-only hits with form length > 5 take a split only if `src === 'manual'`).
  - `lemmaKeys(dpd, info): { direct: string[], viaSplit: string[] }` — `direct = [cleanLemma(lemma_1 of hits[0])]` when `info.hits.length`, else `[]`; `viaSplit` = clean lemma of the first hit of each `split.parts` item that has one (deduped), only when `info.hits` is empty.
  - `resolveJoins(lines: string[]): string[]` — while a line matches `/[ก-๎]-\s*$/` and a next line exists: remove the `-`, append the first whitespace-delimited token of the next line (after its leading spaces and one optional `*`), remove that token from the next line (keeping the next line's original leading spaces), drop the next line if now blank. Dash-only lines are never joined.
  - `blocks(text: string, faithful: boolean): Block[]` where `Block = { k: 'p' | 'v' | 'rule' | 'line', t: string, ind?: number }`. Lines first pass through `resolveJoins`. Dash-only line → `{k:'rule', t:''}`. Non-faithful: indent ≥ 12 → `{k:'v', t: trimmed}`; indent 4–11 starts a new `'p'`; indent < 4 continues the current `'p'` (joined with one space; starts one if none). Faithful: every non-rule line → `{k:'line', t: trimmed, ind: indent}`. Empty text → `[]`.
  - `clampPage(book: {pages:{n:number}[]}, input: string): number | null` — accepts Thai or Arabic digits only (`/^\s*[0-9๐-๙]+\s*$/`), else `null`; clamps to first/last page number.
  - `pageOf(book, n: number): Page | null` — `book.pages[n - book.pages[0].n]` if its `n` matches, else `null`.
  - `firstPages(book): Map<string, number>` — lemma key → lowest page number whose `l` or `s` contains it.
  - `pagesFor(index, lemma: string): { id: string, short: string, total: number, pages: number[] }[]` — one item per book that has the lemma, in `index.books` order.
  - `thaiNum(n: number): string` — Thai numerals.

- [ ] **Step 1: Write failing tests** in `build/tests/book.test.js` (load `data/dpd-core.json`, `dpd-decon.json`, `dpd-freq.json` once; fixtures from Task 1):
  - `resolveJoins(['  เอเกนูนปญฺจ-','  *อรหนฺตสตานิ อุจฺจินีติ ฯ'])` deep-equals `['  เอเกนูนปญฺจอรหนฺตสตานิ','  อุจฺจินีติ ฯ']`; chain `['ก-','*ข-','*ค ง']` → `['กขค','ง']`; `['            --------','   นโม']` unchanged.
  - `forms` on sp1 page 5 body starts with `['pañcasatikasaṅgītikkhandhake','vuttā','nidānakosallatthaṃ','pana','idhāpi','iminā','nayena','veditabbā']`; `forms('ฯเปฯ')` is `[]`; `forms('')` is `[]`.
  - `blocks(sp1 page 1 body, false)` contains at least one `{k:'rule'}`; `blocks(sp1 page 5 body, false)` kinds start `['p','v','p']`, second block `t === 'พาหิรนิทานวณฺณนา'`; `blocks(sp1 page 5 body, true)` has no `'p'` and every block has `ind` as a number; `blocks('', false)` is `[]`.
  - `analyse(dpd, decon, 'dhammo').hits.length > 0` and `lemmaKeys(...)` → `{direct:['dhamma'], viaSplit:[]}`; for a form with no hit but a split (take the first split-only form found in sp1 fixture, assert `viaSplit.length >= 2` and `direct` empty); for `'etka'` hits empty (`split` may be null), `lemmaKeys` → both empty.
  - `clampPage(book, …)` with a 630-page book: `'abc'`, `''`, `'5.7'`, `'-3'` → `null`; `'๑๒'` → 12; `'0'` → 1; `'99999'` → 630; `' 7 '` → 7.
  - `firstPages` / `pagesFor` on a small synthetic book/index (2 pages, 2 lemmas): exact maps and exact `pagesFor` result.
  - `thaiNum(630) === '๖๓๐'`.
- [ ] **Step 2: Run** `node --test build/tests/book.test.js` → FAIL.
- [ ] **Step 3: Implement** `book.js` with the signatures above. `analyse` is copied from `index.html` `rdInfo` (lines `let hits = …` to `return r`), so behaviour is identical by construction.
- [ ] **Step 4: Run** the test file → PASS.
- [ ] **Step 5: Commit** `git add book.js build/tests/book.test.js && git commit -m "feat(books): shared tokenising, analysis and page helpers"`.

---

### Task 3: Build script and data for the four volumes

**Files:**
- Create: `build/books.config.json`, `build/build_books.js`, `build/tests/build_books.test.js`, generated `data/book-*.json`, `data/book-index.json`, `build/report/books.md`

**Interfaces:**
- Consumes: `parseBook`, `pageParts`, `assertKnownChars` (Task 1); `forms`, `analyse`, `lemmaKeys`, `resolveJoins` (Task 2).
- `build/books.config.json` is an array of `{ id, short, title, match }` where `match` is the exact parsed header title: `sp1` "วินยฏฺฐกถา (สมนฺตปาสาทิกา ๑)" → short "สมนฺต. ๑", title "สมนฺตปาสาทิกา ภาค ๑"; `sp2` "วินยฏฺฐกถา (สมนฺตปาสาทิกา ๒)" → "สมนฺต. ๒", "สมนฺตปาสาทิกา ภาค ๒"; `vism1` "วิสุทฺธิมคฺค ๑ ข้อ 0" → "วิสุทฺธิ. ๑", "วิสุทฺธิมคฺค ภาค ๑"; `vism2` "วิสุทฺธิมคฺค ๒ ข้อ 0" → "วิสุทฺธิ. ๒", "วิสุทฺธิมคฺค ภาค ๒".
- Produces:
  - `buildBook(text: string, config: Config[], deps: {dpd, decon}, where: string): { book: BookJson, report: Report }` — `Report = { id, pages, forms, ok, split, none, noneList: [form, count][] , bytes? }`. Throws if the title matches no config entry (message includes the title).
  - `buildIndex(books: BookJson[], config): IndexJson` (formats above; at most 12 pages per lemma per book, ascending).
  - CLI: `node build/build_books.js [--config build/books.config.json] [--out data] [--report build/report/books.md] <file.txt>...` — writes `book-<id>.json`, `book-index.json` (books ordered as in config), the markdown report (per book counts and percentages, top 40 unresolved forms by frequency, split-form share, file sizes); exits non-zero if any book has unresolved > 3% of distinct forms or any output file > 20 MiB. Output is deterministic (same input → identical bytes) and JSON is written without indentation.
  - Per page: body lines = `pageParts(...).body` joined by `\n` → `t`; `forms(resolveJoins(body).join('\n'))` → distinct forms in order → `analyse` → `l`/`s` lemma ids via the book's `lemmas` table (ids assigned in first-occurrence order; `s` excludes ids already in `l`).

- [ ] **Step 1: Write failing tests** in `build/tests/build_books.test.js` (fixtures; loads real DPD data):
  - `buildBook(sp1 fixture)`: `book.id === 'sp1'`, `book.pages.length === 10`, `pages[4].f` deep-equals `['๑. วิ. จุลฺ. ๗/๓๗๙. ๒. ที. มหา. ๑๐/๑๗๘.']`, `report.none / report.forms <= 0.03`, every `l`/`s` id < `lemmas.length`.
  - Lemma facts (sets are supersets because compound parts also count): in the index built from the sp1 fixture, `lem['vinaya'].sp1` has total ≥ 4 and its listed pages include `2, 3, 4, 5`; `lem['dhamma'].sp1` pages include `3, 5`; `lem['ānanda'].sp1` pages include `5`; `lem['saṅgīti'].sp1` pages include `7`.
  - `buildBook` on sp2 fixture returns `id === 'sp2'` and its text contains `ฐ` and no `\u0080`.
  - A text whose title is not in config throws matching `/title/`; a body containing U+00A0 throws matching `/U\+00A0/`.
  - Building the same fixture twice gives byte-identical `JSON.stringify(book)`.
- [ ] **Step 2: Run** `node --test build/tests/build_books.test.js` → FAIL.
- [ ] **Step 3: Implement** `build/books.config.json` and `build/build_books.js` (CommonJS; loads `data/dpd-core.json`, `dpd-decon.json`, `dpd-freq.json` the same way the tests do). Page `t` keeps lines as printed (joins unresolved) so the faithful view can show the book's own line breaks.
- [ ] **Step 4: Run** the test file → PASS.
- [ ] **Step 5: Build the real data**: `node build/build_books.js /mnt/user-data/uploads/18ff7c3b-*.txt /mnt/user-data/uploads/3b0e3b57-*.txt /mnt/user-data/uploads/30404994-*.txt /mnt/user-data/uploads/310307a1-*.txt` (sp1, sp2, vism1, vism2; the id comes from the header title, not the file name). Expected: four books with pages `630, 569, 291, 288`, unresolved between 0.3% and 1% of distinct forms, exit code 0, sizes printed, `build/report/books.md` written. If the count differs, stop and investigate before continuing.
- [ ] **Step 6: Spot check by eye in the report/terminal**: print page 1 and page 100 of each book through `blocks(...)`; confirm no `€`, `\u0080`, `\u0090` and that `ฐ`/`ญ` words read correctly (e.g. `วินยฏฺฐกถา`).
- [ ] **Step 7: Commit** `git add build data/book-*.json && git commit -m "feat(books): build script and data for sp1, sp2, vism1, vism2"`.

---

### Task 4: Book screen in `index.html`

**Files:**
- Modify: `index.html`
- Create: `build/tests/ui_books.py` (Playwright, serves the app folder with `python3 -m http.server`, service workers blocked)

**Interfaces:**
- Consumes: `PaliBook` (Task 2), data files (Task 3), existing `rdInfo`, `wsShow`, `wsHide`, `glossLi`, `splitChips`, `thaiLine`, `store`, `fetchJSON`, `esc`, `$`, `toast`, `view`, `dpd`, `decon`.
- Refactors (behaviour-preserving):
  - `<script src="book.js"></script>` after `decon.js`; `const RD_TOKEN = PaliBook.RD_TOKEN`; `rdInfo(raw)` becomes a cache wrapper around `PaliBook.analyse(dpd, decon, raw)`.
  - Extract from `readerRefresh` the line-rendering part into `rdLinesHtml(romanText: string, cls = ''): { html: string, nOk: number, nSplit: number, nNo: number }` (pushes into `rdToks`, same markup; `cls` is added to each line's `<p class="rdl">`; the book screen passes `PaliBook.toRoman(block.t)`); `readerRefresh` calls it. `thaiLine(keys, max = 2)` gets the optional `max`.
- Produces (DOM contract the tests use):
  - Header button `#openBook` ("หนังสือ") in `.hbtns`; header must not overflow at 360 px width.
  - Book chooser: one `button[data-book="<id>"]` per book in `book-index.json`, showing `short` and page count; last position from `store 'pali-book-pos' = {id, n}`.
  - Page view (`view = {k:'book', id, n}`): title `h2#bkTitle` text `"<short> · หน้า <thaiNum(n)> / <thaiNum(last)>"`; `input#bkPage` (go on Enter/`change`, junk → keep page and `toast`), `button#bkPrev`, `button#bkNext` (disabled at ends); text in `#bkText` rendered from `PaliBook.blocks(text, faithful)` through `rdLinesHtml` (each block's `t` as one line; class `bk-p`/`bk-v`, `<hr>` for rule); `label > input#bkFaith` "แสดงตามบรรทัดในเล่ม" (state in `store 'pali-book-faith'`); footnotes in `#bkNotes`; word list `ul#bkWords` (`li` per distinct form in order, using `glossLi`-style markup but: Thai headword first, meaning = first Thai dictionary item for the lemma else the DPD meaning, "ไม่แน่ใจ" badge on splits, "ไม่พบ" badge when unresolved); filter buttons `[data-bkf="all"|"new"|"unknown"]`; `button.bk-known[data-lem][aria-pressed]` per row (split rows carry all part lemmas space-separated); row click on the word → `wsShow(firstTokenIndexOfForm)`.
  - "ใหม่ในเล่ม" = the row's lemma key(s) have `PaliBook.firstPages(book).get(key) === n` (any key for splits); "ยังไม่รู้" = not all keys in the known set; unresolved rows appear in `all` and `unknown` only. Known set persisted as an array in `store 'pali-book-known'`, shared by all books; if parsing or saving fails use an in-memory `Set`.
  - Load failure: `#bkText` replaced by a message containing "โหลดหนังสือไม่สำเร็จ" and `button#bkRetry`.
  - Opening the screen sets `view`, clears `#conv`, calls `wsHide()` like `readerOpen`; the existing mode buttons and search input leave the screen (`view = null`) as they do for the reader.

- [ ] **Step 1: Write the failing UI test** `build/tests/ui_books.py` (against real data; helper `goto_book(id, n)` clicks `#openBook`, `[data-book]`, types the page):
  - Chooser lists 4 buttons; sp1 shows 630 pages.
  - sp1 page 5: `#bkTitle` contains `สมนฺต. ๑ · หน้า ๕ / ๖๓๐`; `#bkText .tk` count equals `PaliBook.forms(PaliBook.resolveJoins(page.t.split('\n')).join('\n')).length` (evaluate in page after fetching `data/book-sp1.json`); `#bkNotes` contains `วิ. จุลฺ. ๗/๓๗๙`; text contains `ธมฺมจกฺกปฺปวตฺตนํ` and contains no `€`/U+0090; `#bkText` has a `.bk-v` block `พาหิรนิทานวณฺณนา`.
  - Clicking the first `.tk` in `#bkText` opens `#wsheet` (not hidden).
  - Faithful toggle: with `#bkFaith` on, `#bkText` has no `.bk-p` and more block elements than before.
  - Navigation: `#bkNext` → title shows `หน้า ๖`; `#bkPrev` disabled on page 1, `#bkNext` disabled on page 630; typing `99999` → page 630; typing `abc` → page unchanged and no JS error; typing `๑๒` → page 12 (Review Focus 1).
  - Filters: on sp1 page 1, `all` count ≥ `new` count > 0 (every page-1 row with a lemma is "new"); clicking `.bk-known` on the first row sets its `aria-pressed="true"`, drops the `unknown` count by 1, and survives a reload; on page 2 no row in the `new` filter has a lemma key that is in page 1's `l` list.
  - Review Focus 3: find (via page.evaluate over `data/book-sp1.json`) a page containing form `itocītoca`; on that page the token has class `no` and the word list has an `li` with "ไม่พบ"; clicking the token opens `#wsheet` with the not-found message; a page with a split form has an `li` with "ไม่แน่ใจ".
  - Review Focus 4: `page.route('**/data/book-sp2.json', abort)` then open sp2 → `#bkRetry` visible and `#openRead` still works; unroute and click retry → page renders.
  - Review Focus 5: `add_init_script` sets `localStorage['pali-book-known'] = '{bad'` → page renders and marking works; second context where `Storage.prototype.setItem` throws → renders and marking still toggles within the session.
  - Position memory: reload after viewing sp1 page 12, `#openBook` then chooser shows a "ต่อจากหน้า ๑๒" resume button that opens page 12.
  - Layout: at viewport 360×740 `document.documentElement.scrollWidth <= innerWidth` on the home screen and the book page.
  - Regression: `#openRead` reader and a normal search still work (reuse two assertions from `/home/claude/audit/ui_smoke.py`).
- [ ] **Step 2: Run** `python3 build/tests/ui_books.py` → FAIL (no `#openBook`).
- [ ] **Step 3: Refactor** `rdInfo`, `RD_TOKEN`, `readerRefresh`, `thaiLine` as listed; run `/home/claude/audit/ui_smoke.py` and `ui_v133.py` → still PASS before adding the screen.
- [ ] **Step 4: Implement** the book screen to the DOM contract above (functions `bookOpen()`, `bookShow(id, n)`, `bookRows(page, book)`), loading `data/book-index.json` lazily on first use (Task 5 also loads it after DPD) and `data/book-<id>.json` on opening a book (cache loaded books in a `Map`).
- [ ] **Step 5: Run** `python3 build/tests/ui_books.py` and the two audit UI scripts → all PASS.
- [ ] **Step 6: Commit** `git add index.html build/tests/ui_books.py && git commit -m "feat(books): book screen with page text, word list and known marks"`.

---

### Task 5: Back-links from dictionary entries

**Files:**
- Modify: `index.html` (`entry()`, startup data loading, click handler), extend `build/tests/ui_books.py`

**Interfaces:**
- Consumes: `PaliBook.pagesFor`, book screen `bookShow(id, n)` (Task 4), `book-index.json`.
- Produces: in each `article.entry`, below the headword block, `div.bklink` (only when the lemma is in the index) with text `พบในหนังสือ:` followed by, per book, `<short> หน้า <p1>, <p2>, …` (first 5 pages) and `(อีก N หน้า)` when `total` exceeds the pages listed; each page is `button.bkp[data-bk="<id>"][data-pg="<n>"]` that opens that page of that book (clears search state like other screens). Lemma key = `P.cleanLemma(lemma_1)`. `book-index.json` loads after DPD/decon (after the existing `Promise.all([...dpd-decon, dpd-freq])` block); when it arrives and `view === null` the current search is re-run once so the row appears; a failed load is silent and no row is shown.

- [ ] **Step 1: Extend the UI test**: search `dhamma` → `.bklink` contains `สมนฺต. ๑` and a `button.bkp`; clicking the first `button.bkp` opens the book screen with `#bkTitle` showing that book and page; the page text contains a token whose roman form is `dhamma…` (any `.tk` with `data-tk` whose `rdToks` entry starts with `dhamm`); a rare word absent from every book (search `abhiññā` or any lemma not in the index, choose one by checking the index in the test) shows no `.bklink`; with `book-index.json` aborted via `page.route`, search `dhamma` still renders the entry with no `.bklink` and no console error.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `entry()` addition, index loading, and a delegated click handler for `button.bkp` calling `bookShow`.
- [ ] **Step 4: Run** `python3 build/tests/ui_books.py` + the audit UI scripts → PASS.
- [ ] **Step 5: Commit** `git add index.html build/tests/ui_books.py && git commit -m "feat(books): show where a word occurs in the set books"`.

---

### Task 6: Release 1.4.0

**Files:**
- Modify: `sw.js`, `README.md`, `index.html` (version label), `.assetsignore` (if present in the repo copy: add `docs`, `.DS_Store`)
- Create: `build/tests/sw_files.test.js`

**Interfaces:**
- Consumes: everything above.
- Produces: `pali-v1.4.0` service worker with `book.js`, `data/book-index.json`, and the four `data/book-<id>.json` in `FILES`; a zip `pali-v1.4.0-full.zip` (folder `pali-dpd-dict/` with all app files, all data, `build/` without the source txt, `docs/`, `อ่านก่อน.txt` in Thai explaining how to upload).

- [ ] **Step 1: Write failing test** `build/tests/sw_files.test.js`: parse `FILES` from `sw.js` (regex over the array literal); assert `VERSION === 'pali-v1.4.0'`; every entry (except `'./'`) exists on disk; every `data/*.json` and every root `*.js`/`index.html` is listed; no duplicates.
- [ ] **Step 2: Run** `node --test build/tests/sw_files.test.js` → FAIL.
- [ ] **Step 3: Update** `sw.js` (`VERSION`, add `book.js` and the five data files), version label in `index.html`, README ("ฟีเจอร์ (เวอร์ชัน 1.4.0)" + a "หนังสือ" bullet incl. how to rebuild: `node build/build_books.js <txt files>`), `.assetsignore`.
- [ ] **Step 4: Full regression**: `node --test build/tests/`, `node /home/claude/audit/v133_test.js --dpd`, `node /home/claude/audit/decon_test.js`, `python3 build/tests/ui_books.py`, `python3 /home/claude/audit/ui_smoke.py`, `python3 /home/claude/audit/ui_v133.py` — all pass. Measure app start: Playwright `performance.now()` to first search result on the home page is not slower than on v1.3.3 by more than 100 ms (book data must not load at start except the index after DPD).
- [ ] **Step 5: Package** the zip (verify it unzips, contains all 5 book data files and no `*.txt` sources), commit `git commit -m "chore: v1.4.0 – books"`, and send it with `SendUserFile`.
- [ ] **Step 6 (after the user uploads)**: with the built-in browser open the live site: `sw.js` shows `pali-v1.4.0`, the five data files return 200 with the same byte sizes as the zip, the book screen opens sp1 page 5, and a dictionary search for `dhamma` shows the back-link. Tell the user what to eyeball (5 pages per book, per the spec's acceptance).
