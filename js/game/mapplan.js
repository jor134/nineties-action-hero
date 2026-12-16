// The map plan shared by the pause menu's live map (game.js mapData) and the mission menu's preview (tools/map_preview.mjs writes
// static/assets/maps/<level>.json from the built level; the game draws it before the level is loaded): which colliders show as
// buildings, and the extent to fit.
export function planBoxes(boxes) { return boxes.filter(b => b.tag !== 'edge' && (b.max[1] - b.min[1]) > 0.4 || (b.walk && b.max[1] > 0.6)).flatMap(b => b.ring ? ringTiles(b) : [b]); }
// a round collider (world.js addRing) drawn on the plan as small tiles round its arc, its doorways left open
function ringTiles(b) {
  const R = b.ring, TAU = Math.PI * 2, n = Math.max(12, Math.ceil(R.r1 * TAU / 1.5)), nr = Math.max(1, Math.ceil((R.r1 - R.r0) / 2)), out = [];
  const open = a => (R.gaps || []).some(([a0, w]) => { let d = (a - a0) % TAU; if (d < 0) d += TAU; return d <= w; });
  for (let k = 0; k < n; k++) for (let j = 0; j < nr; j++) {
    const a0 = k * TAU / n, a1 = (k + 1) * TAU / n; if (open((a0 + a1) / 2)) continue;
    const ra = R.r0 + (R.r1 - R.r0) * j / nr, rb = R.r0 + (R.r1 - R.r0) * (j + 1) / nr, xs = [], zs = [];
    for (const a of [a0, a1]) for (const r of [ra, rb]) { xs.push(R.c[0] + Math.cos(a) * r); zs.push(R.c[1] + Math.sin(a) * r); }
    out.push({ min: [Math.min(...xs), b.min[1], Math.min(...zs)], max: [Math.max(...xs), b.max[1], Math.max(...zs)], tag: b.tag, walk: b.walk });
  }
  return out;
}
export function planBounds(boxes, pts, pad = 5) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; const grow = (x, z) => { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); };
  for (const b of boxes) { grow(b.min[0], b.min[2]); grow(b.max[0], b.max[2]); } for (const p of pts) if (p) grow(p[0], p[2]);
  return [x0 - pad, z0 - pad, x1 + pad, z1 + pad];
}
const r1 = v => Math.round(v * 10) / 10;
// the preview of a built level L (its world's colliders): plain numbers, rounded to 10 cm
export function previewOf(L, world) {
  const boxes = planBoxes(world.boxes), pts = [L.lz, ...(L.start || []), ...(L.route || [])];
  return { id: L.id, bounds: planBounds(boxes, pts).map(r1), boxes: boxes.map(b => [r1(b.min[0]), r1(b.min[2]), r1(b.max[0]), r1(b.max[2]), b.walk ? 1 : 0]),
    road: (L.road || null) && L.road.map(p => [r1(p[0]), 0, r1(p[2])]), lines: L.mapLines || null, lz: L.lz, start: L.start ? L.start[0] : null,
    route: (L.route || []).map(p => [r1(p[0]), 0, r1(p[2])]), areas: L.areas || [] };
}
