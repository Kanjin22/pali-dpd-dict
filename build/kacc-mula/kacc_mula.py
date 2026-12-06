# -*- coding: utf-8 -*-
"""The Thai translation and explanation of every Kaccayana sutta from the scanned book "พระคัมภีร์กัจจายนมูล
แปลและเรียบเรียงโดย พระราชปริยัติโมลี" (PDF of page pictures): read with the Mac's own OCR (Vision, Thai), each sutta's
heading found by its text (this book numbers the suttas its own way and puts the kāraka chapter last), and the lines
after it up to the next sutta kept: { "<sutta>": { "p": <PDF page>, "t": [lines] } }. The Pali the OCR misreads is put
right later, by build/kacc_mula.js.

Usage: python3 build/kacc-mula/kacc_mula.py <the PDF> build/thai-books/kacc-mahapali.json build/thai-books/kacc-mula.ocr.json
       (needs pypdf, and swiftc from the Xcode command line tools; takes about 3 minutes)
       In place of the PDF a JSON of the pages already read, {"0026.jpg": ["x|line", ...]} (x: the left edge, 0-1000):
       the book's own text (build/thai-books/kacc-mula.read.json) was read from the page pictures by eye, the OCR
       having too many slips (๘ read as ๔, letters dropped), and is used instead.
"""
import bisect, difflib, json, os, re, subprocess, sys, tempfile, zlib
import pypdf

HERE = os.path.dirname(os.path.abspath(__file__))


def ocr(pdf, work):
    """the page pictures (JPEG) -> {"0025.jpg": ["xxx|line", ...]} (xxx: the line's left edge, 0-1000)"""
    img = os.path.join(work, 'img'); os.makedirs(img, exist_ok=True)
    for i, pg in enumerate(pypdf.PdfReader(pdf).pages):
        # the page picture: the largest image (a page may carry a tiny one too)
        xs = [v.get_object() for v in (pg['/Resources'].get('/XObject') or {}).values()]
        xs = [o for o in xs if o.get('/Subtype') == '/Image' and o.get('/Filter') in (['/FlateDecode', '/DCTDecode'], '/DCTDecode')]
        if not xs: continue
        o = max(xs, key=lambda o: o['/Width'] * o['/Height']); d = o._data
        if o.get('/Filter') == ['/FlateDecode', '/DCTDecode']: d = zlib.decompress(d)
        open(os.path.join(img, f'{i + 1:04d}.jpg'), 'wb').write(d)
    exe = os.path.join(work, 'ocr')
    subprocess.run(['swiftc', '-O', os.path.join(HERE, 'ocr.swift'), '-o', exe], check=True)
    out = os.path.join(work, 'ocr.json')
    subprocess.run([exe, img, out], check=True)
    return json.load(open(out))


