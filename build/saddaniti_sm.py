# -*- coding: utf-8 -*-
"""Saddanīti Suttamālā with its Thai translation (สัททนีติสุตตมาลา แปล เล่ม ๓, a PDF with its text in it), one sutta to
a page: { "pages": [{"n": <sutta>, "t": text}], "toc": [{"t", "n", "lv"}] }. Page 0 is the book's opening (คำนำ ...).

Usage: python3 build/saddaniti_sm.py <the PDF> build/thai-books/sdsm.suttas.json      (needs pypdf)

The PDF's Thai fonts hand back some marks as other characters, and each font its own way: in the regular face "5" is
the tone mark ้ and "I" is ่, in the italic "5" is ญ, in the bold "s" is ญ ... (MAP below, found by reading the words
they stand in). A piece of text is put right by the map of its font. The small raised numbers (notes) lead to no note
in this PDF and are left out, and so are the page numbers.
In a line, "·" first marks a line all in Pali (the book sets Pali in bold or italic), and a tab stands where the book
leaves a wide gap (the columns of the examples: the example, its parts, its meaning).
"""
import json, re, sys
import pypdf

MAP = {
    'THSarabunPSK': {'I': '่', '5': '้', 'S': '็', 'O': '์', 'd': 'ั', '3': 'ี', '\x7f': 'ญ', '^': 'ิ', '\x87': 'ฏ', '\x88': 'ฺ',
                     'u': '่', '\x80': '้', 'h': 'ฤ', '\x83': '์', '\x86': 'ํ', '\x84': '่', '‹': 'ื', '°': 'ึ', '›': '้', '·': '๊', '\x00': ''},
    'THSarabunPSK-Bold': {'s': 'ญ', 'o': 'ฏ', 'p': 'ฺ', 'i': 'ิ', 'e': '่', 't': 'ํ', 'F': '้', 'J': '็', 'B': 'ฬ', '{': 'ี', 'f': 'ั',
                          '\x7f': 'ฐ', '›': 'ุ', 'ﬁ': 'ฐ'},
    'THSarabunPSK-Italic': {'5': 'ญ', 'Q': 'ิ', 'E': 'ฏ', 'F': 'ฺ', 'V': 'ฬ', 'U': 'ํ', '&': '่', 'c': '้', 'R': 'ฐ', 'z': 'ี', 'b': '็',
                            'n': '์', '\x83': 'ุ', '\x80': 'ฏ', '\x82': 'ิ'},
    'THSarabunPSK-BoldItalic': {'8': 'ญ'},
    'AngsanaNew': {'<': '่', 'L': '้'},
}
TH = re.compile('[฀-๿]')
THAI_ONLY = re.compile('[ซดบฝฟศษฮฤฦะัำใไๅ่้๊๋็์]')
TH_DIG = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')


def dec(font, text):
    m = MAP.get(font)
    if not m or not TH.search(text):
        return text
    t = ''.join(m.get(ch, ch) for ch in text)
    if font == 'THSarabunPSK':
        t = t.replace('ฺ«', 'ฺฐ').replace('«', 'ฏ')
    if 'Bold' in font:   # the bold face writes ์ as a dot: inside a word, or ending a Thai word (กัณฑ. คัมภีร.หลัก)
        t = re.sub(r'(?<=[ก-ฮ])\.(?=[ก-ฮเแโใไ])', '์', t)
        t = re.sub(r'[ก-๏]+\.', lambda m: m.group()[:-1] + '์' if THAI_ONLY.search(m.group()) else m.group(), t)
    return t.replace('ํา', 'ำ')


