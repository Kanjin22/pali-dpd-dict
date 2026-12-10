#!/usr/bin/env node
/* The whole Chaṭṭha Saṅgāyana Tipiṭaka (VRI, github.com/VipassanaTech/tipitaka-xml, romn/*.xml, 217 files) as books of
   the app, one file a volume: data/tipi/<file>.json, and the list of them, data/tipi-index.json.
   Usage: node build/cst_tipitaka.js <tipitaka-xml/romn folder>
   The text stays in Roman script (half the bytes of Thai script); the reader turns it into the person's script as it does
   the other books. The contents (toc), the volume names and the variant readings are in Thai script.
   Pages follow the Myanmar edition's page breaks (<pb ed="M">) as build/cst_books.js does, numbered 1, 2, 3 ... in order;
   a file with no such breaks is cut into pages of about CHUNK characters. These books are not in the word index
   (data/book-index.json, which every visitor loads): the pages carry no word lists. */
'use strict';
const fs = require('fs'), path = require('path');
const P = require('../pali.js');

const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'data', 'tipi'), INDEX = path.join(ROOT, 'data', 'tipi-index.json');
const CHUNK = 5000, MAX_BYTES = 20 * 1024 * 1024;

// the zones of the list, in order: [key, Thai name, file prefix]
const SECTIONS = [
  ['vin', 'วินยปิฏก', /^vin/], ['dn', 'ทีฆนิกาย', /^s01/], ['mn', 'มชฺฌิมนิกาย', /^s02/], ['sn', 'สํยุตฺตนิกาย', /^s03/],
  ['an', 'องฺคุตฺตรนิกาย', /^s04/], ['kn', 'ขุทฺทกนิกาย', /^s05/], ['abh', 'อภิธมฺมปิฏก', /^abh/], ['anya', 'คัมภีร์อื่น (อญฺญ)', /^e/],
];
// mūla, aṭṭhakathā, ṭīkā from the letter after the number (s0101m, s0101a, vin01t1); the other books (e…n) are "anya"
// names the files do not give well
const NAMES = {
  s0514a1: 'ชาตก-อฏฺฐกถา (ปญฺจโม ภาโค)', e0101n: 'วิสุทฺธิมคฺค (ปฐโม ภาโค)', e0102n: 'วิสุทฺธิมคฺค (ทุติโย ภาโค)',
  e0103n: 'วิสุทฺธิมคฺค-มหาฏีกา (ปฐโม ภาโค)', e0104n: 'วิสุทฺธิมคฺค-มหาฏีกา (ทุติโย ภาโค)', e0804n: 'สทฺทนีติปฺปกรณํ (ธาตุมาลา)', s0104t: 'สีลกฺขนฺธวคฺคอภินวฏีกา (ปฐโม ภาโค)',
};
const LAYERS = { m: 'ปาฬิ', a: 'อฏฺฐกถา', t: 'ฏีกา', n: '' };

