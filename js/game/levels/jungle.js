// Mission 02: THE JUNGLE BASE. Terrorists hold hostages in a log-fenced camp deep in the jungle. Leave the jeep, follow the dirt
// road north through the bush (a checkpoint halfway), get into the camp, free the hostages (in bamboo cages in the yard and locked
// in the HQ or the barracks), blow up the ammo dump, take out the radio mast, then lead everyone out of the north-east gate to
// the helicopter landing zone. If they spot you while the radio still stands, they radio for backup: take the mast down in time
// or more terrorists come up the trail from the landing zone.
// Map, colliders and named points: tools/jungle_make.py (static/assets/jungle.glb, jungle_height.bin, levels/jungle_layout.js).
import { rng } from '../math.js';
import { COLLIDERS, TRUNKS, P } from './jungle_layout.js';
import { wayOut } from './dam.js';

const PI = Math.PI, E = -PI / 2, W = PI / 2, S = PI, N = 0;   // facing for people: east (+x), west, south (+z), north (-z)
const F1 = 1.4, F2 = 4.3, TW = 4.5;                           // hut floors, watchtower platforms

export const JUNGLE = {
  id: 'jungle', title: 'MISSION 02: THE JUNGLE BASE', time: 1500,
  terrain: 'assets/jungle.glb', height: 'assets/jungle_height.bin',
  // dusk: the sun low in the west, orange and dim, an orange sky; the haze in the sky's colour (set: the sun's colour and strength are applied)
  sky: [0.78, 0.38, 0.16, 1], fog: 0.009, sun: { dir: [-0.92, -0.2, 0.25], color: [1, 0.5, 0.22], intensity: 0.75, set: true },
  start: P.start, startYaw: N, lz: P.lz, road: P.road,   // road: drawn on the pause menu's map
  hostageCount: 4, sight: 30,                  // terrorists see 30 m in the bush (40 on the dam)
  chargeWord: 'C4', brief: 'FREE THE HOSTAGES - BLOW THE AMMO DUMP AND THE RADIO MAST',
  timeoutAny: true, timeoutMsg: 'THE HOSTAGES WERE MOVED', winMsg: 'HOSTAGES RESCUED', winLossMsg: 'RESCUED - HOSTAGE LOST',
  backup: { delay: 25 },                       // seconds from being spotted to the backup squad setting off, unless the radio is down
  // the two things to blow up: plant C4 (hold grip 3 s), it goes off 12 s later
  targets: [
    { pos: P.dump, yaw: 0, zone: 'dump', label: 'AMMO DUMP - PLANT C4', node: 'jg-dump', blast: P.dumpCentre },
    { pos: P.mast, yaw: 0, zone: 'radio', label: 'RADIO MAST - PLANT C4', node: 'jg-mast', blast: P.mastCentre },
  ],
  // hostage slots: kneeling in a cage (near its door) or in a room. At most two in cages, always one in the HQ.
  hostageSlots: [
    { pos: [P.cages[0][0], 0, P.cages[0][2] + 0.35], yaw: S, zone: 'cage', node: 'c1' },
    { pos: [P.cages[1][0], 0, P.cages[1][2] + 0.35], yaw: S, zone: 'cage', node: 'c2' },
    { pos: [P.cages[2][0], 0, P.cages[2][2] + 0.35], yaw: S, zone: 'cage', node: 'c3' },
    { pos: P.hq_off1, yaw: W, zone: 'hq', node: 'off1' },
    { pos: P.hq_off2, yaw: W, zone: 'hq', node: 'off2' },
    { pos: P.bar_room, yaw: E, zone: 'bar', node: 'bar' },
  ],
  // the way out for freed hostages: [x, y, z] nodes and the walkable links between them
  ways: {
    nodes: {
      c1: P.cages[0], c2: P.cages[1], c3: P.cages[2], o1: [P.cages[0][0], 0, -55.6], o2: [P.cages[1][0], 0, -55.6], o3: [P.cages[2][0], 0, -55.6],
      yW: [-8, 0, -54], yC: [3, 0, -54], yE: [8, 0, -54], yE2: [8, 0, -66], yE3: [8, 0, -88], yW2: [-8, 0, -66],
      off1: P.hq_off1, d1: P.hq_door1, hin: P.hq_in, hp: P.hq_porch, hf: P.hq_foot, hf2: [3, 0, -69],
      off2: P.hq_off2, d2: P.hq_door2, m2: P.hq_main2, up: P.hq_up, st: P.hq_stair,
      bar: P.bar_room, bin: P.bar_in, bp: P.bar_porch, bf: P.bar_foot,
      gNin: P.gateNin, gN: P.gateN, ...Object.fromEntries(P.trail.map((p, i) => ['t' + i, p])), LZ: P.lz,
    },
    links: 'c1-o1 c2-o2 c3-o3 o1-yW o2-yW o3-yC yW-yC yC-yE yE-yE2 yE2-yE3 yE3-gNin gNin-gN gN-t0 yW2-yE2 ' +
      'off1-d1 d1-hin hin-hp hp-hf hf-hf2 hf2-yE2 off2-d2 d2-m2 m2-up up-st st-hin bar-bin bin-bp bp-bf bf-yW2 ' +
      P.trail.map((p, i) => i ? `t${i - 1}-t${i}` : '').join(' ') + ` t${P.trail.length - 1}-LZ`,
  },
  // terrorists: pos [x, z] on the ground or [x, z, y]; patrols are lists of the same
  enemies: [
    // on the road: a pair on patrol, the checkpoint, a patrol before the camp, the gate
    { pos: [9, 152], yaw: S, model: 'gunman', patrol: [[9, 152], [11, 165]] },
    { pos: [12, 146], yaw: S, model: 'thug' },
    { pos: [P.checkpoint[0] + 3, P.checkpoint[2] - 2], yaw: S, model: 'gunman' },
    { pos: [P.checkpoint[0] - 3, P.checkpoint[2] - 3], yaw: S, model: 'thug' },
    { pos: [P.checkpoint[0], P.checkpoint[2] - 5], yaw: S, model: 'thug', accuracy: 0.45 },
    { pos: [2, 40], yaw: S, model: 'gunman', patrol: [[2, 40], [4, 18], [-2, -5]] },
    { pos: [-6, -21.5], yaw: S, model: 'thug' },
    { pos: [6, -21.5], yaw: S, model: 'gunman' },
    // the watchtowers
    ...P.towers.map((t, i) => ({ pos: [t[0], t[2], TW], yaw: i === 2 ? S : S, model: 'gunman', accuracy: 0.45 })),
    // the yard
    { pos: [0, -40], yaw: N, model: 'thug', patrol: [[0, -40], [-12, -50], [0, -64], [12, -54]] },
    { pos: [-7, -62], yaw: S, model: 'gunman' },
    { pos: [3, -69], yaw: S, model: 'thug' },
    { pos: [19, -57], yaw: S, model: 'gunman' },
    { pos: [21, -39], yaw: S, model: 'thug', patrol: [[21, -39], [26, -46]] },
    { pos: [-26, -40], yaw: E, model: 'gunman', patrol: [[-26, -40], [-26, -88]] },
    { pos: [13, -95], yaw: S, model: 'thug' },
    // inside the huts
    { pos: [-3, -80, F1], yaw: S, model: 'gunman' },
    { pos: [-3, -78, F2], yaw: S, model: 'thug' },
    { pos: [-24, -67, F1], yaw: E, model: 'thug' },
    { pos: [-20, -70.6, F1], yaw: E, model: 'gunman' },
    { pos: [-20, -46.5, F1], yaw: N, model: 'thug' },
    { pos: [20.5, -72, F1], yaw: W, model: 'gunman' },
    { pos: [16.5, -50, F1], yaw: W, model: 'thug' },
    { pos: [17.5, -49.5, F2], yaw: W, model: 'gunman' },   // the radio operator
    // on the trail and at the landing zone
    { pos: [18, -121], yaw: S, model: 'thug' },
    { pos: [29, -137], yaw: W, model: 'gunman' },
    // the backup squad: waiting off the map until called, then up the trail into the camp
    ...[[24, -150], [26, -151], [22, -151], [25, -153], [23, -153]].map(([x, z], i) => ({ pos: [x, z], yaw: N, model: i % 2 ? 'thug' : 'gunman', reserve: true, patrol: [[x, z], [P.trail[0][0], P.trail[0][2] + 2], [8, -66]] })),
  ],
};

