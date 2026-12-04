# -*- coding: utf-8 -*-
"""ศัพท์วิเคราะห์ (พระธรรมกิตติวงศ์ ทองดี สุรเตโช) PDF -> entries JSON.

  python3 build/sv_extract.py "ศัพท์วิเคราะห์-พระมหาโพธิวงศาจารย์.pdf" /tmp/sv.json
  node build/make_sv.js /tmp/sv.json          # -> data/th-savi.json

The PDF's text layer is in an old Mac Thai font: each character comes out as the Mac Roman
character of its byte. Bytes from 0xA1 are TIS-620; the shifted marks (0x80-0x9F) and a few others
are mapped by hand below. The headwords are checked against the book's own index (ดัชนี).
"""
import json, re, sys, collections
from pypdf import PdfReader

MARK = {0x89: '้', 0x88: '่', 0x93: '็', 0x92: 'ั', 0x8C: '์', 0x90: 'ญ', 0x9F: 'ฐ', 0xFE: 'ฺ', 0x94: 'ิ',
        0x95: 'ี', 0x84: '้', 0x83: '่', 0x8F: 'ํ', 0x97: 'ื', 0x99: '้', 0x98: '่', 0xFC: 'ุ', 0x96: 'ึ',
        0x8A: '๊', 0x87: '์', 0x8B: '๊', 0x86: '๋', 0x8D: '“', 0x8E: '”', 0xDC: ''}

def dec(s):
    out = []
    for ch in s:
        if ch == '\xa0': out.append('ส'); continue
        if ch == 'Ω': out.append('ฝ'); continue
        try: b = ch.encode('mac_roman')[0]
        except Exception: out.append(ch); continue
        if b < 0x80: out.append(ch)
        elif b in MARK: out.append(MARK[b])
        elif b < 0xA1 or b >= 0xFB: out.append('')
        else: out.append(bytes([b]).decode('cp874', 'replace'))
    return ''.join(out)

def tidy(s):
    s = re.sub(r' +(?=[ัิ-ฺ็-๎])', '', s)          # ภาวาน ํ -> ภาวานํ, ธาต ุ -> ธาตุ
    s = re.sub(r'([ัิ-ฺ็-๎])\1+', r'\1', s)        # ฏฺฺ -> ฏฺ, มีีชีวิต -> มีชีวิต
    s = re.sub(r'ฺ([่้])ฺ', r'ฺ\1', s)
    return re.sub(r'[ \t]+', ' ', s).strip()

TD = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')
THO = re.compile('[ศษซฝฟฮฦฤะัำื็่้๊๋์แใไๆ]')      # not ึ: Pali iṃ (รตึ)
NOTPALI = '(?![ก-๎])'