def lines_of(pdf):
    """[(page, size, text, pali, x)] in reading order; size is the largest in the line, x where it starts"""
    out = []
    for i, pg in enumerate(pypdf.PdfReader(pdf).pages):
        cur = []
        def v(text, cm, tm, fd, fs):
            if not text:
                return
            font = ((fd or {}).get('/BaseFont') or '?').split('+')[-1]
            size = round(fs * (tm[0] if tm else 1), 1)
            if size < 2:
                return
            if font.startswith('TimesNewRoman') and re.fullmatch(r'\s*\d+\s*', text):
                return                                     # the page number
            if size < 45 and re.fullmatch(r'[\s0-9๐-๙,]+', text):
                return                                     # a note number with no note
            cur.append((font, size, round(tm[4]), round(tm[5]), dec(font, text)))
        pg.extract_text(visitor_text=v)
        line = []
        def flush():
            if not line:
                return
            # a wide gap: the next column. Pali set beside its Thai (a word and its วิเคราะห์ "ปาติ ปุตฺตนฺติ ปิตา | ผู้ใด
            # ย่อมรักษา ..."): the line opens with two words or more in the Pali face (bold or italic) and the Thai face
            # follows; the gap between can be no wider than a space
            t, prev, pali_run = '', None, True
            for font, size, x, y, s in line:
                if prev is not None and not s.isspace() and prev[1].isspace() and x - prev[0] > 60:
                    t = t.rstrip() + '\t'
                elif (not s.isspace() and font == 'THSarabunPSK' and THAI_ONLY.search(s) and pali_run and '\t' not in t
                      and len(t.split()) >= 2 and TH.search(t)):
                    t = t.rstrip() + '\t'
                if not s.isspace() and not ('Bold' in font or 'Italic' in font) or THAI_ONLY.search(s):
                    pali_run = False
                t += s
                prev = (x, s)
            t = re.sub(r'[  ]+', ' ', t.replace('\x00', '')).strip()
            # an example whose gap before its parts ("โก + อิมํ", set centred) is no wider than a space: cut it there
            c = t.split('\t')
            m = len(c) == 2 and re.match(r'^(.*\S)\s+(\S+\s*\+\s*\S+)\s*$', c[0])
            if m:
                t = '\t'.join([m.group(1), m.group(2), c[1]])
            # Thai the line's justification spread wide is one cell ("อีกนัยหนึ่ง ผู้ใด ย่อมเลี้ยงดูบุตร")
            c = t.split('\t')
            for k in range(len(c) - 1, 0, -1):
                if THAI_ONLY.search(c[k]) and THAI_ONLY.search(c[k - 1]):
                    c[k - 1:k + 1] = [c[k - 1] + ' ' + c[k]]
            t = '\t'.join(c)
            if t:
                thai_regular = any(f == 'THSarabunPSK' and TH.search(s) and THAI_ONLY.search(s) for f, _, _, _, s in line)
                pali = bool(TH.search(t)) and not thai_regular and not THAI_ONLY.search(t)
                out.append((i + 1, max(p[1] for p in line), t, pali, min(p[2] for p in line)))
            line.clear()
        y0 = None
        for p in cur:
            if y0 is not None and abs(p[3] - y0) > 25:
                flush()
            if y0 is None or abs(p[3] - y0) > 25:
                y0 = p[3]
            line.append(p)
        flush()
    return out


FIRST = 37   # the PDF page of sutta 1 (before it, the opening's own lists are numbered too)
SU = re.compile(r'^([๐-๙]+)\s*\.\s*(\S.*)$')


