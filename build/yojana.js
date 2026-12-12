/* สมนฺตปาสาทิกาย อตฺถโยชนา (learntripitaka.com, ประโยค ๗ ภาค ๑ = 07/03.zip, ประโยค ๖ ภาค ๒ = 06/02.zip).
   Each page of the yojanā ends with the pages of the aṭṭhakathā it explains: "[ส.๑๐๙...๑๑๑]" or "[ปา.๑ ฯ ส.๑๐๙...๑๑๑]"
   (ปา. the Vinaya Pāḷi page, ส. the page of สมนฺต.; ส. counts again from 1 at each volume of สมนฺต., the same pages as
   data/book-sp1..3.json). Volume 1 of the yojanā goes over สมนฺต. ๑ and the first part of ๒; volume 2 the rest of ๒ and ๓.
   The footers are typed by hand (".", "..", "..." between the numbers, a number lost or wrong, "๕๐๘๕๐๙" for two), so the
   numbers are straightened here: a page keeps its first number when it fits between the pages round it, else it takes
   the one that follows the page before.

   node build/yojana.js extract <dir of 07/03 unzipped> <dir of 06/02 unzipped>   -> build/pali-books/yoj1.txt, yoj2.txt, build/yojana-books/footers.json
   node build/yojana.js                                                          -> data/yoj-map.json
     { "sp1": { "<page>": [[1, yojPage], …] }, … }   (the yojanā volume and its page that explain that สมนฺต. page)
   (then node build/tika_map.js adds abhi, vism1, vism2 to the same file.)
   The txt files are built into data/book-yoj1.json, yoj2.json by build/build_books.js like the other volumes. */
const fs = require('fs'), path = require('path');
const BOOKS = path.join(__dirname, 'yojana-books'), DATA = path.join(__dirname, '..', 'data');
// the font of the files: 0x80 is ฐ and 0x90 is ญ, the rest TIS-620
const TIS = (() => { const t = []; for (let i = 0; i < 256; i++) t[i] = i < 128 ? String.fromCharCode(i) : (i >= 0xA1 && i <= 0xFB ? String.fromCharCode(0x0E01 + i - 0xA1) : '�'); t[0x80] = 'ฐ'; t[0x90] = 'ญ'; return t; })();
const decode = b => { let s = ''; for (const c of b) s += TIS[c]; return s; };
const TH = '๐๑๒๓๔๕๖๗๘๙';
const num = s => +s.replace(/[๐-๙]/g, c => TH.indexOf(c));
// the volume of สมนฺต. a page of the yojanā is in: [first yojanā page, book], found by the footer counting from 1 again
const VOLS = { 1: [[1, 'sp1'], [430, 'sp2']], 2: [[1, 'sp2'], [174, 'sp3']] };

// the title of each volume as in books.config.json ("match"), the first line of a page header of the txt
const TITLES = { 1: 'สมนฺตปาสาทิกา อตฺถโยชนา ภาค ๑', 2: 'สมนฺตปาสาทิกา อตฺถโยชนา ภาค ๒' };
const PALI = path.join(__dirname, 'pali-books'), FOOT = path.join(BOOKS, 'footers.json');
const FOOTER_END = /\n*\[[^\[\]\n]*\]\s*$/;

/* The txt of a volume for build/build_books.js (build/pali-books/yoj1.txt, yoj2.txt, a header for each page like the
   other volumes) and the footers of its pages, kept apart (build/yojana-books/footers.json): the pages of สมนฺต. are shown
   from data/yoj-map.json. A footnote mark <SUP>๑</SUP> becomes "๑-" as in the other volumes, a footnote a line "@ ๑. …". */