def main(pdf, out):
    pages = [dec(p.extract_text() or '') for p in PdfReader(pdf).pages]
    # the index: "head [๑] page"
    txt = re.sub(r',\s*\n', ',', '\n'.join(pages[846:896]))
    heads = set()
    for ln in txt.split('\n'):
        ln = ln.strip()
        m = re.match(r'^(.+?)(?:\s+([๑-๙]))?\s+([๐-๙]+)$', ln)
        if m and not re.match(r'^(พระธรรม|ดัชนี)', ln):
            h = re.sub(r'\s*,\s*', ',', m.group(1).strip()); h = re.sub(r'\s+[๑-๙]+$', '', h)
            if ' ' not in h: heads.add(h)
    lines = []
    for i in range(22, 22 + 746):                     # book pages 1-746; then พจนานุกรมธาตุ and the index
        for ln in pages[i].split('\n'):
            if 'kalyanamitra' in ln or re.match(r'^(พระธรรมกิตติวงศ์ \(ทองดี|ศัพท์วิเคราะห์\d)', ln) or ln.strip() == 'สัททวิคคหทีปนี': continue
            if re.fullmatch(r'\s*[ก-ฮ][ะาิีุูเโ]?\s*', ln): continue
            lines.append((i - 21, ln.rstrip()))
    hre = re.compile('^(' + '|'.join(re.escape(h).replace(',', r'\s*,\s*') for h in sorted(heads, key=len, reverse=True)) + ')' +
                     NOTPALI + r'(?:\s*([๑-๙])' + NOTPALI + r')?\s*(.*)$')
    bal = lambda s: s.count('(') - s.count(')')
    ents, cur, depth, prev = [], None, 0, ''
    for pg, ln in lines:
        m = None; strong = False
        if not ln.startswith('-'):
            m = hre.match(ln)
            strong = bool(re.match(r'^\S+(?: [๑-๙])? {3,}', re.sub(r'\s*,\s*', ',', ln)))
            if m and not strong and (depth > 0 or not prev.rstrip().endswith(')')): m = None
            if m and m.group(3).startswith('('): m = None
        if m and not strong and re.match(r'(ธาตุ|ปัจจัย|ศัพท์|บทหน้า|\+|,|=)', m.group(3)): m = None
        if m:
            seg = re.split(r'\s{2,}|\s\(', m.group(3).strip())[0].split()
            bad = lambda i, t: not t.endswith(',') and not THO.search(t) and (re.search('[ฺํ]', t) or i < len(seg) - 1 and len(t) >= 5 and re.search('(?:[าีูํ]|[เโ][ก-ฮ](?:ฺ[ก-ฮ])?)ติ$', t))
            if not m.group(3) or any(bad(i, t) for i, t in enumerate(seg)): m = None
        if m:
            cur = {'pg': pg, 'head': re.sub(r'\s*,\s*', ',', m.group(1)), 'n': m.group(2) or '', 'top': m.group(3), 'body': []}
            ents.append(cur); depth = 0
        elif cur:
            cur['body'].append(ln)
            depth = max(bal(ln), 0) if ln.startswith('-') else max(depth + bal(ln), 0)
        prev = ln
    res = [entry(e) for e in ents]
    json.dump(res, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(len(res), 'entries,', sum(len(e['vg']) for e in res), 'วิเคราะห์')

def split_item(t):
    """'pali … head-form  Thai  (note)' -> pali, thai, note"""
    note = ''
    t = re.sub(r' +(?=[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e])', '', t)      # ภ ูเขา, รตน ํ: a mark set apart by the font
    t = re.sub(r'(?<![ก-๎])([เแโใไ]) (?=[ก-ฮ])', r'\1', t)               # เ รือ
    if t.endswith(')'):
        d = 0
        for i in range(len(t) - 1, -1, -1):
            d += {')': 1, '(': -1}.get(t[i], 0)
            if d == 0:
                if re.search('ธาตุ|ปัจจัย|บทหน้า|\\+|ศัพท์|แปลง|ลบ|ซ้อน|เหมือนวิ|ดู ', t[i:]): note, t = t[i + 1:-1].strip(), t[:i].rstrip()
                break
    # the Pali ends before the first word with a Thai-only mark, or at the last wide gap before it
    toks = list(re.finditer(r'\S+', t)); cut = len(t)
    for k, mt in enumerate(toks):
        if THO.search(mt.group()) or re.match(r'[“(]', mt.group()) and k:
            cut = mt.start()
            gaps = [g for g in re.finditer(r' {2,}', t[:cut])]
            if gaps and k > 1:
                g = gaps[-1]
                if len(t[:g.start()].split()) >= 1 and not THO.search(t[g.end():cut]) and len(t[g.end():cut].split()) <= 2: cut = g.end()
            break
    pali, th = tidy(t[:cut]), tidy(t[cut:])
    return pali, th, tidy(note)

def entry(e):
    top = e['top']; syn = ''
    m = re.search(r'\s\(([^()]*)\)\s*$', top)
    if m and not THO.search(m.group(1).replace('ฯเปฯ', '')): syn, top = m.group(1).strip(), top[:m.start()]
    items, cur = [], None
    body = e['body']
    dash = any(l.startswith('-') for l in body)
    for l in body:
        if l.startswith('-') or cur is None: cur = [l.lstrip('- ')]; items.append(cur)
        else: cur.append(l)
    vg, extra = [], []
    for it in items:
        t = it[0]
        for l in it[1:]:      # Thai has no spaces: a line broken inside the Thai meaning (before the note opens) joins up
            a, b = (t.split() or [''])[-1], (l.split() or [''])[0]
            t += ('' if '(' not in t and not a.endswith(',') and (THO.search(a) or THO.search(b)) else ' ') + l.strip()
        t = re.sub(r'(?<=[ก-๎])-\s+(?=[ก-๎])', '', t)
        p, th, note = split_item(t)
        if not th and len(p.split()) >= 3:      # a Thai meaning with no mark of its own: it starts after the word defined
            tk, h = p.split(), re.sub(r'[,\s].*', '', e['head'])[:2]
            k = max((i for i, w in enumerate(tk[:-1]) if w.startswith(h)), default=-1)
            if k < 1: k = max((i for i, w in enumerate(tk[:-1]) if w.startswith(h[0])), default=-1)
            if k >= 1: p, th = ' '.join(tk[:k + 1]), ' '.join(tk[k + 1:])
        if p and (len(p.split()) >= 2 or note): vg.append([p, th, note])
        else: extra.append(tidy(t))
    return {'pg': e['pg'], 'head': tidy(e['head']), 'n': e['n'], 'mean': tidy(top), 'syn': tidy(syn), 'vg': vg, 'extra': extra}

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
