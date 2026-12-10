// Screen-space offsets for solid-node names only. Keep the projected node inside
// the width of its label so moving text sideways never points at a neighbour.
export function* solidNamePlacements(rect, frame) {
  const mid = (rect.left + rect.right) / 2, pad = 3;
  if (mid < frame.left || mid > frame.right || rect.bottom < frame.top || rect.top > frame.bottom) return;
  const reach = Math.min(72, Math.max(0, rect.width / 2 - 7));
  const left = Math.max(-reach, frame.left + pad - rect.left);
  const right = Math.min(reach, frame.right - pad - rect.right);
  if (left > right) return;
  const closest = Math.max(left, Math.min(0, right));
  const xs = [...new Set([closest, left / 2, right / 2, left, right].filter(x => x >= left && x <= right))];
  // Prefer the anchor, then one line down or up. Try the outer row only
  // after near placements; never push names arbitrarily far from the solid.
  for (const dy of [0, rect.height + 3, -rect.height - 3, 2 * rect.height + 4, -2 * rect.height - 4]) {
    if (Math.abs(dy) > 68 || rect.top + dy < frame.top + pad || rect.bottom + dy > frame.bottom - pad) continue;
    for (const dx of xs) yield [dx, dy];
  }
}
