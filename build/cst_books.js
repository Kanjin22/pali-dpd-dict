#!/usr/bin/env node
/* Turn the Pali grammar texts of the Chaṭṭha Saṅgāyana Tipiṭaka (VRI, github.com/VipassanaTech/tipitaka-xml, romn/*.xml)
   into txt files in the layout of the set books (page headers, Thai script), so build_books.js reads them like the others.
   Usage: node build/cst_books.js <tipitaka-xml/romn folder> <out folder>
   Pages follow the Myanmar edition's page breaks (<pb ed="M">), a paragraph whole on the page where it starts, numbered
   1, 2, 3 ... in order. Each <p> is one line; verses are indented; <note> (variant readings) become footnote lines (@).
   Beside each txt a .meta.json: the table of contents (the chapter and section headings) and the page of each numbered sutta. */
'use strict';
const fs = require('fs'), path = require('path');
const P = require('../pali.js');

// kanda: the suttas are numbered afresh in each kaṇḍa (Moggallāna), so a sutta is "kaṇḍa.number"
const BOOKS = [
  ['e0802n.nrf.xml', 'กจฺจายนพฺยากรณ'],
  ['e0805n.nrf.xml', 'ปทรูปสิทฺธิ'],
  ['e0801n.nrf.xml', 'โมคฺคลฺลานพฺยากรณ', { kanda: true }],
  ['e0803n.nrf.xml', 'สทฺทนีติปกรณ ปทมาลา'],
  ['e0804n.nrf.xml', 'สทฺทนีติปกรณ ธาตุมาลา'],
];

const ent = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
// roman to Thai script word by word; digits, spaces and punctuation stay; characters a txt book may not hold are dropped
const thai = s => ent(s).toLowerCase().replace(/–|—/g, '-').replace(/[^\x20-\x7Eāīūṃṅñṭḍṇḷ‘’“”…]/g, '')
  .replace(/[a-zāīūṃṅñṭḍṇḷ]+/g, w => P.romanToThai(w));
const INDENT = { gatha1: '        ', gatha2: '        ', gatha3: '        ', gathalast: '        ', indent: '    ',
  centre: '            ', book: '            ', chapter: '        ', title: '        ', subhead: '      ', subsubhead: '      ' };

// the headings that make the table of contents, and their level
const TOC = { chapter: 1, title: 1, subhead: 2, subsubhead: 3 };

// -> { txt, meta: { toc: [{ t, n, lv }], sutta: { number (or kaṇḍa.number): page } } }; a sutta given twice (Moggallāna's list
// of suttas, then the suttas with their explanation) points at the second, the one explained
function convert(xml, title, opt = {}) {
  const t = xml.slice(xml.indexOf('<body'));
  // a paragraph goes whole on the printed page where its text starts (the page may break inside it); the text before the
  // first break counts as page 1. Pages left without a paragraph are dropped, so the numbers are this app's own, in printed order.
  const PB = /<pb\b[^>]*ed="M"[^>]*\/>/, byPage = new Map();
  const plain = x => x.replace(/<note>[\s\S]*?<\/note>/g, '').replace(/<[^>]+>/g, '').trim();
  let seen = 0;                                    // page breaks passed so far
  const toc = [], sutta = new Map(); let kanda = 0;
  for (const m of t.matchAll(/<(p|head)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
    const rend = (m[2].match(/rend="([^"]+)"/) || [])[1] || '';
    const parts = m[3].split(PB);
    let lead = 0; while (lead < parts.length - 1 && !plain(parts[lead])) lead++;   // breaks before the paragraph's first word
    const page = Math.max(1, seen + lead);
    seen += parts.length - 1;
    const notes = [];
    const s = thai(m[3].replace(/<note>([\s\S]*?)<\/note>/g, (_, n) => { notes.push(thai(n.replace(/<[^>]+>/g, '')).trim()); return ''; })
      .replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
    if (!s) continue;
    if (TOC[rend]) {
      toc.push({ t: s, n: page, lv: TOC[rend] });
      const k = s.match(/^\(?(\d+)\)?[ .]/); if (opt.kanda && k) kanda = +k[1];
    }
    const num = m[3].match(/<hi rend="paranum">(\d+)<\/hi>/);
    if (num) sutta.set(opt.kanda ? `${kanda}.${num[1]}` : num[1], page);
    if (!byPage.has(page)) byPage.set(page, { lines: [], notes: [] });
    const p = byPage.get(page);
    p.lines.push((INDENT[rend] || '') + s); p.notes.push(...notes.filter(Boolean));
  }
  const order = [...byPage.keys()].sort((x, y) => x - y), kept = order.map(k => byPage.get(k));
  const newN = new Map(order.map((k, i) => [k, i + 1]));
  const meta = { toc: toc.map(e => ({ ...e, n: newN.get(e.n) })), sutta: Object.fromEntries([...sutta].map(([k, v]) => [k, newN.get(v)])) };
  const bar = '='.repeat(60);
  const txt = kept.map((p, i) => `${bar}\nฉบับฉัฏฐสังคายนา (CST)\n${title} หน้า ${i + 1}\n${bar}\n${p.lines.join('\n')}\n${p.notes.map(n => '@ ' + n).join('\n')}${p.notes.length ? '\n' : ''}`).join('');
  return { txt, meta };
}

function main([src, out]) {
  if (!src || !out) { console.error('usage: node build/cst_books.js <romn folder> <out folder>'); return 1; }
  fs.mkdirSync(out, { recursive: true });
  for (const [file, title, opt] of BOOKS) {
    const b = fs.readFileSync(path.join(src, file));
    const xml = b[0] === 0xff && b[1] === 0xfe ? b.toString('utf16le').replace(/^﻿/, '') : b.toString('utf8');
    const { txt, meta } = convert(xml, title, opt), name = path.join(out, file.replace(/\.xml$/, '.txt'));
    fs.writeFileSync(name, txt);
    fs.writeFileSync(name.replace(/\.txt$/, '.meta.json'), JSON.stringify(meta));   // the contents and where each sutta is: build_books.js adds them to the book
    console.log(name, (txt.match(/ หน้า \d+\n/g) || []).length, 'pages,', meta.toc.length, 'headings,', Object.keys(meta.sutta).length, 'suttas');
  }
  return 0;
}
if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { convert, BOOKS };