function extract(dirs) {
  fs.mkdirSync(BOOKS, { recursive: true });
  const foot = {};
  dirs.forEach((dir, i) => {
    const files = fs.readdirSync(dir).filter(f => /^\d+\.txt$/.test(f)).sort(), vol = i + 1;
    foot[vol] = [];
    const out = files.map((f, n) => {
      let t = decode(fs.readFileSync(path.join(dir, f))).replace(/\r/g, '').replace(/<span class="LineNumber">.*?<\/span>/g, '');
      const notes = []; t = t.replace(/<span class='footnote'>(.*?)<\/span>/g, (m, x) => { notes.push('@ ' + x.trim()); return ''; });
      t = t.replace(/<SUP>([๐-๙]+)<\/SUP>/g, ' $1- ').replace(/<\/?B>/g, '').replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '');
      const m = t.match(FOOTER_END); foot[vol][n + 1] = m ? m[0].trim() : '';
      if (m) t = t.slice(0, m.index);
      t = t.replace(/ณ์ณ/g, 'ณฺณ').replace(/ต์ต/g, 'ตฺต');   // a typo of the file: the printed mark of a doubled letter
      return `========================================\n อรรถกถาบาลี เล่มที่ ${vol}\n${TITLES[vol]} หน้า ${n + 1}\n========================================\n${t.replace(/\s+$/, '')}\n${notes.join('\n')}${notes.length ? '\n' : ''}`;
    });
    fs.writeFileSync(path.join(PALI, `yoj${vol}.txt`), out.join(''));
    console.log(`yoj${vol}.txt`, files.length, 'pages');
  });
  fs.writeFileSync(FOOT, JSON.stringify(foot));
}

// the text of the pages of a txt of build/pali-books (yoj1 ... ), by page number
function pagesOfTxt(id) {
  const s = fs.readFileSync(path.join(PALI, `${id}.txt`), 'utf8').split(/^={10,}\n[^\n]*\n[^\n]*หน้า (\d+) *\n={10,}\n/m), r = [];
  for (let i = 1; i < s.length; i += 2) r[+s[i]] = s[i + 1];
  return r;
}
const pages = vol => pagesOfTxt(`yoj${vol}`);

// the numbers after "ส." in the last bracket of a page: [from, to] or null
function footer(t) {
  const m = t.trim().match(/\[([^\[\]]*ส\.[^\[\]]*)\]\s*$/);
  if (!m) return null;
  let g = m[1].slice(m[1].lastIndexOf('ส.') + 2).match(/[๐-๙]+/g);
  if (!g) return null;
  g = g.map(num);
  if (g.length === 1 && String(g[0]).length === 6) g = [Math.floor(g[0] / 1000), g[0] % 1000];   // "๕๐๘๕๐๙"
  return [g[0], g[g.length - 1]];
}

// one volume: [{ page, book, lo, hi, fixed }]
function straighten(vol) {
  const ft = JSON.parse(fs.readFileSync(FOOT, 'utf8'))[vol], cuts = VOLS[vol], rows = [];
  for (let p = 1; p < ft.length; p++) {
    let book = cuts[0][1]; for (const [from, b] of cuts) if (p >= from) book = b;
    const f = footer(ft[p]);
    rows.push({ page: p, book, lo: f ? f[0] : null, hi: f ? f[1] : null, fixed: !f });
  }
  // the first numbers kept are the longest run that never goes down inside a book (a page may say the same as the one before)
  for (const book of ['sp1', 'sp2', 'sp3']) {
    const rs = rows.filter(r => r.book === book && r.lo != null);
    const best = [], prev = [];
    rs.forEach((r, i) => {
      best[i] = 1; prev[i] = -1;
      for (let j = 0; j < i; j++) if (rs[j].lo <= r.lo && r.lo - rs[j].lo <= 12 * (i - j) && best[j] + 1 > best[i]) { best[i] = best[j] + 1; prev[i] = j; }
    });
    let k = best.indexOf(Math.max(...best, 0));
    const keep = new Set(); for (; k >= 0; k = prev[k]) keep.add(rs[k]);
    rs.forEach(r => { if (!keep.has(r)) { r.lo = null; r.fixed = true; } });
  }
  // a page without a number takes the one the page before ended on; a "to" that is too far from the "from" is the next page's "from"
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i], before = rows[i - 1], after = rows.slice(i + 1).find(x => x.book === r.book && x.lo != null);
    if (r.lo == null) {
      const b = before && before.book === r.book ? before.hi : null;
      r.lo = b != null ? b : (after ? after.lo : 1);
      r.hi = r.lo;
    }
    const nextLo = after ? after.lo : r.lo;
    if (r.hi == null || r.hi < r.lo || r.hi > r.lo + 12 || r.hi > nextLo + 1) { r.hi = Math.max(r.lo, Math.min(nextLo, r.lo + 12)); r.fixedHi = true; }
  }
  return rows;
}

