# -*- coding: utf-8 -*-
"""พจนานุกรมไทย-บาลี (พระมหาโพธิวงศาจารย์ ทองดี สุรเตโช) PDF -> entries JSON [{h: Thai headword, pg: book page, b: the Pali part}].

  python3 build/tp_extract.py "พจนานุกรม ไทย-บาลี (พระมหาโพธิวงศาจารย์).pdf" /tmp/tp.json
  node build/make_tp.js /tmp/tp.json          # -> data/tp-thai.json, data/th-tp.json

The text is read run by run with its font, which tells the parts apart: the Thai headwords are in UPC-Angsana-Bold,
the Pali (with the word classes น. ก. ค. … and the senses in brackets) in _PSLxThaiAntique-Pali, the idioms (สำ.) in
its Italic. Each font has its own faults, mended below:
  - UPC-Angsana-Bold has no glyph for า: it comes out as U+FFFD ("คว�ม"), and สระอำ as ำ� or ำ้� (= น้ำ)
  - the Italic Pali writes นิคหิต as ำ (คนฺตุำ = คนฺตุํ)
  - a few runs are TIS-620 read as Latin-1 ("ËÞÔ§" = หญิง), and a few letters come out as control or Latin letters
The book's own count is 33,418 Thai words; this finds 33,424 (homonyms such as ก้น ๑, ก้น ๒ count apart).
"""
import json, re, sys
from pypdf import PdfReader

THO = re.compile('[ศษซฝฟฮฦฤะัื็่้๊๋์แใไๆ]')      # letters and marks that only Thai has


def fix_thai(s):
    s = re.sub('�?ำ�?|�(?=[่้]?ำ)', 'ำ', s)
    s = s.replace('�', 'า')
    s = re.sub(r'ำ([่้๊๋])า?', r'\1ำ', s)
    return s.replace('ำา', 'ำ')


def fix_italic(s):
    s = re.sub(r'ำ([่้๊๋])า', r'\1ำ', s).replace('ำา', 'ำ')
    return re.sub(r'\S+', lambda m: m.group(0) if THO.search(m.group(0)) or 'ำ' not in m.group(0) else m.group(0).replace('ำ', 'ํ'), s)


PSLX = {0x8B: '่', 0x8C: '้', 0x9A: '็', 0x8A: '๊', 0x8D: '๋', 0x8E: '์'}


def latin_run(m):
    out = ''
    for ch in m.group(0):
        try: b = ch.encode('cp1252')[0]
        except Exception: out += ch; continue
        out += PSLX.get(b) or (bytes([b]).decode('cp874', 'replace') if b >= 0xA1 else ch)
    return out


def latin(s):
    if re.search(r'[\x80-\x9f]', s): return ''          # a run in another old code page: dropped
    return re.sub('[¡-ÿŒœŠš‹›€ŽžŸ]{2,}', latin_run, s)


XMAP = str.maketrans({'ů': ')', 'Ů': '(', 'ų': ',', 'Ă': 'ี', 'ď': 'ั', 'Ē': '่', 'ċ': '๊', 'Ą': '่', 'Ā': 'ิ', 'Đ': 'ํ', 'Ě': 'ฏ',
                      'Ĉ': '์', 'ű': '-', 'ā': 'ี', 'Ę': 'ิ', 'ă': 'ี'})
CTRL = {0x18: 'ฐ', 0x11: 'ฉ', 0x14: 'ฌ', 0x13: 'ซ', 0x16: 'ฎ', 0x19: 'ฑ', 0x03: ' ', 0x0f: ','}
HEADF = {'UPC-Angsana-Bold', 'AngsanaUPC-Bold'}


def runs(pdf):
    r = PdfReader(pdf)
    pages = []
    for pn in range(17, len(r.pages)):          # book page 1 is page 18 of the PDF
        out = []
        def v(text, cm, tm, fd, fs):
            if text: out.append([str(fd.get('/BaseFont', '?')).split('+')[-1] if fd else '', text])
        r.pages[pn].extract_text(visitor_text=v)
        pages.append(out)
    return pages


def entries(R):
    ents, cur, pend = [], None, None
    for pi, pg in enumerate(R):
        for f, t in pg:
            if f in ('THSarabunPSK-Bold', 'THSarabunNew-Bold'): continue          # page numbers
            if f.startswith('PSL-ThaiAntique') and not f.endswith('Italic') and ('พระมหาโพธิวงศาจารย์' in t or 'ºÒÅÕ' in t): continue   # running heads
            if t == '\n':
                if pend is not None: pend += '\x01'
                elif cur is not None: cur['b'] += '\n'
                continue
            if f in HEADF:                        # a headword, perhaps over two lines: กฎข้อ / บังคับ
                t = fix_thai(t.replace('\x11', '.').replace('\x0f', ',').replace('f', 'ึ').replace('k', '๊'))
                t = re.sub(r'\|([่้])า', r'\1ำ', t)
                pend = t if pend is None else pend + t
                continue
            if pend is not None and not t.strip(): continue
            if pend is not None:
                cur = {'h': re.sub(r'\s+', ' ', pend.replace('\x01', '')).strip(), 'pg': pi + 1, 'b': ''}
                ents.append(cur); pend = None
            if cur is None: continue
            if f.startswith('_PSL') and f.endswith('Italic'): t = fix_italic(t)
            elif f.startswith('_PSL') and f.endswith('Bold'): t = fix_thai(t)
            t = latin(t)
            cur['b'] += t.translate(CTRL)
    for e in ents:
        b = re.sub(r'(?<=[ก-๎])- *\n\s*(?=[ก-๎])', '', e['b'])                 # ยุทฺธ- / วินย
        b = re.sub(r'\s+', ' ', b).strip()
        b = re.sub(r'(?:(?<=\s)|^)((?:\S ){3,}\S)(?=\s|$)', lambda m: m.group(1).replace(' ', ''), b)     # น . ย ุ ท ฺ ธ า: letters spaced out
        b = b.translate(XMAP)
        b = re.sub(r'\s*\([^()]*[Ā-ſ][^()]*[Ā-ſ][^()]*\)', '', b)     # an English word in a font read wrong: dropped
        b = re.sub(r'(?<=[ก-๎])(\.\.,|,\.,|,\.|\.,|\.|,)(?=[ก-ฮเแโใไ])', r'\1 ', b)     # มูล.,ปาท
        b = re.sub(r'(?:^|(?<=[\s)]))(น|ค|ก|กกิ|กวิ|นิ|สํา)\.(?=[^\s.,])', r'\1. ', b)
        e['b'] = b
        h = fix_thai(e['h'].translate(XMAP))
        g = re.match(r'^(\S+?) ?[๑-๙]\s*(\S.*)$', h)          # "ก้น ๒ก้นกระดก": the number of a group, then the entry
        if g and g.group(2).startswith(g.group(1)[:1]): h = g.group(2)
        e['h'] = re.sub(r'\s*[๑-๙]$', '', h).strip() if b else h
    return [e for e in ents if e['b']]


def main(pdf, out):
    ents = entries(runs(pdf))
    json.dump(ents, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
    bad = sum(len(re.findall('[Ā-ſ� -ÿ]', e['b'] + e['h'])) for e in ents)
    print(len(ents), 'Thai words,', bad, 'letters left unread')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
