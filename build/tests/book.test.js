const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const P = require('../../pali.js');
const { Decon } = require('../../decon.js');
const BP = require('../bookparse.js');
const B = require('../../book.js');
const D = n => JSON.parse(fs.readFileSync(path.join(__dirname, '../../data', n), 'utf8'));
const dpd = new P.DPD(D('dpd-core.json'));
const decon = new Decon(dpd, D('dpd-decon.json'), D('dpd-freq.json'));
const fx = n => BP.parseBook(fs.readFileSync(path.join(__dirname, 'fixtures', n), 'utf8'), n);
const sp1 = fx('sp1.txt');
const body = (book, i) => BP.pageParts(book.pages[i].lines).body;

test('resolveJoins appends the first word of the next line and drops the * marker', () => {
  assert.deepEqual(B.resolveJoins(['  เอเกนูนปญฺจ-', '  *อรหนฺตสตานิ อุจฺจินีติ ฯ']), ['  เอเกนูนปญฺจอรหนฺตสตานิ', '  อุจฺจินีติ ฯ']);
  assert.deepEqual(B.resolveJoins(['ก-', '*ข-', '*ค ง']), ['กขค', 'ง']);
  assert.deepEqual(B.resolveJoins(['            --------', '   นโม']), ['            --------', '   นโม']);
});

test('toRoman leaves ฯเปฯ alone and lowercases', () => {
  assert.equal(B.toRoman('ธมฺโม'), 'dhammo');
  assert.equal(B.toRoman('ฯเปฯ'), 'ฯเปฯ');
});

test('forms lists the roman words of a page in order and ignores ฯเปฯ and empty text', () => {
  const f = B.forms(B.resolveJoins(body(sp1, 4)).join('\n'));
  assert.deepEqual(f.slice(0, 8), ['pañcasatikasaṅgītikkhandhake', 'vuttā', 'nidānakosallatthaṃ', 'pana', 'idhāpi', 'iminā', 'nayena', 'veditabbā']);
  assert.deepEqual(B.forms('ฯเปฯ'), []);
  assert.deepEqual(B.forms(''), []);
});

test('blocks builds paragraphs, verse lines and rules; faithful view keeps printed lines', () => {
  assert.ok(B.blocks(body(sp1, 0).join('\n'), false).some(b => b.k === 'rule'));
  const b5 = B.blocks(body(sp1, 4).join('\n'), false);
  assert.deepEqual(b5.slice(0, 3).map(b => b.k), ['p', 'v', 'p']);
  assert.equal(b5[1].t, 'พาหิรนิทานวณฺณนา');
  const f5 = B.blocks(body(sp1, 4).join('\n'), true);
  assert.ok(f5.length > b5.length && f5.every(b => b.k === 'line' && typeof b.ind === 'number'));
  assert.deepEqual(B.blocks('', false), []);
});

test('analyse and lemmaKeys: direct hit, split-only form, unknown form', () => {
  assert.deepEqual(B.lemmaKeys(dpd, B.analyse(dpd, decon, 'dhammo')), { direct: ['dhamma'], viaSplit: [] });
  const all = sp1.pages.flatMap((_, i) => B.forms(B.resolveJoins(body(sp1, i)).join('\n')));
  const splitOnly = all.map(f => B.analyse(dpd, decon, f)).find(i => !i.hits.length && i.split);
  assert.ok(splitOnly, 'fixture has a split-only form');
  const k = B.lemmaKeys(dpd, splitOnly);
  assert.deepEqual(k.direct, []);
  assert.ok(k.viaSplit.length >= 2);
  const none = B.analyse(dpd, decon, 'etka');
  assert.equal(none.hits.length, 0);
  assert.deepEqual(B.lemmaKeys(dpd, none), { direct: [], viaSplit: [] });
});

test('clampPage accepts Thai/Arabic digits, clamps, and returns null for junk', () => {
  const book = { pages: Array.from({ length: 630 }, (_, i) => ({ n: i + 1 })) };
  for (const bad of ['abc', '', '5.7', '-3']) assert.equal(B.clampPage(book, bad), null, bad);
  assert.equal(B.clampPage(book, '๑๒'), 12);
  assert.equal(B.clampPage(book, '0'), 1);
  assert.equal(B.clampPage(book, '99999'), 630);
  assert.equal(B.clampPage(book, ' 7 '), 7);
});

