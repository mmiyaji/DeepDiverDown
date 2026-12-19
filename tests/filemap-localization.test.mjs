import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FileMap } from '../js/filemap.js';
import { setLanguage } from '../js/ui-language.js';

const element=()=>({innerHTML:'',addEventListener(){},querySelector(){return null}});
function windowFixture(t){
  const storage=new Map();
  const globals={
    location:{href:'http://127.0.0.1/'},
    history:{state:null,replaceState(){}},
    localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},
    document:{documentElement:{lang:''},querySelectorAll:()=>[],dispatchEvent(){}},
    ResizeObserver:class{ observe(){} },
  };
  const original=Object.fromEntries(Object.keys(globals).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  for(const [key,value] of Object.entries(globals))Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
  t.after(()=>{for(const [key,def] of Object.entries(original))if(def)Object.defineProperty(globalThis,key,def);else delete globalThis[key];});
}

test('FileMap translates renderer-owned visible and assistive text without changing the model',t=>{
  windowFixture(t);
  const layout={file:'未加工/orders-0/',size:1032,note:'モデル備考 <literal>',segments:[
    {id:'first',label:'区画A',bytes:1024,description:'著者説明',sample:'サンプル <literal>'},
    {id:'nested',label:'区画B',bytes:8,children:[{id:'child',label:'内訳',bytes:8}]}
  ]};
  const el=element(), ctx={steps:[{read:['first']}],idx:0};
  setLanguage('en');
  const map=new FileMap(el,structuredClone(layout));
  map.sync(ctx);
  assert.match(el.innerHTML,/>File anatomy</);
  assert.match(el.innerHTML,/aria-label="Section hierarchy"/);
  assert.match(el.innerHTML,/aria-label="Sections in byte order"/);
  assert.match(el.innerHTML,/data-crumb="">未加工\/orders-0\//);
  assert.match(el.innerHTML,/モデル備考 &lt;literal&gt;/);
  assert.match(el.innerHTML,/title="区画B · 8 B · Offset 1,024"/);
  assert.match(el.innerHTML,/aria-label="区画B 8 B, open nested sections"/);
  assert.match(el.innerHTML,/Select a section to zoom in/);
  assert.match(el.innerHTML,/Read <b>1\.0 KB<\/b> \/ 1\.0 KB \(99\.2%\) · Gray indicates skipped ranges/);
  map.pick('first');
  assert.match(el.innerHTML,/ · Bytes 0–1,023/);
  assert.match(el.innerHTML,/>Sample contents</);
  assert.match(el.innerHTML,/サンプル &lt;literal&gt;/);
  assert.match(el.innerHTML,/著者説明/);
  assert.match(el.innerHTML,/data-seg="first"/);
  const fallback=element();
  new FileMap(fallback,{segments:[{id:'only',label:'Only',bytes:1}]});
  assert.match(fallback.innerHTML,/data-crumb="">File</);

  setLanguage('ja');
  map.sync(ctx);
  assert.match(el.innerHTML,/>ファイルの解剖図</);
  assert.match(el.innerHTML,/aria-label="区画の階層"/);
  assert.match(el.innerHTML,/aria-label="バイト順の区画"/);
  assert.match(el.innerHTML,/title="区画B｜8 B｜オフセット 1,024"/);
  assert.match(el.innerHTML,/aria-label="区画B 8 B（中を開く）"/);
  assert.match(el.innerHTML,/読む（99\.2%）・灰色は読まずに済んだ範囲/);
  assert.match(el.innerHTML,/・バイト 0〜1,023/);
  assert.match(el.innerHTML,/>中身の例</);
  assert.match(el.innerHTML,/data-crumb="">未加工\/orders-0\//);
  assert.match(el.innerHTML,/サンプル &lt;literal&gt;/);
  assert.equal(map.sel,'first');
  assert.deepEqual(map.L,layout);
});