const ent = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
const tags = s => s.replace(/<[^>]+>/g, '');
const roman = s => ent(tags(s)).replace(/–|—/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();
// roman to Thai script word by word; digits, spaces and punctuation stay
const thai = s => roman(s).replace(/[^\x20-\x7Eāīūṃṅñṭḍṇḷ‘’“”…]/g, '').replace(/[a-zāīūṃṅñṭḍṇḷ]+/g, w => P.romanToThai(w));
// the reader (PaliBook.blocks) starts a paragraph at an indent of 4, and a verse line at 12
const IND = { gatha1: 12, gatha2: 12, gatha3: 12, gathalast: 12 };
const TOC = { chapter: 1, title: 1, subhead: 2, subsubhead: 3 };

function convert(xml) {
  const t = xml.slice(xml.indexOf('<body'));
  const PB = /<pb\b[^>]*ed="M"[^>]*\/>/, chunk = (t.match(/<pb\b[^>]*ed="M"/g) || []).length < 3;
  const heads = {}, toc = [], byPage = new Map();
  let seen = 0, size = 0;
  for (const m of t.matchAll(/<(p|head)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
    const rend = (m[2].match(/rend="([^"]+)"/) || [])[1] || '';
    const notes = [];
    const body = m[3].replace(/<note>([\s\S]*?)<\/note>/g, (_, n) => { const x = thai(n); if (x) notes.push(x); return ''; });
    const parts = body.split(PB);
    let lead = 0; while (lead < parts.length - 1 && !roman(parts[lead])) lead++;
    const s = roman(body.replace(new RegExp(PB.source, 'g'), ''));
    if (!s) { seen += parts.length - 1; continue; }
    if ((rend === 'nikaya' || rend === 'book') && !heads[rend]) heads[rend] = s;
    let page;
    if (chunk) { if (size > CHUNK) { seen++; size = 0; } page = seen + 1; size += s.length; }
    else { page = Math.max(1, seen + lead); seen += parts.length - 1; }
    if (TOC[rend]) toc.push({ t: thai(s), n: page, lv: TOC[rend] });
    if (!byPage.has(page)) byPage.set(page, { lines: [], notes: [] });
    const p = byPage.get(page);
    p.lines.push(' '.repeat(IND[rend] || 4) + s); p.notes.push(...notes);
  }
  const order = [...byPage.keys()].sort((x, y) => x - y), newN = new Map(order.map((k, i) => [k, i + 1]));
  return {
    heads,
    toc: toc.map(e => ({ ...e, n: newN.get(e.n) })),
    pages: order.map((k, i) => ({ n: i + 1, t: byPage.get(k).lines.join('\n'), f: byPage.get(k).notes, l: [], s: [] })),
  };
}

const cap = s => s.replace(/^\p{Ll}/u, c => c.toUpperCase());
function main([src]) {
  if (!src) { console.error('usage: node build/cst_tipitaka.js <romn folder>'); return 1; }
  const files = fs.readdirSync(src).filter(f => /\.xml$/.test(f) && !/^tipitaka|toc/.test(f)).sort();
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const list = []; let total = 0, code = 0;
  for (const f of files) {
    const b = fs.readFileSync(path.join(src, f));
    const xml = b[0] === 0xff && b[1] === 0xfe ? b.toString('utf16le') : b.toString('utf8');
    const id = f.replace(/\..*$/, '').toLowerCase();
    const sec = SECTIONS.find(x => x[2].test(id)); if (!sec) { console.error(`${f}: no section`); code = 1; continue; }
    const layer = sec[0] === 'anya' ? 'n' : (id.match(/^[a-z]+\d+([mat])/) || [])[1];
    if (!layer) { console.error(`${f}: no layer`); code = 1; continue; }
    const { heads, toc, pages } = convert(xml);
    if (!pages.length) { console.error(`${f}: no text`); code = 1; continue; }
    // the volume's name: a name of our own (NAMES), else its book heading, else its nikāya heading (a few books put their
    // name there), else the first heading of its contents
    const name = NAMES[id] || (heads.book ? thai(heads.book) : heads.nikaya ? thai(cap(heads.nikaya)) : (toc[0] && toc[0].t) || id);
    const part = toc.slice(0, 3).find(e => /ภาโค/.test(e.t));
    const book = { id: 'tp-' + id, short: name, title: name, roman: 1, toc, lemmas: [], pages };
    const bytes = Buffer.byteLength(JSON.stringify(book)); total += bytes;
    if (bytes > MAX_BYTES) { console.error(`${f}: larger than 20 MiB`); code = 1; }
    list.push({ book, part: part && part.t.replace(/^\(|\)$/g, ''), id: book.id, short: name, title: name, count: pages.length, file: `data/tipi/${id}.json`, group: 'tipi', sec: sec[0], layer,
      ...(heads.nikaya ? { nikaya: thai(cap(heads.nikaya)) } : {}), bytes });
  }
  list.sort((a, b) => SECTIONS.findIndex(x => x[0] === a.sec) - SECTIONS.findIndex(x => x[0] === b.sec) || 'matn'.indexOf(a.layer) - 'matn'.indexOf(b.layer) || a.file.localeCompare(b.file, 'en', { numeric: true }));
  // volumes of one name in one zone (the parts of ชาตกปาฬิ, ปฏฺฐานปาฬิ): the part heading of each (ปฐโม ภาโค), else ภาค ๑, ภาค ๒ in order
  const dup = () => { const m = new Map(); for (const x of list) { const k = x.sec + '|' + x.title; m.set(k, (m.get(k) || 0) + 1); } return x => m.get(x.sec + '|' + x.title) > 1; };
  let isDup = dup();
  for (const x of list) if (isDup(x) && x.part && !/ภาโค/.test(x.title)) x.title += ` (${x.part})`;
  isDup = dup(); const n = new Map();
  for (const x of list) if (isDup(x)) { const k = x.sec + '|' + x.title, i = (n.get(k) || 0) + 1; n.set(k, i); x.title += ` ภาค ${'๐๑๒๓๔๕๖๗๘๙'[i]}`; }
  for (const x of list) { x.short = x.book.title = x.book.short = x.title; fs.writeFileSync(path.join(ROOT, x.file), JSON.stringify(x.book)); }
  const idx = { sections: SECTIONS.map(([k, t]) => ({ k, t })), layers: LAYERS, books: list.map(({ bytes, book, part, ...x }) => x) };
  fs.writeFileSync(INDEX, JSON.stringify(idx));
  console.log(`${list.length} volumes, ${(total / 1048576).toFixed(1)} MiB, the largest ${(Math.max(...list.map(x => x.bytes)) / 1048576).toFixed(2)} MiB; index ${(fs.statSync(INDEX).size / 1024).toFixed(0)} KiB`);
  return code;
}
if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { convert };
