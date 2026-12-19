import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { respond3DFixture } from './3d-fixture.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(process.env.DDD_TEST_SITE || fileURLToPath(new URL('../../', import.meta.url)));
const origin = 'http://127.0.0.1:8127';
const types = {'.html':'text/html','.js':'text/javascript','.json':'application/json','.yaml':'text/plain','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.md':'text/plain'};
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE, args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const ctx = await browser.newContext({locale:'ja-JP',viewport:{width,height},hasTouch:width < 500,serviceWorkers:'block'});
    await ctx.addInitScript(() => {
      localStorage.setItem('ddd.welcome','1');
      localStorage.setItem('ddd.settings',JSON.stringify({productIntro:false}));
    });
    await ctx.route('**/*', async route => {
      const u = new URL(route.request().url());
      if (u.origin !== origin) return route.abort();
      if (await respond3DFixture(route, u, root)) return;
      const file = path.resolve(root, '.' + decodeURIComponent(u.pathname));
      if (!file.startsWith(root + path.sep)) return route.abort();
      try { return await route.fulfill({ body:await readFile(file),contentType:types[path.extname(file)] || 'application/octet-stream' }); }
      catch { return route.fulfill({ status:404 }); }
    });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const heading = () => page.locator('h1').first().textContent();
    const locale = () => page.locator('html').getAttribute('lang');
    const withinHeader = async () => {
      const r = await page.locator('header [data-ui-language]').boundingBox();
      assert.ok(r && r.x >= 0 && r.x + r.width <= width + 1, 'language control escaped viewport');
    };
    await page.goto(origin + '/home.html');
    assert.equal(await locale(), 'ja');
    await page.locator('#notice [data-lang="en"]').click();
    await page.getByRole('heading', {name:'Before you continue', exact:true}).waitFor();
    await page.locator('#accept-notice').click();
    assert.equal(await heading(), 'Architecture diagrams');
    await withinHeader();
    await page.locator('#search').fill('Spark');
    await page.locator('header [data-lang="ja"]').click();
    assert.equal(await heading(), '構成図一覧');
    assert.equal(await page.locator('#search').inputValue(), 'Spark');
    await page.locator('header [data-lang="en"]').click();
    assert.equal(await page.locator('header [data-lang="en"]').getAttribute('aria-pressed'), 'true');
    await page.reload();
    await page.locator('header [data-lang="en"]').waitFor();
    assert.equal(await locale(), 'en');
    await withinHeader();

    const hash = '#/m/aurora-3d-fixture/struct?d=2';
    await page.goto(origin + '/index.html' + hash);
    await page.waitForFunction(() => document.querySelector('#viewer-loading').hidden);
    assert.equal(await locale(), 'en');
    await withinHeader();
    assert.equal(await page.locator('#mode-cur').textContent(), 'Structure');
    assert.equal(await page.locator('.tb-group [data-dimension="2"]').textContent(), '2D connections');
    const title = await page.locator('#viewer-title').textContent();
    assert.ok(title);
    await page.locator('header [data-lang="ja"]').click();
    assert.equal(await page.locator('#mode-cur').textContent(), '構造');
    assert.equal(await page.locator('#view').getAttribute('data-projection'), '2');
    assert.equal(await page.locator('#viewer-title').textContent(), title);
    assert.equal(new URL(page.url()).hash, hash);
    await page.locator('header [data-lang="en"]').click();
    await page.locator('header .more-menu > summary').click();
    await page.locator('header [data-act="settings"]').click();
    await page.locator('#settings').waitFor();
    assert.equal(await page.locator('#modal-title').textContent(), 'Settings');
    assert.equal(await page.locator('.settings-nav [data-pane="controls"] span').textContent(), 'Actions');
    await page.locator('#modal .close').click();
    await page.locator('[data-dimension="3"]').click();
    await page.waitForFunction(() => document.querySelector('#view').dataset.projection === '3');
    await page.locator('#file').setInputFiles({ name:'broken.yaml', mimeType:'text/yaml', buffer:Buffer.from('name: Test\ntiers: []\nnodes: {}\nlinks: []') });
    await page.getByText('Missing tiers (floors).', {exact:true}).waitFor();
    await page.locator('#modal .close').click();
    const userYaml = 'name: ユーザー独自の図\ntiers: [{id: custom, label: 独自の層}]\nnodes: {}\nlinks: []\n';
    await page.locator('#file').setInputFiles({ name:'custom.yaml', mimeType:'text/yaml', buffer:Buffer.from(userYaml) });
    const localHeading = page.getByRole('heading',{name:'ユーザー独自の図',exact:true,level:1});
    await localHeading.waitFor();
    await page.locator('header [data-lang="ja"]').click();
    await localHeading.waitFor();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('ddd.local'))[0].yaml), userYaml);
    await page.locator('header [data-lang="en"]').click();
    await page.locator('header .more-menu > summary').click();
    const reportEvent = page.waitForEvent('download');
    await page.locator('header [data-act="report"]').click();
    const report = await readFile(await (await reportEvent).path(), 'utf8');
    assert.match(report, /^# ユーザー独自の図 Review Report/m);
    assert.match(report, /^## Checks$/m);
    for (const [file, label] of [['research','Reference research'],['objects','Diagram objects'],['knowledge-graph','Knowledge graph'],['about','About']]) {
      await page.goto(origin + '/' + file + '.html');
      await page.locator('header [data-lang="en"]').waitFor();
      assert.equal(await locale(), 'en');
      assert.equal(await heading(), label);
      await withinHeader();
    }
    assert.deepEqual(errors, []);
    await ctx.close();
    console.log(width + 'px: notice, headers, locale persistence, model and projection, navigation OK');
  }
} finally {
  await browser.close();
}
