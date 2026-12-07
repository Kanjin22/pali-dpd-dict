#!/usr/bin/env node
/* Build data/book-<id>.json and data/book-index.json from the txt files of the set books.
   Usage: node build/build_books.js [--config F] [--out DIR] [--report F] <file.txt | file.pages.json | file.suttas.json>...
   Uses the same pali.js / decon.js / data/dpd-*.json as the app, through book.js. */
'use strict';
const fs = require('fs');
const path = require('path');
const P = require('../pali.js');
const { Decon } = require('../decon.js');
const B = require('../book.js');
const Spells = require('../spells.js');
const Splits = require('../splits.js');
const Words = require('../words.js');
const BP = require('./bookparse.js');
const TB = require('./thaibook.js');

const ROOT = path.join(__dirname, '..');
const MAX_UNRESOLVED = 0.03, MAX_BYTES = 20 * 1024 * 1024, WARN_BYTES = 6 * 1024 * 1024, LIST_PAGES = 12, NONE_PAGES = 8;

function loadDeps(dataDir = path.join(ROOT, 'data')) {
  const j = n => JSON.parse(fs.readFileSync(path.join(dataDir, n), 'utf8'));
  const opt = n => { try { return j(n); } catch (e) { return undefined; } };   // ordering data, see lookup() in pali.js
  let text = ''; try { text = fs.readFileSync(path.join(dataDir, 'words.txt'), 'utf8'); } catch (e) { /* no file */ }
  const words = Words.parse(text), splits = Splits.create({ load: () => ({}), save() {} }); splits.setTeacher(words.splits);
  const dpd = new P.DPD(j('dpd-core.json'), { tables: opt('dpd-tables.json'), thai: opt('th-lemmas.json'), forms: words.forms });
  // the teacher's corrections of printed typos (data/spells-extra.json): the page lists and the index count the word that was meant.
  // A missing or broken file means no corrections.
  const spells = Spells.create({ load: () => ({}), save() {} });
  try { spells.setTeacher(j('spells-extra.json')); } catch (e) { /* no file */ }
  return { dpd, decon: new Decon(dpd, j('dpd-decon.json'), j('dpd-freq.json')), spells, splits, words };
}

function buildBook(text, config, { dpd, decon, spells, splits }, where) {
  const { title, pages } = BP.parseBook(text, where);
  const cfg = config.find(c => c.match === title);
  if (!cfg) throw new Error(`${where}: header title "${title}" is not in the config`);
  const lemmas = [], lid = new Map(), cache = new Map(), tokens = new Map(), noneAt = new Map();
  const idOf = k => { let i = lid.get(k); if (i === undefined) { i = lemmas.push(k) - 1; lid.set(k, i); } return i; };
  const outPages = pages.map(p => {
    const { body, notes } = BP.pageParts(p.lines);
    if (cfg.plain) return { n: p.n, t: body.join('\n'), f: notes, l: [], s: [] };   // read as text: no word list, not in the index
    const seq = B.forms(B.resolveJoins(body).join('\n'));
    const l = [], viaSplit = [];
    for (const form of seq) tokens.set(form, (tokens.get(form) || 0) + 1);
    for (const form of new Set(seq)) {
      let r = cache.get(form);
      if (!r) { const info = B.analyse(dpd, decon, form, splits, spells); r = { info, keys: B.lemmaKeys(dpd, info) }; cache.set(form, r); }
      if (!r.info.hits.length && !r.info.split) { const a = noneAt.get(form) || []; if (a.length < NONE_PAGES) a.push(p.n); noneAt.set(form, a); }
      for (const k of r.keys.direct) { const i = idOf(k); if (!l.includes(i)) l.push(i); }
      for (const k of r.keys.viaSplit) { const i = idOf(k); if (!viaSplit.includes(i)) viaSplit.push(i); }
    }
    return { n: p.n, t: body.join('\n'), f: notes, l, s: viaSplit.filter(i => !l.includes(i)) };
  });
  let ok = 0, split = 0, none = 0; const noneList = [];
  for (const [form, count] of tokens) {
    const { info } = cache.get(form);
    if (info.hits.length) ok++; else if (info.split) split++; else { none++; noneList.push([form, count, noneAt.get(form) || []]); }
  }
  noneList.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return {
    book: { id: cfg.id, short: cfg.short, title: cfg.title, ...(cfg.plain ? { plain: 1 } : {}), lemmas, pages: outPages },
    report: { id: cfg.id, pages: outPages.length, forms: tokens.size, ok, split, none, noneList }
  };
}

