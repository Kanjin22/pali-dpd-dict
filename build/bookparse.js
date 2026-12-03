/* Build-time parsing of the legacy-encoded txt files of the set books (one file per volume).
   Never used by the browser. */
'use strict';

const HEADER = /={10,}\n([^\n]*)\n([^\n]*?)หน้า +(\d+) *\n={10,}\n/g;
const KNOWN = /^[ก-ฺเ-๛ -~\n\t‘’“”…]$/;

// ฐ was printed as € (U+20AC) or U+0080 and ญ as U+0090 by the legacy font encoding
function repairLegacy(text) {
  return text.replace(/\r\n/g, '\n').replace(/[€\u0080]/g, 'ฐ').replace(/\u0090/g, 'ญ');
}

function assertKnownChars(text, where) {
  for (const ch of text) {
    if (!KNOWN.test(ch)) {
      const hex = ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
      throw new Error(`unknown character U+${hex} at ${where}`);
    }
  }
}

const CHUNK_END = /^\s*={10,}\s*$/;   // a bar between the ten-page pieces a volume was put together from; never printed in the book
// the running title: the spaces and the section number (ข้อ 12) differ from page to page in some volumes
const cleanTitle = t => t.trim().replace(/ +/g, ' ');
const baseTitle = t => t.replace(/ ข้อ \d+$/, '');
function parseBook(text, where) {
  const t = repairLegacy(text);
  const heads = [...t.matchAll(HEADER)];
  if (!heads.length) throw new Error(`${where}: no page header found`);
  if (t.slice(0, heads[0].index).replace(/^\uFEFF/, '').trim()) throw new Error(`${where}: text before the first page header`);
  const title = cleanTitle(heads[0][2]);
  const pages = [];
  heads.forEach((m, i) => {
    const n = +m[3], pageTitle = cleanTitle(m[2]);
    if (baseTitle(pageTitle) !== baseTitle(title)) throw new Error(`${where}: page ${n} has a different title "${pageTitle}" (expected "${title}")`);
    if (i && n !== pages[i - 1].n + 1) throw new Error(`${where}: page numbers are not consecutive after page ${pages[i - 1].n} (found ${n})`);
    const body = t.slice(m.index + m[0].length, i + 1 < heads.length ? heads[i + 1].index : t.length);
    assertKnownChars(body, `${where} page ${n}`);
    pages.push({ n, lines: body.split('\n').filter(l => !CHUNK_END.test(l)) });
  });
  assertKnownChars(title, `${where} title`);
  return { title, pages };
}

function pageParts(lines) {
  const body = [], notes = [];
  for (const l of lines) (/^\s*@/.test(l) ? notes.push(l.replace(/^\s*@ ?/, '')) : body.push(l));
  while (body.length && !body[body.length - 1].trim()) body.pop();
  return { body, notes };
}

module.exports = { repairLegacy, assertKnownChars, parseBook, pageParts };
