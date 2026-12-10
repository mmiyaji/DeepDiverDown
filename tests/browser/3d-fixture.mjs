import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Geometry-only fixture for 3D browser tests. It is not part of the public model catalog.
const id = 'aurora-3d-fixture';
const model = await readFile(new URL('./3d-fixture.json', import.meta.url), 'utf8');
export async function respond3DFixture(route, url, root) {
  if (url.pathname === '/models/' + id + '/model.yaml') {
    await route.fulfill({ body:model, contentType:'text/plain' }); return true;
  }
  if (url.pathname === '/models/registry.json') {
    const registry = JSON.parse(await readFile(path.join(root,'models/registry.json'),'utf8'));
    registry.push({id, name:'3D 表示と操作のテスト', reference:{kind:'technical', category:'data-lakehouse'}});
    await route.fulfill({json:registry}); return true;
  }
  return false;
}
