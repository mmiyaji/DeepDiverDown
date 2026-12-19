#!/usr/bin/env node
// Assemble a reference-only static site into a new, explicitly specified directory.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { copyPublicIcons } from './public-icons.mjs';
import { CATEGORY_DOCS } from '../js/categories.js';
import { assertLocaleAsset, assertNoDraftBootstrap, assertNoDraftPaths, assertProductionLocaleManifest } from './public-locale-contract.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv[2];
if (!arg) throw new Error('Usage: node tools/build-public.mjs <new-output-directory>');
const out = path.resolve(arg);
const requireIcons = process.argv.includes('--require-icons');
const requireEnglish = process.argv.includes('--require-english');
const pages = ['index.html', 'home.html', 'research.html', 'knowledge-graph.html', 'objects.html', 'about.html'];
if (requireEnglish) {
  assertNoDraftPaths(root, ['DRAFT-PREVIEW-ONLY.json', 'ddd-draft-review.css', 'locales/en/draft-manifest.json']);
  assertNoDraftBootstrap(root, pages);
}
if (out === root || fs.existsSync(out)) throw new Error('Output must be a new directory');
fs.mkdirSync(out, { recursive: true });
function copy(rel) {
  const src = path.join(root, rel), dest = path.join(out, rel);
  if (!fs.existsSync(src)) throw new Error(`Missing public asset: ${rel}`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(src, dest, { recursive: true });
}
for (const file of [...pages, 'brand-mark.svg', 'css', 'js', 'vendor', 'docs/object-samples']) copy(file);
const iconCount = copyPublicIcons(root, out, { required: requireIcons });
console.log(`Prepared ${iconCount} official icon mappings`);
const registry = JSON.parse(fs.readFileSync(path.join(root, 'models/registry.json'), 'utf8')).filter(e => e.reference);
if (!registry.length) throw new Error('No reference models found');
for (const entry of registry) {
  if (!/^[a-z0-9-]+$/.test(entry.id)) throw new Error('Invalid reference ID');
  copy(`models/${entry.id}/model.yaml`);
  const doc = `docs/reference-${entry.id}.md`;
  if (fs.existsSync(path.join(root, doc))) copy(doc);
}
if (fs.existsSync(path.join(root, 'models/oss-stats.json'))) copy('models/oss-stats.json');
for (const doc of ['docs/reference-modern-data-stack-candidates.md']) if (fs.existsSync(path.join(root, doc))) copy(doc);
copy('docs/reference-agent-storage-strategy.md');
for (const slug of new Set(Object.values(CATEGORY_DOCS))) {
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error('Invalid category document ID');
  copy(`docs/category-${slug}.md`);
}
const publicRegistry = registry.map(({ actual, compare, ...entry }) => ({ ...entry, actual: false }));
fs.writeFileSync(path.join(out, 'models/registry.json'), JSON.stringify(publicRegistry, null, 2) + '\n');
const index = JSON.parse(fs.readFileSync(path.join(root, 'models/research-index.json'), 'utf8'));
const ids = new Set(registry.map(entry => entry.id));
index.entries = index.entries.filter(entry => ids.has(entry.id)).map(entry => ({ ...entry, documents: (entry.documents || []).filter(doc => /^docs\/reference-[a-z0-9-]+\.md$/.test(doc) && fs.existsSync(path.join(out, doc))) }));
fs.writeFileSync(path.join(out, 'models/research-index.json'), JSON.stringify(index, null, 2) + '\n');
const manifestPath = 'locales/en/manifest.json';
const expectedEnglish = [
  'models/registry.json', 'models/research-index.json',
  ...registry.map(entry => `models/${entry.id}/model.yaml`),
  ...fs.readdirSync(path.join(out, 'docs'))
    .filter(file => /^[a-z0-9-]+\.md$/.test(file))
    .map(file => `docs/${file}`),
].sort();
if (fs.existsSync(path.join(root, manifestPath))) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, manifestPath), 'utf8'));
  assertProductionLocaleManifest(manifest);
  const { files, sourceSha256 } = manifest;
  if (!Array.isArray(files) || files.some(file => typeof file !== 'string') ||
      JSON.stringify([...files].sort()) !== JSON.stringify(expectedEnglish)) {
    throw new Error('English manifest must match the built-in public content exactly');
  }
  if (!sourceSha256 || typeof sourceSha256 !== 'object' ||
      JSON.stringify(Object.keys(sourceSha256).sort()) !== JSON.stringify(expectedEnglish)) {
    throw new Error('English manifest must record a source revision for every public asset');
  }
  for (const file of expectedEnglish) {
    const source = fs.readFileSync(path.join(out, file));
    const actual = createHash('sha256').update(source).digest('hex');
    if (sourceSha256[file] !== actual) throw new Error(`English source revision differs: ${file}`);
    const localized = fs.readFileSync(path.join(root, 'locales/en', file), 'utf8');
    assertLocaleAsset(file, source.toString('utf8'), localized);
    copy(`locales/en/${file}`);
  }
  copy(manifestPath);
  console.log(`Prepared ${expectedEnglish.length} English content assets`);
} else if (requireEnglish) {
  throw new Error('English content is required for publication, but the manifest is missing');
}
if (requireEnglish) assertNoDraftPaths(out, fs.readdirSync(out, { recursive: true }));
fs.writeFileSync(path.join(out, '_headers'), "/*\n  Cache-Control: public, max-age=0, must-revalidate\n  X-Content-Type-Options: nosniff\n/*.md\n  Content-Type: text/plain; charset=utf-8\n/*.yaml\n  Content-Type: text/plain; charset=utf-8\n/icons/*\n  Content-Security-Policy: default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox\n");
console.log(`Prepared ${registry.length} references in ${out}`);