test('pageOf, firstPages, pagesFor on a small book and index', () => {
  const book = { lemmas: ['a', 'b'], pages: [{ n: 3, l: [0], s: [] }, { n: 4, l: [1], s: [0] }] };
  assert.equal(B.pageOf(book, 4).n, 4);
  assert.equal(B.pageOf(book, 5), null);
  assert.equal(B.pageOf(book, 3.5), null);
  assert.deepEqual([...B.firstPages(book)], [['a', 3], ['b', 4]]);
  const idx = { books: [{ id: 'x', short: 'X' }, { id: 'y', short: 'Y' }], lem: { a: { y: [2, 3, 4], x: [1, 9] } } };
  assert.deepEqual(B.pagesFor(idx, 'a'), [{ id: 'x', short: 'X', total: 1, pages: [9] }, { id: 'y', short: 'Y', total: 2, pages: [3, 4] }]);
  assert.deepEqual(B.pagesFor(idx, 'zzz'), []);
  assert.deepEqual(B.pagesFor(idx, 'constructor'), []);
  assert.deepEqual(B.pagesFor(idx, '__proto__'), []);
});

test('thaiNum writes Thai numerals', () => {
  assert.equal(B.thaiNum(630), '๖๓๐');
});

// ---- user and teacher splits win over the splitter ----
const stub = (form, parts, src = 'mine') => ({ get: f => (f === form ? { parts, src } : null) });

test('analyse uses a split from the store instead of the splitter', () => {
  const info = B.analyse(dpd, decon, 'asambudhaṃ', stub('asambudhaṃ', ['a', 'sambudhaṃ']));
  assert.deepEqual(info.split.parts, ['a', 'sambudhaṃ']);
  assert.equal(info.split.src, 'mine');
  assert.equal(info.hits.length, 0);
  assert.deepEqual(B.analyse(dpd, decon, 'asambudhaṃ').split.parts, ['asaṃ', 'budhaṃ']);   // without a store: unchanged
  assert.equal(B.analyse(dpd, decon, 'asambudhaṃ', stub('other', ['x', 'y'])).split.src, 'auto');
});

test('a store split also replaces DPD hits for a word the dictionary knows', () => {
  assert.ok(B.analyse(dpd, decon, 'dhammo').hits.length > 0);
  const info = B.analyse(dpd, decon, 'dhammo', stub('dhammo', ['dhamma', 'o'], 'teacher'));
  assert.equal(info.hits.length, 0);
  assert.equal(info.split.src, 'teacher');
});

test('lemmaKeys follows the stored split and skips parts that are not in DPD', () => {
  const info = B.analyse(dpd, decon, 'asambudhaṃ', stub('asambudhaṃ', ['xyzq', 'sambudhaṃ']));
  assert.deepEqual(B.lemmaKeys(dpd, info), { direct: [], viaSplit: ['sambudha'] });
  const none = B.analyse(dpd, decon, 'asambudhaṃ', stub('asambudhaṃ', ['xyzq', 'qqq']));
  assert.deepEqual(B.lemmaKeys(dpd, none), { direct: [], viaSplit: [] });
});

// ---- words split by a printed hyphen (1.5.1) ----
const BOOKS = ['sp1', 'sp2', 'vism1', 'vism2'].map(id => D(`book-${id}.json`));
const GAP = /[ก-๎]-\s{2,}[ก-๎]/;
const LINE_END = /[ก-๎]-\s*$/;

test('resolveJoins joins a hyphen and a gap inside a verse line', () => {
  assert.deepEqual(B.resolveJoins(['  ยตฺถ ปติฏฺฐิตญฺเจต-             เมตํ วตฺวา วิธินฺตโต']), ['  ยตฺถ ปติฏฺฐิตญฺเจตเมตํ วตฺวา วิธินฺตโต']);
  assert.deepEqual(B.resolveJoins(['ทฺวารํ วา ปน นิพฺพาน-   นครสฺส ปเวสเน ฯ']), ['ทฺวารํ วา ปน นิพฺพานนครสฺส ปเวสเน ฯ']);
});
test('resolveJoins leaves footnote marks, brackets, digits and rules alone', () => {
  for (const l of ['สีเลเสฺววสฺส ปริปูรีการีติ- ๒-', 'ปริปูรีการีติ-   ๒-', 'อกฺโกธโน [๑]- ตถา ยสฺส', 'ตสฺมึ วตฺถุสฺมินฺติ ๓-', '        --------   นโม', 'ก-   [๑] ข'])
    assert.deepEqual(B.resolveJoins([l]), [l], l);
});
test('on every real page no hyphen-and-gap is left, and the line-end joins are the same as before', () => {
  let ends = 0;
  for (const bk of BOOKS) for (const p of bk.pages) {
    const raw = p.t.split('\n'); ends += raw.filter(l => LINE_END.test(l)).length;
    for (const l of B.resolveJoins(raw)) assert.ok(!GAP.test(l), `${bk.id || ''} p${p.n}: ${l.trim().slice(0, 60)}`);
  }
  assert.equal(ends, 174);   // 179 before สมนฺต. ๒ lost the lines it repeated at page joins
});

