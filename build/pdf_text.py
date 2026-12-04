# Text of every page of a PDF, as JSON (a list of strings). Used by build/make_dhp.js.
# Needs pypdf (pip3 install pypdf). Run: python3 build/pdf_text.py <book.pdf> <out.json>
import sys, json
from pypdf import PdfReader
src, dst = sys.argv[1], sys.argv[2]
pages = []
for p in PdfReader(src).pages:
    try: pages.append(p.extract_text() or '')
    except Exception: pages.append('')
json.dump(pages, open(dst, 'w'), ensure_ascii=False)
print(f'{dst}: {len(pages)} pages')