// words of five letters or more, as a set (a page of the yojanā quotes the words of the pages it explains)
const toks = s => new Set((s.replace(/<[^>]*>/g, '').replace(/ฯ/g, ' ').match(/[\u0e00-\u0e7f]+/g) || []).filter(w => w.length >= 5));
const median = a => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };

/* The pages of สมนฺต. of the yojanā are not always those of data/book-sp*.json (in สมนฺต. ๑ the numbers slip by up to 12
   pages towards the end, the edition of the yojanā being paged differently). Where a page quotes enough, the page of
   สมนฺต. that has most of its words, within 15 pages of the footer, shows how far it slips there; a page takes the median of
   those of the 15 yojanā pages on either side. */
function shift(rows, vol, sp) {
  const pg = pages(vol), found = rows.map(r => {
    const t = toks(pg[r.page]); if (t.size < 25) return null;
    let best = 0, bp = null;
    for (let n = Math.max(1, r.lo - 15); n <= r.hi + 15; n++) {
      const v = sp[r.book][n]; if (!v) continue;
      let c = 0; for (const w of t) if (v.has(w)) c++;
      if (c > best) { best = c; bp = n; }
    }
    return bp == null || best < 8 ? null : bp - Math.round((r.lo + r.hi) / 2);
  });
  rows.forEach((r, i) => {
    const near = []; for (let j = Math.max(0, i - 15); j <= Math.min(rows.length - 1, i + 15); j++) if (found[j] != null && rows[j].book === r.book) near.push(found[j]);
    r.d = near.length >= 5 ? median(near) : 0;
  });
}

function build() {
  const sp = {}; ['sp1', 'sp2', 'sp3'].forEach(b => { sp[b] = {}; JSON.parse(fs.readFileSync(path.join(DATA, `book-${b}.json`), 'utf8')).pages.forEach(p => { sp[b][p.n] = toks(p.t); }); });
  const last = {}; Object.keys(sp).forEach(b => { last[b] = Math.max.apply(null, Object.keys(sp[b]).map(Number)); });
  const out = { sp1: {}, sp2: {}, sp3: {} }, stat = { pages: 0, fixed: 0, shifted: 0 };
  [1, 2].forEach(vol => {
    const rows = straighten(vol); shift(rows, vol, sp);
    rows.forEach(r => {
      stat.pages++; if (r.fixed || r.fixedHi) stat.fixed++; if (r.d) stat.shifted++;
      for (let n = r.lo; n <= r.hi; n++) {
        const m = Math.min(last[r.book], Math.max(1, n + r.d)), a = out[r.book][m] || (out[r.book][m] = []);
        if (!a.some(x => x[0] === vol && x[1] === r.page)) a.push([vol, r.page]);
      }
    });
  });
  fs.writeFileSync(path.join(DATA, 'yoj-map.json'), JSON.stringify(out));
  const cover = b => Object.keys(out[b]).length;
  console.log('yoj-map.json:', stat.pages, 'yojanā pages,', stat.fixed, 'with a footer straightened,', stat.shifted, 'moved by the words; สมนฺต. pages covered: sp1', cover('sp1') + '/' + last.sp1, 'sp2', cover('sp2') + '/' + last.sp2, 'sp3', cover('sp3') + '/' + last.sp3);
  return out;
}

if (require.main === module) {
  if (process.argv[2] === 'extract') extract(process.argv.slice(3, 5)); else build();
}
module.exports = { footer, straighten, decode, build, pagesOfTxt };
