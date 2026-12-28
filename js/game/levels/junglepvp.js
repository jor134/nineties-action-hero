// The Jungle Base as a PvP map (23 Dec, Jordan; under the dev lock like all of PvP): the same camp, no mission. The middle is the yard; one
// team comes down the trail from the landing zone in the north, the other up the road from the south, about as far on foot. A log fence
// closes the road 62 m south of the camp's gate, and the map past it isn't drawn. The teams change ends every round (`uneven`:
// the camp isn't the same from both sides, as the cave is). Spots: tools/pvp_points.mjs. The map itself: levels/jungle.js, tools/jungle_make.py.
import { Geo } from '../geo.js';
import { JUNGLE } from './jungle.js';
import { COLLIDERS, TRUNKS } from './jungle_layout.js';
import { Q } from './junglepvp_layout.js';

export const MID = [0, 0, -62], SOUTH = 34;   // the middle of the yard; the fence across the road
export const JUNGLEPVP = {
  id: 'junglepvp', geoLight: 'assets/junglepvp_geo.bin', title: 'PVP: THE JUNGLE BASE', time: 3600, arena: true,
  terrain: JUNGLE.terrain, height: JUNGLE.height, sky: JUNGLE.sky, fog: JUNGLE.fog, sun: JUNGLE.sun, sunShadow: { range: 60, cascades: 2 },
  hide: /^jg-((banana|veg|rock|bark|palm)-[6-9]|(ground|tree|palm)-[7-9]|jeep)/,   // the road beyond the fence: not drawn (a third of the map's leaves)
  start: Q.spots.slice(0, 3), startYaw: 0, lz: Q.spots[0],
  bases: { north: Q.north, south: Q.south }, spots: Q.spots, points: [...Q.spots, ...Q.inside], mid: MID, reach: 999, fwd: 42, sight: 32, uneven: true,   // fwd: teams come back outside the camp's fence; sight: how far bots see (the leaves hide more than the server knows)
  hostageCount: 0, chargeWord: 'NONE', brief: 'FRAME TEST: STAND STILL AND LOOK ROUND SLOWLY', winMsg: '', targets: [], hostageSlots: [], enemies: [], ways: { nodes: { LZ: Q.spots[0] }, links: '' },
};
// what stops you and your bullets: the camp's own colliders, the tree trunks, the fence
export function buildWalls(world) {
  for (const [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot] of COLLIDERS) world.addBox([x0, y0, z0], [x1, y1, z1], tag, { walk, solid, shoot });
  for (const [x, z, r] of TRUNKS) { const gg = world.ground(x, z, 3), g = gg === -Infinity ? 0 : gg; world.addBox([x - r, g - 0.3, z - r], [x + r, g + 3, z + r], 'trunk'); }
  world.addBox([-60, -5, SOUTH - 0.2], [60, 3, SOUTH + 0.2], 'fence', { walk: false }); world.addBox([-60, 3, SOUTH - 0.2], [60, 40, SOUTH + 0.2], 'edge', { walk: false, shoot: false });
}
export function buildJunglepvp(world) {
  const L = JUNGLEPVP; buildWalls(world); const logs = new Geo();
  for (let x = -30, i = 0; x < 32; x += 0.34, i++) { const g = world.baseGround(x, SOUTH), h = 3 + 0.35 * Math.sin(i * 12.9898) * Math.cos(i * 4.1); if (Number.isFinite(g)) logs.cyl([x, g - 0.3, SOUTH], 0.17, h + 0.3, 6, 0.15); }
  for (const y of [0.9, 2.1]) for (let x = -30; x < 32; x += 2) { const g = world.baseGround(x + 1, SOUTH); if (Number.isFinite(g)) logs.box([x, g + y - 0.08, SOUTH - 0.26], [x + 2, g + y + 0.08, SOUTH - 0.14], 1); }
  const on = p => [p[0], world.ground(p[0], p[2], p[1] + 1), p[2]];
  return { geo: { dark: logs }, def: { arena: true, time: L.time, lz: on(L.lz), sight: 40, enemies: [], charges: [], hostages: [] }, start: L.start.map(on), startYaw: L.startYaw, floorY: 0, cars: [] };
}
