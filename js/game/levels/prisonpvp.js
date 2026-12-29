// The Prison as a PvP map (26 Dec, Jordan; under the dev lock like all of PvP). Not the mission's building: 16 players through one front
// door and one stair a floor would be a queue. tools/prison_make.py --pvp builds it its own: a door at each end (a team outside each),
// two whole stairwells on opposite sides, the ground floor and three galleries (the two floors above closed), the tower's bridges on
// every gallery, and the same cover seen from either end. You can shoot out of and into its barred windows. The teams change ends
// every round. Spots: node tools/pvp_points.mjs prison.
import { PRISON } from './prison.js';
import { COLLIDERS, RINGS, OBBS, P } from './prisonpvp_layout.js';
import { Q } from './prisonpvp_spots.js';

export const MID = [0, 0, 0], YARD = P.yard;   // the middle: the tower's ground-floor room
export const PRISONPVP = {
  id: 'prisonpvp', zoneSign: [2.1, 0.45], title: 'PVP: THE PRISON', time: 3600, arena: true,
  terrain: 'assets/prisonpvp.glb', height: PRISON.height, sky: PRISON.sky, fog: PRISON.fog, ambient: PRISON.ambient, sun: PRISON.sun, sunShadow: PRISON.sunShadow, backdrop: PRISON.backdrop,
  hideUnseen: true,   // a player behind walls (another floor, round the gallery) isn't drawn
  start: Q.spots.slice(0, 3), startYaw: 0, lz: Q.spots[0],
  bases: { north: Q.north, south: Q.south }, spots: Q.spots, points: Q.spots, mid: MID, reach: 999, sight: 40, uneven: true,
  // coming back in a building: a metre of height counts as `lift` metres away (a floor is about 15), `gap` metres from an enemy will do
  // when he can't see you, and one of the `pick` best spots on your half, whatever floor
  fwd: 8, lift: 5, gap: 17, pick: 9, hop: 34,
  hostageCount: 0, chargeWord: 'NONE', brief: 'FRAME TEST: STAND STILL AND LOOK ROUND SLOWLY', winMsg: '', targets: [], hostageSlots: [], enemies: [], ways: { nodes: { LZ: Q.spots[0] }, links: '' },
};
export function buildWalls(world) {
  for (const [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot] of COLLIDERS) world.addBox([x0, y0, z0], [x1, y1, z1], tag, { walk, solid, shoot });
  for (const [r0, r1, y0, y1, gaps, tag, walk, solid, shoot] of RINGS) world.addRing([0, 0], r0, r1, y0, y1, gaps, tag, { walk, solid, shoot });
  for (const [x, z, hx, hz, ang, y0, y1, tag, walk, solid, shoot] of OBBS) world.addObb([x, z], [hx, hz], ang, y0, y1, tag, { walk, solid, shoot });
}
export function buildPrisonpvp(world) {
  const L = PRISONPVP; buildWalls(world); const on = p => [p[0], world.ground(p[0], p[2], p[1] + 1), p[2]];
  return { geo: {}, def: { arena: true, time: L.time, lz: on(L.lz), sight: 40, enemies: [], charges: [], hostages: [] }, start: L.start.map(on), startYaw: L.startYaw, floorY: null, cars: [] };
}
