# Hyphen-linked words Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline).

**Goal:** In the line view a word split by a printed hyphen keeps its `-` and is one tappable word; in the paragraph view the 14 in-line hyphens join.
**Architecture:** `book.js` owns the join rules (pure, tested in Node); `index.html`'s `rdLinesHtml` ties the pieces to one index.
**Tech Stack:** plain JS, node:test, Playwright (Python) UI checks.
**Spec:** `docs/superpowers/specs/2026-12-03-hyphen-links-design.md`

## Global Constraints
- No `Object.hasOwn`, `structuredClone`; no new files in `FILES` except tests.
- Version `pali-v1.5.1`, label `เวอร์ชัน 1.5.1`.
- The line-end join result (`resolveJoins` on every real page) must stay identical except the 14 in-line joins.
- Footnote marks (`๑-`, `[๒]-`, `ติ- ๒-`) and rule lines (`-----`) never join or link.
- Never throw on odd text; the reader screen is unchanged.

## Review Focus
1. A word over three or more lines (sp1 p131: five pieces): every piece is a button for the same word; one word-list row.
2. A hyphen at the end of the last line of a page (sp2 p321) or before a rule line: stays a plain `-`, no link, no error.
3. A hyphen followed by a gap and then a digit or bracket (`ติ-   ๒-`): not joined, not linked.
4. The paragraph view and the reader show no new behaviour except the 14 joined places.
5. Highlight and counts: both pieces highlight; the word is counted once in "พบ/แยก/ไม่พบ".

### Task 1: join rules in book.js
**Files:** Modify `book.js`; Test `build/tests/book.test.js`
**Interfaces:** Produces `resolveJoins(lines)` (also joins `Thai-` + 2+ spaces + Thai letter inside a line); `blocks(text, faithful)` where in faithful mode each `{k:'line'}` may carry `lk: {g:number, pos:'first'|'mid'|'last', whole:string}` (`whole` = the full joined word in the book's script) and the `*` marker of a continuation line is removed; the hyphen stays in `t`.
- [ ] Tests: in-line join examples; footnote/rule/digit lines unchanged; all real pages: no `Thai-  Thai` left after `resolveJoins`, line-end join count 179 unchanged; faithful blocks: pieces per group, chain of 3, last-line and rule-next unlinked, `*` removed, real-data total `first+mid` = 178; paragraph `blocks` text equals `resolveJoins`.
- [ ] Watch them fail, implement, watch them pass, whole suite green, commit `feat(books): join hyphen+gap in verses; faithful lines carry word links`.

### Task 2: linked pieces in the book screen
**Files:** Modify `index.html` (`rdLinesHtml`, `bookRender`, `wsShow`); Create `build/tests/ui_hyphen.py`
**Interfaces:** Consumes `lk` from Task 1. `rdLinesHtml(text, cls, acc, opt)` with `opt = { gap: bool, lk }`; both pieces share one `data-tk`.
- [ ] `ui_hyphen.py` (RED first): sp1 p21 line view: `เทสนาสาสนกถา` piece and `เภทนฺเตสุ` piece are `.tk` with the same `data-tk`; tapping the second opens the sheet for the joined word; two `.tk.sel`; word list has one row for it; the `-` is still in the text; paragraph view of p21 has no `-` text node and one token. sp1 p18 chain: three pieces same index. sp2 p321 last line: a stray `-`, no error. Reader text with `a-   b` unchanged. 360 px no overflow.
- [ ] Implement; run `ui_hyphen.py`, `ui_splits.py`, `ui_books.py`; commit `feat(books): tap any piece of a hyphen-split word`.

### Task 3: data, regression, release
- [ ] Rebuild `data/book-*.json` and `book-index.json` with the new join rule (`node build/build_books.js`, sources in uploads, else from the stored page texts); diff stats: only pages with the 14 places change.
- [ ] `sw.js` `pali-v1.5.1`, label, README line, tests follow; full regression (node, ui_books, ui_splits, ui_hyphen, ui_smoke, ui_v133, v133_test, offline SW).
- [ ] Whole-branch self-review against Review Focus; ledger `Final:`; zip `/tmp/rel/pali-v1.5.1-full.zip` with a new Thai `อ่านก่อน.txt`; commit `chore: v1.5.1 - hyphen-linked words`.
