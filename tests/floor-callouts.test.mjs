import assert from 'node:assert/strict';
import test from 'node:test';
import { floorCallouts } from '../js/floor-callouts.js';

const box = {left: 0, top: 0, right: 250, bottom: 160};
const flat = [[45,55],[180,55],[180,120],[45,120]].map(([x,y]) => ({ x, y, z: 0 }));
const size = {width: 64, height: 17};
test('alternate headers stay outside their floor, inside the viewport, attached to the same perimeter', () => {
  const choices = [...floorCallouts(flat, size, box)];
  assert.ok(choices.length > 0);
  for (const {rect:r, leader, anchorX, edge, t} of choices) {
    assert.ok(r.left >= 3 && r.right <= 247 && r.top >= 3 && r.bottom <= 157);
    assert.ok(r.right <= 45 || r.left >= 180 || r.bottom <= 55 || r.top >= 120);
    const x = (r.right+r.left)/2 + anchorX, y = (leader > 0 ? r.top : r.bottom) - leader;
    const a = flat[edge], b = flat[(edge+1)%4];
    assert.equal(x, a.x + (b.x-a.x)*t);
    assert.equal(y, a.y + (b.y-a.y)*t);
    assert.ok(x === 45 || x === 180 || y === 55 || y === 120);
    assert.ok(x >= 45 && x <= 180 && y >= 55 && y <= 120);
    assert.ok(Math.abs(leader) <= 12 && Math.abs(anchorX) <= size.width/2 - 6);
  }
});
test('a visible edge may be used when its corners are offscreen; unrelated or depth-clipped floors are not pulled in', () => {
  const off = [[-120,35],[400,35],[400,90],[-120,90]].map(([x,y]) => ({x,y,z:0}));
  assert.ok([...floorCallouts(off, size, box)].length > 0);
  for (const corners of [off.map(p => ({...p, y:p.y-300})), flat.map(p => ({...p, z:2}))]) {
    assert.equal([...floorCallouts(corners, size, box)].length, 0);
  }
});