def main(pdf, out_file):
    lines = lines_of(pdf)
    # wait: the headings before the next sutta, (level, text); intro: the lines after them that open the section
    # ("อถ พฺยญฺชนสนฺธิวิธานํ ภวติ" ...), which go with them on the page of the next sutta
    pages, toc, wait, intro = [{'n': 0, 't': []}], [], [], []
    cur, expect = pages[0], 1
    for pg, size, t, pali, x in lines:
        m = SU.match(t.replace('\t', ' '))
        n = m and size < 100 and not THAI_ONLY.search(m.group(2)) and int(m.group(1).translate(TH_DIG))
        # a sutta: its number in order (the book skips a few), set large, or in Pali at the number next due
        if n and pg >= FIRST and (size >= 74 and expect <= n <= expect + 3 or pali and n == expect):
            if True:
                cur = {'n': n, 't': [(h, 0) for _, h in wait] + intro + [(f'{m.group(1)}. {m.group(2)}', 0)]}
                pages.append(cur)
                toc += [{'t': h, 'n': n, 'lv': lv} for lv, h in wait] + [{'t': m.group(2).strip(), 'n': n, 'lv': 3, 'su': 1}]
                wait, intro, expect = [], [], n + 1
                continue
        # a heading, set large; not the word-by-word rendering of a sutta going on at the top of a PDF page in the
        # large type ("อ. ส อักษรด้วย อโฆสา ชื่อว่า อโฆสะ โหนฺติ ย่อมมี" carries on sutta 17): it has "อ." in it
        if size >= 83 and not re.search(r'(^|\s)อ\.\s', t):
            # a heading: in the opening it stays there; later it goes on the page of the sutta after it
            lv, h = (1 if size >= 100 else 2), t.replace('\t', ' ')
            if expect == 1 and pg < 37:
                cur['t'].append((h, 0)); toc.append({'t': h, 'n': 0, 'lv': lv})
            else:
                wait.append((lv, h))
            continue
        (intro if wait else cur['t']).append((('·' if pali else '') + t, x))
    cur['t'] += [(h, 0) for _, h in wait] + intro   # a heading at the very end stays on the last page
    # a paragraph's lines joined: the book starts a paragraph at the indent (x 370) and goes on at the margin (x 220);
    # the word-by-word rendering of a sutta is set further in (x 530-600), all its lines there
    para = lambda x: 215 <= x < 245
    deep = lambda x: 500 <= x < 700
    for p in pages:
        # Pali beside its Thai (a row "ปาติ ปุตฺตนฺติ ปิตา | ผู้ใด ย่อมรักษาซึ่งบุตร เพราะเหตุนั้น"): a line back at the margin
        # goes on with it, the Thai alone ("ผู้นั้น ชื่อว่า ปิตุ") or both sides ("วา ปิตา | บุตรให้อิ่มหนำ", after a Pali
        # side that ends with "-")
        rows = []
        for l, x in p['t']:
            c = l.split('\t')
            last = rows[-1][0].split('\t') if rows else []
            pair = len(last) == 2 and not THAI_ONLY.search(last[0]) and THAI_ONLY.search(last[1])
            hyph = pair and len(c) == 2 and re.search(r'-$', last[0]) and not THAI_ONLY.search(c[0])   # "โคตมํ -" goes on
            if pair and (para(x) or hyph) and len(c) <= 2 and not l.startswith('·') and (len(c) == 2 or THAI_ONLY.search(c[0])):
                a, b = last
                more = c[1] if len(c) == 2 else c[0]
                if len(c) == 2:
                    a = (a[:-1].rstrip() if a.endswith('-') else a) + ' ' + c[0]
                if b.endswith('-'):
                    b = b[:-1].rstrip() + more            # a Thai word broken at the line's end ("ดั่ง-")
                else:
                    b += ('' if THAI_ONLY.search(b[-1:] + more[:1]) else ' ') + more
                rows[-1] = (a + '\t' + b, rows[-1][1])
                continue
            rows.append((l, x))
        p['t'] = rows
        # a justified line of a paragraph has wide spaces too: a line that goes on at the margin, or that the next line
        # goes on from, or a line of the word-by-word rendering, is text, not columns
        t = p['t']
        text = lambda k: k < len(t) and '\t' not in t[k][0] and para(t[k][1])   # a line going on, not a row
        p['t'] = []
        for k, (l, x) in enumerate(t):
            prev = p['t'][-1][0] if p['t'] else ''
            after = prev and '\t' not in prev and not re.match(r'^(ตัวอย่าง|ตัวอย่างเช่น)$', prev.lstrip('·'))
            if '\t' in l and (text(k + 1) or (para(x) or deep(x)) and after):
                l = l.replace('\t', ' ')
            p['t'].append((l, x))
        out = []
        for l, x in p['t']:
            prev, px = out[-1] if out else ('', 0)
            if (prev and (para(x) or deep(x) and deep(px)) and '\t' not in prev + l
                    and prev.startswith('·') == l.startswith('·') and not SU.match(l.lstrip('·'))
                    and not re.match(r'^(ถาม|ตอบ|ตัวอย่าง|\[|[๐-๙]+\s*\.)', l.lstrip('·'))
                    and not re.match(r'^ตัวอย่าง', prev)):
                a, b = prev.split()[-1], l.lstrip('·').split()[0]
                thai = THAI_ONLY.search(a + b) and not l.startswith('·')
                out[-1] = (prev + ('' if thai and not re.search(r'[.,;:)?]$', a) else ' ') + l.lstrip('·'), px)
                continue
            out.append((l, x))
        p['t'] = '\n'.join(l for l, _ in out)
    nums = [p['n'] for p in pages[1:]]
    miss = [k for k in range(1, max(nums) + 1) if k not in set(nums)]
    json.dump({'pages': pages, 'toc': toc}, open(out_file, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(out_file, len(pages) - 1, 'suttas, up to', max(nums), '; missing:', miss)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
