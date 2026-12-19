import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { verifyPublicEnglish } from '../tools/verify-public-english.mjs';

test('validates release-shaped bytes and rejects stale, unreviewed and preview output', () => {
  const root = fs.mkdtempSync(path.join(tmpdir(), 'ddd-release-test-'));
  const put = (file, contents) => {
    const dest = path.join(root, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, contents);
  };
  const sha = s => createHash('sha256').update(s).digest('hex');
  const paths = ['models/registry.json','models/research-index.json',...Array.from({length:573}, (_, i) => 'docs/reference-test-' + i + '.md')];
  const reviewed = Object.fromEntries(paths.map(p => [p, {sourceSha256:sha('S'+p),englishSha256:sha('E'+p)}]));
  const manifest = { files:paths,sourceSha256:Object.fromEntries(paths.map(p => [p, reviewed[p].sourceSha256])) };
  const manifestPath = 'locales/en/manifest.json', writeManifest = value => put(manifestPath, JSON.stringify(value));
  try {
    for (const p of paths) { put(p,'S'+p);put('locales/en/'+p,'E'+p); }
    writeManifest(manifest);
    assert.deepEqual(verifyPublicEnglish(root, reviewed), {assets:575});
    const p = paths[1];
    put('locales/en/'+p, 'different');
    assert.throws(() => verifyPublicEnglish(root, reviewed), /Unreviewed English bytes/);
    put('locales/en/'+p, 'E'+p);
    put(p, 'different');
    assert.throws(() => verifyPublicEnglish(root, reviewed), /Unreviewed source bytes/);
    put(p, 'S'+p);
    writeManifest({...manifest, qaDraft:false});
    assert.throws(() => verifyPublicEnglish(root, reviewed), /manifest schema/);
    writeManifest(manifest);
    const missing = {...reviewed};
    delete missing[p];
    assert.throws(() => verifyPublicEnglish(root, missing), /reviewed paths/);
    put('js/nested/draft-bootstrap.js','draft marker');
    assert.throws(() => verifyPublicEnglish(root, reviewed), /Draft artifact/);
    fs.unlinkSync(path.join(root,'js/nested/draft-bootstrap.js'));
    put('locales/en/extra.md','unexpected');
    assert.throws(() => verifyPublicEnglish(root, reviewed), /Unexpected locale paths/);
  } finally {
    fs.rmSync(root, {recursive:true,force:true});
  }
});
