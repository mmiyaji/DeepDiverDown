import assert from 'node:assert/strict';
import test from 'node:test';
import { solidNamePlacements } from '../js/label-placement-3d.js';

const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
const frame = rect(0, 0, 300, 200);
test('3D callouts try the original location first and keep each candidate attached', () => {
  const name = rect(60, 70, 130, 20), choices = [...solidNamePlacements(name, frame)];
  assert.deepEqual(choices[0], [0, 0]);
  assert.ok(choices.some(([x, y]) => x && y));
  assert.equal(new Set(choices.map(String)).size, choices.length);
  for (const [x, y] of choices) {
    assert.ok(Math.abs(x) <= name.width / 2 - 7 && Math.abs(y) <= 68);
    assert.ok(name.left + x >= 3 && name.right + x <= frame.right - 3);
    assert.ok(name.top + y >= 3 && name.bottom + y <= frame.bottom - 3);
  }
});
test('edge names slide just enough to fit; offscreen or oversized names are not pulled into view', () => {
  assert.deepEqual([...solidNamePlacements(rect(-15, 80, 100, 20), frame)][0], [18, 0]);
  for (const r of [rect(-100, 80, 60, 20), rect(0, 210, 60, 20), rect(0, 10, 320, 25)]) {
    assert.equal([...solidNamePlacements(r, frame)].length, 0);
  }
});
