// ศัพท์วิเคราะห์ (พระธรรมกิตติวงศ์): entries from build/sv_extract.py -> data/th-savi.json
//   node build/make_sv.js /tmp/sv.json
// A row is [keys, head, text]. The text: the meaning, then "ไวพจน์: …", then one line per วิเคราะห์:
// "• <Pali> — <Thai> (<note>)". index.html reads those lines back (svVigs) for the ศัพท์วิเคราะห์ page.
const path = require('path'), fs = require('fs');
const P = require(path.join(__dirname, '..', 'pali.js'));
const { pinthu } = require('./thai_fix.js');
const ents = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const rows = [];
for (const e of ents) {
  const parts = e.head.split(',').map(s => s.trim()).filter(Boolean);
  const keys = [...new Set(parts.map(x => P.thaiToRoman(x).toLowerCase()).filter(r => r && !/[฀-๿]/.test(r)))];
  if (!keys.length) continue;
  const lines = [e.mean];
  if (e.syn) lines.push('ไวพจน์: ' + e.syn);
  for (const [p, th, note] of e.vg) lines.push('• ' + p + (th ? ' — ' + th : '') + (note ? ` (${note})` : ''));
  for (const x of e.extra) lines.push(x);
  rows.push([keys.join('|'), parts.join(', ') + (e.n ? ' ' + e.n : ''), pinthu(lines.join('\n'))]);
}
const out = path.join(__dirname, '..', 'data', 'th-savi.json');
fs.writeFileSync(out, JSON.stringify(rows));
console.log(rows.length, 'rows,', (fs.statSync(out).size / 1e6).toFixed(2) + 'MB');
