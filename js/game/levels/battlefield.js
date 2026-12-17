// Mission 06: THE FUTURE BATTLEFIELD (being built: DEV > MAP IN PROGRESS). An open wasteland of a war after the end, ~300 m square,
// to take in any order (Jordan, 17 Dec): blow up the radio tower (north-east) and the ammo depot (east), free the prisoners of war
// (the wire-fenced camp, west), and fight GP-T800 hand to hand in the concrete bunker (north) - he only dies if he can't recharge in
// the sun: two holes in its roof throw shafts of sun on the floor; keep him in the shade (stage 4).
// Map, colliders and named points: tools/battlefield_make.py (static/assets/battlefield.glb, battlefield_height.bin, battlefield_layout.js).
// Stage 3 (17 Dec): the map, to walk round in the headset: a handful of terrorists, no objectives yet.
import { COLLIDERS, OBBS, P } from './battlefield_layout.js';

const PL = P.places;
export const BATTLEFIELD = {
  id: 'battlefield', title: 'MISSION 06: THE FUTURE BATTLEFIELD', time: 1800,
  terrain: 'assets/battlefield.glb', height: 'assets/battlefield_height.bin',
  // an ash-brown haze over the wasteland, a hard low sun from the south-west (the bunker's roof holes throw it on its floor)
  sky: [0.58, 0.5, 0.44, 1], fog: 0.0075, ambient: [0.36, 0.33, 0.3, 1], sun: { dir: [0.35, -0.75, -0.45] },
  sunShadow: { range: 70, cascades: 2 },
  start: P.start, startYaw: 0, lz: P.lz, heliAt: P.heli,
  hostageCount: 0, sight: 55,
  ways: { nodes: { LZ: [P.lz[0], P.lz[2]] }, links: '' },
  chargeWord: 'TARGETS', brief: 'MAP PREVIEW: THE RADIO TOWER (NORTH-EAST), THE AMMO DEPOT (EAST), THE POW CAMP (WEST), THE BUNKER (NORTH)',
  winMsg: 'THE BATTLEFIELD IS OURS', timeoutMsg: 'TIME UP',
  // a first handful (stage 4 places the real ones): one in each place, two in the trenches
  enemies: [{ pos: [PL.radio[0] - 4, PL.radio[2] + 6], yaw: 0, model: 'gunman' }, { pos: [PL.depot[0] - 6, PL.depot[2]], yaw: Math.PI / 2, model: 'thug' },
    { pos: [P.pow.gate[0] + 3, P.pow.gate[2] - 4], yaw: 0, model: 'gunman' }, { pos: [P.bunker.hall[0], P.bunker.hall[2]], yaw: 0, model: 'thug' },
    { pos: [P.trenches[0][3][0], P.trenches[0][3][1]], yaw: 0, model: 'gunman' }, { pos: [P.trenches[1][4][0], P.trenches[1][4][1]], yaw: 0, model: 'thug' }],
};
BATTLEFIELD.areas = [{ label: 'START', pos: P.start[1] }, { label: 'RADIO TOWER', pos: PL.radio, align: 'right' }, { label: 'AMMO DEPOT', pos: PL.depot, align: 'right' },
  { label: 'POW CAMP', pos: PL.pow, align: 'left' }, { label: 'BUNKER', pos: PL.bunker }];
BATTLEFIELD.route = [P.start[1], [PL.depot[0] - 30, 0, PL.depot[2]], [PL.radio[0] - 20, 0, PL.radio[2] + 20], [PL.bunker[0], 0, PL.bunker[2] + 20]];

export function buildBattlefield(world, seed = 1) {
  const L = BATTLEFIELD;
  for (const [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot] of COLLIDERS) world.addBox([x0, y0, z0], [x1, y1, z1], tag, { walk, solid, shoot });
  for (const [x, z, hx, hz, ang, y0, y1, tag, walk, solid, shoot] of OBBS) world.addObb([x, z], [hx, hz], ang, y0, y1, tag, { walk, solid, shoot });
  const ground = p => { const g = world.ground(p[0], p[1], 50); return [p[0], Number.isFinite(g) ? g : 0, p[1]]; };
  const def = { time: L.time, lz: L.lz.slice(), heliAt: L.heliAt, sight: L.sight, winMsg: L.winMsg, timeoutMsg: L.timeoutMsg, chargeWord: L.chargeWord, charges: [], hostages: [],
    enemies: L.enemies.map(e => ({ ...e, pos: ground(e.pos) })) };
  return { geo: {}, def, start: L.start.map(p => p.slice()), startYaw: L.startYaw, floorY: null, cars: [] };
}
