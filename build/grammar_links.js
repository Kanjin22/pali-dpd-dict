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
// ---- every other table. A rule may also be a function of the cell "<row> <sg|pl|reflexive sg|…> <ending or word>"
const CASE = { nom: [284], acc: [297], instr: [288], dat: [293], abl: [295], gen: [301], loc: [302], voc: [285], 'in comps': [317, 318] };
const TENSE = { pr: [414, 423], imp: [415, 424], opt: [416, 425], fut: [421, 429], aor: [419, 428], imperf: [418, 427], perf: [417, 426], cond: [422, 430] };
const HEADS = new Set([...Object.values(CASE), ...Object.values(TENSE)].flat());
const get = (rules, rk) => typeof rules === 'function' ? rules(rk) : rules ? rules[rk] : null;
const split = rk => { const m = rk.match(/^(.+?) ((?:reflexive )?(?:sg|pl|dual)) (\S+)$/); return m ? { label: m[1], num: m[2], w: m[3] } : null; };
const head = c => CASE[c.label] || TENSE[c.label.split(' ')[0]] || [];
// the case (or tense) alone: the link of a cell no rule makes
const BASE = rk => { const c = split(rk), h = c && head(c); return h && h.length ? h : null; };
// put the suttas a stem adds after the sutta of the case
const ins = (r, add) => { if (!add.length) return r; const i = r.findIndex(x => HEADS.has(x)); return [...r.slice(0, i + 1), ...add, ...r.slice(i + 1)]; };
// a declension: own: whole cells ("<row> <num> <word>", "<row> <word>" or a word) -> the suttas after the case's;
// parts: [the part the word begins with, the rules of the rest, suttas the part adds]
const decl = (own, ...parts) => rk => {
  const c = split(rk); if (!c) return null;
  const o = own[`${c.label} ${c.num} ${c.w}`] || own[`${c.label} ${c.w}`] || own[c.w];
  if (o) return [...head(c), ...o];
  for (const [pre, base, add = []] of parts) if (c.w.startsWith(pre)) {
    const r = get(base, `${c.label} ${c.num} ${c.w.slice(pre.length)}`); if (r) return ins(r, add);
  }
  return null;
};
// the -nt stems: X is the sutta that makes the a-forms, 92 นฺตุสฺสนฺโต for -vantu/-mantu, 187 เสเสสุ นฺตุว for the participles
const ANT_M = X => decl({
  'nom sg aṃ': [186], 'nom sg ā': [124], 'nom sg anto': X === 92 ? [94] : [187, 104], 'nom pl anto': [122],
  'instr sg atā': [127], 'abl sg atā': [270, 127], 'dat sg ato': [127], 'gen sg ato': [127], 'abl sg ato': [248, 247],
  'loc sg ati': [127], 'dat pl ataṃ': [128], 'gen pl ataṃ': [128], 'dat sg assa': [93, 61], 'gen sg assa': [93, 61],
  'voc sg a': [57, 126], 'voc sg aṃ': [57, 126], 'voc sg ā': [57, 126], 'voc pl anto': [122],
}, ['ant', A_MASC, [X]]);
const ANT_F = decl({}, ['at', II_FEM, [241]], ['ant', II_FEM], ['ant', A_FEM]);
const ANT_N = X => decl({
  'nom sg aṃ': [125], 'nom pl anti': [92, 217], 'acc pl anti': [92, 217], 'voc pl anti': [92, 217],
  'instr sg atā': [127], 'abl sg atā': [270, 127], 'dat sg ato': [127], 'gen sg ato': [127], 'loc sg ati': [127],
  'dat pl ataṃ': [128], 'gen pl ataṃ': [128], 'voc sg a': [57, 126],
}, ['ant', A_NT, [X]]);
const ANT = X => ({ masc: ANT_M(X), fem: ANT_F, nt: ANT_N(X) });
// -enta -onta -unta: as -anta
const asA = (v, r) => rk => { const c = split(rk); return c && get(r, `${c.label} ${c.num} ${c.w.startsWith(v) ? 'a' + c.w.slice(1) : c.w}`); };
const asAll = (v, g) => ({ masc: asA(v, g.masc), fem: asA(v, g.fem), nt: asA(v, g.nt) });
// sabbanāma (รู. ๒๐๐-๒๓๑)
const SABBA_M = { ...A_MASC, 'nom pl e': [284, 164], 'dat pl esaṃ': [293, 102, 168], 'dat pl esānaṃ': [293, 102, 168], 'gen pl esaṃ': [301, 102, 168], 'gen pl esānaṃ': [301, 102, 168] };
const SABBA_N = { ...A_NT, 'nom pl e': [284, 164], 'dat pl esaṃ': [293, 102, 168], 'dat pl esānaṃ': [293, 102, 168], 'gen pl esaṃ': [301, 102, 168], 'gen pl esānaṃ': [301, 102, 168] };
const SABBA_F = { ...A_FEM,
  'instr sg issā': [288, 179, 62], 'dat sg issā': [293, 179, 62], 'gen sg issā': [301, 179, 62], 'loc sg issaṃ': [302, 179, 62],
  'dat sg assā': [293, 179, 66, 62], 'gen sg assā': [301, 179, 66, 62], 'loc sg assaṃ': [302, 179, 66, 62],
  'dat sg assāya': [293, 179, 66, 62, 65], 'gen sg assāya': [301, 179, 66, 62, 65], 'gen sg issāya': [301, 179, 62, 65],
  'dat pl āsaṃ': [293, 168], 'dat pl āsānaṃ': [293, 168], 'gen pl āsaṃ': [301, 168], 'gen pl āsānaṃ': [301, 168],
};
const SABBA = { masc: SABBA_M, fem: SABBA_F, nt: SABBA_N };
const pron = (pre, own = {}) => ({ masc: decl(own, [pre, SABBA_M]), fem: decl(own, [pre, SABBA_F]), nt: decl(own, [pre, SABBA_N]) });
const TA = (() => { const own = { sa: [174], tissā: [179, 62, 64], tissāya: [179, 62, 64, 65], tissaṃ: [179, 62, 64] };
  const g = r => decl(own, ['t', r], ['n', r, [175]], ['s', r, [174]]); return { masc: g(SABBA_M), fem: g(SABBA_F), nt: g(SABBA_N) }; })();
