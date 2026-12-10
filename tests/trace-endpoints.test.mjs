import test from 'node:test';
import assert from 'node:assert/strict';
import { traceEndpoints } from '../js/trace-endpoints.js';

test('an explicit selected implementation or canonical edge identifies the ordered ends', () => {
  const ends = new Map();
  const link = { id: 'view-edge', from: 'source', to: 'sink' };
  traceEndpoints(ends, link, ['physical-edge'], null);
  traceEndpoints(ends, link, ['physical-edge'], 'other-edge');
  assert.equal(ends.size, 0);
  for (const [ids, choice] of [[undefined, 'view-edge'], [['physical-edge'], 'physical-edge']]) {
    ends.clear(); traceEndpoints(ends, link, ids, choice);
    assert.deepEqual([...ends], [['source', 'from'], ['sink', 'to']]);
  }
});

test('a self-loop or projected relay gets both endpoint roles, not whichever was visited last', () => {
  for (const chain of [[['A','A']], [['X','A'],['A','B']], [['A','B'],['X','A']]]) {
    const ends = new Map();
    chain.forEach(([from, to], i) => traceEndpoints(ends, {id:'projected-' + i, from, to}, ['selected'], 'selected'));
    assert.equal(ends.get('A'), 'both');
  }
});
