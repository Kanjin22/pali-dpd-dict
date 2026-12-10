// The suttas of Kaccāyana (มหากจฺจายนสทฺทาปาฐ in the books) that make each ending of an inflection table, written to
// data/grammar-links.json with each sutta's words and its number in ปทรูปสิทธิ, both read from the Kaccāyana book.
// Edit RULES and PATTERNS here, then: node build/grammar_links.js
// RULES: for each gender of a stem class, "<row of the DPD table> <sg|pl> <ending>" -> the suttas in the order the
// form is made: a number is a Kaccāyana sutta, "sdsm:1102" a sutta of another book (สัททนีติ สุตตมาลา) where Kaccāyana has none.
// PATTERNS: which rules each DPD table takes, by the gender of its columns ("masc sg" -> masc). The written key of a
// cell is "<row> <column> <ending>", as "nom masc sg o"; a cell of the table no rule names gets no link
const fs = require('fs'), path = require('path');
const A_MASC = {   // ปุริส
  'nom sg o': [284, 104, 83], 'nom pl ā': [284, 107, 83], 'nom pl āse': [284, 107, 83, 'sdsm:1102'],   // ā + the "se" added for euphony: คตาเส
  'acc sg aṃ': [297, 83], 'acc pl e': [297, 107, 83],
  'instr sg ena': [288, 103, 83], 'instr pl ehi': [288, 101], 'instr pl ebhi': [288, 99, 101],
  'dat sg assa': [293, 61], 'dat sg āya': [293, 109], 'dat pl ānaṃ': [293, 89],
  'dat pl āna': [293, 89, 39], 'gen pl āna': [301, 89, 39],   // not in the paradigm (the teacher): ānaṃ with its niggahīta dropped for the metre, as อริยสจฺจาน ทสฺสนํ
  'abl sg ato': [248, 247], 'abl sg amhā': [295, 99], 'abl sg asmā': [295], 'abl sg ā': [295, 108, 83],
  'abl pl ato': [248, 247], 'abl pl ehi': [295, 101], 'abl pl ebhi': [295, 99, 101],
  'gen sg assa': [301, 61], 'gen pl ānaṃ': [301, 89],
  'in comps sg a': [317, 318], 'in comps pl a': [317, 318],   // the case ending dropped in a compound, the stem stays: ราชปุริโส
  'loc sg amhi': [302, 99], 'loc sg asmiṃ': [302], 'loc sg e': [302, 108, 83], 'loc pl esu': [302, 101],
  'voc sg a': [285, 57, 220], 'voc sg ā': [285, 57, 244, 220], 'voc pl ā': [285, 107, 83],
};
const A_NT = {   // จิตฺต: รู. ๑๙๕-๑๙๖, the rest as ปุริส
  ...A_MASC,
  'nom sg aṃ': [284, 219, 83], 'nom pl āni': [284, 218, 88], 'nom pl ā': [284, 218, 107, 83],
  'acc sg aṃ': [297, 83], 'acc pl āni': [297, 218, 88], 'acc pl e': [297, 218, 107, 83],
  'voc pl ā': [285, 218, 107, 83], 'voc pl āni': [285, 218, 88],
};
for (const k of ['nom sg o', 'nom pl āse']) delete A_NT[k];
const A_FEM = {   // กญฺญา: รู. ๑๗๖-๑๘๐
  'nom sg ā': [237, 284, 220], 'nom pl ā': [284, 60, 118], 'nom pl āyo': [284, 60, 118],
  'acc sg aṃ': [297, 83], 'acc pl ā': [297, 60, 118], 'acc pl āyo': [297, 60, 118],
  'instr sg āya': [288, 60, 111], 'instr pl āhi': [288], 'instr pl ābhi': [288, 99],
  'dat sg āya': [293, 60, 111], 'dat pl ānaṃ': [293],
  'abl sg āya': [295, 60, 111], 'abl sg ato': [248, 247], 'abl sg āto': [248, 247], 'abl pl āhi': [295], 'abl pl ābhi': [295, 99],
  'gen sg āya': [301, 60, 111], 'gen pl ānaṃ': [301],
  'loc sg āya': [302, 60, 216, 111], 'loc sg āyaṃ': [302, 60, 216], 'loc pl āsu': [302],
  'voc sg e': [285, 57, 60, 114], 'voc sg a': [285, 57, 246], 'voc pl ā': [285, 60, 118], 'voc pl āyo': [285, 60, 118],
  'in comps sg ā': [317, 318], 'in comps sg a': [317, 318],
};
// the i/u stems (รู. ๑๔๕-๑๙๙): 58 ฌ ล (masc, nt), 59 ป (fem), 84 shortens ī ū before the singular and yo, 85 not before si
const I_MASC = {   // มุนิ อคฺคิ
  'nom sg i': [284, 220], 'nom pl ayo': [284, 58, 96], 'nom pl ī': [284, 58, 118, 88],
  'acc sg iṃ': [297, 82], 'acc pl ayo': [297, 58, 96], 'acc pl ī': [297, 58, 118, 88],
  'instr sg inā': [288], 'instr pl ibhi': [288, 99], 'instr pl ībhi': [288, 99, 89], 'instr pl īhi': [288, 89],
  'dat sg ino': [293, 58, 117], 'dat sg issa': [293, 61], 'dat pl inaṃ': [293], 'dat pl īnaṃ': [293, 89],
  'abl sg ito': [248, 247], 'abl sg inā': [295, 58, 215], 'abl sg imhā': [295, 99], 'abl sg ismā': [295],
  'abl pl ibhi': [295, 99], 'abl pl ībhi': [295, 99, 89], 'abl pl īhi': [295, 89],
  'gen sg ino': [301, 58, 117], 'gen sg issa': [301, 61], 'gen pl inaṃ': [301], 'gen pl īnaṃ': [301, 89],
  'loc sg imhi': [302, 99], 'loc sg ismiṃ': [302], 'loc pl isu': [302], 'loc pl īsu': [302, 89],
  'voc sg i': [285, 57, 220], 'voc sg e': [285, 57, 113], 'voc pl ayo': [285, 58, 96], 'voc pl ī': [285, 58, 118, 88],
  'in comps sg i': [317, 318],
};
const II_MASC = {   // เสฏฺฐี ทณฺฑี
  'nom sg ī': [284, 85, 220], 'nom pl ino': [284, 58, 84, 225], 'nom pl ī': [284, 58, 118],
  'acc sg inaṃ': [297, 84, 224], 'acc sg iṃ': [297, 84, 82], 'acc pl ino': [297, 58, 84, 225], 'acc pl ī': [297, 58, 118],
  'instr sg inā': [288, 84], 'instr pl ibhi': [288, 99], 'instr pl īhi': [288],
  'dat sg ino': [293, 58, 84, 117], 'dat sg issa': [293, 84, 61], 'dat pl īnaṃ': [293],
  'abl sg inā': [295, 58, 84, 215], 'abl sg imhā': [295, 84, 99], 'abl pl ibhi': [295, 99], 'abl pl īhi': [295],
  'gen sg ino': [301, 58, 84, 117], 'gen sg issa': [301, 84, 61], 'gen pl īnaṃ': [301],
  'loc sg ini': [302, 58, 84, 226], 'loc sg imhi': [302, 84, 99], 'loc sg ismiṃ': [302, 84], 'loc pl īsu': [302],
  'voc sg i': [285, 57, 245], 'voc pl ino': [285, 58, 84, 225], 'voc pl ī': [285, 58, 118],
  'in comps sg ī': [317, 318],
};
const U_MASC = {   // ครุ ภิกฺขุ
  'nom sg u': [284, 220], 'nom pl avo': [284, 58, 119, 97], 'nom pl ū': [284, 58, 118, 88],
  'acc sg uṃ': [297, 82], 'acc pl avo': [297, 58, 119, 97], 'acc pl ū': [297, 58, 118, 88],
  'instr sg unā': [288], 'instr pl ubhi': [288, 99], 'instr pl ūhi': [288, 89],
  'dat sg uno': [293, 58, 117], 'dat sg ussa': [293, 61], 'dat pl unaṃ': [293], 'dat pl ūnaṃ': [293, 89],
  'abl sg uto': [248, 247], 'abl sg unā': [295, 58, 215], 'abl sg umhā': [295, 99], 'abl sg usmā': [295],
  'abl pl ubhi': [295, 99], 'abl pl ūhi': [295, 89],
  'gen sg uno': [301, 58, 117], 'gen sg ussa': [301, 61], 'gen pl unaṃ': [301], 'gen pl ūnaṃ': [301, 89],
  'loc sg umhi': [302, 99], 'loc sg usmiṃ': [302], 'loc pl usu': [302], 'loc pl ūsu': [302, 89],
  'voc sg u': [285, 57, 220], 'voc pl ave': [285, 58, 116, 97], 'voc pl avo': [285, 58, 116, 97], 'voc pl ū': [285, 58, 118, 88],
  'in comps sg u': [317, 318],
};
const UU_MASC = {   // วิญฺญู สพฺพญฺญู
  'nom sg ū': [284, 85, 220], 'nom pl uno': [284, 58, 84, 119], 'nom pl ūno': [284, 58, 119], 'nom pl ū': [284, 58, 118],
  'acc sg uṃ': [297, 84, 82], 'acc pl uno': [297, 58, 84, 119], 'acc pl ūno': [297, 58, 119], 'acc pl ū': [297, 58, 118],
  'instr sg unā': [288, 84], 'instr pl ūhi': [288],
  'dat sg uno': [293, 58, 84, 117], 'dat pl ūnaṃ': [293], 'dat pl ūna': [293, 39],
  'abl sg uto': [248, 247], 'abl sg ūto': [248, 247], 'abl sg unā': [295, 58, 84, 215], 'abl pl ūhi': [295],
  'gen sg uno': [301, 58, 84, 117], 'gen sg ussa': [301, 84, 61], 'gen pl ūnaṃ': [301], 'gen pl ūna': [301, 39],
  'loc sg umhi': [302, 84, 99], 'loc sg usmiṃ': [302, 84], 'loc pl ūsu': [302],
  'voc pl uno': [285, 58, 84, 119], 'voc pl ū': [285, 58, 118],
  'in comps sg ū': [317, 318],
};
const I_FEM = {   // รตฺติ
  'nom sg i': [284, 220], 'nom pl iyo': [284, 59], 'nom pl ī': [284, 59, 118, 88],
  'acc sg iṃ': [297, 82], 'acc pl iyo': [297, 59], 'acc pl ī': [297, 59, 118, 88],
  'instr sg iyā': [288, 59, 112], 'instr pl ibhi': [288, 99], 'instr pl ībhi': [288, 99, 89], 'instr pl īhi': [288, 89],
  'dat sg iyā': [293, 59, 112], 'dat pl īnaṃ': [293, 89],
  'abl sg iyā': [295, 59, 112], 'abl sg ito': [248, 247], 'abl pl ibhi': [295, 99], 'abl pl ībhi': [295, 99, 89], 'abl pl īhi': [295, 89],
  'gen sg iyā': [301, 59, 112], 'gen pl īnaṃ': [301, 89],
  'loc sg iyaṃ': [302, 59, 216], 'loc sg iyā': [302, 59, 112], 'loc pl isu': [302], 'loc pl īsu': [302, 89],
  'voc sg i': [285, 57, 220], 'voc pl iyo': [285, 59], 'voc pl ī': [285, 59, 118, 88],
  'in comps sg i': [317, 318],
};
const II_FEM = {   // นารี อิตฺถี
  'nom sg ī': [238, 284, 85, 220], 'nom pl iyo': [284, 59, 84], 'nom pl ī': [284, 59, 118],
  'acc sg iṃ': [297, 84, 82], 'acc pl iyo': [297, 59, 84], 'acc pl ī': [297, 59, 118],
  'instr sg iyā': [288, 59, 84, 112], 'instr pl ibhi': [288, 99], 'instr pl ībhi': [288, 99], 'instr pl īhi': [288],
  'dat sg iyā': [293, 59, 84, 112], 'dat pl īnaṃ': [293],
  'abl sg iyā': [295, 59, 84, 112], 'abl sg ito': [248, 247], 'abl sg īto': [248, 247],
  'abl pl ibhi': [295, 99], 'abl pl ībhi': [295, 99], 'abl pl īhi': [295],
  'gen sg iyā': [301, 59, 84, 112], 'gen pl īnaṃ': [301],
  'loc sg iyaṃ': [302, 59, 84, 216], 'loc sg iyā': [302, 59, 84, 112], 'loc pl īsu': [302],
  'voc sg i': [285, 57, 245], 'voc pl iyo': [285, 59, 84], 'voc pl ī': [285, 59, 118],
  'in comps sg ī': [317, 318],
};
const U_FEM = {   // รชฺชุ ยาคุ
  'nom sg u': [284, 220], 'nom pl uyo': [284, 59], 'nom pl ū': [284, 59, 118, 88],
  'acc sg uṃ': [297, 82], 'acc pl uyo': [297, 59], 'acc pl ū': [297, 59, 118, 88],
  'instr sg uyā': [288, 59, 112], 'instr pl ūhi': [288, 89],
  'dat sg uyā': [293, 59, 112], 'dat pl ūnaṃ': [293, 89],
  'abl sg uyā': [295, 59, 112], 'abl sg uto': [248, 247], 'abl pl ūhi': [295, 89],
  'gen sg uyā': [301, 59, 112], 'gen pl ūnaṃ': [301, 89],
  'loc sg uyaṃ': [302, 59, 216], 'loc sg uyā': [302, 59, 112], 'loc pl usu': [302], 'loc pl ūsu': [302, 89],
  'voc sg u': [285, 57, 220], 'voc pl uyo': [285, 59], 'voc pl ū': [285, 59, 118, 88],
  'in comps sg u': [317, 318],
};
const UU_FEM = {   // วธู
  'nom sg ū': [284, 85, 220], 'nom pl uyo': [284, 59, 84], 'nom pl ū': [284, 59, 118],
  'acc sg uṃ': [297, 84, 82], 'acc pl uyo': [297, 59, 84], 'acc pl ū': [297, 59, 118],
  'instr sg uyā': [288, 59, 84, 112], 'instr pl ūhi': [288],
  'dat sg uyā': [293, 59, 84, 112], 'dat pl ūnaṃ': [293],
  'abl sg uyā': [295, 59, 84, 112], 'abl pl ūhi': [295],
  'gen sg uyā': [301, 59, 84, 112], 'gen pl ūnaṃ': [301],
  'loc sg uyaṃ': [302, 59, 84, 216], 'loc sg uyā': [302, 59, 84, 112], 'loc pl ūsu': [302],
  'voc sg u': [285, 57, 245], 'voc pl uyo': [285, 59, 84], 'voc pl ū': [285, 59, 118],
  'in comps sg u': [317, 318],
};
const RATTI = {   // รตฺติ: DPD writes the whole words; อมา ปโต (68), ปสญฺญสฺส จ (72), อาทิโต โอ จ (69)
  'nom sg ratti': [284, 220], 'nom pl rattiyo': [284, 59], 'nom pl rattī': [284, 59, 118, 88], 'nom pl ratyo': [284, 59, 72],
  'acc sg rattiṃ': [297, 82], 'acc pl rattiyo': [297, 59], 'acc pl rattī': [297, 59, 118, 88], 'acc pl ratyo': [297, 59, 72],
  'instr sg rattiyā': [288, 59, 112], 'instr sg ratyā': [288, 59, 112, 72], 'instr pl rattīhi': [288, 89],
  'dat sg rattiyā': [293, 59, 112], 'dat sg ratyā': [293, 59, 112, 72], 'dat pl rattīnaṃ': [293, 89],
  'abl sg rattiyā': [295, 59, 112], 'abl sg ratyā': [295, 59, 68, 72], 'abl pl rattīhi': [295, 89],
  'gen sg rattiyā': [301, 59, 112], 'gen sg ratyā': [301, 59, 112, 72], 'gen pl rattīnaṃ': [301, 89],
  'loc sg rattaṃ': [302, 59, 69], 'loc sg rattiyaṃ': [302, 59, 216], 'loc sg rattiyā': [302, 59, 112],
  'loc sg ratto': [302, 59, 69], 'loc sg ratyaṃ': [302, 59, 68, 72], 'loc sg ratyā': [302, 59, 112, 72],
  'loc pl rattisu': [302], 'loc pl rattīsu': [302, 89],
  'voc sg ratti': [285, 57, 220], 'voc pl rattiyo': [285, 59], 'voc pl rattī': [285, 59, 118, 88],
  'in comps sg ratti': [317, 318],
};
const I_NT = {   // อกฺขิ อฏฺฐิ: "อคฺคิสทฺทสมํ" but yo -> ni (217) or dropped
  ...I_MASC,
  'nom pl īni': [284, 217, 88], 'nom pl ī': [284, 217, 118, 88],
  'acc pl īni': [297, 217, 88], 'acc pl ī': [297, 217, 118, 88],
  'loc sg ini': [302, 197],
  'voc pl īni': [285, 217, 88], 'voc pl ī': [285, 217, 118, 88],
};
const U_NT = {   // วตฺถุ อายุ
  ...U_MASC,
  'nom pl ūni': [284, 217, 88], 'nom pl ū': [284, 217, 118, 88],
  'acc pl ūni': [297, 217, 88], 'acc pl ū': [297, 217, 118, 88],
  'voc pl ūni': [285, 217, 88], 'voc pl ū': [285, 217, 118, 88],
};
// the tables of DPD and the rules of each gender in them: the 13 nouns of the Thai grammar (ปุริส มุนิ เสฏฺฐี ครุ วิญฺญู
// กญฺญา รตฺติ นารี รชฺชุ วธู กุล อกฺขิ วตฺถุ) and the adjectives and participles declined as they are
const PATTERNS = {
  'a masc': { masc: A_MASC }, 'a masc pl': { masc: A_MASC }, 'a nt': { nt: A_NT }, 'ā fem': { fem: A_FEM },
  'a adj': { masc: A_MASC, fem: A_FEM, nt: A_NT }, 'a pp': { masc: A_MASC, fem: A_FEM, nt: A_NT }, 'a ptp': { masc: A_MASC, fem: A_FEM, nt: A_NT },
  'i masc': { masc: I_MASC }, 'ī masc': { masc: II_MASC }, 'u masc': { masc: U_MASC }, 'ū masc': { masc: UU_MASC },
  'i fem': { fem: I_FEM }, 'ratti fem': { fem: RATTI }, 'ī fem': { fem: II_FEM }, 'u fem': { fem: U_FEM }, 'ū fem': { fem: UU_FEM },
  'i nt': { nt: I_NT }, 'u nt': { nt: U_NT },
  'i adj': { masc: I_MASC, fem: I_FEM, nt: I_NT }, 'ī adj': { masc: II_MASC, fem: II_FEM, nt: I_NT },
  'u adj': { masc: U_MASC, fem: U_FEM, nt: U_NT }, 'ū adj': { masc: UU_MASC, fem: UU_FEM, nt: U_NT },
};
const RULES = { A_MASC, A_NT, A_FEM, I_MASC, II_MASC, U_MASC, UU_MASC, I_FEM, RATTI, II_FEM, U_FEM, UU_FEM, I_NT, U_NT };
// notes under a table: a cell with no sutta of its own, or one that needs words, with places in the CST books that
// show it. ex: [word as found, as the commentary explains it, Tipiṭaka book id, page, Roman word to mark]
const NOTE_DEFS = {
  ablInstr: {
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
  },
  comps: {
    title: 'ช่อง “ในสมาส”',
    text: 'ช่อง “ในสมาส” คือรูปของศัพท์นี้เมื่อเข้าสมาสเป็นลุตตสมาส (ลบวิภัตติ) แล้วมีศัพท์อื่นต่อท้าย ศัพท์นี้คงรูปเดิม ไม่มีวิภัตติ ส่วนศัพท์ท้ายสุดแจกวิภัตติตามปกติ (ถ้าเป็นอลุตตสมาส วิภัตติของศัพท์หน้ายังคงอยู่) เช่น',
    ex: [
      ['ปุริสทมฺมสารถิ', 'ปุริส + ทมฺม + สารถิ', 'tp-vin01m', 1, 'purisadammasārathi'],
      ['ปุริสปุคฺคโล', 'ปุริส + ปุคฺคล', 'tp-vin02m1', 273, 'purisapuggal'],
    ],
    more: 'สูตรที่ลบวิภัตติ และให้ศัพท์คงรูปเดิม:',
    suttas: [317, 318],
  },
};
// the note of a cell: every "in comps" cell of a declension that has rules, and -ā in the instrumental of the a stems
const noteOf = (rules, rk) => /^in comps /.test(rk) && Object.keys(rules).some(k => /^in comps /.test(k)) ? 'comps'
  : rk === 'instr sg ā' && (rules === A_MASC || rules === A_NT) ? 'ablInstr' : null;
