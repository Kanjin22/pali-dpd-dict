# -*- coding: utf-8 -*-
"""อภิธานัปปทีปิกานิสสยะ (แปลยกศัพท์) PDF -> gāthās, ไวพจน์ groups and อเนกัตถ words (JSON).

  python3 build/abh_extract.py "อภิธานัปปทีปิกานิสสยะ (แปลยกศัพท์).pdf" "อภิธานัปปทีปิกานิสสยะ (ดัชนี).pdf" /tmp/abh.json
  node build/make_abh.js /tmp/abh.json          # -> data/th-abh.json, data/abh-gatha.json, rows of data/th-reverse.json

The PDF's Thai text comes out wrong because the ToUnicode map of its regular Pali_CordiaUPC font is filled
in order, not by glyph: "ศัพท์" reads "๒ศฟ๊ย". The glyph ids are right, and the bold Pali_CordiaUPC has a
correct map for the same ids, so the regular font gets the bold font's map; the few ids only the regular
font uses are mapped by hand (FIX, each checked against words such as ซึ่ง, ฝน, ฤดู, ปั้น).
The ดัชนี (index of the book: word -> gāthā numbers) mends words the print split or ran together.
"""
import json, re, sys
from pypdf import PdfReader

FIX = {0x14f: 'ื', 0xef: 'แ', 0x100: '๒', 0xd5: '็', 0xf3: 'ใ', 0xf6: '้', 0xf2: 'ไ', 0x150: '๐', 0x102: '๖', 0x11d: '๘',
       0x105: '๙', 0xeb: 'ษ', 0x122: 'ซ', 0xf5: '็', 0xe1: 'ฝ', 0x14b: 'ั', 0x11e: 'ฟ', 0xe8: 'ฤ', 0x136: '้', 0x108: '่',
       0x11c: 'ๆ', 0xf4: 'ๅ', 0x121: 'ึ', 0x12d: '“', 0x12e: '”', 0x12a: '้', 0x135: '่', 0xfb: '์', 0x13a: '๋', 0x141: 'ฮ'}
TD = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')
THO = re.compile('[ศษซฝฟฮฦฤะัำื็่้๊๋์แใไๆ]')      # Thai-only letters: never in Pali


def tumap(fo):
    m = {}
    if '/ToUnicode' not in fo: return m
    d = fo['/ToUnicode'].get_object().get_data().decode('latin1')
    for blk in re.findall(r'beginbfchar(.*?)endbfchar', d, re.S):
        for a, b in re.findall(r'<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>', blk): m[int(a, 16)] = bytes.fromhex(b).decode('utf-16-be')
    for blk in re.findall(r'beginbfrange(.*?)endbfrange', d, re.S):
        for a, b, c in re.findall(r'<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(\[[^\]]*\]|<[0-9A-Fa-f]+>)', blk):
            a, b = int(a, 16), int(b, 16)
            if c.startswith('['):
                for i, h in enumerate(re.findall(r'<([0-9A-Fa-f]+)>', c)): m[a + i] = bytes.fromhex(h).decode('utf-16-be')
            else:
                for i in range(b - a + 1): m[a + i] = chr(int(c[1:-1], 16) + i)
    return m


def cmap(m):
    s = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName /X def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n'
    items = sorted(m.items())
    for i in range(0, len(items), 100):
        ch = items[i:i + 100]
        s += f'{len(ch)} beginbfchar\n' + ''.join(f'<{g:04X}> <{c.encode("utf-16-be").hex().upper()}>\n' for g, c in ch) + 'endbfchar\n'
    return s + 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend'


def fonts(p):
    return {k: v.get_object() for k, v in (p['/Resources'].get('/Font') or {}).items()}


def pages_text(pdf):
    r = PdfReader(pdf)
    bold = {}
    for p in r.pages:
        for f in fonts(p).values():
            if str(f['/BaseFont']).endswith('Pali_CordiaUPC,Bold') and '/DescendantFonts' in f: bold.update(tumap(f))
    done = set()
    for p in r.pages:
        for f in fonts(p).values():
            if 'Pali_CordiaUPC' not in str(f['/BaseFont']) or '/DescendantFonts' not in f or '/ToUnicode' not in f: continue
            tu = f['/ToUnicode'].get_object()
            if id(tu) in done: continue
            tu.set_data(cmap({g: bold.get(g, FIX.get(g, c)) for g, c in tumap(f).items()}).encode()); done.add(id(tu))
    return [p.extract_text() or '' for p in r.pages]


def tidy(s):
    s = re.sub(r' +(?=[ัิ-ฺ็-๎])', '', s).replace('ํา', 'ำ')        # ย ่อม -> ย่อม; นิคหิต + า -> สระอำ
    return re.sub(r'[ \t]+', ' ', s).strip()


