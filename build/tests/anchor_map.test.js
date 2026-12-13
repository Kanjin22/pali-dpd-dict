const test = require('node:test'), assert = require('node:assert');
const A = require('../anchor_map.js');

// half of the quoted words are left out of the chain and looked for on the pages the chain gives for them
test('quoted words held out are on the pages given for their commentary page', () => {
  const v = A.evaluate('vism'), a = A.evaluate('abhi');
  assert.ok(v.inRange >= 0.74, 'vism ' + v.inRange);
  assert.ok(a.inRange >= 0.7, 'abhi ' + a.inRange);
  assert.ok(v.inRangeOfNear >= 0.85 && a.inRangeOfNear >= 0.88);   // of those found within ten pages of the chain at all
  assert.ok(v.avgPages < 2.6 && a.avgPages < 1.6, 'a page of the commentary does not spread over many pages');
});

test('every page of the explained books has a commentary page', () => {
  const fs = require('fs'), M = JSON.parse(fs.readFileSync(require('path').join(__dirname, '..', '..', 'data', 'yoj-map.json')));
  assert.ok(Object.keys(M.vism1).length >= 290 && Object.keys(M.vism2).length >= 280 && Object.keys(M.abhi).length >= 270);
});

test('a quotation closed with iti, or run on into ādi, gives the word it quotes', () => {
  const B = require('../../book.js');
  assert.strictEqual(B.quoteBase('seyyanti'), 'seyyan');
  for (const f of ['seyyantiādi', 'seyyantiādinā', 'seyyantiādīsu', 'seyyantiādīhi', 'seyyantiādayo']) assert.strictEqual(B.quoteBase(f), 'seyyan', f);
  assert.strictEqual(B.quoteBase('seyyaṃ'), null);
  assert.strictEqual(B.quoteBase('hoti'), null);   // too short to be a quotation
});
