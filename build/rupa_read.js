#!/usr/bin/env node
'use strict';
// ปทรูปสิทธิแปลและอธิบาย (กลุ่มศึกษานิรุติศาสตร์), read by eye page by page into build/thai-books/rupa-read/v1.txt, v2.txt
// (the format: rupa-read/README.md) -> build/thai-books/rupa-th.json, { "<sutta>": { p: "1/0053", t: [lines] } }, the Thai
// that build_books.js puts under each sutta of ปทรูปสิทธิ (CST) (thaibook.js addTranslation, lines starting with "§").
// A line of t: "#heading", ">indented (a verse, the word-by-word rendering of a sutta)", "·all Pali", "" a gap, else a
// paragraph. Per sutta: the main text (its word-by-word rendering and the commentary's), then under "#คำอธิบาย" the notes
// of the foot of the page. The notes follow their sutta by the number they open with ("๓. โอ อนฺโต ..."); what comes
// before the first sutta (คันถารัมภะ) goes with sutta 1.
// usage: node build/rupa_read.js [out.json]
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, 'thai-books', 'rupa-read');
const OUT = process.argv[2] || path.join(__dirname, 'thai-books', 'rupa-th.json');
const thInt = s => parseInt(s.replace(/[๐-๙]/g, d => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d)), 10);
// Pali in Thai script has no tone marks and none of the Thai-only vowels, and a line of it has a ฺ or a ํ somewhere
const isPali = s => { s = s.replace(/\([^)]*\)/g, ''); return /[ฺํ]/.test(s) && !/[่้๊๋ะัใไ็์ฤฦำืึ]/.test(s); };

function read(files) {
  const main = new Map(), notes = new Map(), page = new Map();
  const add = (m, k, l) => { if (!m.has(k)) m.set(k, []); m.get(k).push(l); };
  // next: a section heading (สรสนฺธิวิธาน) has come in the main text, so what follows it till the next sutta opens that
  // sutta, and so do the notes under a heading in the notes of that page, or the heading that opens the notes of a later
  // page (นิคหิตสนธิวิธาน: the section begins at the foot of a page, its notes on the next)
  let cur = 0, noteSu = 0, inNotes = false, where = '', next = false, secAt = '', secOpen = false, firstNote = false;
  for (const f of files) {
    const vol = path.basename(f).match(/v(\d)/)[1];
    for (const raw of fs.readFileSync(f, 'utf8').split('\n')) {
      const l = raw.trim();
      if (!l) continue;
      if (l.startsWith('===')) { inNotes = false; where = l.split(/\s+/)[1] || ''; continue; }
      if (l === '---') { inNotes = true; firstNote = true; continue; }
      const su = !inNotes && l.match(/^#\s+([๐-๙]+)\.\s/);
      if (su) { cur = thInt(su[1]); next = false; if (!page.has(cur)) page.set(cur, where); continue; }   // the sutta itself: CST has it
      // a note that opens with the number of a sutta begun on the page or before it: the notes of that sutta
      const ns = inNotes && l.match(/^([๐-๙]+)\.\s/);
      if (ns) { const n = thInt(ns[1]); if (n > noteSu && n <= cur && n <= noteSu + 8) noteSu = n; }
      if (l.startsWith('##') && l !== '## ปทรูปสิทธิแปลและอธิบาย' && !/^##\s*จบ/.test(l)) {
        if (!inNotes && cur) { next = true; secAt = where; secOpen = true; }
        else if (inNotes && secOpen && (where === secAt || firstNote)) { secOpen = false; const to = next ? cur + 1 : cur; if (noteSu < to) noteSu = to; }
      }
      if (inNotes && !l.startsWith('~')) firstNote = false;
      const k = inNotes ? noteSu : next ? cur + 1 : cur, m = inNotes ? notes : main;
      if (l.startsWith('~')) {   // carries on the paragraph of the page before
        const arr = m.get(k), t = l.replace(/^~\s*/, '');
        if (arr && arr.length) arr[arr.length - 1] += ' ' + t;   // a space: Pali words must not run together
        else add(m, k, t);
        continue;
      }
      if (l === '## ปทรูปสิทธิแปลและอธิบาย') continue;   // the title of the book
      if (l.startsWith('>')) {
        const t = l.replace(/^>\s*/, '');
        // "> ~": an indented passage carried on from the page before
        if (t.startsWith('~')) { const arr = m.get(k); if (arr && arr.length) { arr[arr.length - 1] += ' ' + t.replace(/^~\s*/, ''); continue; } }
        add(m, k, isPali(t) ? '·' + t : '>' + t); continue;
      }
      if (l.startsWith('##')) { add(m, k, '#' + l.replace(/^#+\s*/, '')); continue; }
      add(m, k, isPali(l) ? '·' + l : l);
    }
  }
  // what comes before sutta 1 (คันถารัมภะ, its notes) goes with sutta 1
  for (const m of [main, notes]) if (m.has(0)) { m.set(1, [...m.get(0), ...(m.get(1) || [])]); m.delete(0); }
  if (page.has(1) && !page.has(0)) page.set(0, page.get(1));
  const out = {};
  for (const n of [...new Set([...main.keys(), ...notes.keys()])].sort((a, b) => a - b)) {
    const t = [...(main.get(n) || [])];
    if (notes.has(n)) t.push('', '#คำอธิบาย', ...notes.get(n));
    out[n] = { p: page.get(n) || '', t };
  }
  return out;
}

if (require.main === module) {
  const files = ['v1.txt', 'v2.txt'].map(f => path.join(DIR, f)).filter(f => fs.existsSync(f));
  const out = read(files);
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(`${Object.keys(out).length} suttas -> ${path.relative(process.cwd(), OUT)}`);
}
module.exports = { read, isPali };
