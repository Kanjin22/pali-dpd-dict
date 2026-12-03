# Words split by a printed hyphen (v1.5.1) — design

Status: approved by delegation on 2026-12-03 ("ตัดสินใจไม่ถูกเลย เอาอย่างไรดี" — the user handed the call to Claude after proposing the linked-halves idea himself). The calls below are Claude's.

## Intent
The set books print a word that does not fit a line as `ปญฺจ-` and continue it on the next line. The app is a study aid used beside the printed book, not a replacement for it. A reader tapping either piece should get one word with one meaning, and the page should keep showing where the printed lines begin.

## What exists (1.4.0 / 1.5.0)
`PaliBook.resolveJoins` merges a word hyphenated at line end (179 places in the four books; the next line may start with `*`) before showing a page, building the word list and building the index. Both views (paragraph view and "แสดงตามบรรทัดในหนังสือ") use it, so the hyphen is never seen there.

## What is left (measured on the shipped data)
- 14 places in verses: the hyphen sits inside a printed line, before the gap between two half-lines (`เทสนาสาสนกถา-   เภทนฺเตสุ`, สมนฺต.๑ หน้า ๒๑). Today a stray `-` shows and the two halves are two words.
- 1 place across a page boundary (สมนฺต.๒ หน้า ๓๒๑). Left as it is: one place, and joining needs the next page.
- `๑-`, `[๒]-`, `ติ- ๒-` are footnote marks, not word hyphens. They stay.
- 11 line-end joins are chains: a word over three or more lines (สมนฺต.๑ หน้า ๑๘, ๑๓๑).

## Goals
1. Paragraph view: the 14 in-line hyphens join like the line-end ones (no `-`, one word).
2. Line view: keep the printed lines and the `-`; every piece of a split word is a button for the same whole word. Tapping any piece opens the sheet for the whole word, all its pieces highlight, the word list has one row, the word is counted once. This applies to line-end splits, chains and in-line splits.
3. The data builder and the app share the join rule, so the page, the word list and the "found in the books" index agree.

## Non-goals
- No change to the pasted-text reader (ตัวช่วยอ่าน): it never joined and still does not.
- No font-size change: measured, 95% of printed lines wrap at 360–420 px even at 13 px; a smaller type only hurts reading Thai-script Pali.
- No joining across pages.

## Approaches considered
A. Join everywhere (the first proposal). Simple, but the line view loses each continuation line's first word, so lines no longer start where the book's do.
B. Keep the hyphen everywhere and link. The paragraph view would show `ปญฺจ- อรหนฺต…` mid-sentence, which reads wrongly because lines are not kept there.
C (chosen). Join in the paragraph view, link in the line view.

## Calls I made
- Linking is done in the token renderer, not by merging text, so each printed line stays a separate row.
- In-line join needs two or more spaces after the hyphen and a Thai letter next, so footnote marks and rule lines never join.
- A chain shares one button index across all its pieces.
- The data is rebuilt from the page texts already in `data/book-*.json` if the original `.txt` cannot be matched, because the join only changes which words the lists see.
