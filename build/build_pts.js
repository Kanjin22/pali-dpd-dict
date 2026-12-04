// Build data/pts.json from the PTS Pali-English Dictionary tab file (proofread 2021 by Buddhadust).
// Get the file: https://vpnry.github.io/ptsped/tabfiles/Tabfile_PTSPED-2021.zip (github.com/vpnry/ptsped)
// Run: node build/build_pts.js <path to PTSPED-2021>
// Each line of the tab file is "headword<TAB>html". Only bold, italic, small numbers, line breaks,
// paragraphs and rules are kept; links, pictures and page numbers are removed.
const fs = require('fs'), path = require('path');

const KEEP = new Set(['b', 'i', 'br', 'p', 'sup', 'sub', 'hr']);
const clean = html => html
  .replace(/<a\s[^>]*id="p[gr]e?[a-z0-9]*"[^>]*>[\s\S]*?<\/a>/gi, '')   // page numbers such as {224}
  .replace(/<span class="f2[^"]*"><b>\{[^}]*\}<\/b><\/span>/g, '')
  .replace(/<(\/?)([a-z0-9]+)\b[^>]*>/gi, (m, end, tag) => {
    tag = tag.toLowerCase();
    if (!KEEP.has(tag)) return '';
    if (tag === 'br' || tag === 'hr') return end ? '' : `<${tag}>`;
    return `<${end}${tag}>`;
  })
  .replace(/<p>\s*(&nbsp;)?\s*<\/p>/g, '')
  .replace(/(<br>\s*){2,}/g, '<br>')
  .replace(/\s+/g, ' ')
  .trim();

function build(file) {
  const e = {};
  let n = 0;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const tab = line.indexOf('\t');
    if (tab < 1) continue;
    const head = line.slice(0, tab).trim().toLowerCase();
    if (/^[0-9]/.test(head)) continue;        // front matter: licence, foreword
    const html = clean(line.slice(tab + 1));
    if (!html) continue;
    e[head] = Object.prototype.hasOwnProperty.call(e, head) ? e[head] + '<hr>' + html : html;
    n++;
  }
  return {
    license: 'Corrected reprint © The Pali Text Society. Commercial Rights Reserved. Creative Commons Licence by-nc/3.0/',
    credit: "The Pali Text Society's Pāli-English Dictionary, ed. T.W. Rhys Davids and William Stede; digital version proofread 2021 by Buddhadust.net; tab file from github.com/vpnry/ptsped",
    count: n,
    e,
  };
}

if (require.main === module) {
  const src = process.argv[2];
  if (!src) { console.error('usage: node build/build_pts.js <PTSPED-2021 tab file>'); process.exit(1); }
  const out = build(src);
  const dest = path.join(__dirname, '..', 'data', 'pts.json');
  fs.writeFileSync(dest, JSON.stringify(out));
  console.log(`${Object.keys(out.e).length} headwords, ${(fs.statSync(dest).size / 1e6).toFixed(1)} MB -> data/pts.json`);
}
module.exports = { clean, build };
