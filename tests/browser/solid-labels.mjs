import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { respond3DFixture } from './3d-fixture.mjs';

// Optional, real WebGL viewer. Set PLAYWRIGHT_MODULE to a local installation.
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = process.env.DDD_TEST_SITE || fileURLToPath(new URL('../../', import.meta.url)), origin = 'http://127.0.0.1:8125';
const mime = { '.html':'text/html', '.js':'text/javascript', '.json':'application/json', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2', '.yaml':'text/plain', '.md':'text/plain' };
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const errors = [];

async function settled(page) {
  await page.waitForFunction(() => [...document.querySelectorAll('#view .n-3d')].some(el => el.dataset.shown) &&
    [...document.querySelectorAll('#view img')].every(i => i.complete) && document.fonts.status === 'loaded');
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}
async function check(page) {
  const stats = await page.evaluate(() => {
    const frame = document.querySelector('#view').getBoundingClientRect();
    const visible = sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && getComputedStyle(e).visibility === 'visible');
    const labels = visible('#view .n-3d'), controls = visible('#hint,#flow-controls,#bb-max,.edge-handle,#view .abbr[data-icon],#view .t-lbl,#view .g-lbl');
    const nearby = (r, c) => r.left < c.right - 0.5 && r.right > c.left + 0.5 && r.top < c.bottom - 0.5 && r.bottom > c.top + 0.5;
    const problems = [];
    for (const [i, label] of labels.entries()) {
      const r = label.getBoundingClientRect();
      if (r.left < frame.left || r.right > frame.right || r.top < frame.top || r.bottom > frame.bottom) problems.push([label.dataset.node, 'clipped']);
      for (const other of [...labels.slice(i + 1), ...controls]) {
        if (nearby(r, other.getBoundingClientRect())) problems.push([label.dataset.node, other.className]);
      }
    }
    const floors = visible('#view .t-3d');
    const overlay = visible('#hint,#flow-controls,#bb-max,.edge-handle,.minimap');
    for (const top of floors) {
      const r = top.getBoundingClientRect();
      if (r.left < frame.left-0.5 || r.right > frame.right+0.5 || r.top < frame.top-0.5 || r.bottom > frame.bottom+0.5 ||
          overlay.some(el => nearby(r, el.getBoundingClientRect()))) problems.push([top.textContent, 'floor vs viewport/chrome']);
    }
    return { ids: labels.map(e => e.dataset.node), compact: labels.filter(e => e.hasAttribute('data-compact-name')).length,
      relocatedFloors: floors.filter(e => e.style.getPropertyValue('--leader-x')).length, problems };
  });
  assert.deepEqual(stats.problems, []); return stats;
}
// Check every rendered frame of a real drag, not just the settled state.
async function checkMovingFloorCallouts(page) {
  const before = await page.evaluate(() => {
    const s = window.__ddScene, m = window.qaFloorMotion = { max:0, count:0 };
    const observe = () => {
      const frame = s.labels.domElement.getBoundingClientRect();
      for (const {el,point} of s.floorTracks) {
        if (getComputedStyle(el).visibility !== 'visible') continue;
        const r = el.getBoundingClientRect(), d = +el.dataset.labelOffset, p = point.clone().project(s.camera);
        const x = (r.left+r.right)/2 + parseFloat(el.style.getPropertyValue('--leader-x'));
        const y = (d > 0 ? r.top : r.bottom) - d;
        m.max = Math.max(m.max, Math.hypot(x-frame.left-(p.x+1)*frame.width/2, y-frame.top-(1-p.y)*frame.height/2));
        m.count++;
      }
      if (!m.done) requestAnimationFrame(observe);
    };
    requestAnimationFrame(observe); return s.getView();
  });
  // Starting on readable text must not steal orbit/drag from the canvas.
  const {x,y} = await page.locator('#view .n-3d').evaluateAll(es => {
    const e = es.find(n => getComputedStyle(n).visibility !== 'hidden' && n.style.translate);
    const r = e.getBoundingClientRect(); return { x:(r.left+r.right)/2, y:(r.top+r.bottom)/2 };
  });
  await page.mouse.move(x,y); await page.mouse.down();
  for (let i=1; i<=8; i++) { await page.mouse.move(x+i*6,y+i*2); await page.waitForTimeout(22); }
  await page.mouse.up(); await page.mouse.move(0,0); await page.waitForTimeout(300);
  const motion = await page.evaluate(() => { window.qaFloorMotion.done = true; return { ...window.qaFloorMotion, view:window.__ddScene.getView() }; });
  assert.notDeepEqual(motion.view, before); assert.ok(motion.count > 2);
  assert.equal(await page.locator('#view .n-3d[data-selected]').count(), 0);
  assert.ok(motion.max < 1.5, 'Moving leader must remain attached to its chosen floor edge: '+motion.max);
}