function buildIndex(books, config) {
  const lem = Object.create(null), list = [];
  for (const cfg of config) {
    const b = books.find(x => x.id === cfg.id); if (!b) continue;
    list.push({ id: b.id, short: b.short, title: b.title, count: b.pages.length, file: `data/book-${b.id}.json`, use: cfg.use, ...(cfg.group ? { group: cfg.group } : {}), ...(b.perSutta ? { perSutta: 1 } : {}) });   // group: the zone of the book list (gram: the grammar books)
    const by = new Map();
    for (const p of b.pages) for (const i of [...p.l, ...p.s]) { const k = b.lemmas[i]; if (!by.has(k)) by.set(k, []); by.get(k).push(p.n); }
    for (const [k, arr] of by) (lem[k] ||= {})[b.id] = [arr.length, ...arr.slice(0, LIST_PAGES)];
  }
  return { books: list, lem };
}

// every unresolved word of every book, for a teacher to go through: book, Thai, Roman, count, the first pages (UTF-8 with a BOM so a spreadsheet reads Thai)
function unresolvedCsv(reports) {
  const q = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
  const rows = ['book,thai,roman,count,pages'];
  for (const r of reports) for (const [f, c, pages] of r.noneList) rows.push([r.id, P.romanToThai(f), f, c, pages.join(' ')].map(q).join(','));
  return '\uFEFF' + rows.join('\n') + '\n';
}

function reportMd(reports, sizes) {
  const pc = (a, b) => b ? (100 * a / b).toFixed(2) + '%' : '–';
  let md = '# Book data report\n\nGenerated by build/build_books.js (not served by the app).\n\n| book | pages | distinct forms | in DPD | split (ไม่แน่ใจ) | unresolved | file |\n|---|---|---|---|---|---|---|\n';
  for (const r of reports) md += `| ${r.id} | ${r.pages} | ${r.forms} | ${r.ok} (${pc(r.ok, r.forms)}) | ${r.split} (${pc(r.split, r.forms)}) | ${r.none} (${pc(r.none, r.forms)}) | ${(sizes[r.id] / 1048576).toFixed(2)} MiB |\n`;
  md += `\nIndex file: ${(sizes.index / 1048576).toFixed(2)} MiB\n`;
  for (const r of reports) md += `\n## Top unresolved forms: ${r.id}\n\n${r.noneList.slice(0, 40).map(([f, c]) => `- ${P.romanToThai(f)} (${f}) × ${c}`).join('\n') || '(none)'}\n`;
  return md;
}

