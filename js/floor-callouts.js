// The four projected corners are screen-space points in perimeter order.
// Keep a short vertical leader attached to a real, visible corner/edge of
// this floor, not to an arbitrary empty spot in the viewport.
export function* floorCallouts(corners, rect, frame) {
  const center = corners.reduce((p, c) => ({ x: p.x + c.x / 4, y: p.y + c.y / 4 }), { x: 0, y: 0 });
  // Separating axes keep a fallback heading outside its floor's face. A
  // partially empty region in the middle of a floor is not a good caption.
  const axes = [[1, 0], [0, 1]];
  for (let i = 0; i < 2; i++) {
    const a = corners[i], b = corners[i + 1], dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
    if (length > 0.1) axes.push([-dy / length, dx / length]);
  }
  const bounds = axes.map(([x, y]) => {
    const p = corners.map(c => c.x * x + c.y * y);
    return { x, y, min: Math.min(...p), max: Math.max(...p) };
  });
  const outside = r => bounds.some(({x, y, min, max}) => {
    const a = x >= 0 ? r.left * x : r.right * x, b = y >= 0 ? r.top * y : r.bottom * y;
    return a + b >= max || a + b + rect.width * Math.abs(x) + rect.height * Math.abs(y) <= min;
  });
  const points = corners.map((p, edge) => ({ ...p, edge, t: 0 }));
  for (const t of [0.5, 0.25, 0.75]) for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    points.push({ edge: i, t, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
  }
  const pad = 3, reach = Math.max(0, rect.width / 2 - 6);
  for (const lead of [5, 12]) for (const p of points) {
    if (p.z < -1 || p.z > 1 || p.x < frame.left + pad || p.x > frame.right - pad ||
        p.y < frame.top + pad || p.y > frame.bottom - pad) continue;
    const outward = p.x < center.x ? -reach : reach, down = p.y >= center.y ? 1 : -1;
    for (const sign of [down, -down]) for (const dx of [outward, 0, -outward]) {
      const top = sign === 1 ? p.y + lead : p.y - lead - rect.height;
      const left = p.x - rect.width / 2 + dx;
      const r = { left, top, right: left + rect.width, bottom: top + rect.height };
      if (left < frame.left + pad || r.right > frame.right - pad || top < frame.top + pad || r.bottom > frame.bottom - pad) continue;
      if (outside(r)) yield { rect: r, anchorX: -dx, leader: sign * lead, edge: p.edge, t: p.t };
    }
  }
}
