# -*- coding: utf-8 -*-
"""A volume kept as one file per page (000001.txt ..., each line "<span class="LineNumber"> 001 </span>text", the
footnotes below without a number; UTF-8 or Thai Windows encoding) -> one .txt in the form of the other volumes, which
build/build_books.js reads:

    ========================================
     อรรถกถาบาลี เล่มที่ 3
    วินยฏฺฐกถา (สมนฺตปาสาทิกา ๓) หน้า 1
    ========================================
      line ...
     @ ๑. footnote

A footnote mark (<SUP>๑</SUP>) is written " ๑-" as in those volumes; bold and the other tags are dropped. Verse lines
(set in, or opening with a tab, with one or two wide gaps) keep their gaps; a prose line has its justified spaces made single,
and the first line of a paragraph is set in six spaces.

สมนฺต. ๒ was made so too, but only as the guide to its page breaks for build/dedupe_joins.py (its page files have typos,
empty and shifted pages, so the text is the old file's).

Usage: python3 build/pagefiles_to_txt.py <folder> "<volume line>" "<title>" <out.txt>
  e.g. python3 build/pagefiles_to_txt.py ".../สมนฺตปาสาทิกา 03" "อรรถกถาบาลี เล่มที่ 3" "วินยฏฺฐกถา (สมนฺตปาสาทิกา ๓)" build/pali-books/sp3.txt
"""
import os, re, sys

BAR = '=' * 40
LINE = re.compile(r'^\s*<span class="LineNumber">\s*\d+\s*</span>(.*)$')


def read(path):
    b = open(path, 'rb').read()
    try:
        return b.decode('utf-8')
    except UnicodeDecodeError:
        return b.decode('cp874')


def page_file(folder, n):
    for name in ('%06d.txt' % n, '%d.txt' % n):
        p = os.path.join(folder, name)
        if os.path.exists(p):
            return p
    return None


def text_of(s):
    s = re.sub(r'<SUP>\s*([๐-๙]+)\s*</SUP>', r' \1- ', s)
    s = re.sub(r'<[^>]*>', '', s).replace('\xa0', ' ').rstrip()
    if re.match(r'^[ \t]*\t|^ {4,}', s) and len(re.findall(r'\S(?: {2,}|\t)\S', s)) < 3:
        return '  ' + s.replace('\t', '        ').rstrip()      # verse or heading: its gaps stay
    lead = '      ' if re.match(r'^[ \t]{4,}|^\t', s) else '  '   # a paragraph opens set in, as in the other volumes
    return lead + re.sub(r'[ \t]{2,}', ' ', s.strip())


def repair(s):  # as repairLegacy in bookparse.js: the old files keep ฐ and ญ as these code points
    return s.replace('\u20ac', 'ฐ').replace('\x80', 'ฐ').replace('\x90', 'ญ')


def main(folder, volume, title, out):
    pages, n = [], 1
    while (p := page_file(folder, n)):
        body, notes = [], []
        for l in read(p).split('\n'):
            m = LINE.match(l)
            if m:
                body.append(text_of(m.group(1)))
            elif re.sub(r'<[^>]*>', '', l).strip():
                notes.append(' @ ' + re.sub(r' {2,}', ' ', re.sub(r'<[^>]*>', '', l).strip()))
        pages.append(f'{BAR}\n {volume}\n{title} หน้า {n} \n{BAR}\n' + '\n'.join(body + notes) + '\n')
        n += 1
    if not pages:
        sys.exit(f'no page files in {folder}')
    os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
    open(out, 'w', encoding='utf-8').write(''.join(pages))
    print(out, len(pages), 'pages')


if __name__ == '__main__':
    if len(sys.argv) != 5:
        sys.exit(__doc__)
    main(*sys.argv[1:])
