// The cave arena: a PvP-only map (22 Dec, Jordan), up to 16 players. Two rock-walled bases, mirror images of each other, open onto a field
// with boulders and palms; hills down both sides look over it. No terrorists, hostages, bombs or clock (arena: mission.js leaves the
// mission rules out). Being built: DEV > MAP IN PROGRESS, where it runs the 16-hero frame-rate test (crowd.js, game.js arena*).
// Map, colliders and named points: tools/cave_make.py (static/assets/cave.glb, cave_height.bin, levels/cave_layout.js).
import { COLLIDERS, TRUNKS, P } from './cave_layout.js';

export const CAVE = {
  id: 'cave', title: 'PVP: THE CAVE', time: 3600, arena: true,
  terrain: 'assets/cave.glb', height: 'assets/cave_height.bin',
  sky: [0.66, 0.78, 0.86, 1], fog: 0.004, sun: { dir: [-0.45, -0.8, 0.35], color: [1, 0.95, 0.84], intensity: 1.0, set: true },
  sunShadow: { range: 60, cascades: 2 },   // every cascade draws the whole scene once more: two, not three (22 Dec: 16 heroes kept the GPU at 91-98%)
  start: P.points.filter(p => Math.hypot(p[0], p[2]) < 40).slice(0, 3), startYaw: 0, lz: P.points[0],
  bases: { north: P.north, south: P.south }, ffa: P.ffa, points: P.points,
  hostageCount: 0, sight: 40, chargeWord: 'NONE', brief: 'FRAME TEST: STAND STILL AND LOOK ROUND SLOWLY', winMsg: '', targets: [], hostageSlots: [], enemies: [], ways: { nodes: { LZ: P.points[0] }, links: '' },
};

export function buildCave(world) {
  const L = CAVE;
  for (const [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot] of COLLIDERS) world.addBox([x0, y0, z0], [x1, y1, z1], tag, { walk, solid, shoot });
  for (const [x, z, r] of TRUNKS) { const g = world.ground(x, z, 60); world.addBox([x - r, g - 0.3, z - r], [x + r, g + 3, z + r], 'trunk'); }
  const on = p => [p[0], world.ground(p[0], p[2], p[1] + 1), p[2]];
  return { geo: {}, def: { arena: true, time: L.time, lz: on(L.lz), sight: L.sight, enemies: [], charges: [], hostages: [] }, start: L.start.map(on), startYaw: L.startYaw, floorY: null, cars: [] };
}
