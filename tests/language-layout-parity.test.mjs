import assert from 'node:assert/strict';
import { test } from 'node:test';
import { transformModel } from '../js/lab-layout.js';
import { isConcept, productName } from '../js/products.js';

test('3D role geometry does not depend on English display labels', () => {
  const nodes = Object.fromEntries(Array.from({length:6}, (_,i) => ['n'+i,
    {kind:i===2?'db':'service',label:i===0?'公開ポリシー':'Component '+i}]));
  const model = {nodes:{},links:[],implementations:[{id:'fixture', nodes, layout3d:{
    tiers:[{id:'base',z:0,label:'Original'}],
    nodes:Object.fromEntries(Object.keys(nodes).map((id,x)=>[id,{tier:'base',x,y:0}])),
  }}]};
  const ja=structuredClone(model), en=structuredClone(model);
  en.implementations[0].nodes.n0.label='Publication policy';
  assert.equal(transformModel(ja,{layers:true}),1);
  assert.equal(transformModel(en,{layers:true,sourceModel:model}),1);
  assert.deepEqual(en.implementations[0].layout3d.nodes,ja.implementations[0].layout3d.nodes);
  assert.equal(en.implementations[0].nodes.n0.label,'Publication policy');
});

test('localized registry title and tags preserve product/classification decisions', () => {
  const ja={id:'archive',name:'Archive のライフサイクル',tags:['概念'],reference:{kind:'設計パターン・ユースケース'}};
  const en={...ja,name:'Archive lifecycle',tags:['Concept'],reference:{kind:'Design patterns and use cases'},
    sourceName:ja.name,sourceTags:ja.tags,sourceReferenceKind:ja.reference.kind};
  assert.equal(productName(en),productName(ja));
  assert.ok(isConcept(en) && isConcept(ja));
});
