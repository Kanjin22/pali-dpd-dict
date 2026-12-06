# -*- coding: utf-8 -*-
"""A volume .txt whose pages repeat lines at the joins (page 10 ends with the first lines of page 11, page 11 opens
with the last lines of page 10, a few lines or up to eight) -> the same file with every line once, on its own page.

1. The text lines of all pages are strung together; where a page opens with lines that the string already ends with,
   they are not added again.
2. The pages are cut again. Where a join had no repeat, the cut stays. Where it had, the real break is somewhere in the
   repeated run: it is read from a second copy of the volume (REF.txt, e.g. made from the page files by
   build/pagefiles_to_txt.py), at the line in the run that opens a REF page, or after the one that closes a REF page
   (of the pages within two of this one: the same formula lines open many pages);
   failing both, so that the page before has 21 lines. Only the run is searched, so a REF page that is empty or shifted
   (the page files of สมนฺต. ๒ have both, and typos too) cannot move a break, and REF's words are never taken.
A page's footnotes (@ lines) stay with it, less one repeated from the page before. The old file's characters (€ for ฐ ...) are put right as bookparse.js does.

Usage: python3 build/dedupe_joins.py OLD.txt REF.txt OUT.txt
"""
import re, sys
from pagefiles_to_txt import repair

HEAD = re.compile(r'(={10,}\n[^\n]*\n[^\n]*?หน้า +\d+ *\n={10,}\n)')
norm = lambda s: re.sub(r'[\s\-*]', '', s)


def split(path):
    parts = HEAD.split(repair(open(path, encoding='utf-8').read()))
    return parts[0], [[parts[i], parts[i + 1].split('\n')] for i in range(1, len(parts), 2)]


def text_lines(L):
    return [l for l in L if l.strip() and not l.lstrip().startswith('@') and not re.fullmatch(r'\s*=+\s*', l)]


def dice(a, b):
    x, y = {a[i:i + 2] for i in range(len(a) - 1)}, {b[i:i + 2] for i in range(len(b) - 1)}
    return 2 * len(x & y) / (len(x) + len(y)) if x and y else 0


def same(a, b):
    a, b = norm(a), norm(b)
    return a == b or (min(len(a), len(b)) > 12 and dice(a, b) >= 0.9)


def near(s, refs):
    s = norm(s)
    return s in refs or any(dice(s, r) >= 0.8 for r in refs if abs(len(r) - len(s)) < 8)


def main(old, ref, out):
    lead, pages = split(old)
    _, rp = split(ref)
    rbody = [text_lines(L) for _, L in rp]
    stream, cuts, runs, guessed = [], [], 0, []
    for n, (h, L) in enumerate(pages):
        b = text_lines(L)
        end = len(stream)
        # the longest opening of this page that the string ends with (from some line s to its end)
        s, m = end, 0
        for st in range(max(0, end - 12), end):
            k = end - st
            if k <= len(b) and all(same(stream[st + i], b[i]) for i in range(k)):
                s, m = st, k
                break
        if not m:
            cuts.append(end)
        else:
            runs += 1
            run = range(s, end + 1)      # the break is at one of these places in the string
            line = lambda p: stream[p] if p < end else (b[m] if m < len(b) else '')   # the line that would open the page
            # REF's pages near this one only: the same formula lines open many pages
            first = {norm(x[0]) for x in rbody[max(0, n - 2):n + 3] if x}
            last = {norm(x[-1]) for x in rbody[max(0, n - 3):n + 2] if x}
            at = [p for p in run if near(line(p), first)] or \
                 [p for p in run if p > s and near(stream[p - 1], last)]
            if not at:
                at = [min(run, key=lambda p: abs(p - cuts[-1] - 21))]
                guessed.append(re.search(r'หน้า +(\d+)', h).group(1))
            cuts.append(at[0])
        stream += b[m:]
    cuts.append(len(stream))
    outp, before = [], set()
    for n, (h, L) in enumerate(pages):
        notes = [l for l in L if l.lstrip().startswith('@')]
        notes, before = [l for l in notes if norm(l) not in before], {norm(l) for l in notes}   # a note repeated from the page before
        outp.append(h + '\n'.join(stream[cuts[n]:cuts[n + 1]] + notes) + '\n')
    open(out, 'w', encoding='utf-8').write(lead + ''.join(outp))
    print(out, len(pages), 'pages,', runs, 'repeated runs taken out;', len(guessed),
          'breaks by line count (pages', ' '.join(guessed) + ')')


if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