const IMA = (() => { const own = { ayaṃ: [172], idaṃ: [129], anena: [171], iminā: [171], aminā: [171], ito: [248, 247],
  ehi: [170, 101], esu: [170, 101], esaṃ: [170, 168], esānaṃ: [170, 168], imissā: [179, 62, 63], imissāya: [179, 62, 63, 65], imissaṃ: [179, 62, 63] };
  const g = r => decl(own, ['im', r], ['', r, [177]]); return { masc: g(SABBA_M), fem: g(SABBA_F), nt: g(SABBA_N) }; })();
const AMU = (() => { const own = { asu: [173], aduṃ: [130], adūni: [130], amūsaṃ: [168], amūsānaṃ: [168] };
  return { masc: decl(own, ['am', U_MASC]), fem: decl(own, ['am', U_FEM]), nt: decl(own, ['am', U_NT]) }; })();
// koci kāci kiñci: the -ci (-cana) is the particle; the rest is ka
const KACI = (() => { const k = pron('k'); const g = r => rk => { const c = split(rk); if (!c) return null;
  const w = c.w.replace(/ñ(ci|cana)(naṃ)?$|ñcanaṃ$/, 'ṃ').replace(/(ci|cana)$/, ''); return get(r, `${c.label} ${c.num} ${w}`); };
  return { masc: g(k.masc), fem: g(k.fem), nt: g(k.nt) }; })();
