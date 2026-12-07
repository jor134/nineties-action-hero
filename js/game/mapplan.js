// The map plan shared by the pause menu's live map (game.js mapData) and the mission menu's preview (tools/map_preview.mjs writes
// static/assets/maps/<level>.json from the built level; the game draws it before the level is loaded): which colliders show as
// buildings, and the extent to fit.
export function planBoxes(boxes) { return boxes.filter(b => b.tag !== 'edge' && (b.max[1] - b.min[1]) > 0.4 || (b.walk && b.max[1] > 0.6)); }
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