def read_index(pdf):
    txt = '\n'.join(tidy(p.extract_text() or '') for p in PdfReader(pdf).pages)
    idx, pend = {}, ''
    for ln in txt.split('\n'):
        ln = ln.strip()
        if not ln or ln.startswith('อภิธานัปปทีป'): continue
        m = re.match(r'^(.+?)\s+([๐-๙][๐-๙,\s]*)$', ln)
        if m:
            w = (pend + m.group(1)).replace(' ', ''); pend = ''
            for x in re.findall(r'[^()]+', w): idx.setdefault(re.sub(r'\(-.*', '', x).strip('-'), m.group(2))
            base = re.sub(r'\(.*?\)', '', w)
            idx.setdefault(base, m.group(2))
        else: pend += ln
    return idx


def gathas(P):
    lines = []
    for pg, t in enumerate(P, 1):
        parts = re.split(r'\n[ ]{30,}\n', t)          # a line of spaces sets the footnotes apart
        for ln in parts[0].split('\n'):
            if re.match(r'^\s*อภิธานัปปทีป\s*ิ?\s*กานิสสยะ', ln): continue
            if re.fullmatch(r'\s*[๑-๙]\s*', ln): continue          # a footnote mark on a line of its own
            lines.append((pg, ln if ln.strip() else ''))
        for ln in '\n'.join(parts[1:]).split('\n'):
            if ln.strip(): lines.append((pg, '§' + ln))
    G, cur = [], None
    for pg, ln in lines:
        m = re.match(r'^\s*([๐-๙]+)\.\s+(.*)$', ln)
        if m and not ln.startswith('§') and int(m.group(1).translate(TD)) == (G[-1]['n'] + 1 if G else 1):
            cur = {'n': G[-1]['n'] + 1 if G else 1, 'pg': pg - 1, 'raw': [' ' + m.group(2)], 'foot': []}; G.append(cur); continue
        if cur is None: continue
        if ln.startswith('§'): cur['foot'].append(ln[1:])
        else: cur['raw'].append(ln)
    for g in G:
        items = []
        for ln in g.pop('raw'):
            if not ln.strip(): items.append(None); continue
            if (ln.startswith(' ') or not items or items[-1] is None or items[-1].rstrip().endswith('.')
                    or re.match(r'^\(?[^\s(]\S*(?: \S+){0,4} [๐-๙]+ ?(?:คำ|ศัพท์) ?(?::|คือ)', ln)):
                items.append(ln)
            else:      # a line broken inside a Thai word joins up without a space
                a = items[-1]; last = (a.split() or [''])[-1]
                items[-1] = a + ('' if re.search(r'[ก-๎]$', a) and re.match(r'[ก-๎]', ln) and not re.search('[ฺํ]', last) else ' ') + ln
        items = [tidy(x) for x in items if x is not None and tidy(x)]
        v = []
        while items and not THO.search(items[0]):
            v.append(re.sub(r'(?<=[ก-๎])[๑-๙]+(?=[\s.,’]|$)', '', items.pop(0)))      # footnote marks after a word
            if v[-1].endswith('.') or len(v) >= 6: break
        g['verse'], g['tr'] = v, items
        fo = []
        for ln in map(tidy, g['foot']):
            if re.match(r'^[๐-๙]+\s', ln) or not fo: fo.append(ln)
            else: fo[-1] += ' ' + ln
        g['foot'] = fo
    return G


SYN = re.compile(r'^\(?(?:คำศัพท์ที่แปลว่า\s+)?(.+?)\s+([๐-๙]+)\s*(?:คำ|ศัพท์)\s*(?::|คือ)\s*(.+?)\)?$')
ANE = re.compile(r'^(.*?)(\S+?)ศั(?:พท|ทพ)์\s+(\S+)\s+(\S+?)\s*\(ในอรรถ\s*([๐-๙]+)\s*อย่าง\s*(?:คือ)?\s*\)\s*(.*)$')


STOP = {'อิเม', 'ตโย', 'อิติ', 'ปุเม', 'อนิตฺถี', 'อนิตฺถิยํ', 'อปุเม', 'อิตฺถิยํ'}


def split_idx(x, idx, depth=0):
    """a word the print ran together (ภทฺทเสยฺย, จิรสฺสํจิรํจิเรน) -> words of the index"""
    if x in idx or depth > 3: return [x]
    for k in range(len(x) - 2, 1, -1):
        if x[:k] in idx and not re.match('[ัิ-ฺ็-๎]', x[k]):
            rest = split_idx(x[k:], idx, depth + 1)
            if all(r in idx for r in rest): return [x[:k]] + rest
    return [x]


