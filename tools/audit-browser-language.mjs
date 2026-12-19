
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

/**
 * Run against a built public directory or a known site URL:
 * node tools/audit-browser-language.mjs <public-dir-or-url> <evidence-dir>
 * Install playwright and its Chromium browser, or set PLAYWRIGHT_MODULE to an
 * absolute module file and CHROMIUM_EXECUTABLE to a compatible browser binary.
 * The audit uses fresh browser profiles, reads public data, and never deploys.
 */
const [target, evidenceDir] = process.argv.slice(2);
if (!target || !evidenceDir || process.argv.length !== 4) {
  throw new Error('Usage: node tools/audit-browser-language.mjs <public-dir-or-url> <evidence-dir>');
}
const out = path.resolve(evidenceDir);
await fs.mkdir(out, {recursive: true});
const require = createRequire(import.meta.url);
const {chromium} = process.env.PLAYWRIGHT_MODULE
  ? await import(pathToFileURL(path.resolve(process.env.PLAYWRIGHT_MODULE)).href)
  : require('playwright');
const types = {'.js':'text/javascript','.html':'text/html','.yaml':'text/yaml','.css':'text/css','.json':'application/json','.md':'text/markdown','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
let server;
async function getOrigin() {
  if (/^https?:\/\//i.test(target)) return new URL(target).origin;
  const root = path.resolve(target);
  await fs.access(path.join(root, 'index.html'));
  server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      const file = path.resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + path.sep)) throw new Error('Invalid path');
      res.setHeader('Content-Type', types[path.extname(file)] ?? 'application/octet-stream');
      res.end(await fs.readFile(file));
    } catch {
      res.statusCode = 404;
      res.end('Not found');
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return 'http://127.0.0.1:' + server.address().port;
}
const origin = await getOrigin();
let browser;
const outItems=[];
const checks={};
const done={};
const jp=/[\u3041-\u3096\u30a1-\u30fa\u3400-\u9fff]/u;
let category;
const check=async(name,f)=>{try{await f();checks[name]='pass';}catch(e){checks[name]=e.message.split('\n').slice(0,6).join('\n');console.log('FAIL',name,checks[name]);}};
async function sweep(name,locale,w,liveSwitch){
 const rows=[],errors=[],failed=[], skipped=[];
 const c=await browser.newContext({locale,viewport:{width:w,height:w<500?844:900},serviceWorkers:'block'});
 const p=await c.newPage();
 p.setDefaultTimeout(12000);p.setDefaultNavigationTimeout(30000);
 p.on('pageerror',e=>{errors.push(e.stack || e.message);console.log('PAGEERROR',name,p.url(),e.stack || e.message);});
 p.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400&&!/^\/(?:api\/|favicon\.ico$)/.test(new URL(r.url()).pathname))failed.push([r.status(),new URL(r.url()).pathname]);});
 outItems.push({name,w,locale,rows,errors,failed,skipped});

 let navId=0;
 const go=async(route,sel)=>{
   const url = new URL(route, origin);
   url.searchParams.set('browserLanguageAudit', String(++navId));
   await p.goto(url.href,{waitUntil:'domcontentloaded'});
   await p.locator(sel).first().waitFor({state:'attached'});
   await p.waitForFunction(() => !!document.querySelector('header [data-lang][aria-pressed="true"]'));
 };

 const language=()=>p.locator('html').getAttribute('lang');
 const setlang=async(lang)=>{await p.locator('header [data-lang="'+lang+'"]').click();await p.waitForFunction(x=>document.documentElement.lang===x,lang);};
 const close=async()=>{if(await p.locator('#modal .close').isVisible()) await p.locator('#modal .close').click();};
 const openClick=async(sel)=>{const loc=p.locator(sel).filter({visible:true}).first();if(await loc.count())return loc.click(); const hidden=p.locator(sel).first();const details=hidden.locator('xpath=ancestor::details[1]');if(await details.count()){await details.locator(':scope > summary').click();return hidden.click();} throw Error('No visible control '+sel);};
 async function openMobilePanel() {
   const trigger = p.locator('#bb-detail');
   if (w >= 500 || !await trigger.isVisible()) return;
   if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.click();
 }
 async function scan(stage,role='body',save=false){
   const info=await p.evaluate(({role,jpSource})=>{
      const re=new RegExp(jpSource,'u');
      const root=document.querySelector(role);
      if(!root)throw Error('Missing audit scope '+role);
      const have=[];
      const uniq=new Set();
      const ignored='[data-ui-language],script,style,template,[data-authored-local]';
      const hasVisibleBox=e=>Array.from(e.getClientRects()).some(r=>r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.x<innerWidth&&r.y<innerHeight);
      const knownSourceTitle=e=>{const link=e.closest('a[href^="https://"],a[href^="http://"]');return link&&link.target==='_blank';};
      const add=(el,s,attr)=>{
        s=(s||'').trim();if(!s||!re.test(s)||el.closest(ignored)||(!attr&&knownSourceTitle(el)))return;
        if(!hasVisibleBox(el)||getComputedStyle(el).visibility==='hidden'||el.checkVisibility?.({opacityProperty:true,visibilityProperty:true})===false)return;
        const key=attr+'|'+s;
        if(uniq.has(key))return;uniq.add(key);
        have.push({s:s.slice(0,250),where:el.id?'#'+el.id:el.tagName.toLowerCase()+'.'+[...el.classList].join('.'),attr});
      };
      const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
      while(walker.nextNode())add(walker.currentNode.parentElement,walker.currentNode.data,'');
      for(const e of root.querySelectorAll('[title],[aria-label],[placeholder]'))for(const a of ['title','aria-label','placeholder'])add(e,e.getAttribute(a),a);
      return {lang:document.documentElement.lang,route:location.pathname+decodeURIComponent(location.search+location.hash),hits:have};
   },{role,jpSource:jp.source});
   rows.push({stage,scope:role,...info});
   if(save)await p.screenshot({path:path.join(out,name+'-'+stage+'.png'),timeout:18000});
   console.log(name,stage,info.lang,info.hits.length);
   return info;
 }
 await check(name+'-initial-research',async()=>{
  await go('/research.html','#research-query:not([disabled])');
  assert.equal(await language(),liveSwitch?'ja':'en');
  if(liveSwitch){
   await setlang('en');await scan('research-en-after-real-toggle');
   await setlang('ja');
   assert((await scan('research-ja-after-real-toggle')).hits.length>0);
   await setlang('en');
  }
  assert.equal(await language(),'en');
  await p.locator('#research-query').fill('Apache Spark');
  await p.waitForFunction(()=>document.querySelector('#research-results')?.textContent.includes('Apache Spark'));
  await scan('research-search');
 });
 await check(name+'-research-article',async()=>{await go('/research.html?doc=docs%2Freference-spark.md','#research-article h1');assert.equal(await language(),'en');assert.match(await p.locator('#research-article h1').first().innerText(),/Apache Spark/);await scan('research-article');});
 await check(name+'-home',async()=>{await go('/home.html','#cards a');assert.equal(await language(),'en');await scan('home');});
 await check(name+'-graph',async()=>{await go('/knowledge-graph.html?model=spark','#kg-detail h3');assert.equal(await language(),'en');assert.match(await p.locator('#kg-detail').innerText(),/Apache Spark|Comparison/);await scan('graph-detail','body',true); if(w<500){await p.locator('#kg-detail').scrollIntoViewIfNeeded();await scan('graph-detail-scrolled','#kg-detail');}await openClick('#kg-overview');await scan('graph-overview');});
 await check(name+'-objects',async()=>{await go('/objects.html','#objects-count');await p.getByText(/shapes/i,{exact:false}).first().waitFor({state:'attached'});await scan('objects');});
 await check(name+'-about',async()=>{await go('/about.html','.about-heading h1');await scan('about');});
 const stages=[['spark-2d','spark/struct?d=2'],['spark-aws-3d','spark/struct?d=3&w=impl%3Aaws-emr-eks'],['spark-scenario','spark/scenario?d=2'],['kafka-2d','kafka/struct?d=2'],['iceberg-2d','apache-iceberg/struct?d=2']];
 for(const [stage,route] of stages){
  await check(name+'-'+stage,async()=>{
   await go('/index.html#/m/'+route,'#view [data-id], #panel h3');
   if(stage==='spark-2d') {
    await p.locator('.welcome-actions').waitFor({state:'visible'});
    await scan('welcome','#modal',true);await close();
   } else {
    if (await p.locator('#modal:not([hidden]) .product-summary').count()) {
     await scan(stage+'-product-intro','#modal',true);
    }
    await close();
   }
   assert.equal(await language(),'en');
   await scan(stage,'body',stage==='spark-2d'||stage==='spark-aws-3d');
   if(stage==='iceberg-2d'){
    // The related list can be below the fold or hidden in a collapsed mobile details panel.
    const reasons = await p.locator('#related-models-list li > span').allTextContents();
    assert.ok(reasons.some(reason => reason.includes('Table Formats and Catalogs')), 'Iceberg related-model category is not rendered in English');
    assert.ok(reasons.every(reason => !jp.test(reason)), 'Iceberg related-model reasons contain untranslated copy');
   }
   if(stage==='spark-2d'){
    const sel=p.locator('#view [data-id="driver"],#view [data-node="driver"]').filter({visible:true}).first();
    if(w>=500&&await sel.count()){await sel.click();await scan('spark-selected','body',true);}
    else {
     await go('/index.html#/m/spark/struct?d=2&s=driver','#panel h3,h4');
     await close();
     await openMobilePanel();
     assert.match(await p.locator('#panel').textContent(),/driver|Driver|coordinat/i);
     await scan('spark-selected-deep-link','body',true);
    }
   }
  });
 }
 await check(name+'-category',async()=>{await go('/index.html#/c/'+encodeURIComponent(category.domain)+'/'+encodeURIComponent(category.category),'.cat-card .cat-open');await close();await scan('category');});
 if(w>=500){
  await check(name+'-viewer-settings',async()=>{await go('/index.html#/m/spark/struct?d=2','#panel h3');await close();await openClick('button[data-act="settings"]');await p.locator('#settings').waitFor();await openClick('#settings [data-pane="about"]');await p.locator('#about-body details summary').first().waitFor({state:'attached'});for(const el of await p.locator('#about-body details:not([open]) > summary').all())if(await el.isVisible())await el.click();await scan('settings-about','#modal');await openClick('#settings [data-pane="review"]');await scan('settings-review','#modal');await close();});
  await check(name+'-compare',async()=>{await go('/index.html#/m/spark/struct?d=2','#panel h3');await close();await p.locator('#compare-entry').waitFor();await openClick('#compare-entry');await p.locator('#modal .ref-compare-options').waitFor();await scan('compare-choices','#modal');await openClick('#modal .ref-candidate');await p.locator('#modal .ref-compare-table').waitFor();await p.waitForFunction(()=>document.querySelector('#modal .ref-compare-table tbody')?.childElementCount>0);await scan('compare-table','#modal',true);await close();});
 }
 done[name]=true;await c.close();
}
try{
 const registry=await (await fetch(origin+'/models/registry.json')).json();
 category=registry.find(x=>x.id==='spark').reference;
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE || undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 await sweep('desktop','en-US',1440,false);
 await sweep('mobile','ja-JP',390,true);
}finally{
 await fs.writeFile(path.join(out,'audit.json'),JSON.stringify({outItems,checks,done},null,2));
 await browser?.close();server?.close();
}
const failures=Object.entries(checks).filter(x=>x[1]!=='pass');
const leaks=outItems.flatMap(x=>x.rows.flatMap(r=>r.lang==='en'&&r.hits.length?[x.name+':'+r.stage+':'+r.hits.length]:[]));
console.log(JSON.stringify({checks:Object.keys(checks).length,failures,leaks,errors:outItems.map(m=>m.errors)},null,2));
if(failures.length||leaks.length||outItems.some(x=>x.errors.length || x.failed.length))process.exitCode=1;