const AHAM = decl({ ahaṃ: [140], mayaṃ: [121], 'acc mamaṃ': [144], 'acc maṃ': [143], 'acc amhākaṃ': [162], 'acc no': [147],
  'instr mayā': [145], 'instr me': [150], amhehi: [101], 'instr no': [151], mama: [141], 'dat mamaṃ': [120], 'gen mamaṃ': [120],
  mayhaṃ: [142], 'dat me': [148], 'gen me': [148], amhaṃ: [163], 'dat amhākaṃ': [161], 'gen amhākaṃ': [161], 'dat no': [147], 'gen no': [147],
  'abl mayā': [270, 145], mayi: [139] });
const TVAM = decl({ 'nom tvaṃ': [140], 'acc tvaṃ': [146], 'acc tuvaṃ': [146], 'acc tavaṃ': [144], 'acc taṃ': [143], 'acc tumhākaṃ': [162], 'acc vo': [147],
  'instr tayā': [145], 'instr te': [150], tumhehi: [101], 'instr vo': [151], tava: [141], tuyhaṃ: [142], 'dat te': [148], 'gen te': [148],
  tumhaṃ: [163], 'dat tumhākaṃ': [161], 'gen tumhākaṃ': [161], 'dat vo': [147], 'gen vo': [147], 'abl tayā': [270, 145], tayi: [139], tvāyi: [139, 210] });
// numbers (รู. ๒๒๗-๒๕๒)
const PANCA = decl({ 'nom pl a': [134], 'acc pl a': [134], 'instr pl ahi': [90], 'instr pl abhi': [90, 99], 'abl pl ahi': [90], 'abl pl abhi': [90, 99],
  'dat pl annaṃ': [67, 90], 'gen pl annaṃ': [67, 90], 'loc pl asu': [90] });
const CHA = decl({ cha: [134], chahi: [90], chabhi: [90, 99], chabbhi: [90, 99], channaṃ: [67, 90], chasu: [90], chassu: [90] });
const DVI = decl({ dve: [132], duve: [132], dvinnaṃ: [67], duvinnaṃ: [67], dvīhi: [89], dvībhi: [99, 89], dvibhi: [99], dvīsu: [89] });
const TI = decl({ tayo: [133], tisso: [133], tīṇi: [133], tīhi: [89], tībhi: [99, 89], tiṇṇaṃ: [87], tiṇṇannaṃ: [87], tissannaṃ: [133, 67], tīsu: [89] });
const CATU = decl({ cattāro: [133], catasso: [133], cattāri: [133], catunnaṃ: [67], catassannaṃ: [133, 67], catūhi: [89], catubbhi: [99], catūsu: [89] });
// nouns of their own
const AR_OWN = { 'nom sg ā': [199], 'dat sg u': [203], 'gen sg u': [203], 'voc sg ā': [57, 244], 'voc sg a': [57, 244, 246] };
const AR_M = decl({ ...AR_OWN, 'nom pl āro': [200, 205], 'acc sg āraṃ': [200], 'acc sg araṃ': [200, 209], 'acc pl āre': [200, 107], 'acc pl āro': [200, 205],
  'instr sg ārā': [200, 207], 'abl sg ārā': [270, 200, 207], 'instr pl ārehi': [200, 101], 'abl pl ārehi': [200, 101],
  'dat pl ārānaṃ': [201], 'gen pl ārānaṃ': [201], 'dat pl ānaṃ': [202], 'gen pl ānaṃ': [202], 'loc sg ari': [200, 206, 208],
  'loc pl āresu': [200, 101], 'voc sg e': [57, 113], 'voc pl āro': [200, 205] }, ['', U_MASC]);
const AR2_OWN = { ...AR_OWN, 'nom pl aro': [200, 209, 205], 'acc sg araṃ': [200, 209], 'acc pl are': [200, 209, 107], 'acc pl aro': [200, 209, 205],
  'instr sg arā': [200, 209, 207], 'abl sg arā': [270, 200, 209, 207], 'instr pl arehi': [200, 209, 101], 'abl pl arehi': [200, 209, 101],
  'dat pl arānaṃ': [200, 209, 201], 'gen pl arānaṃ': [200, 209, 201], 'loc sg ari': [200, 206], 'loc pl aresu': [200, 209, 101], 'voc pl aro': [200, 209, 205] };