def words_of(ws, n, idx):
    """'มาลุต ปวน วายุ …' -> words, {word: other spellings}, {word: Thai gloss}.
    A spelling in brackets, ภูรี(ภูริ), is not counted; a note in brackets is dropped. The groups of นิบาต give each
    word a Thai gloss, 'อาม ถูกต้อง, สาหุ ดี'; any other list ends at the first Thai word once the count is reached."""
    ws = re.sub(r'(?<=ฺ) (?=[ก-ฮ])', '', ws)                                    # ธมฺมสฺ สามี
    ws = re.sub(r'ํ(?=[ก-ฮเแโใไ]\S*?[ศษซฝฟฮฦฤะัำื็่้๊๋์แใไๆ])', 'ํ ', ws)     # ปุนปฺปุนํบ่อยๆ
    w, alt, gl = [], {}, {}
    # "อาม ถูกต้อง เออ ใช่, สาหุ ดี, …": a comma list whose items carry a Thai gloss (the นิบาต)
    pieces = [x.strip() for x in re.sub(r'\([^()]*\)?|\[[^\]]*\]?', lambda m: m.group(0).replace(',', '\x00'), ws).split(',')]
    glossed = ',' in ws and sum(bool(re.match(r'^[^\s()]+\s+\S', x) and THO.search(x.split(' ', 1)[1])) for x in pieces) >= 2
    toks = []
    for k, pc in enumerate(pieces):
        pc = pc.replace('\x00', ',')
        if glossed:
            tk = pc.split(); k = 0
            while k < len(tk) and not THO.search(tk[k]) and (k == 0 or tk[k] in idx): toks.append(tk[k]); k += 1      # 'ยํ ยโต เยน เพราะเหตุใด'
            rest = ' '.join(tk[k:]).rstrip('.')
            if rest: toks.append(('gl', rest))
        else:
            toks += [m.group(0) for m in re.finditer(r'\(([^()]*)\)?|\[[^\]]*\]?|[^\s()\[\]]+', pc)]
    for t in toks:
        if isinstance(t, tuple):
            if w: gl[w[-1]] = t[1]
            continue
        if t.startswith('['): continue
        if t.startswith('('):
            inner = t.strip('()')
            if w and not THO.search(inner): alt.setdefault(w[-1], []).extend(x for x in re.split(r'[,\s]+', inner) if x)
            continue
        t = t.strip('.')
        if not THO.search(t.replace('ะ', '')): t = t.replace('ะ', '')      # วิสฺสชฺชนะ, วาฬพีชะนี: Pali spelt with ะ
        if not t: continue
        if THO.search(t) or re.fullmatch(r'[๐-๙]+', t):
            break
        if w and (t in STOP or t.endswith('วคฺโค')) or len(w) >= n and t not in idx: break      # 'อิเม ศัพท์เหล่านี้…', the end of a วรรค
        w.append(t)
    i = 0
    while i < len(w) - 1:                                              # อุณฺหรํ สิ, ปสํ สา: a word never ends in นิคหิต in these lists
        if w[i].endswith('ํ') and w[i] not in idx and w[i] not in gl and w[i] + w[i + 1] in idx: w[i:i + 2] = [w[i] + w[i + 1]]
        else: i += 1
    if len(w) < n:
        out = [y for x in w for y in split_idx(x, idx)]
        if len(out) <= n: w = out
    return w, alt, gl


def groups(G, idx):
    syn, ane = [], []
    for g in G:
        for t in g['tr']:
            m = SYN.match(t)
            if m:
                mean, n, ws = m.group(1).strip(), int(m.group(2).translate(TD)), m.group(3)
                ws, _, rest = ws.partition('. ') if not re.search(r'\(([^()]*)\. ', ws) else (ws, '', '')
                w, alt, gl = words_of(ws, n, idx)
                syn.append({'g': g['n'], 'mean': mean, 'n': n, 'w': w, 'alt': alt, 'gloss': gl, 'rest': rest.strip()})
                continue
            m = ANE.match(t)
            if m:
                n, body, ref = int(m.group(5).translate(TD)), m.group(6), ''
                mm = re.search(r'\s*\(([^()]*ฐ\.[^()]*)\)\s*$', body)       # the books cited, "(สีลขนฺธวคฺค อ.ฐ., …)"
                if mm: ref, body = mm.group(1), body[:mm.start()]
                pairs, d = [], 0
                for tk in body.split():
                    if d == 0 and not THO.search(tk) and not re.match(r'(และ|ใน|[๐-๙(])', tk) and (not pairs or pairs[-1][1]): pairs.append([tk, ''])
                    elif pairs: pairs[-1][1] = (pairs[-1][1] + ' ' + tk).strip()
                    d = max(0, d + tk.count('(') - tk.count(')'))
                ane.append({'g': g['n'], 'word': m.group(2), 'n': n, 'senses': pairs if len(pairs) == n else [], 'text': body.strip(), 'ref': ref})
    return syn, ane


def main(pdf, index_pdf, out):
    G = gathas(pages_text(pdf))
    idx = read_index(index_pdf)
    syn, ane = groups(G, idx)
    assert [g['n'] for g in G] == list(range(1, len(G) + 1)) and len(G) == 1203, len(G)
    json.dump({'gathas': G, 'syn': syn, 'ane': ane, 'index': idx}, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
    ok = sum(len(s['w']) == s['n'] for s in syn)
    print(f"{len(G)} gāthās, {len(syn)} ไวพจน์ groups ({ok} with the count the book gives), {len(ane)} อเนกัตถ words "
          f"({sum(bool(a['senses']) for a in ane)} split into senses), index {len(idx)} words")


if __name__ == '__main__':
    main(*sys.argv[1:4])