// a DPD table and the rules -> { pat: {key: suttas}, notes: [{...def, cells}] }
function build(tables) {
  const pat = {}, notes = {};
  for (const [p, gens] of Object.entries(PATTERNS)) {
    const t = tables[p]; if (!t) throw new Error('no table ' + p);
    const out = {}, used = new Map();
    t.c.forEach((col, k) => {
      const words = col.trim().split(/\s+/), num = words[words.length - 1], gen = words[0];
      const rules = gens[gen]; if (!rules) return;
      for (const [label, cells] of t.r) for (const end of (cells[k] || '').split(/,\s*/).map(e => e.trim()).filter(Boolean)) {
        const rk = `${label} ${num} ${end}`, key = `${label} ${col.trim()} ${end}`;
        if (rules[rk]) out[key] = rules[rk].map(x => ref(x).join(':'));
        const nid = noteOf(rules, rk);
        if (nid) { if (!used.has(nid)) used.set(nid, []); used.get(nid).push(key); }
      }
    });
    pat[p] = out;
    if (used.size) notes[p] = [...used].map(([id, cells]) => ({ ...NOTE_DEFS[id], cells }));
  }
  return { pat, notes };
}
const ref = x => typeof x === 'number' ? ['kacc', x] : [x.split(':')[0], +x.split(':')[1]];
module.exports = { RULES, PATTERNS, NOTE_DEFS, build, ref };
if (require.main === module) {
  const root = path.join(__dirname, '..'), books = {};
  const { pat, notes } = build(require(path.join(root, 'data/dpd-tables.json')));
  const used = [...new Set([...Object.values(RULES).flatMap(t => Object.values(t).flat()), ...Object.values(NOTE_DEFS).flatMap(n => n.suttas || [])].map(String))];
  const head = {}, rupa = {};
  for (const u of used) {
    const [bk, n] = ref(/^\d+$/.test(u) ? +u : u), b = books[bk] || (books[bk] = require(path.join(root, `data/book-${bk}.json`)));
    const p = b.pages.find(p => p.n === n); if (!p) throw new Error(`no sutta ${bk} ${n}`);
    if (bk === 'kacc') { const m = p.t.match(new RegExp(`(?:^|\\s)${n},\\s*(\\d+)\\.\\s*([^\\n]+?\\.)`)); if (!m) throw new Error('no Kaccāyana sutta ' + n); rupa[n] = +m[1]; head[`${bk}:${n}`] = m[2]; }
    else head[`${bk}:${n}`] = (p.t.split('\n')[0].match(/^[๐-๙\d]+\.\s*(.+)$/) || [, ''])[1].trim();
  }
  fs.writeFileSync(path.join(root, 'data/grammar-links.json'), JSON.stringify({ head, rupa, pat, notes }) + '\n');
  console.log('suttas', used.length);
}
