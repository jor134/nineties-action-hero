// Mission 05: FUTURE CITY (being built: DEV > MAP IN PROGRESS). A compact downtown of the future: ten towers round two avenues and
// a tube bridge, five glass pavilions in the plazas (three floors, stairs inside, a balcony on every upper floor a flier can land on),
// and the curved landmark with a glass lift up its west face to a sky deck 80 m up (the boss fight: Key Neo, who flies).
// The towers come in two levels of detail (game.js lodTick: P.lodBoxes, the full model within P.lodNear metres of its walls).
// Map, colliders and named points: tools/futurecity_make.py (static/assets/futurecity.glb, futurecity_height.bin, futurecity_layout.js).
// Stage 1 (17 Dec): the map, to walk round in the headset: a handful of terrorists, no objectives yet.
import { COLLIDERS, OBBS, P } from './futurecity_layout.js';

const O = P.ours, DECK = O.deck;
export const FUTURECITY = {
  id: 'futurecity', title: 'MISSION 05: FUTURE CITY', time: 1800,
  terrain: 'assets/futurecity.glb', height: 'assets/futurecity_height.bin',
  lodBoxes: P.lodBoxes, lodNear: P.lodNear,
  // hover cars ("Whaler future cars pack", tools/fcar_make.py): the full car within game.js CAR_NEAR, a light one beyond (as Downtown)
  models: { fcars: 'assets/models/fcars.glb', fcars_lo: 'assets/models/fcars_lo.glb' }, carModels: { hi: 'fcars', lo: 'fcars_lo' },
  // the towers' full models: two files of their own (a Worker serves 25 MiB at most), placed where they are made
  props: [{ model: 'fc_near_a', file: 'assets/futurecity_near_a.glb', pos: [0, 0, 0], yaw: 0 }, { model: 'fc_near_b', file: 'assets/futurecity_near_b.glb', pos: [0, 0, 0], yaw: 0 }],
  sky: [0.62, 0.72, 0.85, 1], fog: 0.004, ambient: [0.4, 0.4, 0.44, 1], sun: { dir: [-0.4, -0.8, 0.35] },
  start: [[-88, 0, -2], [-88, 0, 0], [-88, 0, 2]], startYaw: -Math.PI / 2,
  lz: [DECK.pad[0] + 4, DECK.y, DECK.pad[2]], heliAt: [DECK.pad[0], DECK.y + 2.5, DECK.pad[2]],
  lifts: [{ down: O.lift.down, up: O.lift.up, half: O.lift.half }],
  hostageCount: 0, sight: 45,
  ways: { nodes: { LZ: [DECK.pad[0] + 4, DECK.pad[2]] }, links: '' },
  chargeWord: 'BOMBS', brief: 'MAP PREVIEW: WALK THE CITY - THE GLASS LIFT ON THE LANDMARK GOES UP TO THE SKY DECK',
  winMsg: 'CITY SECURED', timeoutMsg: 'TIME UP',
  // a first handful (stage 2 places the real ones): two on the crossroads, one on each pavilion's upper floors
  enemies: [{ pos: [-30, 6], yaw: Math.PI / 2, model: 'gunman' }, { pos: [38, -6], yaw: Math.PI / 2, model: 'thug' },
    ...['nw', 'sw', 'mn', 'ms', 'se'].flatMap((k, i) => O[k].inside.slice(1).map((q, j) => ({ pos: [q[0] + (j ? 3 : -3), q[2], q[1]], yaw: i * 1.3 + j, model: j ? 'thug' : 'gunman' })))],
};
FUTURECITY.areas = [{ label: 'START', pos: [-88, 0, 0], align: 'left' }, { label: 'THE LANDMARK: SKY DECK', pos: [DECK.pad[0], 0, DECK.pad[2]], align: 'right' }];
FUTURECITY.route = [[-88, 0, 0], [-33, 0, 0], [38, 0, 0], [O.lift.down[0], 0, O.lift.down[2]]];

export function buildFuturecity(world, seed = 1) {
  const L = FUTURECITY;
  for (const [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot] of COLLIDERS) world.addBox([x0, y0, z0], [x1, y1, z1], tag, { walk, solid, shoot });
  for (const [x, z, hx, hz, ang, y0, y1, tag, walk, solid, shoot] of OBBS) world.addObb([x, z], [hx, hz], ang, y0, y1, tag, { walk, solid, shoot });
  const def = { time: L.time, lz: L.lz.slice(), heliAt: L.heliAt, sight: L.sight, winMsg: L.winMsg, timeoutMsg: L.timeoutMsg, chargeWord: L.chargeWord, enemies: L.enemies.map(e => ({ ...e, pos: [e.pos[0], e.pos[2] || 0, e.pos[1]] })), charges: [], hostages: [] };
  return { geo: {}, def, start: L.start.map(p => p.slice()), startYaw: L.startYaw, floorY: null, cars: P.cars.map(c => ({ kind: c.kind, pos: c.pos.slice(), yaw: c.yaw })) };
}
