"""Build the app's DPD data files from a checkout of github.com/digitalpalidictionary/dpd-db

Usage:  python3 build/build_dpd.py <path-to-dpd-db>
Writes: data/dpd-core.json, data/dpd-examples.json, data/dpd-commentary.json, data/dpd-root-gloss.json, data/dpd-freq.json,
        data/dpd-freqtab.json (next to this repo's index.html)
Needs only the dpd-db folders db/backup_tsv and db/inflections/templates.
"""
import csv, glob, json, os, re, sys

csv.field_size_limit(10**9)
SRC = os.path.join(sys.argv[1] if len(sys.argv) > 1 else 'dpd-db', 'db')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')

def read_tsv(path):
    with open(path, newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f, delimiter='\t'))

rows = []
for p in sorted(glob.glob(f'{SRC}/backup_tsv/dpd_headwords_part_*.tsv')):
    rows += read_tsv(p)
if not rows:
    sys.exit(f'no headwords found under {SRC}/backup_tsv')
root_rows = read_tsv(f'{SRC}/backup_tsv/dpd_roots_part_001.tsv')

# inflection endings per pattern: odd columns of each template row (comma separated)
templates = {}
for p in glob.glob(f'{SRC}/inflections/templates/*.tsv'):
    with open(p, newline='', encoding='utf-8') as f:
        lines = list(csv.reader(f, delimiter='\t'))
    ends = set()
    for row in lines[1:]:
        for ci in range(1, len(row), 2):
            for e in row[ci].split(','):
                ends.add(e.strip())
    templates[os.path.basename(p)[:-4]] = sorted(ends)

CF = ['lemma_1', 'pos', 'grammar', 'meaning', 'meaning_lit', 'construction', 'root_key', 'root_base', 'compound_type',
      'compound_construction', 'sanskrit', 'plus_case', 'stem', 'pattern', 'derived_from', 'synonym', 'antonym', 'notes',
      'trans',   # trans: DPD's trans / intrans / ditrans on verbs (สกัมม/อกัมม)
      'derivative', 'suffix', 'phonetic', 'family_compound', 'family_word', 'family_idioms', 'family_set', 'var_phonetic', 'var_text']

# CST frequency (FreqData.CstFreq, 49 cells as DPD's frequency table lays them out) summed into
# วินัย / สุตตันต / อภิธรรม x มูล / อรรถกถา / ฎีกา, and the other books (Visuddhimagga, grammar, chronicles...)
FREQ_CELLS = [list(range(0, 5)), list(range(19, 24)), [33],
              list(range(5, 12)), list(range(24, 31)), list(range(34, 39)),
              list(range(12, 19)), [31], [39],
              [32, 40] + list(range(41, 49))]
core, examples, freq, comm, freqtab = [], [], [], [], []
for r in rows:
    row = []
    for k in CF:
        if k == 'meaning':
            row.append(r['meaning_1'] or r['meaning_2'])
        elif k == 'stem':
            row.append(re.sub(r'[!*]', '', r['stem']))
        else:
            row.append(r[k])
    while row and row[-1] == '':
        row.pop()
    core.append(row)
    e = [r['source_1'], r['sutta_1'], r['example_1']]
    e2 = [r['source_2'], r['sutta_2'], r['example_2']]
    if any(e2):
        e += e2
    examples.append(e if any(e) else 0)
    comm.append(r['commentary'] if r['commentary'] not in ('', '-') else 0)
    # how often the headword (with its declensions) occurs in the CST Tipitaka: lets the word splitter prefer common words
    try:
        cst = json.loads(r['freq_data']).get('CstFreq', []) if r.get('freq_data') else []
    except Exception:
        cst = []
    freq.append(sum(cst))
    t = [sum(cst[i] for i in cells if i < len(cst)) for cells in FREQ_CELLS]
    freqtab.append(t if any(t) else 0)

used = {r['root_key'] for r in rows}
def val(r, k):
    v = (r.get(k) or '').strip()
    return '' if v == '-' else v
# [meaning, gaṇa, sign, more]: more holds the root in compounds, Sanskrit, examples and the three dhātu books (number, root, Pali gloss)
def root_more(r):
    m = {'comps': val(r, 'root_in_comps'), 'sk': val(r, 'sanskrit_root'), 'skm': val(r, 'sanskrit_root_meaning'), 'ex': val(r, 'root_example'),
         'dp': [val(r, 'dhatupatha_num'), val(r, 'dhatupatha_root'), val(r, 'dhatupatha_pali')],
         'dm': [val(r, 'dhatumanjusa_num'), val(r, 'dhatumanjusa_root'), val(r, 'dhatumanjusa_pali')],
         'dl': ['', val(r, 'dhatumala_root'), val(r, 'dhatumala_pali')], 'note': val(r, 'note')}
    return {k: v for k, v in m.items() if (any(v) if isinstance(v, list) else v)}
roots = {r['root']: [r.get('root_meaning', ''), r.get('root_group', ''), r.get('root_sign', ''), root_more(r)]
         for r in root_rows if r['root'] in used}

# dhātupāṭha glosses per root; a bold part marks the sense of this homonym (√sam 1 upasama / √sam 2 kheda)
gloss = {}
for r in root_rows:
    words = []
    for f in ('dhatupatha_pali', 'dhatumanjusa_pali', 'dhatumala_pali'):
        t = r.get(f, '') or ''
        if t in ('', '-'):
            continue
        b = re.findall(r'<b>(.*?)</b>', t)
        t = ' '.join(b) if b else re.sub(r'<[^>]+>', '', t)
        words += [w for w in re.split(r"[-\s;,.'’]+", t.lower()) if len(w) >= 4]
    if words:
        gloss[r['root']] = sorted(set(words))

os.makedirs(OUT, exist_ok=True)
def dump(name, obj):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
dump('dpd-core.json', {'fields': CF, 'rows': core, 'roots': roots, 'templates': templates})
dump('dpd-examples.json', examples)
dump('dpd-commentary.json', comm)
dump('dpd-freqtab.json', freqtab)
dump('dpd-root-gloss.json', gloss)
dump('dpd-freq.json', freq)
print(f'{len(core)} headwords, {len(roots)} roots, {len(templates)} inflection templates')
