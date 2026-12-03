# Spelling corrections for printed typos (v1.6.0) — design

## Intent

The set books contain printed typos. Example: sp1 page 1 prints `นโม มหากรุณิกสฺส ตสฺส ฯ`; the word is *mahākāruṇikassa*
(DPD headword *mahākāruṇika*, long ā). Today the dictionary finds nothing, the splitter cuts it into
`mahākaruṇ + i + kassa` (labelled ไม่แน่ใจ), and the learner reads nonsense. The book cannot be corrected, and the
app is a study aid that sits next to the printed book, so two things must hold at once: the page shows exactly what is
printed, and tapping a word explains the word the author meant.

Who: the teacher (ships corrections with the app) and any reader (keeps their own on their device) — the same two
levels as the split editor of v1.5.0.

## Goals

- A correction maps a printed form to the intended form: `mahākaruṇikassa → mahākāruṇikassa`.
- It is used wherever a word is analysed: tapping a word on a book page, the page word list, the "พบในหนังสือ" page
  lists, the reading helper, and the search box (see rules below).
- The printed text is never rewritten. The sheet says what was printed and what it was corrected to, and who corrected it.
- A teacher file `data/spells-extra.json` ships with the app and is cached for offline use; the readers' own
  corrections live in `localStorage` (`pali-spells`).

## Non-goals

- No automatic matching of vowel-length variants for inflected forms (a separate change, measured first).
- No per-place corrections (book + page + line): a correction applies to every occurrence of the printed form.
- No import of a corrections file in the app; the teacher file is edited in the repository.

## Anti-goals

- A correction that silently hides the printed word, or that points at a word the app cannot explain.
- Chains (a → b → c) and self-loops, which make a result depend on the order of entries.

## Approaches considered

1. **A form-level table, `printed → correct`, beside the split table (chosen).** Same shape as v1.5.0 (store with
   `mine` and `teacher`, shared by the app, the tests and the book build). One new small module, one new data file, one
   new editor in the word sheet. Fits the learner's mental model: "this word is a typo for that word".
2. **Per place (book, page, line, position).** Exact, and safe when a typo is also a real word elsewhere, but every
   consumer needs a place key, the reader and the search box have no place, and the teacher must find positions.
   Rejected: much heavier for the same cases we have seen.
3. **Edit the book text files and rebuild.** Loses the faithful page, and the teacher cannot do it from the app.
   Rejected.

## Rules

- **Data.** `spells.js` (`PaliSpells`): store keyed by the printed form (lowercased, ṁ→ṃ, apostrophes dropped), value
  the intended form, one Pali word (Thai or Roman input, stored Roman). Teacher file `{ "mahākaruṇikassa":
  "mahākāruṇikassa" }`; entries that are not a pair of Pali words, or that point at themselves, are ignored. `mine` wins over `teacher`.
- **Analysis (`PaliBook.analyse(dpd, decon, raw, splits, spells)`).** If the form has a correction, the result is the
  analysis of the intended form, with `form` still the printed form and a new `typo: { to, src }` (`src` is `mine` or
  `teacher`). The intended form is analysed with the splits store but **not** with the corrections store: no chains.
  A correction applies even when the printed form has dictionary hits, because a typo can be another real word. It also
  comes before a stored split of the printed form: once a form is a typo, further work (splits) is for the intended word.
- **Search box.** A typed word is corrected only when it has no dictionary hit, like the DPD spelling list: typing a real
  word must never be redirected. The page says "<printed> เป็นคำพิมพ์ผิดในหนังสือ แก้เป็น <intended>".
- **Book build.** `build_books.js` reads the teacher file, so the page word lists (`l`, `s`) and the index count the intended
  word. Readers' own corrections are not part of the data (they live on the device).
- **Sheet.** Shows `เล่มพิมพ์ “X” · ครูแก้แล้ว / แก้เอง → “Y”`. The split editor then works on the intended word. A new
  collapsed editor "แก้คำผิดพิมพ์" has a text field (Thai or Roman), a live preview of the target's meaning, and the buttons
  ใช้คำนี้, ล้างที่แก้เอง and คัดลอกที่แก้ไว้ทั้งหมด. Saving is refused when the target equals the printed form or is neither a
  DPD word nor splittable; the copied text is JSON ready to merge into `data/spells-extra.json`.
- **Page word list.** A corrected row carries the badge of its source.

## Calls I made (the learner can overrule)

- A correction beats a split of the same printed form, and applies even to a printed form that is itself a dictionary word.
- The search box never corrects a word that has a hit; the reader and the book always do.
- The build counts teacher corrections; the teacher's splits stay out of the build (as in v1.5.0).
- The copied text is JSON, not the `form → parts` lines of the split copy button.
- Also in this release (reported by the teacher): in the line under each piece of a split, a piece that is not the last shows the cell "รูปในสมาส" first and every matching cell (up to three), because a compound member carries no case ending; the last piece shows it last.
- The shipped teacher file holds the one example, `mahākaruṇikassa → mahākāruṇikassa`.

## Left to the builder

Class names, spacing and wording of toasts; where in the sheet the editor sits (under the split editor); the CSV layout of
the unresolved-words list (`build/report/unresolved.csv`: book, Thai, Roman, count, first pages).
