#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const filePattern = /^(?:docs\/(?:category|reference)-[a-z0-9-]+\.md|models\/(?:registry\.json|research-index\.json|[a-z0-9-]+\/model\.yaml))$/;
const draftArtifact = /(?:^|\/)(?:draft-manifest\.json|draft-bootstrap\.js|draft-banner\.js|ddd-draft-review\.css|DRAFT-PREVIEW-ONLY\.json)$/i;
const hashPattern = /^[a-f\d]{64}$/;
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const readJSON = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const names = value => Object.keys(value).sort();
function files(root, dir = root) {
  return fs.readdirSync(dir, {withFileTypes:true}).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return files(root, full);
    assert(entry.isFile(), 'Unexpected non-regular release path: ' + full);
    return [path.relative(root, full).split(path.sep).join('/')];
  }).sort();
}

export function verifyPublicEnglish(root, reviewed) {
  const all = files(root);
  assert(!all.some(file => draftArtifact.test(file)), 'Draft artifact in strict output');
  const originals = all.filter(file => filePattern.test(file));
  assert.equal(originals.length, 575, 'Unexpected public localization coverage; re-review scope');
  const base = path.join(root, 'locales', 'en');
  const manifest = readJSON(path.join(base, 'manifest.json'));
  assert.deepEqual(names(manifest), ['files', 'sourceSha256'], 'Production manifest schema mismatch');
  assert.deepEqual([...manifest.files].sort(), originals, 'Production manifest file list mismatch');
  assert.deepEqual(names(manifest.sourceSha256), originals, 'Production source hash names mismatch');
  assert.deepEqual(names(reviewed), originals, 'Missing or extra independently reviewed paths');
  assert.deepEqual(all.filter(file => file.startsWith('locales/')), [
    ...originals.map(file => 'locales/en/' + file), 'locales/en/manifest.json',
  ].sort(), 'Unexpected locale paths in production output');
  for (const file of originals) {
    const record = reviewed[file];
    assert.deepEqual(names(record), ['englishSha256', 'sourceSha256'], 'Invalid review record: ' + file);
    assert(hashPattern.test(record.sourceSha256) && hashPattern.test(record.englishSha256), 'Invalid reviewed SHA-256: ' + file);
    assert.equal(hash(path.join(root, file)), record.sourceSha256, 'Unreviewed source bytes: ' + file);
    assert.equal(manifest.sourceSha256[file], record.sourceSha256, 'Stale English source binding: ' + file);
    assert.equal(hash(path.join(base, file)), record.englishSha256, 'Unreviewed English bytes: ' + file);
  }
  return {assets: originals.length};
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [dist, reviewed, ...extra] = process.argv.slice(2);
  assert(dist && reviewed && !extra.length, 'Usage: verify-public-english.mjs <strict-dist> <independent-review-record.json>');
  console.log(JSON.stringify(verifyPublicEnglish(dist, readJSON(reviewed))));
}
