import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertLocaleAsset as check, assertNoDraftBootstrap, assertNoDraftPaths, assertProductionLocaleManifest } from '../tools/public-locale-contract.mjs';
const pack = data => JSON.stringify(data);
const row = { id: 'spark', name: 'Apache Spark の図', actual: false, reference: { file: 'models/spark/model.yaml' } };
test('locale registry preserves exact public IDs and cannot restore drafts or comparisons', () => {
  const file = 'models/registry.json', source = pack([row]);
  assert.doesNotThrow(() => check(file, source, pack([{ ...row, name: 'Spark diagram' }])));
  assert.throws(() => check(file, source, pack([row, { ...row, id: 'unpublished' }])), /IDs or order/);
  assert.throws(() => check(file, source, pack([{ ...row, compare: false }])), /compare or actual/);
  assert.throws(() => check(file, source, pack([{ ...row, actual: true }])), /compare or actual/);
  assert.throws(() => check(file, source, pack([{ ...row, reference: { file: 'hidden.yaml' } }])), /reference path/);
});
test('localized article targets and model identity remain unchanged', () => {
  const f = 'models/research-index.json', source = pack({ entries: [{ id: 'spark', documents: ['docs/reference-spark.md'] }] });
  assert.throws(() => check(f, source, pack({ entries: [{ id: 'spark', documents: ['docs/private.md'] }] })), /document targets/);
  assert.doesNotThrow(() => check(f, source, source));
  assert.doesNotThrow(() => check('models/spark/model.yaml', 'id: spark\nlabel: 元', 'id: spark\nlabel: Spark'));
  assert.throws(() => check('models/spark/model.yaml', 'id: spark', '[not-a-model]'), /model object/);
  assert.throws(() => check('models/spark/model.yaml', 'id: spark', 'id: draft'), /model ID/);
});
test('200 OK HTML fallback is invalid for every listed locale asset kind', () => {
  for (const file of ['docs/reference-spark.md', 'models/spark/model.yaml', 'models/registry.json'])
    assert.throws(() => check(file, '', '\n <!doctype html><html>Home</html>'), /HTML fallback/);
});

test('production English manifest accepts only the established two keys', () => {
  const manifest = { files: [], sourceSha256: {} };
  assert.doesNotThrow(() => assertProductionLocaleManifest(manifest));
  for (const qaDraft of [true, false, null]) {
    assert.throws(() => assertProductionLocaleManifest({ ...manifest, qaDraft }), /Production English manifest/);
  }
  assert.throws(() => assertProductionLocaleManifest({ ...manifest, reviewed: true }), /Production English manifest/);
  for (const invalid of [null, [], {}, { files: [] }]) {
    assert.throws(() => assertProductionLocaleManifest(invalid), /Production English manifest/);
  }
});

test('production draft-path and bootstrap checks cover reserved artifacts, not authored prose', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ddd-locale-contract-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (rel, body) => {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, body);
  };
  const pages = ['index.html'];
  const loader = 'js/localized-assets.js';
  write(loader, "fetch('locales/en/manifest.json');");
  write('index.html', '<p>Draft under review</p>');
  write('docs/category-example.md', 'Discussing qaDraft, draft-manifest.json, and DRAFT-PREVIEW-ONLY.json as examples.');
  assert.doesNotThrow(() => assertNoDraftBootstrap(root, pages));
  assert.doesNotThrow(() => assertNoDraftPaths(root, ['docs/category-example.md', 'DRAFT-PREVIEW-ONLY.json']));
  for (const reserved of ['DRAFT-PREVIEW-ONLY.json', 'locales/en/draft-manifest.json', 'css/nested/ddd-draft-review.css']) {
    write(reserved, '{}');
    assert.throws(() => assertNoDraftPaths(root, [reserved]), /Draft payload/);
  }
  write(loader, "fetch('locales/en/draft-manifest.json');");
  assert.throws(() => assertNoDraftBootstrap(root, pages), /Draft locale bootstrap/);
  write(loader, "fetch('locales/en/manifest.json');");
  write('index.html', "<aside id = 'ddd-draft-review'>Draft under review</aside>");
  assert.throws(() => assertNoDraftBootstrap(root, pages), /Draft banner/);
});
