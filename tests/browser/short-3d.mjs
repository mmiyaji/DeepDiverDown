import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { respond3DFixture } from './3d-fixture.mjs';

// Optional real-browser verification: the short CSS viewport is also what a
// 1360×850 browser window exposes to the page at 250% desktop browser zoom.
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(process.env.DDD_TEST_SITE || fileURLToPath(new URL('../../', import.meta.url)));
const origin = 'http://127.0.0.1:8127';
const hash = '#/m/aurora-3d-fixture/struct?d=3&w=impl%3Aaws-aurora-athena';
const types = {'.html':'text/html','.js':'text/javascript','.json':'application/json','.yaml':'text/plain','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.md':'text/plain'};
const browser = await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
  const ctx = await browser.newContext({viewport:{width:1360,height:850},serviceWorkers:'block'});
  await ctx.addInitScript(() => {
    localStorage.setItem('ddd.welcome','1');
    localStorage.setItem('ddd.settings',JSON.stringify({productIntro:false}));
  });
  await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin)return route.abort();
    if(await respond3DFixture(route,u,root))return;
    if(u.pathname==='/iframe-fixture') return route.fulfill({contentType:'text/html',body:
      '<iframe style="border:0;width:520px;height:300px" src="/index.html?preview=reference'+hash.replaceAll('&','&amp;')+'"></iframe>'});
    if(!/^\/(?:index\.html$|brand-mark\.svg$|(?:js|css|models|docs|vendor|assets|icons)\/)/.test(u.pathname))return route.fulfill({status:404});
    const file=path.resolve(root,'.'+decodeURIComponent(u.pathname));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{return await route.fulfill({body:await readFile(file),contentType:types[path.extname(file)]||'application/octet-stream'});}
    catch{return route.fulfill({status:404});}
  });
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const metrics=() => page.evaluate(()=>{
    const view=document.querySelector('#view'), main=document.querySelector('main'), s=main.querySelector('.stage');
    const rect=view.getBoundingClientRect(), m=main.getBoundingClientRect();
    return {height:rect.height, stage:Math.round(s.getBoundingClientRect().height),
      scrollable:main.scrollHeight>main.clientHeight, horizontal:main.scrollWidth>main.clientWidth,
      scrollTop:main.scrollTop, inside:rect.top>=m.top-1&&rect.bottom<=m.bottom+1,
      names:[...view.querySelectorAll('.n-3d')].filter(n=>getComputedStyle(n).visibility==='visible').length};
  });
  await page.goto(origin+'/index.html'+hash);
  await page.waitForFunction(()=>[...document.querySelectorAll('.n-3d')].some(n=>n.dataset.shown));
  await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(350);
  const normal=await metrics();
  assert.ok(normal.height>330);
  await page.setViewportSize({width:544,height:340});
  await page.waitForFunction(()=>document.querySelector('#view').getBoundingClientRect().height>=179);
  await page.locator('#view').scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector('main').scrollTop>0);
  await page.waitForFunction(()=>[...document.querySelectorAll('#view .n-3d')].some(n=>getComputedStyle(n).visibility==='visible'));
  const short=await metrics();
  assert.ok(short.height>=179 && short.scrollable && short.inside && !short.horizontal);
  assert.ok(short.names>=2);
  await page.keyboard.press('d');
  await page.locator('#view .n-card').first().waitFor({state:'attached'});
  assert.equal(await page.locator('.diagram-workspace').evaluate(e=>getComputedStyle(e).minHeight),'0px');
  // The next 3D route returns to the original layout at typical tall sizes.
  await page.setViewportSize({width:1360,height:850});
  await page.keyboard.press('d');
  await page.waitForFunction(()=>document.querySelector('#view').getBoundingClientRect().height>330);
  await page.waitForFunction(()=>document.querySelector('#view[data-projection="3"] .n-3d[data-shown]'));await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(350);
  const restored=await metrics();assert.ok(Math.abs(restored.height-normal.height)<=1,`Tall frame did not return: ${JSON.stringify({normal,restored})}`);
  await page.setViewportSize({width:544,height:340});
  await page.goto(origin+'/iframe-fixture');
  const frame=page.frameLocator('iframe');
  await frame.locator('body.reference-preview').waitFor({state:'attached'});
  await frame.locator('#view[data-projection="3"]').waitFor({state:'attached'});
  assert.equal(await frame.locator('.diagram-workspace').evaluate(e=>getComputedStyle(e).minHeight),'0px');
  assert.deepEqual(errors,[]);
  console.log('Short 3D frame remains visible and scrollable; 2D, tall and embedded comparison layouts stay unchanged.');
} finally { await browser.close(); }
