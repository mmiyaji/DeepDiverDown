import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TreeMap, DistMap, GridMap, TimelineMap, BlockMap } from '../js/datavis.js';
import { setLanguage } from '../js/ui-language.js';

const el=()=>({innerHTML:'',clientWidth:640,addEventListener(){},querySelector(){return null}});
function browserFixture(t){
  const store=new Map();
  const globals={
    location:{href:'http://127.0.0.1/'},
    history:{state:null,replaceState(){}},
    localStorage:{getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)},
    document:{documentElement:{lang:''},querySelectorAll:()=>[],dispatchEvent(){}},
    ResizeObserver:class { observe(){} },
  };
  const defs=Object.fromEntries(Object.keys(globals).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  for(const [k,value] of Object.entries(globals))Object.defineProperty(globalThis,k,{value,configurable:true,writable:true});
  t.after(()=>{for(const [k,d] of Object.entries(defs))if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]});
}

test('runtime visualizations translate only app-owned output, including same-step language changes',t=>{
  browserFixture(t);
  const authored='ユーザー定義 <label>';
  setLanguage('en');
  const treeEl=el(),tree=new TreeMap(treeEl,{root:{id:'root',label:authored,children:[{id:'x',label:'file-a',sample:'key: 日本語'}]}});
  tree.sync({steps:[{read:['x']}],idx:0});
  assert.match(treeEl.innerHTML,/aria-label="Metadata tree"/);
  assert.match(treeEl.innerHTML,/Files 1 total.+0 skipped without opening.+1 read/);
  assert.match(treeEl.innerHTML,/ユーザー定義 &lt;label&gt;/);
  tree.pick('x');
  assert.match(treeEl.innerHTML,/Sample contents/);
  assert.match(treeEl.innerHTML,/key: 日本語/);

  const distEl=el(),files=new DistMap(distEl,{bars:[{id:'b',label:authored,value:50}],summary:'files',target:100,unit:'MB'});
  const sameStep={steps:[{}],idx:0};
  files.sync(sameStep);
  assert.match(distEl.innerHTML,/Files: <b>1<\/b> · Total 50MB/);
  assert.match(distEl.innerHTML,/below 75% of target 100MB/);
  assert.match(distEl.innerHTML,/Target 100MB/);
  const medianEl=el();
  new DistMap(medianEl,{bars:[{id:'x',label:'a',value:5},{id:'b',label:'b',value:15}],unit:'MB',maxNote:authored});
  assert.match(medianEl.innerHTML,/Max <b>15MB<\/b> is <b>1\.5×<\/b> the median 10MB/);
  assert.match(medianEl.innerHTML,/ユーザー定義 &lt;label&gt;/);

  const g=el(),grid=new GridMap(g,{rows:[{id:'r',label:authored}],cols:[{id:'c',label:'column'}],values:[[12]],unit:'MB'});
  grid.sync({steps:[{read:['r:c']}],idx:0});
  assert.match(g.innerHTML,/Cells: 1 total.+0 excluded.+1 read \(12MB of 12MB, 100\.0%\)/);
  assert.match(g.innerHTML,/data-cell="r:c"/);

  const tl=el(),timeline=new TimelineMap(tl,{current:'2',commits:[{id:'1',label:authored,kind:'append'},{id:'2',label:'main',kind:'delete'},{id:'3',label:'other',kind:'original-kind'}]});
  timeline.sync({steps:[{travel:'1',expire:['3']}],idx:0});
  assert.match(tl.innerHTML,/tl-pin cur">Current/);
  assert.match(tl.innerHTML,/tl-pin travel">Time travel/);
  assert.match(tl.innerHTML,/tl-k">Append/);
  assert.match(tl.innerHTML,/tl-k">original-kind/);
  assert.match(tl.innerHTML,/Expired: <b>1<\/b>/);
  assert.match(tl.innerHTML,/data-commit="1"/);

  const bm=el(),block=new BlockMap(bm,{lanes:[{id:'bucket',label:authored},{id:'empty',label:'Empty lane'}],items:{bucket:[{id:'f',label:'unchanged',k:2}]},legend:{2:authored}});
  block.sync(sameStep);
  assert.match(bm.innerHTML,/<i>1 block<\/i>/);
  assert.match(bm.innerHTML,/<i>Empty<\/i>/);
  assert.match(bm.innerHTML,/>Data movement</);
  assert.match(bm.innerHTML,/data-item="f" data-k="2"/);
  assert.match(bm.innerHTML,/ユーザー定義 &lt;label&gt;/);

  setLanguage('ja');
  files.sync(sameStep);
  block.sync(sameStep);
  timeline.sync({steps:[{travel:'1',expire:['3']}],idx:0});
  assert.match(distEl.innerHTML,/ファイル <b>1 個<\/b>・合計 50MB/);
  assert.match(bm.innerHTML,/<i>1 個<\/i>/);
  assert.match(bm.innerHTML,/<i>空<\/i>/);
  assert.match(tl.innerHTML,/tl-pin cur">現在/);
  assert.match(tl.innerHTML,/tl-pin travel">時点指定で読む/);
  assert.match(tl.innerHTML,/tl-k">追記/);
  assert.match(tl.innerHTML,/失効 <b>1 件<\/b>/);
  assert.match(bm.innerHTML,/ユーザー定義 &lt;label&gt;/);
});