// the mission menu's map (tools/map_preview.mjs -> static/assets/maps/jungle.json): the camp's buildings by name, and the way in:
// up the road to the south gate, through the camp, out the north gate and along the trail to the LZ
JUNGLE.areas = [{ label: 'THE CAMP', pos: [-30, 0, -64], align: 'right' }, { label: 'AMMO DUMP, RADIO MAST', pos: [30, 0, -56], align: 'left' }, { label: 'CHECKPOINT', pos: P.checkpoint }];   // the camp is small at this scale: named as one
JUNGLE.route = [...P.road.filter(p => p[2] > P.gateS[2]), P.gateS, P.gateSin, [0, 0, -62], [13, 0, -90], P.gateNin, P.gateN, ...P.trail, P.lz];
export function buildJungle(world, seed = 1) {
  const L = JUNGLE;
  for (const [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot] of COLLIDERS) world.addBox([x0, y0, z0], [x1, y1, z1], tag, { walk, solid, shoot });
  const gnd = (x, z, y = 10) => { const g = world.ground(x, z, y); return g === -Infinity ? 0 : g; };
  for (const [x, z, r] of TRUNKS) { const g = gnd(x, z, 3); world.addBox([x - r, g - 0.3, z - r], [x + r, g + 3, z + r], 'trunk'); }
  // this run's hostages: four of the six slots, at most two in cages, always one in the HQ
  const r = rng(seed * 7919 + 29), shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const hostages = [shuffle(L.hostageSlots.filter(s => s.zone === 'hq'))[0]];
  for (const s of shuffle(L.hostageSlots)) {
    if (hostages.length >= L.hostageCount) break;
    if (hostages.includes(s) || (s.zone === 'cage' && hostages.filter(h => h.zone === 'cage').length >= 2)) continue;
    hostages.push(s);
  }
  // a terrorist guards each hostage: outside the cage door, or in the room's doorway side
  const guards = hostages.map(h => h.zone === 'cage' ? { pos: [h.pos[0] + 1.6, h.pos[2] + 2.2], yaw: N, model: 'thug' }
    : { pos: [h.pos[0] - (h.zone === 'bar' ? -1.8 : 1.6), h.pos[2] + 1.2, h.pos[1]], yaw: h.yaw, model: 'thug' });
  const place = p => p.length === 3 ? [p[0], p[2], p[1]] : [p[0], gnd(p[0], p[1]), p[1]];
  const way = (from) => wayOut(from, (x, z) => gnd(x, z), { nodes: Object.fromEntries(Object.entries(L.ways.nodes).map(([k, v]) => [k, [v[0], v[2], v[1]]])), links: L.ways.links });
  const lz = [L.lz[0], gnd(L.lz[0], L.lz[2]) + 0.03, L.lz[2]];
  const def = {
    time: L.time, lz, sight: L.sight, backup: L.backup, timeoutAny: L.timeoutAny, timeoutMsg: L.timeoutMsg, winMsg: L.winMsg, winLossMsg: L.winLossMsg, chargeWord: L.chargeWord,
    enemies: [...L.enemies, ...guards].map(e => ({ ...e, pos: place(e.pos), patrol: e.patrol && e.patrol.map(place) })),
    charges: L.targets.map(t => ({ pos: t.pos.slice(), yaw: t.yaw, zone: t.zone, plant: true, label: t.label, node: t.node, blast: t.blast })),
    hostages: hostages.map(h => ({ pos: h.pos.slice(), yaw: h.yaw, zone: h.zone, path: way(h.node) })),
  };
  const start = L.start.map(p => [p[0], gnd(p[0], p[2]), p[2]]);
  return { geo: {}, def, start, startYaw: L.startYaw, floorY: 0, cars: [] };
}