test('faithful blocks keep the printed lines and the hyphen and tie the pieces of a split word', () => {
  const b = B.blocks('  เอเกนูนปญฺจ-\n  *อรหนฺตสตานิ อุจฺจินีติ ฯ', true), whole = 'เอเกนูนปญฺจอรหนฺตสตานิ';
  assert.deepEqual(b.map(x => x.t), ['เอเกนูนปญฺจ-', 'อรหนฺตสตานิ อุจฺจินีติ ฯ']);
  assert.deepEqual(b.map(x => x.lk), [[{ g: 0, pos: 'first', whole }], [{ g: 0, pos: 'last', whole }]]);
  const c = B.blocks('ก-\n*ข-\n*ค ง', true);
  assert.deepEqual(c.map(x => x.lk.map(o => o.pos)), [['first'], ['mid'], ['last']]);
  assert.ok(c.every(x => x.lk[0].g === 0 && x.lk[0].whole === 'กขค'));
  const two = B.blocks('ก-\n*ข\nม-\n*น', true);
  assert.deepEqual(two.map(x => x.lk[0].g), [0, 0, 1, 1]);
});
test('a continuation line that ends with a hyphen of its own is the end of one word and the start of the next', () => {
  const d = B.blocks('ก-\n*ข ค-\n*ง', true);
  assert.deepEqual(d.map(x => x.lk.map(o => `${o.g}:${o.pos}:${o.whole}`)), [['0:first:กข'], ['0:last:กข', '1:first:คง'], ['1:last:คง']]);
});
test('faithful blocks do not tie a hyphen that has nothing to continue with', () => {
  assert.equal(B.blocks('ปาสาณททฺทุ-', true)[0].lk, undefined);                 // last line of a page
  assert.equal(B.blocks('ปาสาณททฺทุ-\n            --------', true)[0].lk, undefined);   // a rule follows
  assert.equal(B.blocks('ปาสาณททฺทุ-\n\n*ข', true)[0].lk, undefined);                  // a blank line follows
  assert.equal(B.blocks('สีเลเสฺววสฺส ปริปูรีการีติ- ๒-', true)[0].lk, undefined);          // a footnote mark
  assert.deepEqual(B.resolveJoins(['ก-', '            --------']), ['ก-', '            --------']);
});
test('paragraph blocks are unchanged by the links', () => {
  const t = '  เอเกนูนปญฺจ-\n  *อรหนฺตสตานิ อุจฺจินีติ ฯ';
  assert.deepEqual(B.blocks(t, false), [{ k: 'p', t: 'เอเกนูนปญฺจอรหนฺตสตานิ อุจฺจินีติ ฯ' }]);
  assert.ok(B.blocks(t, false).every(x => x.lk === undefined));
});
test('on every real page the faithful pieces form complete groups, 174 of them tie a hyphen', () => {
  let tails = 0;
  for (const bk of BOOKS) for (const p of bk.pages) {
    let open = null;
    for (const b of B.blocks(p.t, true).filter(b => b.k === 'line')) {
      for (const o of b.lk || []) {
        if (o.pos === 'first') { assert.equal(open, null); open = o.g; tails++; }
        else if (o.pos === 'mid') { assert.equal(open, o.g); tails++; }
        else { assert.equal(open, o.g, `${bk.id || ''} p${p.n}`); open = null; }
        assert.ok(o.whole.length > 1 && !/[-*\s]/.test(o.whole), o.whole);
      }
      if (b.lk) assert.ok(!/^\s*\*/.test(b.t));
    }
    assert.equal(open, null, `${bk.id || ''} p${p.n}: a group was left open`);
  }
  assert.equal(tails, 174);
});

// ---- a run of compounds too long to read must not freeze the page ----
test('the splitter does not try a word longer than six pieces can be', () => {
  const real = decon.solve; let called = 0; decon.solve = function () { called++; return real.apply(this, arguments); };
  try {
    assert.deepEqual(decon.split('dhamma'.repeat(60)), []);          // 360 letters
    assert.equal(called, 0, 'solve() ran on a word that cannot be split');
    assert.ok(decon.split('dhammasaṅgaṇī').length > 0);              // an ordinary compound still splits
    assert.ok(called > 0);
    called = 0; assert.equal(B.analyse(dpd, decon, 'dhamma'.repeat(60)).split, null);
    assert.equal(called, 0);
  } finally { decon.solve = real; }
});
test('every word of the four books that is 240 letters or longer is one the splitter could not read anyway', () => {
  const forms = new Set();
  for (const bk of BOOKS) for (const p of bk.pages) for (const f of B.forms(B.resolveJoins(p.t.split('\n')).map(B.toRoman).join('\n'))) if (f.length > 240) forms.add(f);
  assert.ok(forms.size >= 2);
  for (const f of forms) assert.equal(B.analyse(dpd, decon, f).split, null, f.slice(0, 40));
});

