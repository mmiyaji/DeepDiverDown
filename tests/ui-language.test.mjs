import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LANGUAGE_KEY, normaliseLanguage, preferredLanguage, ui } from '../js/ui-language.js';

test('uses Japanese only for a Japanese browser and falls back to English', () => {
  assert.equal(normaliseLanguage('en'), 'en');
  assert.equal(normaliseLanguage('ja'), 'ja');
  assert.equal(normaliseLanguage('ja-JP'), 'ja');
  assert.equal(normaliseLanguage('fr'), 'en');
  assert.equal(preferredLanguage(() => { throw new Error('Storage blocked'); }), 'en');
  assert.equal(preferredLanguage(() => { throw new Error('Storage blocked'); }, 'ja-JP'), 'ja');
  assert.equal(preferredLanguage(() => ({ getItem: key => key === LANGUAGE_KEY ? 'en' : null }), 'ja-JP'), 'en');
  assert.equal(preferredLanguage(() => ({ getItem: key => key === LANGUAGE_KEY ? 'ja' : null }), 'fr-FR'), 'ja');
});
test('translates interface copy and preserves untranslated source copy', () => {
  assert.equal(ui('構成図一覧', undefined, 'en'), 'Architecture diagrams');
  assert.equal(ui('構成図一覧', undefined, 'ja'), '構成図一覧');
  assert.equal(ui('Apache Spark の実行基盤', undefined, 'en'), 'Apache Spark の実行基盤');
  assert.equal(ui('3 件', '3 results', 'en'), '3 results');
});