const AR2_M = decl(AR2_OWN, ['', U_MASC]);
const AR_F = decl({ ...AR2_OWN, 'voc sg e': [57, 114] }, ['', U_FEM], ['', A_FEM]);
const GO = decl({ gāvo: [74, 205], gavo: [75, 205], gāvuṃ: [74, 76], 'acc gavaṃ': [75], 'acc gāvaṃ': [74], 'dat gavaṃ': [77], 'gen gavaṃ': [77] },
  ['gāv', A_MASC, [74]], ['gav', A_MASC, [75]]);
const RAJA = decl({ rājā: [189], rājāno: [190], 'acc sg rājānaṃ': [188], raññā: [137], 'abl raññā': [270, 137], rañño: [135], rājino: [135],
  raññaṃ: [136], raññe: [138], rājini: [138], rājubhi: [169, 99], rājūbhi: [169, 89, 99], rājūhi: [169, 89], rājūnaṃ: [169, 89], rājūsu: [169, 89],
  'voc sg rāja': [57, 244, 246], 'voc sg rājā': [57, 244] }, ['rāj', A_MASC]);
const BRAHMA = decl({ brahmā: [189], brahmāno: [190], 'acc sg brahmānaṃ': [188], brahmunā: [198], 'abl brahmunā': [270, 198], brahmuno: [198, 117],
  brahmūhi: [198, 89], brahmūnaṃ: [198, 89], brahmani: [197], 'voc sg brahme': [57, 193], 'voc sg brahma': [57, 244, 246] }, ['brahm', A_MASC]);
const ATTA = decl({ 'nom sg ā': [189], 'nom pl āno': [190], 'acc pl āno': [190], 'voc pl āno': [190], 'acc sg ānaṃ': [188],
  'instr pl anehi': [211], 'abl pl anehi': [211], 'dat sg ano': [213], 'gen sg ano': [213], 'abl sg anā': [214], 'loc sg ani': [212],
  'loc pl anesu': [211], 'voc sg a': [57, 244, 246], 'voc sg ā': [57, 244] }, ['', A_MASC]);
const YUVA = decl({ yuvā: [152], yuvāno: [155], yuvanehi: [157], yuvanā: [159], 'voc sg yuva': [57, 244, 246], 'voc sg yuvā': [57, 244] }, ['yuv', A_MASC]);
const ADDHA = decl({ addhā: [152], addhāno: [155], addhunā: [159], addhāne: [156], 'voc sg addha': [57, 244, 246] }, ['addh', A_MASC]);
const MANAS = decl({ 'instr sg asā': [181, 184], 'abl sg asā': [181, 184], 'dat sg aso': [182, 184], 'gen sg aso': [182, 184], 'loc sg asi': [181, 184] },
  ['', A_MASC], ['', A_NT]);
