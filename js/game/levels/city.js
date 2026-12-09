// Mission 03: THE CITY. Terrorists have taken over downtown: bombs on the streets, hostages, and their leader at the top of the
// glass tower at the north end. Start at the police barricade at the south end of the middle avenue and fight north, block by
// block, defuse the bombs, free the hostages and get everyone to the tower plaza for the helicopter.
// (Stage 1 of 3: the streets. Next: the tower's lobby, a floor and the roof with the boss and the rooftop rescue; then the nightclub,
// the precinct, the marina, wire-cut bombs and You Can't Hide's civilians as hostages.)
// Played by day or by night (the host picks): at night the street lamps and their pools of light come on and the windows glow.
// Map, colliders and named points: tools/city_make.py (static/assets/city.glb, city_height.bin, levels/city_layout.js).
import { rng } from '../math.js';
import { COLLIDERS, P } from './city_layout.js';
import { wayOut } from './dam.js';

const PI = Math.PI, E = -PI / 2, W = PI / 2, S = PI, N = 0;   // facing for people: east (+x), west, south (+z), north (-z)
const LZ = P.helipad;                                           // the helipad on the tower's roof
const PLAZA = [33, 0, -78];                                     // the police line on the plaza: where the street hostages go
const TOP = P.top, T = (x, z) => [P.tower[0] + x, P.tower[2] + z];   // the top floor; tower-relative x, z (north is -z)
// the top floor's hostages walk out of the conference room, round the core, up the stair and out of the roof hut to the helipad
const UP_AND_OUT = [[...T(8.25, -1.2), TOP], [...T(8.25, 2.5), TOP], [...T(-6.1, 2.5), TOP], [...T(-6.1, -5.2), TOP], [...T(-4.5, -5.2), TOP], [...T(4.4, -5.2), LZ[1]], [...T(6.6, -5.2), LZ[1]], [...T(7.5, -1.5), LZ[1]]].map(([x, z, y]) => [x, y, z]);

export const CITY = {
  id: 'city', title: 'MISSION 03: DOWNTOWN', time: 1500,
  terrain: 'assets/city.glb', height: 'assets/city_height.bin', bld: 'assets/city_bld.glb', buildings: P.buildings,
  sky: [0.62, 0.74, 0.88, 1], fog: 0.004, sun: { dir: [-0.45, -0.8, 0.4] },
  // the host's NIGHT: a dark blue sky and haze, a weak bluish moon; the map's lamps and windows light up (game.js cityNight)
  night: { sky: [0.03, 0.045, 0.09, 1], fog: 0.012, sun: { dir: [0.3, -0.85, -0.4], color: [0.55, 0.62, 0.85], intensity: 0.22, set: true } },
  start: P.start, startYaw: N, lz: LZ, road: [[0, 0, 156], [0, 0, -66], [33, 0, -66], PLAZA],
  hostageCount: 2, sight: 45, lifts: P.lifts, intLamps: P.intLamps,
  chargeWord: 'BOMBS', brief: 'DEFUSE THE BOMBS - FREE THE HOSTAGES - TAKE THE TOWER - THE CHOPPER LANDS ON THE ROOF',
  hvtNag: 'THEIR LEADER IS AT THE TOP OF THE TOWER - TAKE THE LIFT',
  winMsg: 'THE CITY IS SAFE', winLossMsg: 'SAFE - HOSTAGE LOST',
  lamps: P.lamps,
  // bomb slots on the sidewalks along the way (three of them each run)
  bombSlots: [
    { pos: [-7.6, 0, 100], yaw: E, zone: 'south' }, { pos: [7.6, 0, 40], yaw: W, zone: 'mid' }, { pos: [-30, 0, 7.6], yaw: S, zone: 'mid' },
    { pos: [40, 0, -7.6], yaw: N, zone: 'north' }, { pos: [-7.6, 0, -40], yaw: E, zone: 'north' }, { pos: [20, 0, -58.4], yaw: S, zone: 'plaza' },
  ],
  // hostage slots: kneeling on the sidewalk by a wall, a guard beside them
  hostageSlots: [
    { pos: [7.8, 0, 110], yaw: W, node: 'h1' }, { pos: [-7.8, 0, 30], yaw: E, node: 'h2' }, { pos: [30, 0, -7.8], yaw: S, node: 'h3' },
    { pos: [-7.8, 0, -30], yaw: E, node: 'h4' }, { pos: [45, 0, -58], yaw: N, node: 'h5' },
  ],
  ways: {
    nodes: { h1: [7.8, 0, 110], h2: [-7.8, 0, 30], h3: [30, 0, -7.8], h4: [-7.8, 0, -30], h5: [45, 0, -58],
      a1: [0, 0, 110], a2: [0, 0, 66], a3: [0, 0, 30], a4: [0, 0, 0], a5: [30, 0, 0], a6: [0, 0, -30], a7: [0, 0, -66], a8: [33, 0, -66], a9: [45, 0, -66], LZ: [PLAZA[0], PLAZA[2]] },
    links: 'h1-a1 a1-a2 a2-a3 h2-a3 a3-a4 a4-a5 h3-a5 a4-a6 h4-a6 a6-a7 a7-a8 a8-a9 h5-a9 a8-LZ',
  },
  enemies: [
    // the south avenue: a pair at the first crossing, one up the side street
    { pos: [-3, 128], yaw: S, model: 'gunman' }, { pos: [4, 124], yaw: S, model: 'thug' }, { pos: [-30, 133], yaw: E, model: 'thug', patrol: [[-30, 133], [-50, 133]] },
    { pos: [6, 100], yaw: S, model: 'thug', patrol: [[6, 100], [6, 80]] },
    // the middle crossing
    { pos: [-4, 70], yaw: S, model: 'gunman' }, { pos: [5, 62], yaw: S, model: 'thug' }, { pos: [30, 66], yaw: W, model: 'gunman', patrol: [[30, 66], [50, 66]] },
    { pos: [-40, 66], yaw: E, model: 'thug' },
    { pos: [-5, 34], yaw: S, model: 'thug', patrol: [[-5, 34], [-5, 14]] },
    // downtown centre
    { pos: [3, 4], yaw: S, model: 'gunman' }, { pos: [-5, -3], yaw: S, model: 'thug' }, { pos: [35, 3], yaw: W, model: 'thug' }, { pos: [-35, -3], yaw: E, model: 'gunman' },
    { pos: [5, -30], yaw: S, model: 'thug', patrol: [[5, -30], [-5, -50]] },
    // the plaza and the tower
    { pos: [-3, -62], yaw: S, model: 'gunman' }, { pos: [15, -68], yaw: S, model: 'thug' }, { pos: [45, -76], yaw: S, model: 'thug' },
    { pos: [20, -82], yaw: S, model: 'gunman', accuracy: 0.45 },
    // the lobby (the Matrix): gunmen among the marble pillars and behind reception
    { pos: T(-3.5, 7), yaw: S, model: 'gunman' }, { pos: T(3.5, 7), yaw: S, model: 'gunman' }, { pos: T(-9.5, 12), yaw: S, model: 'thug' },
    { pos: T(-9, -2.2), yaw: S, model: 'gunman', accuracy: 0.45 }, { pos: T(9.5, -6.5), yaw: S, model: 'thug', patrol: [T(9.5, -6.5), T(9.5, 2)] }, { pos: T(6, 2), yaw: S, model: 'gunman' },
    // the top floor: guards in the open plan, one with the hostages, and the boss in his corner office
    ...[[T(-8, 6), N, 'gunman'], [T(8, 6), N, 'thug'], [T(0, 10), N, 'gunman'], [T(12, -3.2), W, 'thug'], [T(-3, 3), S, 'gunman']].map(([p, yaw, model]) => ({ pos: [p[0], p[1], TOP], yaw, model })),
    { pos: [...T(-9.75, -8.6), TOP], yaw: S, model: 'boss', hp: 300, hvt: true, accuracy: 0.5, hearing: 20 },
  ],
  // the hostages held in the conference room (always these two, on top of the street ones)
  towerHostages: [{ pos: [...T(8.5, -4), TOP], yaw: S }, { pos: [...T(11, -4), TOP], yaw: S }],
};
CITY.areas = [{ label: 'POLICE BARRICADE', pos: [0, 0, 150], align: 'right' }, { label: 'DOWNTOWN', pos: [-33, 0, 33] }, { label: 'THE TOWER', pos: [P.tower[0], 0, P.tower[2]], align: 'left' }];
CITY.route = [[0, 0, 156], [0, 0, -66], [33, 0, -66], [33, 0, -86]];