try {
  for (const [model, impl, width, scheme] of [
    ['aurora-3d-fixture', 'aws-aurora-athena', 1360, 'light'],
    ['aurora-3d-fixture', 'aws-aurora-athena', 390, 'light'],
    ['spark-streaming', 'aws-eks-spark', 1360, 'dark'],
  ]) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', hasTouch:width === 390, viewport: { width, height: width < 500 ? 844 : 850 }, colorScheme: scheme });
    await ctx.addInitScript(() => { localStorage.setItem('ddd.welcome', '1'); localStorage.setItem('ddd.settings', JSON.stringify({ productIntro:false })); });
    await ctx.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (await respond3DFixture(route,url,root)) return;
      if (!/^\/(?:index\.html$|(?:js|css|models|docs|vendor|assets|icons)\/)/.test(url.pathname)) return route.fulfill({status:404});
      const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      if (!file.startsWith(path.resolve(root) + path.sep)) return route.abort();
      try { return await route.fulfill({ body:await readFile(file), contentType:mime[path.extname(file)] || 'application/octet-stream' }); }
      catch { return route.fulfill({status:404}); }
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => {if (msg.type() === 'error' && !msg.text().includes('404')) console.error(msg.text());});
    const url = origin + '/index.html#/m/' + model + '/struct?w=impl%3A' + impl;
    await page.goto(url); await settled(page);
    const stats = await check(page);
    assert.ok(stats.ids.length > 0);
    if (model.startsWith('aurora')) {
      assert.ok(stats.ids.includes('am-aurora')); // keep the main service's original one-line name.
      assert.ok(stats.compact > 0); // at least one additional, anchored callout.
      // Tap or click the text of a displaced name, not its underlying mesh.
      const target = await page.locator('#view .n-3d').evaluateAll(es => {
        for (const n of es) {
          if (getComputedStyle(n).visibility !== 'visible' || !n.style.translate) continue;
          const r = n.getBoundingClientRect(), x = (r.left+r.right)/2, y = (r.top+r.bottom)/2;
          if (document.elementFromPoint(x,y)?.tagName === 'CANVAS') return {x,y,id:n.dataset.node};
        }
      });
      assert.ok(target);
      // A transition clone has the old labels' appearance, but isn't live.
      const ghostSafe = await page.evaluate(({x,y,id}) => {
        const s=window.__ddScene, layer=s.labels.domElement, old=layer.cloneNode(true);
        old.inert=true; old.setAttribute('aria-hidden','true'); layer.after(old);
        const label=s.solidNameAt(x,y);
        const visible=label?.parentElement === layer && label.dataset.node === id;
        const previous=label?.style.visibility;
        try {
          if (label) label.style.visibility='hidden';
          return visible && !s.solidNameAt(x,y);
        } finally { if (label) label.style.visibility=previous; old.remove(); }
      },target);
      assert.ok(ghostSafe);
      if (width === 390) await page.touchscreen.tap(target.x,target.y);
      else {
        await page.mouse.move(target.x,target.y); await page.waitForTimeout(250);
        assert.equal(await page.locator('#view canvas').first().evaluate(c=>c.style.cursor),'pointer');
        await page.mouse.click(target.x,target.y);
      }
      await page.waitForFunction(id => document.querySelector('#view .n-3d[data-selected]')?.dataset.node === id, target.id);
      await page.goto(url.replace('index.html#','index.html?qa=pick-reset#')); await settled(page);
      if (width === 390) {
        assert.ok(stats.relocatedFloors > 0);
        await checkMovingFloorCallouts(page);
        await page.reload(); await settled(page);
      }
    }
    console.log(model, width, scheme, stats.ids.length + ' names, ' + stats.compact + ' supplemental');
    assert.equal(await page.locator('#view .n-trace-end').count(), 0);
    if (model.startsWith('aurora')) {
      // The SQL client sends this implementation edge to Athena. Only these two
      // labels gain roles and selecting the other endpoint must not reverse them.
      await page.goto(url.replace('index.html#', 'index.html?qa=edge-ends#') + '&s=am-athena&edge=am-query');
      const from = page.locator('#view .n-3d[data-node="am-sql"][data-edge-end="from"]');
      const to = page.locator('#view .n-3d[data-node="am-athena"][data-edge-end="to"]');
      await from.waitFor(); await to.waitFor();
      assert.equal(await from.locator('.n-trace-end').innerText(), '始点');
      assert.equal(await to.locator('.n-trace-end').innerText(), '終点');
      assert.equal(await page.locator('#view .n-trace-end').count(), 2);
      await check(page);
      if (width === 1360) {
        await page.locator('.more-menu summary').click();
        const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-act="svg"]').click()]);
        const svg = await readFile(await download.path(), 'utf8');
        assert.match(svg, />始点</); assert.match(svg, />終点</);
        assert.doesNotMatch(svg, /(?:NaN|Infinity)/);
        // Hiding either end's floor must remove both direction tags. Restore it
        // through the same control to check that the selected route comes back.
        const menu = page.locator('summary:has(#opts-cur)');
        if (!await page.locator('#floors').isVisible()) await menu.click();
        const floor = page.locator('#floors label').filter({hasText:'利用者・外部'}).locator('input');
        await floor.click();
        await page.waitForFunction(() => !document.querySelector('#view .n-trace-end'));
        await floor.click();
        await from.waitFor(); await to.waitFor();
        if (await page.locator('#floors').isVisible()) await menu.click();
      }
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('#view .n-trace-end'));
      await settled(page);
    }
    if (width === 1360 && model.startsWith('aurora')) {
      // Real pointer on a component: its name wins, then the hover state clears on leave.
      const marks = await page.locator('#view .abbr').evaluateAll(els => els.filter(e => getComputedStyle(e).visibility === 'visible')
        .map(e => { const r=e.getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2]; }));
      let hovered;
      for (const [x, y] of marks) {
        await page.mouse.move(x, y);
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        hovered = await page.locator('#view .n-3d[data-hovered]').first().getAttribute('data-node', { timeout:200 }).catch(() => null);
        if (hovered) break;
      }
      assert.ok(hovered);
      assert.ok(await page.locator('#view .n-3d[data-hovered]').first().isVisible());
      await page.mouse.move(0, 0);
      await page.waitForFunction(() => !document.querySelector('#view .n-3d[data-hovered]'));
      for (const format of ['svg', 'png']) {
        const item = page.locator('[data-act="' + format + '"]');
        if (!await item.isVisible()) await page.locator('.more-menu summary').click();
        const [download] = await Promise.all([page.waitForEvent('download', { timeout:10000 }), item.click()]);
        const file = await readFile(await download.path());
        console.log(format + ' export', file.length + ' bytes');
        if (format === 'png') assert.equal(file.subarray(1, 4).toString(), 'PNG');
        else { assert.match(file.toString(), /<svg/); assert.doesNotMatch(file.toString(), /(?:NaN|Infinity|>始点<|>終点<)/); }
      }
      const box = await page.locator('#view canvas').first().boundingBox();
      const x = box.x + box.width * 0.35, y = box.y + box.height * 0.35;
      await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x+52,y+19,{steps:5}); await page.mouse.up();
      await page.mouse.wheel(0,-180); await page.mouse.move(0,0); await page.waitForTimeout(1100);
      await check(page);
      await page.goto(url.replace('index.html#', 'index.html?qa=selected-name#') + '&s=am-integration'); await settled(page);
      const selected = page.locator('#view .n-3d[data-node="am-integration"][data-selected]');
      await selected.waitFor({state:'visible',timeout:8000}); await check(page);
      await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('#view .n-3d[data-selected]'));
      await page.keyboard.press('d'); const card = page.locator('#view .n-card').first(); await card.waitFor();
      assert.equal(await page.locator('#view [data-compact-name]').count(), 0);
      await card.focus(); await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.querySelector('#view .n-card[data-selected]'));
      // Search a canonical node using the viewer's keyboard shortcut, while in 3D.
      await page.goto(origin + '/index.html?qa=search-model#/m/' + model + '/struct?d=3'); await settled(page);
      await page.keyboard.press('/');
      const search = page.locator('#q');
      await search.fill('integrations_metadata'); await page.locator('#qres .hit').first().waitFor();
      await search.press('Enter'); await page.locator('#view .n-3d[data-selected]').first().waitFor();
      // Search animates the camera for 450ms; test the settled projection, not an in-motion frame.
      await page.waitForTimeout(800);
      await check(page);
      await page.goto(origin+'/index.html?qa=label-drill#/m/apache-iceberg/struct?d=3'); await settled(page);
      const metadata = page.locator('#view .n-3d[data-node="metadata"]'); await metadata.waitFor();
      const r = await metadata.boundingBox(); await page.mouse.dblclick(r.x+r.width/2, r.y+r.height/2);
      await page.waitForURL(/#\/m\/iceberg-catalog-read\/struct/);
    }
    await ctx.close();
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
