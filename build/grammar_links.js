// The suttas of Kaccāyana (มหากจฺจายนสทฺทาปาฐ in the books) that make each ending of an inflection table, written to
// data/grammar-links.json with each sutta's words and its number in ปทรูปสิทธิ, both read from the Kaccāyana book.
// Edit SUTTAS here, then: node build/grammar_links.js
// key: "<row of the DPD table> <sg|pl> <ending>", value: the suttas in the order the form is made: a number is a
// Kaccāyana sutta, "sdsm:1102" a sutta of another book (สัททนีติ สุตตมาลา) where Kaccāyana has none
const fs = require('fs'), path = require('path');
const SUTTAS = {
  'a masc': {
    'nom sg o': [284, 104, 83], 'nom pl ā': [284, 107, 83], 'nom pl āse': [284, 107, 83, 'sdsm:1102'],   // ā + the "se" added for euphony: คตาเส
    'acc sg aṃ': [297, 83], 'acc pl e': [297, 107, 83],
    'instr sg ena': [288, 103, 83], 'instr pl ehi': [288, 101], 'instr pl ebhi': [288, 99, 101],
    'dat sg assa': [293, 61], 'dat sg āya': [293, 109], 'dat pl ānaṃ': [293, 89],
    'gen pl āna': [301, 89, 39],   // not in the paradigm (the teacher): ānaṃ with its niggahīta dropped for the metre, as อริยสจฺจาน ทสฺสนํ
    'abl sg ato': [248, 247], 'abl sg amhā': [295, 99], 'abl sg asmā': [295], 'abl sg ā': [295, 108, 83],
    'abl pl ato': [248, 247], 'abl pl ehi': [295, 101], 'abl pl ebhi': [295, 99, 101],
    'gen sg assa': [301, 61], 'gen pl ānaṃ': [301, 89],
    'in comps sg a': [317, 318],   // the case ending dropped in a compound, the stem stays: ราชปุริโส
    'loc sg amhi': [302, 99], 'loc sg asmiṃ': [302], 'loc sg e': [302, 108, 83], 'loc pl esu': [302, 101],
    'voc sg a': [285, 57, 220], 'voc sg ā': [285, 57, 244, 220], 'voc pl ā': [285, 107, 83],
  },
};
// notes under a table: a cell with no sutta of its own, explained, with places in the CST books that show it.
// cell: a key as in SUTTAS; ex: [word as found, as the commentary explains it, Tipiṭaka book id, page, Roman word to mark]
const NOTES = {
  'a masc': [{
    cell: 'instr sg ā',
    title: 'รูป -อา ในช่องตติยา เอกวจนะ',
    text: 'รูป -อา ในช่องตติยา เป็นรูปปัญจมีที่ใช้ในอรรถตติยา ไม่มีสูตรทำรูปโดยตรง อรรถกถาและฎีกาเรียกว่า “กรณตฺเถ นิสฺสกฺกวจนํ” (นิสสักกวจนะ คือปัญจมีวิภัตติ ในอรรถกรณะ) แล้วแก้เป็นรูปตติยา เช่น',
    ex: [
      ['สหตฺถา', 'สหตฺเถน', 'tp-s0105t', 277, 'sahatthā'],
      ['ทสาหา', 'ทสาเหน', 'tp-vin01t2', 396, 'dasāhā'],
      ['อุทกุกฺเขปา', 'อุทกุกฺเขเปน', 'tp-vin09t', 145, 'udakukkhepā'],
      ['เวหาสา', 'เวหาเสน', 'tp-s0508a2', 195, 'vehāsā'],
      ['ตุจฺฉา', 'ตุจฺฉเกน', 'tp-s0201t', 492, 'tucchā'],
      ['วตฺถุชฺฌาจารา', 'วตฺถุชฺฌาจาเรน', 'tp-vin12t', 147, 'vatthujjhācārā'],
    ],
    more: 'ใช้ในอรรถเหตุก็มี ท่านเรียกว่า “เหตฺวตฺเถ นิสฺสกฺกวจนํ” ตรงกับสูตรกัจจายนะ',
    suttas: [296],
    ex2: [['ภูตา', '', 'tp-s0202a', 73, 'bhūtā']],
  }, {
    cell: 'in comps sg a',
    title: 'ช่อง “ในสมาส”',
    text: 'ช่อง “ในสมาส” คือรูปของศัพท์นี้เมื่อเข้าสมาสเป็นลุตตสมาส (ลบวิภัตติ) แล้วมีศัพท์อื่นต่อท้าย ศัพท์นี้คงรูปเดิม ไม่มีวิภัตติ ส่วนศัพท์ท้ายสุดแจกวิภัตติตามปกติ (ถ้าเป็นอลุตตสมาส วิภัตติของศัพท์หน้ายังคงอยู่) เช่น',
    ex: [
      ['ปุริสทมฺมสารถิ', 'ปุริส + ทมฺม + สารถิ', 'tp-vin01m', 1, 'purisadammasārathi'],
      ['ปุริสปุคฺคโล', 'ปุริส + ปุคฺคล', 'tp-vin02m1', 273, 'purisapuggal'],
    ],
    more: 'สูตรที่ลบวิภัตติ และให้ศัพท์คงรูปเดิม:',
    suttas: [317, 318],
  }],
};
const ref = x => typeof x === 'number' ? ['kacc', x] : [x.split(':')[0], +x.split(':')[1]];
module.exports = { SUTTAS, NOTES, ref };
if (require.main === module) {
  const root = path.join(__dirname, '..'), books = {};
  const used = [...new Set([...Object.values(SUTTAS).flatMap(t => Object.values(t).flat()), ...Object.values(NOTES).flat().flatMap(n => n.suttas || [])].map(String))];
  const head = {}, rupa = {};
  for (const u of used) {
    const [bk, n] = ref(/^\d+$/.test(u) ? +u : u), b = books[bk] || (books[bk] = require(path.join(root, `data/book-${bk}.json`)));
    const p = b.pages.find(p => p.n === n); if (!p) throw new Error(`no sutta ${bk} ${n}`);
    if (bk === 'kacc') { const m = p.t.match(new RegExp(`(?:^|\\s)${n},\\s*(\\d+)\\.\\s*([^\\n]+?\\.)`)); if (!m) throw new Error('no Kaccāyana sutta ' + n); rupa[n] = +m[1]; head[`${bk}:${n}`] = m[2]; }
    else head[`${bk}:${n}`] = (p.t.split('\n')[0].match(/^[๐-๙\d]+\.\s*(.+)$/) || [, ''])[1].trim();
  }
  const pat = {}; for (const [k, t] of Object.entries(SUTTAS)) { pat[k] = {}; for (const [e, l] of Object.entries(t)) pat[k][e] = l.map(x => ref(x).join(':')); }
  fs.writeFileSync(path.join(root, 'data/grammar-links.json'), JSON.stringify({ head, rupa, pat, notes: NOTES }) + '\n');
  console.log('suttas', used.length);
}
