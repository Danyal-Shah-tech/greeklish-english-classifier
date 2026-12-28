import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bare, habitLine, words } from './greek.ts';
import { databaseUrl } from './server/database-url.ts';
import { siteUrl } from './site.ts';
import { cleanTyped, cleanWritten, read } from './spellings.ts';

test('an accented letter loses only its accent', () => {
  assert.equal([...'Έλα, προΐσταται ώρα'].map((c) => bare(c) ?? c).join(''), 'Ελα, προϊσταται ωρα');
  assert.equal(bare('ϊ'), null);
  assert.equal(bare('a'), null);
});

test('the habit line says only what gives a habit away', () => {
  assert.equal(habitLine({ habit: 'look', tells: { θ: '8', ω: 'w', η: 'h', χ: 'x' } }), 'You type by look: w for ω, h for η, 8 for θ.');
  assert.equal(habitLine({ habit: 'keys', tells: { θ: 'u' } }), 'You type by where the keys are: u for θ.');
  assert.equal(habitLine({ habit: 'look', tells: { θ: 'th' } }), null);
  assert.equal(habitLine({ habit: 'look', tells: {} }), null);
});

test('counting words', () => {
  assert.deepEqual([1, 2, 12].map(words), ['One word', 'Two words', '12 words']);
});

test('only single words in English letters can be remembered', () => {
  assert.equal(cleanTyped('  Dani '), 'dani');
  assert.equal(cleanTyped('8elw'), '8elw');
  for (const wrong of ['', 'two words', '123', 'Ντάνι', 'a'.repeat(41), 5, null]) assert.equal(cleanTyped(wrong), null);
  assert.equal(cleanWritten(' Ντάνι '), 'Ντάνι');
  for (const wrong of ['', '  ', 'x'.repeat(61), '<b>', 'a\nb', undefined]) assert.equal(cleanWritten(wrong), null);
});

test('a damaged memory is read as far as it makes sense', () => {
  assert.deepEqual(read('{"dani":"Ντάνι","two words":"x","ok":5}'), { dani: 'Ντάνι' });
  for (const broken of ['', 'null', '[1]', '{', '"text"']) assert.deepEqual(read(broken), {});
  const many = Object.fromEntries(Array.from({ length: 600 }, (_, i) => [`w${i}`, 'λέξη']));
  assert.equal(Object.keys(read(JSON.stringify(many))).length, 500);
});

test('addresses', () => {
  assert.equal(siteUrl({ NODE_ENV: 'test' }), 'http://localhost:3000');
  assert.equal(siteUrl({ NODE_ENV: 'test', VERCEL_URL: 'x.vercel.app' }), 'https://x.vercel.app');
  assert.equal(siteUrl({ NODE_ENV: 'test', SITE_URL: 'https://my.copy' }), 'https://my.copy');
  assert.equal(databaseUrl({ NODE_ENV: 'test', DATABASE_URL: 'postgres://a?sslmode=require' }), 'postgres://a?sslmode=verify-full');
  assert.equal(databaseUrl({ NODE_ENV: 'test' }), null);
});