def main(pdf, mahapali, out):
    if pdf.endswith('.json'):   # the pages already read: {"0026.jpg": ["x|line", ...]}
        d = json.load(open(pdf, encoding='utf-8'))
    else:
        with tempfile.TemporaryDirectory() as work:
            d = ocr(pdf, work)
    ks = sorted(d)
    th = json.load(open(mahapali, encoding='utf-8'))
    norm = lambda s: re.sub(r'[^ก-ฮะ-ฺเ-ํ]', '', s)   # letters and vowels (the vowels tell ติสฺส ตฺถิตฺตํ from ตุสฺส ตฺถุตฺตํ)
    lines = [(k, int(l.split('|', 1)[0]), l.split('|', 1)[1]) for k in ks for l in d[k]]
    start = next(i for i, l in enumerate(lines) if l[0] >= '0022.jpg')   # the suttas begin on PDF page 22
    body = lambda t: norm(re.sub(r'^[๐-๙0-9]+\s*[.,]\s*', '', t))
    cand = [(i, body(t), bool(re.match(r'^[๐-๙0-9]{1,4}\s*[.,]', t)) and x < 60, x) for i, (p, x, t) in enumerate(lines) if i >= start]
    sn = {int(k): norm(v['s']) for k, v in th.items()}; order = sorted(sn)

    def best(k, lo=0, hi=10 ** 9, need=0.8):
        s = sn[k]; b = (0, None)
        for i, c, head, x in cand:
            if i <= lo or i >= hi or not c or len(c) > len(s) * 1.6 + 3 and len(s) < 15: continue
            if not head and x > 140: continue   # a sutta stands at the margin with its number, or at the indent (number lost)
            # a sutta cut short in Mahapali ("ทูรนฺติกทฺธ-กาล-...-") is matched by the start of the book's line
            cc = c[:len(s)] if s and len(s) >= 15 and len(c) > len(s) else c
            r = difflib.SequenceMatcher(None, cc, s).ratio() + (0.05 if head else 0)
            if r > b[0]: b = (r, i)
        return b[1] if b[0] >= need else None

    # 1. the longer suttas, anywhere in the book
    m = {}
    for k in order:
        if len(sn[k]) >= 7:
            i = best(k)
            if i is not None: m[k] = i
    for _ in range(3):
        for n, k in enumerate(order):
            if k in m: continue
            prev = [m[o] for o in order[max(0, n - 3):n] if o in m]; nxt = [m[o] for o in order[n + 1:n + 4] if o in m]
            lo = max(prev) if prev else start; hi = min(nxt) if nxt else len(lines)
            if hi <= lo: hi = lo + 400
            i = best(k, lo, hi, 0.7)
            if i is not None: m[k] = i
    # 2. keep the longest run in the book's order (the kāraka chapter, 271-315, ordered on its own), drop the rest
    KAR = range(271, 316)

    def lis(keys):
        seq = [m[k] for k in keys]; tails, tidx, prev = [], [], [-1] * len(seq)
        for i, v in enumerate(seq):
            j = bisect.bisect_left(tails, v)
            if j == len(tails): tails.append(v); tidx.append(i)
            else: tails[j] = v; tidx[j] = i
            prev[i] = tidx[j - 1] if j else -1
        res, i = [], tidx[-1] if tidx else -1
        while i >= 0: res.append(keys[i]); i = prev[i]
        return res
    keep = lis([k for k in sorted(m) if k not in KAR]) + lis([k for k in sorted(m) if k in KAR])
    match = {k: m[k] for k in keep}
    # 3. the suttas still missing, between their neighbours
    for need in (0.75, 0.65, 0.55):
        for k in order:
            if k in match: continue
            grp = [o for o in order if (o in KAR) == (k in KAR)]; g = grp.index(k)
            lo = max([match[o] for o in grp[:g] if o in match] or [start]); hi = min([match[o] for o in grp[g + 1:] if o in match] or [len(lines)])
            i = best(k, lo, hi, need)
            if i is not None: match[k] = i
    # 4. each sutta's lines: up to the next sutta or the end of a chapter ("... จบบริบูรณ์", "จบ กัณฑ์ที่ ...");
    # the running head and page number left out; a line at the margin goes on the paragraph before it
    ends = sorted(match.values()) + [len(lines)]
    first = {}
    for i, (p, x, t) in enumerate(lines): first.setdefault(p, i)
    res = {}
    for k in sorted(match):
        i = match[k]; j = ends[ends.index(i) + 1]; t = []
        for n in range(i + 1, j):
            p, x, s = lines[n]
            if re.search(r'จบบริบูรณ์|^จบ\s', s): break
            if n - first[p] < 2 and (re.search(r'(กัณฑ์|กัจจายนมูล|กจุจายน)', s) or re.fullmatch(r'[๐-๙0-9]+', s.strip())): continue
            if re.fullmatch(r'[๐-๙0-9]+\s*[.,]?', s.strip()): continue
            if t and x < 60: t[-1] += ('' if t[-1].endswith(' ') else ' ') + s.strip()
            else: t.append(s.strip())
        res[k] = {'p': int(lines[i][0][:4]), 't': t}
    json.dump(res, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(out, len(res), 'suttas; not found:', [k for k in order if k not in res])


if __name__ == '__main__':
    if len(sys.argv) != 4: sys.exit(__doc__)
    main(*sys.argv[1:])