// ---- printed-typo corrections (1.6.0) ----
const stubSp = (form, to, src = 'teacher') => ({ get: f => (f === form ? { to, src } : null) });
const mapSp = (map, src = 'teacher') => ({ get: f => (map[f] ? { to: map[f], src } : null) });
const lemmaOf = info => P.cleanLemma(dpd.get(info.hits[0].i, 'lemma_1'));

test('analyse follows a correction to the intended word', () => {
  const info = B.analyse(dpd, decon, 'mahākaruṇikassa', null, stubSp('mahākaruṇikassa', 'mahākāruṇikassa'));
  assert.equal(info.form, 'mahākaruṇikassa');
  assert.deepEqual(info.typo, { to: 'mahākāruṇikassa', src: 'teacher' });
  assert.equal(info.hits[0].how, 'inflect');
  assert.equal(lemmaOf(info), 'mahākāruṇika');
  assert.equal(info.split, null);
  const plain = B.analyse(dpd, decon, 'mahākaruṇikassa');   // without a store: the old result
  assert.equal(plain.typo, undefined);
  assert.equal(plain.split.parts.join('+'), 'mahākaruṇ+i+kassa');
});

test('a correction applies to a word the dictionary knows and comes before a stored split of it', () => {
  const info = B.analyse(dpd, decon, 'dhammo', null, stubSp('dhammo', 'kamma'));
  assert.equal(info.typo.to, 'kamma'); assert.equal(lemmaOf(info), 'kamma');
  const both = B.analyse(dpd, decon, 'dhammo', stub('dhammo', ['dhamma', 'o']), stubSp('dhammo', 'kamma'));
  assert.equal(both.typo.to, 'kamma'); assert.equal(both.split, null); assert.equal(lemmaOf(both), 'kamma');
});

test('corrections do not chain and a self-loop is ignored', () => {
  const chain = B.analyse(dpd, decon, 'dhammo', null, mapSp({ dhammo: 'kamma', kamma: 'citta' }));
  assert.equal(chain.typo.to, 'kamma'); assert.equal(lemmaOf(chain), 'kamma');
  const loop = B.analyse(dpd, decon, 'dhammo', null, mapSp({ dhammo: 'dhammo' }));
  assert.equal(loop.typo, undefined); assert.equal(lemmaOf(loop), 'dhamma');
});

test('a split of the intended word is honoured', () => {
  const info = B.analyse(dpd, decon, 'asambudham', stub('asambudhaṃ', ['a', 'sambudhaṃ'], 'teacher'), stubSp('asambudham', 'asambudhaṃ', 'mine'));
  assert.equal(info.form, 'asambudham');
  assert.deepEqual(info.typo, { to: 'asambudhaṃ', src: 'mine' });
  assert.deepEqual(info.split.parts, ['a', 'sambudhaṃ']); assert.equal(info.split.src, 'teacher');
});

test('lemmaKeys counts the intended word as a direct hit', () => {
  const info = B.analyse(dpd, decon, 'mahākaruṇikassa', null, stubSp('mahākaruṇikassa', 'mahākāruṇikassa'));
  assert.deepEqual(B.lemmaKeys(dpd, info), { direct: ['mahākāruṇika'], viaSplit: [] });
});

test('joinPasted joins Thai words in pasted text and leaves the rest alone', () => {
  for (const gap of ['      ', ' ', '\t', '\n', '\r\n']) assert.equal(B.joinPasted('ยตฺถปฺปติฏฺฐิตญฺเจต-' + gap + 'เมตํ'), 'ยตฺถปฺปติฏฺฐิตญฺเจตเมตํ', JSON.stringify(gap));
  for (const t of ['ปริปูรีการีติ- ๒-', 'ก-ข', 'sabba- dhammo\nkusalassa-\nupasampadā', 'ก-\n\nข', 'นโม\n\nนโม']) assert.equal(B.joinPasted(t), t);
});

