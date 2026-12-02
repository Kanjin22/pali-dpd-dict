#!/usr/bin/env python3
"""Inflection tables + deconstructor data for the app.

usage: build_tables.py <path to dpd-db checkout>
writes: data/dpd-tables.json  (pattern -> {c: column headers, r: [[row label, [cell, ...]], ...]})
        data/dpd-decon.json   (sandhi rules, verified splits, spelling fixes)
"""
import csv, glob, json, os, sys

root = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/digitalpalidictionary/dpd-db'
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')

# ---- inflection tables -------------------------------------------------------------------------
tables = {}
for f in sorted(glob.glob(os.path.join(root, 'db/inflections/templates/*.tsv'))):
    name = os.path.basename(f)[:-4]
    lines = [l.rstrip('\n').split('\t') for l in open(f, encoding='utf8') if l.strip()]
    head, body = lines[0], lines[1:]
    cols = head[1::2]                       # header cells sit in the same columns as the endings
    n = len(cols)
    rows = []
    for r in body:
        r = r + [''] * (1 + 2 * n - len(r))
        rows.append([r[0], [r[1 + 2 * k] for k in range(n)]])
    tables[name] = {'c': cols, 'r': rows}
for r in csv.DictReader(open(os.path.join(root, 'db/inflections/templates_index.tsv'), encoding='utf8'), delimiter='\t'):
    if r['pattern'] in tables and r.get('like'): tables[r['pattern']]['like'] = r['like']
json.dump(tables, open(os.path.join(out, 'dpd-tables.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('tables', len(tables), os.path.getsize(os.path.join(out, 'dpd-tables.json')))

# ---- deconstructor data ------------------------------------------------------------------------
d = os.path.join(root, 'shared_data/deconstructor')
rules = []
for r in csv.DictReader(open(os.path.join(d, 'sandhi_rules.tsv'), encoding='utf8'), delimiter='\t'):
    rules.append([r['chA'], r['chB'], r['ch1'], r['ch2'], int(r['weight'] or 3)])
manual = {}
for r in csv.DictReader(open(os.path.join(d, 'manual_corrections.tsv'), encoding='utf8'), delimiter='\t'):
    w, s = r['compound'].strip(), r['split'].strip()
    if w and s: manual[w] = s
spell = {}
for fn in ('spelling_mistakes.tsv', 'variant_readings.tsv'):
    rd = csv.reader(open(os.path.join(d, fn), encoding='utf8'), delimiter='\t'); next(rd)
    for row in rd:
        if len(row) >= 2 and row[0] and row[1]: spell[row[0]] = row[1]
json.dump({'rules': rules, 'manual': manual, 'spell': spell},
          open(os.path.join(out, 'dpd-decon.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('rules', len(rules), 'manual', len(manual), 'spell', len(spell), os.path.getsize(os.path.join(out, 'dpd-decon.json')))
