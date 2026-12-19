import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
assert.ok(process.env.DDD_TEST_SITE, 'Point DDD_TEST_SITE at the bilingual built site');
const root = path.resolve(process.env.DDD_TEST_SITE);
const origin = 'http://127.0.0.1:8131';
const id = 'spark', doc = 'docs/reference-spark.md', model='models/spark/model.yaml';
const modelPath = '/locales/en/' + model;
const docPath = '/locales/en/' + doc;
const markdown = await readFile(path.join(root,docPath.slice(1)),'utf8');
const section = markdown.match(/^## (.+?) <!-- ddd-anchor:([^ ]+) -->$/m);
assert.ok(section, 'Missing legacy heading anchor');
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.yaml':'text/plain','.md':'text/plain','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
  for(const [locale,width] of [['fr-FR',1440],['ja-JP',390]]) {
    const ctx=await browser.newContext({locale,viewport:{width,height:900},serviceWorkers:'block'});
    await ctx.addInitScript(()=>{
      localStorage.setItem('ddd.welcome','1');
      localStorage.setItem('ddd.settings',JSON.stringify({productIntro:false}));
    });
    await ctx.route('**/*', async route=>{
      const u=new URL(route.request().url());
      if(u.origin!==origin)return route.abort();
      const file=path.resolve(root,'.'+decodeURIComponent(u.pathname));
      if(!file.startsWith(root+path.sep))return route.abort();
      try{return await route.fulfill({body:await readFile(file),contentType:mime[path.extname(file)]||'application/octet-stream'});}
      catch{return route.fulfill({status:404});}
    });
    const page=await ctx.newPage(), served=new Set(), errors=[];
    page.on('response',r=>{if(r.status()===200) served.add(new URL(r.url()).pathname);});
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/index.html#/m/'+id+'/struct?d=2');
    await page.locator('#viewer-title').waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'),locale==='ja-JP'?'ja':'en');
    if(locale==='ja-JP'){
      assert.ok(served.has('/'+model)&&!served.has(modelPath));
      await page.locator('header [data-lang="en"]').click();
    }
    await page.getByRole('heading',{name:'Apache Spark Architecture',level:1,exact:true}).waitFor();
    assert.ok(served.has(modelPath));
    assert.equal(await page.locator('#view').getAttribute('data-projection'),'2');
    if(width>=1024){
      await page.goto(origin+'/index.html?lang=en#/m/spark/struct?d=3&w=impl%3Aaws-emr-eks');
      await page.waitForFunction(()=>document.querySelector('#view[data-projection="3"] .n-3d[data-shown]'));
      assert.match(await page.locator('#view-cur').innerText(),/Implementation: .*EMR on EKS.*S3/);
      assert.match(await page.locator('#view').innerText(),/Spark Driver Pod/);
    }
    await page.goto(origin+'/research.html?doc='+encodeURIComponent(doc)+'#'+section[2]);
    const en=page.getByRole('heading',{name:section[1],exact:true,level:2});
    await en.waitFor();
    assert.equal(await en.getAttribute('id'),decodeURIComponent(section[2]));
    assert.ok(served.has(docPath));
    await page.getByText(/This diagram shows how one batch application runs in Spark cluster mode/).first().waitFor();
    assert.equal(new URL(page.url()).searchParams.get('doc'), doc);
    await page.locator('header [data-lang="ja"]').click();
    await page.waitForFunction(anchor=>document.getElementById(anchor)?.textContent.match(/[ぁ-んァ-ン一-龠]/),decodeURIComponent(section[2]));
    assert.equal(await page.locator('html').getAttribute('lang'),'ja');
    assert.equal(new URL(page.url()).searchParams.get('doc'), doc);
    assert.deepEqual(errors,[]);
    console.log(locale+' '+width+'px: Spark, translated document and legacy anchor verified.');
    await ctx.close();
  }
} finally { await browser.close(); }
