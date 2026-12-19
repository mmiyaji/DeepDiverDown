import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { test } from 'node:test';

const window = {};
vm.runInNewContext(await readFile(new URL('../js/analyze.js', import.meta.url),'utf8'), { window });
const A = window.Analyze;
const en = (_ja, text) => text;
const clone = x => JSON.parse(JSON.stringify(x));
const model = {
  name: '作者のモデル',
  tiers: [{ id:'tier', size:[10,4] }],
  nodes: {
    a: { label:'作者のノード・A', kind:'worker', tier:'tier' },
    b: { label:'Worker B', kind:'worker', tier:'tier', replicas:1 },
  },
  links: [{ id:'ab', from:'a', to:'b', sync:true }],
  requirements: [{ id:'r', title:'作者の要件' }],
  unknowns: [{ refs:['a'], text:'作者のメモ' }],
  implementations: [{ id:'impl', label:'作者の実装', nodes:{} }],
};

test('Analyze findings and gates localize static text, not authored values or decisions', () => {
  const before = clone(model);
  const ja = A.gates(model, null, {}), english = A.gates(model, null, {}, { text: en });
  const state = r => clone(r.results.map(g => [g.id,g.pass,g.items.length]));
  assert.deepEqual(state(ja), state(english));
  assert.equal(ja.pass, english.pass);
  const issue = english.issues.find(i => i.rule === 'SPOF');
  assert.equal(issue.title, 'Single point of failure');
  assert.match(issue.msg, /作者のノード・A has no replica count/);
  assert.match(ja.issues[0].msg, /作者のノード・A の台数/);
  assert.match(english.results.find(x => x.id === 'IMPL').items.join(' '), /no official source URL/);
  assert.match(english.results.find(x => x.id === 'REQ_TRACE').items.join(' '), /作者の要件/);
  assert.equal(english.cls.nodes.a.why,'No evidence');
  assert.equal(A.statusLabel('unknown', en),'Unknown');
  assert.equal(A.statusLabel('unknown'),'不明');
  assert.deepEqual(model,before);
});

test('disabled rules, real-environment discrepancies and comparison retain original IDs', () => {
  const actual = {nodes:{a:{},b:{replicas:3},c:{label:'作者の追加ノード',tier:'tier'}},links:[['b','c']]};
  const english = A.diff(model, actual, en);
  assert.equal(english.links.ab,'missing');
  assert.match(english.items.find(i=>i.kind==='extra'&&i.links).msg,/Worker B → 作者の追加ノード is not in the design/);
  assert.match(A.classify(model,actual,en).drifts[0].msg,/1 in the design → 3 in the actual environment/);
  assert(!A.lint(model,{disabled:['SPOF'],text:en}).some(i=>i.rule==='SPOF'));
  const next=clone(model);next.nodes.c=actual.nodes.c;
  assert.equal(A.compareModels(model,next,en).changes.find(x=>x.id==='c').msg,'Added 作者の追加ノード');
});
