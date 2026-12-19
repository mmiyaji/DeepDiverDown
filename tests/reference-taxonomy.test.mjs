import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { taxonomyLabel, taxonomyLabels } from '../js/reference-taxonomy.js';
import { comparisonCandidates } from '../js/reference-compare.js';

const registry = JSON.parse(fs.readFileSync(new URL('../models/registry.json', import.meta.url)));
const jp = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
test('public registry taxonomy has exact coverage and preserves Japanese and canonical values', () => {
  const before = JSON.stringify(registry);
  for (const field of ['domain', 'category', 'kind', 'compare', 'tags', 'product']) {
    const values = [...new Set(registry.filter(x => x.reference).flatMap(x => x.reference[field] ?? x[field] ?? []))].filter(x => typeof x === 'string' && jp.test(x));
    assert.ok(values.length, field);
    for (const value of values) {
      assert.equal(taxonomyLabel(field, value, 'ja'), value);
      assert.doesNotMatch(taxonomyLabel(field, value, 'en'), jp, field + ': ' + value);
    }
  }
  assert.equal(JSON.stringify(registry), before);
});
test('fallback leaves user-owned/unknown taxonomy and brand values unchanged', () => {
  assert.deepEqual(taxonomyLabels('tags', ['OSS', '監視'], 'en'), ['OSS', 'Monitoring']);
  assert.equal(taxonomyLabel('tags', '個人のタグ', 'en'), '個人のタグ');
  assert.equal(taxonomyLabel('category', 'toString', 'en'), 'toString');
  assert.equal(taxonomyLabel('constructor', '監視', 'en'), '監視');
  assert.equal(taxonomyLabel('domain', undefined, 'en'), undefined);
  assert.equal(taxonomyLabel('product', 'Apache Spark', 'en'), 'Apache Spark');
});

test('category descriptions preserve the Japanese copy and cover every known lead in English', async () => {
  const { CATEGORY_INFO, categoryDescription } = await import('../js/categories.js');
  assert.equal(Object.keys(CATEGORY_INFO).length, 45);
  for (const [key, description] of Object.entries(CATEGORY_INFO)) {
    assert.equal(categoryDescription(key, 'ja'), description);
    assert.doesNotMatch(categoryDescription(key, 'en'), jp);
    assert.ok(categoryDescription(key, 'en').length > 10);
  }
  assert.equal(categoryDescription('toString', 'en'), '');
  assert.equal(categoryDescription('Unrecognized category', 'en'), '');
});

test('comparison topics in every registry edge are translated, including category fallbacks', () => {
  const topics = new Set(registry.flatMap(({ id }) =>
    comparisonCandidates(registry, id).flatMap(candidate => candidate.topics)));
  assert.ok(topics.size > 15);
  assert.ok(topics.has('バッチ・SQL エンジン'));
  assert.ok(topics.has('外部データの取り込みと再開'));
  for (const topic of topics) {
    assert.equal(taxonomyLabel('compare', topic, 'ja'), topic);
    assert.doesNotMatch(taxonomyLabel('compare', topic, 'en'), jp, topic);
  }
  assert.equal(taxonomyLabel('compare', 'バッチ・SQL エンジン', 'en'), 'Batch and SQL Engines');
  assert.equal(taxonomyLabel('compare', '独自の観点', 'en'), '独自の観点');
});