export function buildCity(world, seed = 1) {
  const L = CITY;
  for (const [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot] of COLLIDERS) world.addBox([x0, y0, z0], [x1, y1, z1], tag, { walk, solid, shoot });
  const gnd = (x, z, y = 3) => { const g = world.ground(x, z, y); return g === -Infinity ? 0 : g; };
  const r = rng(seed * 104729 + 7), shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const bombs = shuffle(L.bombSlots).slice(0, 3), hostages = shuffle(L.hostageSlots).slice(0, L.hostageCount);
  const guards = hostages.map(h => ({ pos: [h.pos[0] + (h.yaw === W || h.yaw === E ? 0 : 1.6), h.pos[2] + (h.yaw === W || h.yaw === E ? 1.8 : 0)], yaw: h.yaw, model: 'thug' }));
  const place = p => p.length === 3 ? [p[0], p[2], p[1]] : [p[0], gnd(p[0], p[1]), p[1]];
  const ways = { nodes: Object.fromEntries(Object.entries(L.ways.nodes).map(([k, v]) => [k, v.length === 3 ? [v[0], v[2]] : v])), links: L.ways.links };
  const def = {
    time: L.time, lz: [LZ[0], LZ[1] + 0.03, LZ[2]], sight: L.sight, hvtNag: L.hvtNag, winMsg: L.winMsg, winLossMsg: L.winLossMsg, chargeWord: L.chargeWord,
    enemies: [...L.enemies, ...guards].map(e => ({ ...e, pos: place(e.pos), patrol: e.patrol && e.patrol.map(place) })),
    charges: bombs.map(c => ({ pos: [c.pos[0], gnd(c.pos[0], c.pos[2]) + 0.16, c.pos[2]], yaw: c.yaw, zone: c.zone })),
    hostages: [...hostages.map(h => ({ pos: [h.pos[0], gnd(h.pos[0], h.pos[2]), h.pos[2]], yaw: h.yaw, zone: 'street', path: wayOut(h.node, (x, z) => gnd(x, z), ways), end: PLAZA })),
      ...L.towerHostages.map(h => ({ pos: [h.pos[0], h.pos[2], h.pos[1]], yaw: h.yaw, zone: 'tower', path: UP_AND_OUT.map(q => q.slice()) }))],
  };
  const start = L.start.map(p => [p[0], gnd(p[0], p[2]), p[2]]);
  return { geo: {}, def, start, startYaw: L.startYaw, floorY: null, cars: P.cars.map(c => ({ kind: c.kind, pos: c.pos.slice(), yaw: c.yaw })) };
}