const KAMMA = decl({ kammunā: [160], kammanā: [160], kammuno: [160, 117], kammani: [197] }, ['kamm', A_NT]);
const yā = [59, 112, 72], yaṃ = [59, 68, 72];   // รตฺยา: ปสญฺญสฺส จ
// the declensions each DPD table takes, by the gender of its columns ("masc sg" -> masc; "x pl", "1st sg"; "*": a column
// with no gender, as the verbs' "sg" and "reflexive sg"). A cell no rule makes is linked to the sutta of its case or tense
const A3 = { masc: A_MASC, fem: A_FEM, nt: A_NT }, AII = { masc: A_MASC, fem: II_FEM, nt: A_NT };
const PATTERNS = {
  'a masc': { masc: A_MASC }, 'a masc pl': { masc: A_MASC }, 'a nt': { nt: A_NT }, 'ā fem': { fem: A_FEM },
  'a adj': A3, 'a pp': A3, 'a ptp': A3,
  'i masc': { masc: I_MASC }, 'ī masc': { masc: II_MASC }, 'u masc': { masc: U_MASC }, 'ū masc': { masc: UU_MASC },
  'i fem': { fem: I_FEM }, 'ratti fem': { fem: RATTI }, 'ī fem': { fem: II_FEM }, 'u fem': { fem: U_FEM }, 'ū fem': { fem: UU_FEM },
  'i nt': { nt: I_NT }, 'u nt': { nt: U_NT },
  'i adj': { masc: I_MASC, fem: I_FEM, nt: I_NT }, 'ī adj': { masc: II_MASC, fem: II_FEM, nt: I_NT },
  'u adj': { masc: U_MASC, fem: U_FEM, nt: U_NT }, 'ū adj': { masc: UU_MASC, fem: UU_FEM, nt: U_NT },
  // the same declensions: plural only, east forms, ordinals and numbers declined as nouns
  'a nt pl': { nt: A_NT }, 'ā fem pl': { fem: A_FEM }, 'i masc pl': { masc: I_MASC }, 'ī masc pl': { masc: II_MASC }, 'u masc pl': { masc: U_MASC },
  'i fem pl': { fem: I_FEM }, 'ī fem pl': { fem: II_FEM }, 'u fem pl': { fem: U_FEM }, 'u nt pl': { nt: U_NT },
  'a masc east': { masc: A_MASC }, 'a nt east': { nt: A_NT }, 'a adj east': A3, 'a pp east': A3, 'a ordin east': AII,
  'a ordin': A3, 'aī adj': AII, 'aī ordin': AII, 'a2 card': { nt: A_NT }, 'i card': { fem: I_FEM }, 'i2 card': { fem: I_FEM }, 'ā card': { fem: A_FEM },
  'aka adj': { masc: decl({}, ['ak', A_MASC]), fem: decl({}, ['ik', A_FEM], ['ak', A_FEM]), nt: decl({}, ['ak', A_NT]) },
  'u root': { masc: U_MASC }, 'u ve': { masc: U_MASC }, 'ā root': { masc: A_MASC }, 'ā letter': { masc: A_MASC },
  'vī fem': { fem: decl({ byā: yā, vyā: yā }, ['v', II_FEM]) },
  // nouns of their own
  'ar masc': { masc: AR_M }, 'ar2 masc': { masc: AR2_M }, 'ar fem': { fem: AR_F }, 'mātar fem': { fem: decl({ matyā: yā, matyaṃ: yaṃ }, ['māt', AR_F]) },
  'a2 masc': { masc: ATTA }, 'rāja masc': { masc: RAJA }, 'brahma masc': { masc: BRAHMA }, 'go masc': { masc: GO },
  'yuva masc': { masc: YUVA }, 'addha masc': { masc: ADDHA }, 'as masc': { masc: MANAS }, 'kamma nt': { nt: KAMMA },
  'a nt irreg': { nt: decl({ 'loc sg ani': [197] }, ['', A_NT]) }, 'jantu masc': { masc: decl({ 'nom pl jantuno': [58, 119] }, ['jant', U_MASC]) },
  'jāti fem': { fem: decl({ jaccā: yā }, ['jāt', I_FEM]) }, 'parisā fem': { fem: decl({}, ['paris', A_FEM]) },
  'nadī fem': { fem: decl({ najjā: yā, 'loc najjaṃ': yaṃ, 'acc najjaṃ': [223, 72], najjo: [59, 72] }, ['nad', II_FEM]) },
  'pokkharaṇī fem': { fem: decl({ pokkharaññā: yā, pokkharaññaṃ: yaṃ, pokkharañño: [59, 72] }, ['pokkharaṇ', II_FEM]) },
  'anta masc': { masc: decl({}, ['ant', A_MASC]) }, 'māna prp': { masc: decl({}, ['mān', A_MASC]), fem: decl({}, ['mān', A_FEM]), nt: decl({}, ['mān', A_NT]) },
  'āna prp': { masc: decl({}, ['ān', A_MASC]), fem: decl({}, ['ān', A_FEM]), nt: decl({}, ['ān', A_NT]) },
  'ant masc': { masc: ANT_M(92) }, 'ant adj': ANT(92), 'anta adj': ANT(187), 'anta prp': ANT(187),
  'enta prp': asAll('e', ANT(187)), 'onta prp': asAll('o', ANT(187)), 'unta prp': asAll('u', ANT(187)),
  'arahant masc': { masc: decl({}, ['arah', ANT_M(187)]) },
  'bhavant masc': { masc: decl({ bho: [243], bhonto: [243], bhotā: [243], bhoto: [243], bhante: [243] }, ['bhav', ANT_M(187)]) },
  'santa masc': { masc: decl({ sabbhi: [185] }, ['s', ANT_M(187)]) },
  'santa adj': { masc: decl({ sabbhi: [185] }, ['s', ANT_M(187)]), fem: decl({}, ['s', ANT_F]), nt: decl({ sabbhi: [185] }, ['s', ANT_N(187)]) },
  'santa prp': { masc: decl({}, ['s', ANT_M(187)]), fem: decl({}, ['s', ANT_F]), nt: decl({}, ['s', ANT_N(187)]) },
  // sabbanāma and numbers
  'a pron': SABBA, 'a pron east': SABBA, 'ya pron': pron('y'), 'ka pron': pron('k'), 'ta pron': TA, 'ima pron': IMA, 'amu pron': AMU,
  'eka adj': pron('ek'), 'eka card': pron('ek'), 'ekacca pron': pron('ekacc'), 'ubhaya adj': pron('ubhay'), 'kaci pron': KACI,
  'kati pron pl': { masc: decl({}, ['kat', I_MASC]), fem: decl({}, ['kat', I_MASC]), nt: decl({}, ['kat', I_MASC]) },
  'ubha pron': { '*': decl({ ubhinnaṃ: [86] }) }, 'ahaṃ pron': { '1st': AHAM }, 'tvaṃ pron': { '2nd': TVAM },
  'a1 card': { x: PANCA }, 'cha card': { x: CHA }, 'dvi card': { x: DVI }, 'ti card': { masc: TI, fem: TI, nt: TI }, 'catu card': { masc: CATU, fem: CATU, nt: CATU },
};
// verbs (รู. ๔๒๔-๕๔๔): every cell takes the sutta of its tense and the sutta of its endings; cls: the suttas of the
// verb's group (its vikaraṇa) in the present, imperative and optative; a: an a-stem; x: [a test of the word, suttas]
const VERB = ({ cls = [], a = false, x = [] } = {}) => ({ '*': rk => {
  const c = split(rk); if (!c) return null; const t = c.label.split(' ')[0], T = TENSE[t]; if (!T) return null;
  const e = c.w, sg = /sg$/.test(c.num), out = [...T];
  if (/^reflexive/.test(c.num)) out.push(407);   // ปราณฺยตฺตโนปทานิ
  if (t === 'pr' || t === 'imp' || t === 'opt') out.push(...cls);
  for (const [re, s] of x) if (re.test(e)) out.push(...s);
  if (a && (t === 'pr' || t === 'imp') && /ā(mi|ma|hi)$/.test(e)) out.push(478);   // akāro dīghaṃ himimesu
  if (t === 'imp' && c.label.endsWith('2nd') && sg && /a$/.test(e)) out.push(479);   // hilopaṃ vā
  if ((t === 'fut' || t === 'cond') && /iss/.test(e)) out.push(516);   // ikārāgamo
  if (t === 'cond') out.push(519);
  if (t === 'aor' && /iṃsu$/.test(e)) out.push(504);
  else if (t === 'aor' && /^i./.test(e) && e !== 'iṃ') out.push(516);
  if (t === 'aor' && e === 'i') out.push(517);
  if (t === 'opt' && (sg && /e$/.test(e) || /^e(ma|mu|mase)$/.test(e))) out.push(517);
  return [...new Set(out)];
} });
const v = VERB;
Object.assign(PATTERNS, {
  'ati pr': v({ cls: [445], a: true }), 'āti pr': v({ cls: [449] }), 'eti pr': v({ cls: [452, 523] }), 'oti pr': v({ cls: [451] }),
  'eti pr 2': v({ cls: [445, 485, 510] }), 'hoti pr': v({ cls: [445, 485, 510] }), 'hanati pr': v({ cls: [445], a: true }),
  'dakkhati pr': v({ cls: [445], a: true, x: [[/^d(akkh|acch)/, [471]]] }),
  'karoti pr': v({ cls: [451], x: [[/^kur/, [511, 512]]] }), 'kubbati pr': v({ x: [[/./, [517]]] }), 'kayirā opt': v({ cls: [451] }),
  'atthi pr': v({ x: [[/^atthi$/, [494]], [/^asi$/, [496]], [/^attha$/, [493]], [/^a(mh|sm)/, [492]], [/^sant/, [506]], [/^atthu$/, [495]]] }),
  'natthi pr': v({ x: [[/^natthi$/, [494]], [/^nasi$/, [496]], [/^nattha$/, [493]], [/^namh/, [492]]] }),
  'brūti pr': v({ x: [[/^bravīti$/, [520]], [/^bruv/, [71]]] }), 'dammi pr': v({ x: [[/^dam/, [482]]] }),
  'dajjā opt': v({ x: [[/./, [499]]] }), 'vajjā opt': v({ x: [[/./, [500]]] }), 'jāniyā opt': v({ x: [[/./, [470, 508]]] }), 'siyā opt': v({ x: [[/./, [506]]] }), 'ssa opt': v(),
  'eyya opt': v(), 'ati fut': v(), 'issati fut': v(), 'ssati fut': v(), 'hiti fut': v({ x: [[/./, [480]]] }), 'essa cond': v(), 'issa cond': v(),
  'i aor': v(), 'i aor aṃsu': v(), 'i aor issaṃ': v(), 'i aor isuṃ': v(), 'esi aor': v(), 'āsi aor': v(), 'āsi aor irreg': v(), 'āsi aor iṃsu': v(),
  'avoca aor': v({ x: [[/^avo/, [477]], [/^a/, [519]]] }), 'avaca imperf': v({ x: [[/^a/, [519]]] }),
  'addasā imperf': v({ x: [[/^a/, [519]], [/dakkh|dis|pass|das/, [471]]] }), 'ddasa aor': v({ x: [[/dakkh|pass/, [471]]] }),
  'assosi aor': v({ x: [[/^a/, [519]]] }), 'lattha aor': v({ x: [[/./, [497]]] }), 'pivi aor': v({ x: [[/^piv/, [469]]] }),
  'hari aor': v(), 'hosi aor': v(), 'kari aor': v(), 'paccabyādhi aor': v(), 'ā imperf': v(), 'a perf': v(), 'āha perf': v({ x: [[/./, [475]]] }),
});
const RULES = { A_MASC, A_NT, A_FEM, I_MASC, II_MASC, U_MASC, UU_MASC, I_FEM, RATTI, II_FEM, U_FEM, UU_FEM, I_NT, U_NT };
const GENS = new Set(['masc', 'fem', 'nt', 'x', '1st', '2nd']);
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
  east: {
    title: 'รูป -เอ ในช่องปฐมาเอกวจนะ',
    text: 'รูป -เอ ในปฐมาวิภัตติ (เช่น พาเล = พาโล) เป็นสำนวนภาษามาคธีเก่าที่พบในพระบาลีบางแห่ง ไม่พบสูตรทำรูปนี้ในกัจจายนะ อรรถกถาแก้เป็นรูป -โอ เช่น',
    ex: [
      ['วนปฺปคุมฺเพ', 'วนปฺปคุมฺโพ', 'tp-s0501a', 160, 'vanappagumbe'],
      ['นตฺถิ อตฺตกาเร', 'อตฺตกาโร', 'tp-s0101m', 50, 'natthi attakāre'],
    ],
    more: 'สัททนีติ ปทมาลา อธิบายไว้ว่า “ปจฺจตฺเตกวจนพหุวจนานญฺจ เอการาเทโส เวทิตพฺโพ” คือปฐมาวิภัตติทั้งเอกวจนะและพหุวจนะแปลงเป็น เอ ได้',
    ex2: [['เอการาเทโส', '', 'tp-e0803n', 161, 'ekārādeso veditabbo']],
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
// the note of a cell: "in comps", -ā in the instrumental of the a stems, the east -e of the nominative
const noteOf = (p, gen, rules, rk) => /^in comps /.test(rk) ? 'comps'
  : rk === 'instr sg ā' && (rules === A_MASC || rules === A_NT) ? 'ablInstr'
  : / east$/.test(p) && (gen === 'masc' || gen === 'nt') && /^(nom|voc) sg e$/.test(rk) ? 'east' : null;
// the DPD tables and the rules -> { pat: {key: suttas}, notes: [{...def, cells}], base: the cells linked to their case only }
function build(tables) {
  const pat = {}, notes = {}, base = {};
  for (const p of Object.keys(tables).sort()) {
    const t = tables[p], gens = PATTERNS[p] || {}, out = {}, used = new Map(); let nb = 0;
    t.c.forEach((col, k) => {
      const words = col.trim().split(/\s+/), gen = GENS.has(words[0]) ? words[0] : '*', num = (gen === '*' ? words : words.slice(1)).join(' ');
      const rules = gens[gen] || gens['*'];
      for (const [label, cells] of t.r) for (const end of (cells[k] || '').split(/,\s*/).map(e => e.trim()).filter(Boolean)) {
        const lab = label.replace(/^(masc|fem|nt) /, '').replace(/ (sg|pl)$/, '');
        const rk = `${lab} ${num} ${end}`, key = `${label} ${col.trim()} ${end}`;
        const own = get(rules, rk), r = own || BASE(rk);
        if (r) out[key] = r.map(x => ref(x).join(':'));
        if (!own && r && lab !== 'in comps') nb++;
        const nid = noteOf(p, gen, rules, rk);
        if (nid) { if (!used.has(nid)) used.set(nid, []); used.get(nid).push(key); }
      }
    });
    pat[p] = out; if (nb) base[p] = nb;
    if (used.size) notes[p] = [...used].map(([id, cells]) => ({ ...NOTE_DEFS[id], cells }));
  }
  return { pat, notes, base };
}
const ref = x => typeof x === 'number' ? ['kacc', x] : [x.split(':')[0], +x.split(':')[1]];
module.exports = { RULES, PATTERNS, NOTE_DEFS, build, ref };
if (require.main === module) {
  const root = path.join(__dirname, '..'), books = {};
  const { pat, notes, base } = build(require(path.join(root, 'data/dpd-tables.json')));
  const used = [...new Set([...Object.values(pat).flatMap(t => Object.values(t).flat()), ...Object.values(NOTE_DEFS).flatMap(n => (n.suttas || []).map(x => 'kacc:' + x))])];
  const head = {}, rupa = {};
  for (const u of used) {
    const [bk, n] = ref(u), b = books[bk] || (books[bk] = require(path.join(root, `data/book-${bk}.json`)));
    const p = b.pages.find(p => p.n === n); if (!p) throw new Error(`no sutta ${bk} ${n}`);
    if (bk === 'kacc') { const m = p.t.match(new RegExp(`(?:^|\\s)${n},\\s*(\\d+)\\.\\s*([^\\n]+?\\.)`)); if (!m) throw new Error('no Kaccāyana sutta ' + n); rupa[n] = +m[1]; head[`${bk}:${n}`] = m[2]; }
    else head[`${bk}:${n}`] = (p.t.split('\n')[0].match(/^[๐-๙\d]+\.\s*(.+)$/) || [, ''])[1].trim();
  }
  fs.writeFileSync(path.join(root, 'data/grammar-links.json'), JSON.stringify({ head, rupa, pat, notes }) + '\n');
  console.log('suttas', used.length, 'tables', Object.keys(pat).length, 'cells with the case only', JSON.stringify(base));
}