test('verses printed with a small indent are shown as verse, prose is not', () => {
  const k = t => B.blocks(t, false).map(b => b.k);
  assert.deepEqual(k('          ยตฺถปฺปติฏฺฐิตญฺเจต-             เมตํ วตฺวา วิธินฺตโต'), ['v']);
  assert.deepEqual(k('      เทสนาสาสนกถา-        เภทนฺเตสุ ยถารหํ'), ['v']);
  assert.deepEqual(k('  ปุริมํ\n         อาจริยปรมฺปรโต นิทาน\n         ปรสมยวิวชฺชนโต สก\n  ปจฺฉิมํ'), ['p', 'v', 'v', 'p']);
  assert.deepEqual(k('      ตตฺถ ตํ วณฺณยิสฺสํ\n  ววฏฺฐเปตพฺโพ'), ['p']);
  assert.deepEqual(k('      อิทานิ ยนฺตํ  อญฺญํ วตฺถุ\n  อุปฺปนฺนํ'), ['p']);
  assert.deepEqual(k('  ปุริมํ\n          อิทานิ ยํ วุตฺตํ\n  ปจฺฉิมํ'), ['p', 'p']);
  assert.deepEqual(k('                    ทุติยกถา นิฏฺฐิตา\n          อิทานิ ยํ วุตฺตํ\n  ปจฺฉิมํ'), ['v', 'p']);
  const b = require('../../data/book-sp1.json').pages.find(p => p.n === 4);
  assert.ok(B.blocks(b.t, false).filter(x => x.k === 'v' && /วุตฺตํ เยน ยทา|ยตฺถปฺปติฏฺฐิตญฺเจตเมตํ|เตนาติอาทิปาฐสฺส|ทสฺสยนฺโต กริสฺสามิ/.test(x.t)).length === 4);
});
test('marking verses changes no word of any page', () => {
  for (const bk of BOOKS) for (const p of bk.pages) {
    const raw = p.t.split('\n');
    assert.deepEqual(B.forms(B.resolveJoins(B.markVerse(raw)).join('\n')), B.forms(B.resolveJoins(raw).join('\n')), `p${p.n}`);
  }
});

test('the lines that the indent gets wrong are set by hand', () => {
  const kind = (id, n, text) => (B.blocks(require(`../../data/book-${id}.json`).pages.find(p => p.n === n).t, false).find(b => b.t.includes(text)) || {}).k;
  assert.equal(kind('sp1', 109, 'สมเยนาติ เอตฺถ ปน สมยสทฺโท ตาว'), 'p');
  assert.equal(kind('sp1', 456, 'อิมสฺมึ ปน ปกิณฺณเก อิทํ'), 'p');
  assert.equal(kind('sp2', 480, 'ราชวคฺคสฺส ปฐมสิกฺขาปเท'), 'p');
  assert.equal(kind('sp2', 156, 'ตึส นิสฺสคฺคิยา ธมฺมา'), 'v');
  assert.equal(kind('vism1', 257, 'น รโห กโรติ ปาปานิ'), 'v');
  assert.equal(kind('sp2', 314, 'มุสาวาทวคฺโค ปฐโม'), 'v');
});

test('the new books: a paragraph that opens with a deep indent is prose, and a verse line is verse', () => {
  const kind = (id, n, text) => (B.blocks(require(`../../data/book-${id}.json`).pages.find(p => p.n === n).t, false).find(b => b.t.includes(text)) || {}).k;
  assert.equal(kind('dhp7', 45, 'ยตฺตเกน อุคฺคหณ ธารณ'), 'p');
  assert.equal(kind('mg1', 371, '[๔๑๕]'), 'p');
  assert.equal(kind('dhp1', 3, 'มโนปุพฺพงฺคมา ธมฺมา'), 'v');
  assert.equal(kind('mg1', 261, 'เอวํ มนุสฺสตฺตคตา สตฺตา'), 'v');
});

test('a word DPD has not got that starts with an upasagga, whose rest DPD has as a verb or its participle: cut there', () => {
  const r = B.analyse(dpd, decon, 'aticirāyante');
  assert.equal(r.hits.length, 0);
  assert.deepEqual(r.split.parts, ['ati', 'cirāyante']); assert.deepEqual(r.split.seps, ['+']); assert.equal(r.split.src, 'upa');
  assert.ok(r.split.whole.includes('aticirāyanta'), 'the full stem, for a Thai dictionary');
  assert.equal(B.upaSplit(dpd, 'panetā'), null, 'pana + etā, not pa + netā');
  assert.equal(B.upaSplit(dpd, 'dhammo'), null);
  const s = B.upaSplit(dpd, 'sañcarituṃ'); assert.ok(s && s.parts[0] === 'saṃ', 'sañ is saṃ');
});
