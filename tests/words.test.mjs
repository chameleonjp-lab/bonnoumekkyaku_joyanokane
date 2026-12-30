import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import words from '../dist/data/words.js';

test('R08: all 108 numbered names, unique name + classification pairs and final entry', () => {
  assert.equal(words.length, 108);
  assert.equal(new Set(words.map(w => w.no)).size, 108);
  assert.equal(new Set(words.map(w => w.title)).size, 108);
  assert.equal(new Set(words.map(w => w.short)).size, 21);
  assert.equal(new Set(words.map(w => [w.tag, w.short].join('/'))).size, 108);
  for (const [i,w] of words.entries()) {
    assert.equal(w.no, i+1);
    for (const field of ['tag','short','title','reading','desc']) {
      assert.equal(typeof w[field], 'string');
      assert.ok(w[field].trim().length > 0, 'Empty ' + field + ' at ' + w.no);
      assert.doesNotMatch(w[field], /\uFFFD/);
    }
    if (i < 98) assert.equal(w.title, w.tag + 'の' + w.short);
    else assert.equal(w.tag, '十纏');
    assert.match(w.reading, /[ぁ-ん]/);
  }
  assert.equal(words[107].short, '覆');
  assert.equal(words[107].title, '覆');
  assert.equal(words[107].reading, 'ふく');
});

test('R08: all 108 source rows including readings and original descriptions', () => {
  // Fingerprint of the 2026-12-30 source data, generated independently of words.js.
  // Sheet: number, short F, tag D/E (B for last 10), title G, reading H.
  // Descriptions: text after the last full-width colon in each approved document entry.
  const rows = words.map(({no,short,tag,title,reading,desc}) => [no,short,tag,title,reading,desc]);
  const digest = createHash('sha256').update(JSON.stringify(rows)).digest('hex');
  assert.equal(digest, '8ec8ee7e2d946e64bb5d284ae9eddf73d9fffae68dd8f681cc1cc43409fe20f3');
});
