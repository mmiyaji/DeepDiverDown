import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { respond3DFixture } from './3d-fixture.mjs';

// Optional real-viewer GPU regression test. No API keys or network access.
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(process.env.DDD_TEST_SITE || fileURLToPath(new URL('../../', import.meta.url)));
const origin = 'http://127.0.0.1:8126', model = origin + '/index.html#/m/aurora-3d-fixture/';
const types = {'.html':'text/html','.js':'text/javascript','.json':'application/json','.yaml':'text/plain','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.md':'text/plain'};
const browser = await chromium.launch(process.env.DDD_HW ? { channel:'chromium', args:['--use-angle=d3d11','--enable-webgl'] } :
  {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
  const ctx = await browser.newContext({ viewport:{width:390,height:844}, serviceWorkers:'block', reducedMotion:'no-preference' });
  await ctx.addInitScript(() => {
    localStorage.setItem('ddd.welcome', '1');
    localStorage.setItem('ddd.settings', JSON.stringify({productIntro:false, packetSpeed:0}));
    // Count submitted WebGL draws, not animation-loop callbacks.
    window.qaDraws = 0;
    for (const gl of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) for (const name of
      ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      if (!gl || !Object.hasOwn(gl.prototype, name)) continue;
      const draw = gl.prototype[name];
      gl.prototype[name] = function(...args) { window.qaDraws++; return draw.apply(this,args); };
    }
  });
  await ctx.route('**/*', async route => {
    const u = new URL(route.request().url());
    if (u.origin !== origin) return route.abort();
    if (await respond3DFixture(route,u,root)) return;
    if (!/^\/(?:index\.html$|(?:js|css|models|docs|vendor|assets|icons)\/)/.test(u.pathname)) return route.fulfill({status:404});
    const f = path.resolve(root,'.'+decodeURIComponent(u.pathname));
    if (!f.startsWith(root+path.sep)) return route.abort();
    try {return await route.fulfill({body:await readFile(f),contentType:types[path.extname(f)] || 'application/octet-stream'});}
    catch {return route.fulfill({status:404});}
  });
  const page = await ctx.newPage(), errors = [];
  let visit = 0;
  const openMode = (route) => page.goto((model+route).replace('index.html#','index.html?qa='+(++visit)+'#'));
  page.on('pageerror', e => errors.push(e.message));
  const canvas = page.locator('#view canvas').first();
  const ready = async () => {
    await page.locator('#view .n-3d').first().waitFor({state:'attached'});
    await page.waitForFunction(() => [...document.querySelectorAll('#view .n-3d')].some(n => n.dataset.shown));
    await page.waitForTimeout(800);
  };
  const fingerprint = () => canvas.evaluate(async c => {
    const b = document.createElement('canvas'); b.width=c.width; b.height=c.height;
    const g = b.getContext('2d'); g.drawImage(c,0,0);
    const pixels = g.getImageData(0,0,b.width,b.height).data;
    if (!pixels.some(v => v !== 0)) throw Error('Blank 3D canvas');
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', pixels))).join('.');
  });
  const draws = () => page.evaluate(() => window.qaDraws);
  const quiet = async () => {
    const n = await draws(), shot = await fingerprint(); await page.waitForTimeout(260);
    assert.equal(await draws(), n, 'No idle GPU submissions expected without a minimap');
    assert.equal(await fingerprint(), shot, 'Paused pixels must survive the skipped frame');
    return shot;
  };
  await openMode('struct?d=3&w=impl%3Aaws-aurora-athena'); await ready();
  assert.ok(await draws() > 0); const first = await quiet();
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2); await page.mouse.wheel(0,-170); await page.mouse.move(0,0);
  await ready(); assert.notEqual(await quiet(), first);
  await openMode('scenario?d=3&sc=1&st=0'); await ready();
  const initialized = await page.evaluate(() => {
    const s = window.__ddScene; // exposed by the normal camera diagnostics
    return s.speed === 0 && s.packets.length > 0 && s.packets.every(p => {
      const start = p.seg[0][0];
      return p.meshes[0].position.distanceTo(start) < 0.001 && p.meshes[1].position.distanceTo(start) > 0.01;
    });
  });
  assert.ok(initialized, 'Paused scenario starts on the route, not at the world origin');
  const paused = await quiet();
  // Drive the actual settings control rather than changing the renderer.
  async function setSpeed(key) {
    await page.locator('.more-menu summary').click(); await page.locator('.more-menu [data-act="settings"]').click();
    const slider = page.locator('input[name="packetSpeed"]');
    if (!await slider.isVisible()) {
      const pane = await slider.evaluate(e => e.closest('[data-pane-id]').dataset.paneId);
      await page.locator('.settings-nav [data-pane="'+pane+'"]').click();
    }
    await slider.focus(); await slider.press(key); await page.keyboard.press('Escape');
  }
  await setSpeed('End'); await page.waitForTimeout(180); const moving = await fingerprint();
  await page.waitForTimeout(250); assert.notEqual(await fingerprint(), moving); assert.notEqual(moving, paused);
  await setSpeed('Home'); await ready(); await quiet();
  // Wide mode also restores the cached inset after the GPU context returns.
  await page.setViewportSize({width:1360,height:850});
  await openMode('struct?d=3&w=impl%3Aaws-aurora-athena'); await ready();
  const wide = await fingerprint();
  await canvas.evaluate(c => {
    const read = () => {
      const b = document.createElement('canvas'); b.width = c.width; b.height = c.height;
      const g = b.getContext('2d'); g.drawImage(c,0,0);
      return g.getImageData(0,0,b.width,b.height).data;
    };
    window.qaPixels = read; window.qaBeforeReset = read();
    const inset = document.querySelector('#view .minimap').getBoundingClientRect(), frame = c.getBoundingClientRect();
    window.qaInset = [inset.left-frame.left, inset.top-frame.top, inset.right-frame.left, inset.bottom-frame.top]
      .map(v => Math.round(v*c.width/frame.width));
    const gl = c.getContext('webgl2') || c.getContext('webgl'), ext = gl.getExtension('WEBGL_lose_context');
    if (!ext) throw Error('WEBGL_lose_context unavailable');
    c.addEventListener('webglcontextrestored', () => { window.qaRestored=true; }, {once:true});
    ext.loseContext(); setTimeout(() => ext.restoreContext(), 200);
  });
  await page.waitForFunction(() => window.qaRestored === true); await ready();
  const restored = await fingerprint();
  if (!process.env.DDD_HW) assert.equal(restored, wide, 'Software-rendered diagram and minimap restore pixel for pixel');
  else {
    const diffs = await canvas.evaluate(c => {
      const a = window.qaBeforeReset, b = window.qaPixels(), [l,t,r,bot] = window.qaInset;
      let changed = 0, inset = 0;
      for (let i=0;i<a.length;i+=4) {
        const max = Math.max(...[0,1,2,3].map(k => Math.abs(a[i+k]-b[i+k])));
        if (max <= 8) continue;
        changed++; const x = (i/4)%c.width, y = Math.floor(i/4/c.width);
        if (x >= l && y >= t && x < r && y < bot) inset++;
      }
      return { changedFraction: changed/(a.length/4), inset };
    });
    // Some real drivers sort a few overlapping translucent triangles
    // differently after a reset. The cached minimap must still return.
    assert.ok(diffs.changedFraction < .005); assert.equal(diffs.inset, 0);
  }
  // Browser page zoom changes both CSS viewport size and effective density.
  // Exercise the same resize path with deterministic CDP dimensions.
  const cdp = await ctx.newCDPSession(page);
  for (const [w,h,density] of [[1088,680,1.25],[840,620,3],[1360,850,1]]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width:w,height:h,deviceScaleFactor:density,mobile:false });
    await page.waitForFunction(expected => {
      const c = document.querySelector('#view canvas');
      return Math.abs(c.width/c.clientWidth - expected) < .005;
    }, Math.min(density,2), {timeout:5000});
    assert.ok(await fingerprint());
  }
  // 2D applies additional supersampling when zooming the diagram itself.
  // The 3D density sync must never cancel that independent, user-chosen zoom.
  await openMode('struct?d=2&w=impl%3Aaws-aurora-athena');
  await page.locator('#view .n-card').first().waitFor({state:'attached'});
  const view = page.locator('.diagram-viewport');
  const pane = await view.boundingBox();
  await page.mouse.move(pane.x+pane.width/2,pane.y+pane.height/2);
  await page.mouse.wheel(0,-880);
  await page.waitForFunction(() => {
    const c = document.querySelector('#view canvas');
    return c.width/c.clientWidth > 1.3;
  }, null, {timeout:5000});
  const before2d = await canvas.evaluate(c => c.width/c.clientWidth);
  await page.evaluate(() => window.__ddScene.resize());
  assert.ok(Math.abs(await canvas.evaluate(c => c.width/c.clientWidth) - before2d) < .005);
  assert.deepEqual(errors, []); console.log('3D idle/flow/camera/context, display density and independent 2D zoom: OK');
} finally { await browser.close(); }
