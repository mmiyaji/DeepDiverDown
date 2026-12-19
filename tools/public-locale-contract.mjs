import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import yaml from 'js-yaml';

export function assertLocaleAsset(file, source, localized) {
  const check = (ok, message) => { if (!ok) throw new Error(`Invalid English asset ${file}: ${message}`); };
  check(localized.trim() && !/^\s*(?:<!doctype\s+html|<html\b)/i.test(localized), 'missing content or HTML fallback');
  if (file === 'models/registry.json') {
    const original = JSON.parse(source), rows = JSON.parse(localized);
    check(Array.isArray(rows) && isDeepStrictEqual(rows.map(r => r.id), original.map(r => r.id)), 'reference IDs or order differ');
    check(rows.every((row, i) => row.actual === false && !Object.hasOwn(row, 'compare') &&
      isDeepStrictEqual(row.reference, original[i].reference)), 'reference path, compare or actual differs');
  } else if (file === 'models/research-index.json') {
    const original = JSON.parse(source), value = JSON.parse(localized);
    const targets = v => v.entries?.map(({ id, documents }) => ({ id, documents }));
    check(Array.isArray(value.entries) && isDeepStrictEqual(targets(original), targets(value)), 'research IDs or document targets differ');
  } else if (file.endsWith('.yaml')) {
    const original = yaml.load(source), value = yaml.load(localized);
    check(value && typeof value === 'object' && !Array.isArray(value), 'expected a YAML model object');
    if (original.id !== undefined) check(value.id === original.id, 'model ID differs');
  }
}

// Reserved names belong to the isolated bilingual QA builder, never main.
const draftNames = new Set(['draft-manifest.json', 'draft-preview-only.json', 'ddd-draft-review.css']);
export function assertNoDraftPaths(root, paths) {
  for (const file of paths) {
    if (draftNames.has(path.basename(file).toLowerCase()) && fs.existsSync(path.join(root, file))) {
      throw new Error(`Draft payload is not allowed in a production build: ${file}`);
    }
  }
}

export function assertProductionLocaleManifest(manifest) {
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest) ||
      !isDeepStrictEqual(Object.keys(manifest).sort(), ['files', 'sourceSha256'])) {
    throw new Error('Production English manifest must contain only files and sourceSha256');
  }
}

export function assertNoDraftBootstrap(root, pages) {
  const text = file => fs.readFileSync(path.join(root, file), 'utf8');
  if (text('js/localized-assets.js').includes('locales/en/draft-manifest.json')) {
    throw new Error('Draft locale bootstrap is not allowed in a production build');
  }
  for (const page of pages) {
    if (/<[a-z][^>]*\sid\s*=\s*["']ddd-draft-review["']/i.test(text(page))) {
      throw new Error(`Draft banner is not allowed in a production build: ${page}`);
    }
  }
}