function main(argv, deps = loadDeps()) {
  let configPath = path.join(__dirname, 'books.config.json'), out = path.join(ROOT, 'data'), reportPath = path.join(__dirname, 'report', 'books.md');
  const files = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--config') configPath = argv[++i]; else if (argv[i] === '--out') out = argv[++i]; else if (argv[i] === '--report') reportPath = argv[++i]; else files.push(argv[i]);
  }
  if (!files.length) throw new Error('usage: build_books.js [--config F] [--out DIR] [--report F] <file.txt | file.pages.json>...');
  if (deps.words) for (const e of [...deps.words.errors, ...Words.check(deps.words, deps.dpd)]) console.warn(`words.txt บรรทัด ${e.line}: ${e.text} — ${e.why}`);
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const built = new Map();
  for (const f of files) {
    // a Thai textbook comes as the text of its PDF pages (build/pdf_thai.py), named in the config by "thai"
    const thaiCfg = f.endsWith('.pages.json') && config.find(c => c.thai === path.basename(f));
    if (f.endsWith('.pages.json') && !thaiCfg) throw new Error(`${path.basename(f)} is not in the config ("thai")`);
    // a Thai grammar already cut into suttas (build/saddaniti_sm.py), named in the config by "suttas"
    const suCfg = f.endsWith('.suttas.json') && config.find(c => c.suttas === path.basename(f));
    if (f.endsWith('.suttas.json') && !suCfg) throw new Error(`${path.basename(f)} is not in the config ("suttas")`);
    const { book, report } = suCfg ? TB.buildSuttas(JSON.parse(fs.readFileSync(f, 'utf8')), suCfg)
      : thaiCfg ? TB.buildThai(JSON.parse(fs.readFileSync(f, 'utf8')), thaiCfg) : buildBook(fs.readFileSync(f, 'utf8'), config, deps, path.basename(f));
    // build/cst_books.js leaves a .meta.json beside the txt: the contents (toc) and the page of each sutta (sutta)
    const metaFile = f.replace(/\.txt$/, '.meta.json');
    if (metaFile !== f && fs.existsSync(metaFile)) Object.assign(book, JSON.parse(fs.readFileSync(metaFile, 'utf8')));
    // a Thai translation of the suttas (build/thai-books/, named in the config by "tr": { file, source })
    const bookCfg = config.find(c => c.id === book.id) || {}, trCfg = bookCfg.trans;
    if (bookCfg.perSutta) console.log(`${book.id}: ${report.pages = (bookCfg.perSutta === 'dot' ? TB.perSuttaDot : TB.perSutta)(book)} pages, one sutta each`);
    if (trCfg) console.log(`${book.id}: Thai translation under ${TB.addTranslation(book, JSON.parse(fs.readFileSync(path.join(ROOT, 'build', 'thai-books', trCfg.file), 'utf8')), trCfg.source, !!bookCfg.perSutta)} suttas`);
    if (built.has(book.id)) throw new Error(`duplicate volume ${book.id}: ${built.get(book.id).where} and ${path.basename(f)}`);
    built.set(book.id, { book, report, where: path.basename(f) });
  }
  const ordered = config.filter(c => built.has(c.id)).map(c => built.get(c.id));
  // the Saddanīti suttas of a textbook's footnotes that open another sutta than their number (build/thaibook.js niticheck)
  if (built.has('kacc') && built.has('sdsm')) for (const { book } of ordered) if (book.pmap && book.pmap.niti) {
    book.rfix = TB.niticheck(book, built.get('kacc').book, built.get('sdsm').book, built.has('rupa') && built.get('rupa').book);
    console.log(`${book.id}: นีติ. references put right: ${Object.keys(book.rfix).length}`);
  }
  // the index is written from the volumes given, so the app's own data needs all of them
  const missing = config.filter(c => !built.has(c.id)).map(c => c.id);
  if (missing.length && path.resolve(out) === path.join(ROOT, 'data')) throw new Error(`data/ needs every volume; missing: ${missing.join(', ')}`);
  fs.mkdirSync(out, { recursive: true });
  const sizes = {}; let code = 0;
  for (const { book, report } of ordered) {
    const s = JSON.stringify(book); sizes[book.id] = Buffer.byteLength(s);
    fs.writeFileSync(path.join(out, `book-${book.id}.json`), s);
    if (sizes[book.id] > MAX_BYTES) { console.error(`${book.id}: file larger than 20 MiB`); code = 1; }
    else if (sizes[book.id] > WARN_BYTES) console.warn(`${book.id}: file is ${(sizes[book.id] / 1048576).toFixed(1)} MiB`);
    // a book may allow more (the grammar texts name endings and suffixes that are not words: smiṃ, ntu, ṇa)
    const lim = (config.find(c => c.id === book.id) || {}).maxUnresolved || MAX_UNRESOLVED;
    if (report.forms && report.none / report.forms > lim) { console.error(`${book.id}: unresolved forms above ${(100 * lim).toFixed(0)}%`); code = 1; }
  }
  const idx = JSON.stringify(buildIndex(ordered.map(o => o.book), config)); sizes.index = Buffer.byteLength(idx);
  fs.writeFileSync(path.join(out, 'book-index.json'), idx);
  if (sizes.index > MAX_BYTES) { console.error('index larger than 20 MiB'); code = 1; }
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, reportMd(ordered.map(o => o.report), sizes));
  fs.writeFileSync(path.join(path.dirname(reportPath), 'unresolved.csv'), unresolvedCsv(ordered.map(o => o.report)));
  for (const { report: r } of ordered) console.log(`${r.id}: ${r.pages} pages, ${r.forms ? `${r.forms} forms, unresolved ${r.none} (${(100 * r.none / r.forms).toFixed(2)}%)` : 'text only'}, ${(sizes[r.id] / 1048576).toFixed(2)} MiB`);
  return { code };
}

module.exports = { loadDeps, buildBook, buildIndex, main };
if (require.main === module) process.exitCode = main(process.argv.slice(2)).code;
