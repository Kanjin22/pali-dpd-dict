# -*- coding: utf-8 -*-
"""The text of a Thai PDF, page by page, as a JSON list of strings (for build/mixbook.js).

Usage: python3 build/pdf_thai.py <book.pdf> <out.pages.json>     (needs pypdf: pip3 install pypdf)

Thai fonts made for old Windows/Mac draw the marks above and below a letter with glyphs of the Private Use Area
(U+F700-U+F71A: shifted tone marks, ฐ and ญ without the tail ...), and the PDF then hands those code points back
instead of the marks. They are mapped back to the Thai letters here, and sara am typed as nikkhahit + aa is joined.
"""
import json
import sys

import pypdf

PUA = dict(zip(range(0xF700, 0xF71B), 'ฐิีึื่้๊๋์่้๊๋์ญัํ็่้๊๋์ฺุู'))
FIX = [('ํา', 'ำ'), ('�า', 'ำ'), ('', '•'), ('ญ ฺ ญ', 'ญฺญ')]


def page_text(page):
    t = (page.extract_text() or '').translate(PUA)
    for a, b in FIX:
        t = t.replace(a, b)
    return t


def main(argv):
    if len(argv) != 2:
        print(__doc__)
        return 1
    reader = pypdf.PdfReader(argv[0])
    pages = [page_text(p) for p in reader.pages]
    with open(argv[1], 'w', encoding='utf-8') as f:
        json.dump(pages, f, ensure_ascii=False, indent=0)
    print(argv[1], len(pages), 'pages', sum(map(len, pages)), 'characters')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
