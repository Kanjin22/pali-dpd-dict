const test = require('node:test'), assert = require('node:assert');
const { dpd } = require('../build_books.js').loadDeps();
const P = require('../../pali.js');
const top = w => { const h = dpd.lookup(w).hits[0]; return [P.cleanLemma(dpd.get(h.i, 'lemma_1')), h.how, h.form, h.part]; };

test('a word joined to a particle is ordered like the word alone, and the two parts are given', () => {
  for (const [w, l, base, part] of [['กโรตีติ', 'karoti', 'karoti', 'iti'], ['กโรนฺตีติ', 'karoti', 'karonti', 'iti'], ['กโรมีติ', 'karoti', 'karomi', 'iti'],
    ['วุจฺจตีติ', 'vuccati', 'vuccati', 'iti'], ['ธมฺโมติ', 'dhamma', 'dhammo', 'iti'], ['ธมฺมนฺติ', 'dhamma', 'dhammaṃ', 'iti'],
    ['วฏฺฏตีติ', 'vaṭṭati', 'vaṭṭati', 'iti'], ['นตฺถีติ', 'natthi', 'natthi', 'iti'], ['เทหีติ', 'deti', 'dehi', 'iti'], ['นามาติ', 'nāma', 'nāma', 'iti'],
    ['สามีติ', 'sāmī', 'sāmī', 'iti'], ['เทวีติ', 'devī', 'devī', 'iti'], ['ยถาติ', 'yathā', 'yathā', 'iti'],
    ['ราชาปิ', 'rājā', 'rājā', 'pi'], ['มยํปิ', 'mayaṃ', 'mayaṃ', 'pi'], ['อยํปิ', 'ayaṃ', 'ayaṃ', 'pi'], ['ภิกฺขูปิ', 'bhikkhu', 'bhikkhū', 'pi'], ['สพฺพมฺปิ', 'sabbaṃ', 'sabbaṃ', 'pi']])
    assert.deepEqual(top(w), [l, 'sandhi', base, part], w);
});
test('a word that stands in DPD or is an inflected form is not cut', () => {
  for (const w of ['กโรติ', 'กโรนฺติ', 'สเจปิ', 'อปิ', 'อิติ', 'กิญฺจาปิ', 'ขิปิ']) assert.notEqual(top(w)[1], 'sandhi', w);
});
