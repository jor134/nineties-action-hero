// Mission 03: THE CITY. Terrorists have taken over downtown: bombs on the streets, hostages, and their leader at the top of the
// glass tower at the north end. Start at the police barricade at the south end of the middle avenue and fight north, block by
// block, defuse the bombs, free the hostages and get everyone to the tower plaza for the helicopter.
// (Stage 1 of 3: the streets. Next: the tower's lobby, a floor and the roof with the boss and the rooftop rescue; then the nightclub,
// the precinct, the marina, wire-cut bombs and You Can't Hide's civilians as hostages.)
// Played by day or by night (the host picks): at night the street lamps and their pools of light come on and the windows glow.
// Map, colliders and named points: tools/city_make.py (static/assets/city.glb, city_height.bin, levels/city_layout.js).
import { rng } from '../math.js';
import { COLLIDERS, P } from './city_layout.js';
import { wayOut, BOSS_MELEE } from './dam.js';

const PI = Math.PI, E = -PI / 2, W = PI / 2, S = PI, N = 0;
const ST = P.sets, Y = ST.marina.yacht, CIV = ['civ_m1', 'civ_f1', 'civ_m2', 'civ_f2', 'civ_m3'];
const xyz = a => a.map(([x, z, y = 0]) => [x, y, z]);   // [x, z, y?] -> [x, y, z]   // facing for people: east (+x), west, south (+z), north (-z)
const LZ = P.helipad, ROOFY = P.roof[1];   // the tower roof's floor (122.6 m); its parapet is 0.5 m (tools/city_make.py PARAPET)                                           // the helipad on the tower's roof
const PLAZA = [33, 0, -78];                                     // the police line on the plaza: where the street hostages go
const TOP = P.top, T = (x, z) => [P.tower[0] + x, P.tower[2] + z];   // the top floor; tower-relative x, z (north is -z)
// the top floor's hostages walk out of the conference room, round the core, up the stair and out of the roof hut to the helipad
const UP_AND_OUT = [[...T(8.25, -1.2), TOP], [...T(8.25, 2.5), TOP], [...T(-6.1, 2.5), TOP], [...T(-6.1, -5.2), TOP], [...T(-4.5, -5.2), TOP], [...T(4.4, -5.2), LZ[1]], [...T(6.6, -5.2), LZ[1]], [...T(7.5, -1.5), LZ[1]]].map(([x, z, y]) => [x, y, z]);

export const CITY = {
  id: 'city', title: 'MISSION 03: DOWNTOWN', time: 2400,
  terrain: 'assets/city.glb', height: 'assets/city_height.bin', bld: 'assets/city_bld.glb', buildings: P.buildings,
  sky: [0.62, 0.74, 0.88, 1], fog: 0.004, ambient: [0.42, 0.43, 0.48, 1], sun: { dir: [-0.45, -0.8, 0.4] },   // (28 Dec: 0.3 left the street in shade nearly black)
  // (21 Dec, Jordan) a city on the horizon: a painted panorama on a dome round the map, a day and a night one (tools/city_sky.py)
  backdrop: { tex: 'assets/sky_downtown_day.png', night: 'assets/sky_downtown_night.png', r: 420, repeat: 2, segs: 64, H: 384,
    rows: [[-4, 383], [0, 336], [3, 296], [6, 256], [9, 216], [12, 180], [16, 148], [22, 116], [35, 76], [55, 36], [90, 0]] },
  // the host's NIGHT: a dark blue sky and haze, a weak bluish moon; the map's lamps and windows light up (game.js cityNight)
  // (18 Dec, Jordan: "everyone shows up as a silhouette until I walk close to a light") brighter: ambient x3, the moon x3, less haze
  night: { sky: [0.03, 0.042, 0.085, 1], fog: 0.009, ambient: [0.16, 0.17, 0.22, 1], sun: { dir: [0.3, -0.85, -0.4], color: [0.55, 0.62, 0.9], intensity: 0.22, set: true } },
  // (17 Dec, Jordan: shot at while still loading in at the barricade) the start is the quiet east end of the first cross
  // street, past the parked cars, facing west up it toward the avenue: every terrorist is 60+ m off (they see 45)
  start: [[66, 0, 131], [66, 0, 134], [68.5, 0, 132.5]], startYaw: W, lz: LZ, road: [[66, 0, 131], [0, 0, 131], [0, 0, -66], [33, 0, -66], PLAZA],
  hostageCount: 1, sight: 45, props: P.liftDoors.map(pos => ({ model: 'lift', file: 'assets/models/lift.glb', pos, yaw: 0 })), music: { name: 'club_music', pos: ST.club.dj, gain: 1.1, ref: 7 }, lifts: P.lifts, intLamps: P.intLamps, sneakY: P.top - 1,
  // John Mcellans' vent (tools/city_make.py): only he fits, crouched. The intake on the plaza by the tower's west face, the duct into the
  // core, up the ladder onto lift A's roof, ride it up the shaft, crawl through the plenum and drop into the boss's office unseen
  links: [{ a: P.vent.ladder, b: P.vent.roofDown, half: [0.55, 0.5], t: 1.0, crawl: true, msg: 'UP THE SERVICE LADDER - ONTO THE LIFT ROOF' },
    { a: P.vent.roofDown, b: P.vent.roofUp, half: [1.1, 1.2], t: 3.0, crawl: true, both: true, msg: 'RIDING THE LIFT ROOF UP THE SHAFT', back: 'RIDING THE LIFT ROOF DOWN' },
    { a: P.vent.hatch, b: P.vent.office, half: [0.55, 0.55], t: 0.8, crawl: true, sneak: true, msg: 'DROPPING IN - THEY HAVEN\'T SEEN YOU' }],
  chargeWord: 'BOMBS', brief: 'CLUB, POLICE HQ, MARINA: CUT THE BOMBS, FREE THE HOSTAGES - THEN THE TOWER - CHOPPER ON THE ROOF', bombMsg: 'THE BOMB WENT OFF',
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
    // the boss: on the roof now (it used to be the corner office), hand to hand: the whole roof is his arena (no guns up there),
    // and its parapet is knee-high: knock him against it and over he goes, hanging on (mission.js LEDGE)
    { pos: [26, -108, ROOFY], yaw: E, model: 'boss', hp: 600, hvt: true, hearing: 20,
      boss: { arena: { x0: 20, x1: 46, z0: -112, z1: -86, y0: ROOFY - 1, y1: ROOFY + 2.5, top: ROOFY + 0.5 }, hp: 600, perPlayer: 300, edges: true }, melee: BOSS_MELEE },
  ],
  // stage 3's set pieces: [x, z] on the ground, [x, z, y] raised; bomber: the charge whose note he carries (0 street, 1 club, 2 station, 3 marina)
  sets: [
    // the Halcyon: the DJ's stage, the floor, the bar, the lobby
    { pos: [-51.2, 30, 0.6], yaw: E, model: 'gunman', bomber: 1, accuracy: 0.45 }, { pos: [-40, 20], yaw: E, model: 'gunman' }, { pos: [-30, 46], yaw: S, model: 'thug' },
    { pos: [-22, 30], yaw: E, model: 'gunman' }, { pos: [-14, 35], yaw: E, model: 'thug' }, { pos: [-45, 48], yaw: E, model: 'thug', patrol: [[-45, 48], [-26, 48]] },
    // the police HQ: the lobby, the bullpen, the cells, the armoury
    { pos: [14, 92], yaw: W, model: 'gunman' }, { pos: [13, 108], yaw: W, model: 'thug' }, { pos: [26, 84], yaw: W, model: 'thug' }, { pos: [34, 106], yaw: W, model: 'gunman' },
    { pos: [40, 116], yaw: W, model: 'thug' }, { pos: [45.5, 80], yaw: N, model: 'thug', patrol: [[45.5, 80], [45.5, 98]] }, { pos: [49, 113], yaw: W, model: 'gunman', bomber: 2 },
    // the marina: the quay, the piers, the yacht, the boathouse
    { pos: [-85, -10], yaw: E, model: 'gunman' }, { pos: [-90, 20], yaw: E, model: 'thug' }, { pos: [-120, -30], yaw: E, model: 'thug', patrol: [[-120, -30], [-99, -30]] },
    { pos: [-113, 0], yaw: E, model: 'gunman' }, { pos: [-120.5, 4.8, Y.deck], yaw: E, model: 'gunman', bomber: 3, accuracy: 0.45 }, { pos: [-88, -38], yaw: E, model: 'thug' },
  ],
  // their bombs and hostages, with the way out to the street
  setBombs: [{ pos: [-49.15, 0.6, 36.5], yaw: W, zone: 'club' }, { pos: [50.15, 0.8, 111], yaw: E, zone: 'station' }, { pos: [-118.5, Y.deck, 4.8], yaw: W, zone: 'marina' },
    // the old boss office on the top floor (16 Dec, Jordan): John Mcellans drops in through the vent and disarms it unseen. No wires: hold grip
    { pos: [25.45, TOP, -104.5], yaw: E, zone: 'office', quiet: true }],   // right at the stage's edge and the table's near edge (its front 3 cm in: Jordan couldn't reach them 0.4-0.55 m in); the wires face (sin yaw, 0, cos yaw): toward you as you come in
  setHostages: [
    ...[[-41.5, 31], [-39, 34.5], [-41.5, 38]].map(([x, z], i) => ({ pos: [x, 0, z], yaw: E, zone: 'club', model: CIV[(i + 1) % 5], path: xyz([[-41.5 + (z - 34.5) * 0, 33], [-28, 33], [-19, 33], [-12, 33], [-8, 33]]).slice(1), end: [-7.5, 0, 38] })),
    ...[['cop_m', 30, 96], ['cop_f', 30, 100]].map(([model, x, z]) => ({ pos: [x, 0, z], yaw: W, zone: 'station', model, path: xyz([[x, 97.5], [21.5, 97.5], [21.5, 104.5], [13, 104.5], [12.5, 98], [8, 98]]), end: [7.5, 0, 92] })),
    { pos: [52, 0, 88], yaw: W, zone: 'station', model: 'civ_m3', path: xyz([[48.5, 86.7], [45.5, 86.7], [45.5, 89.2], [42, 89.2], [41, 97.5], [21.5, 97.5], [21.5, 104.5], [13, 104.5], [12.5, 98], [8, 98]]), end: [7.5, 0, 92] },
    { pos: [Y.x1 - 1.5, Y.deck, 4.8], yaw: E, zone: 'marina', model: 'civ_f2', path: xyz([[Y.gang[0], 3.5, Y.deck], [Y.gang[0], 0.4], [-99, 0], [-90, 0]]), end: [-82, 0, 0] },
  ],
  // the hostages held in the conference room (always these two, on top of the street ones)
  towerHostages: [{ pos: [...T(8.5, -4), TOP], yaw: S, model: 'civ_m2' }, { pos: [...T(11, -4), TOP], yaw: S, model: 'civ_f1' }],
};
CITY.areas = [{ label: 'POLICE BARRICADE', pos: [0, 0, 150], align: 'right' }, { label: 'DOWNTOWN', pos: [-33, 0, 33] }, { label: 'THE TOWER', pos: [P.tower[0], 0, P.tower[2]], align: 'left' },
  { label: 'HALCYON CLUB', pos: ST.club.label }, { label: 'POLICE HQ', pos: ST.station.label, align: 'left' }, { label: 'MARINA', pos: ST.marina.label }];
CITY.route = [[0, 0, 156], [0, 0, -66], [33, 0, -66], [33, 0, -86]];

export function buildCity(world, seed = 1) {
  const L = CITY;
  for (const [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot] of COLLIDERS) world.addBox([x0, y0, z0], [x1, y1, z1], tag, { walk, solid, shoot });
  const gnd = (x, z, y = 3) => { const g = world.ground(x, z, y); return g === -Infinity ? 0 : g; };
  const r = rng(seed * 104729 + 7), shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const bombs = shuffle(L.bombSlots).slice(0, 1), hostages = shuffle(L.hostageSlots).slice(0, L.hostageCount);
  const bomber = bombs.map(b => ({ pos: [b.pos[0] + (b.yaw === W || b.yaw === E ? 0 : 2.2), b.pos[2] + (b.yaw === W || b.yaw === E ? 2.2 : 0)], yaw: b.yaw, model: 'gunman', bomber: 0 }));
  const guards = hostages.map(h => ({ pos: [h.pos[0] + (h.yaw === W || h.yaw === E ? 0 : 1.6), h.pos[2] + (h.yaw === W || h.yaw === E ? 1.8 : 0)], yaw: h.yaw, model: 'thug' }));
  const place = p => p.length === 3 ? [p[0], p[2], p[1]] : [p[0], gnd(p[0], p[1]), p[1]];
  const ways = { nodes: Object.fromEntries(Object.entries(L.ways.nodes).map(([k, v]) => [k, v.length === 3 ? [v[0], v[2]] : v])), links: L.ways.links };
  const def = {
    time: L.time, lz: [LZ[0], LZ[1] + 0.03, LZ[2]], sight: L.sight, hvtNag: L.hvtNag, sneakY: L.sneakY, winMsg: L.winMsg, winLossMsg: L.winLossMsg, chargeWord: L.chargeWord,
    enemies: [...L.enemies, ...guards, ...bomber, ...L.sets].map(e => ({ ...e, pos: place(e.pos), patrol: e.patrol && e.patrol.map(place) })),
    charges: [...bombs.map(c => ({ pos: [c.pos[0], gnd(c.pos[0], c.pos[2]) + 0.16, c.pos[2]], yaw: c.yaw, zone: c.zone })), ...L.setBombs.map(c => ({ pos: [c.pos[0], c.pos[1] + 0.16, c.pos[2]], yaw: c.yaw, zone: c.zone, quiet: c.quiet }))]
      .map(c => ({ ...c, wires: !c.quiet, right: Math.floor(r() * 3) })),
    hostages: [...hostages.map(h => ({ pos: [h.pos[0], gnd(h.pos[0], h.pos[2]), h.pos[2]], yaw: h.yaw, zone: 'street', path: wayOut(h.node, (x, z) => gnd(x, z), ways), end: PLAZA, model: CIV[Math.floor(r() * 5)] })),
      ...L.setHostages.map(h => ({ ...h, pos: h.pos.slice(), path: h.path.map(q => [q[0], q[1] || gnd(q[0], q[2]), q[2]]), end: h.end.slice() })),
      ...L.towerHostages.map(h => ({ pos: [h.pos[0], h.pos[2], h.pos[1]], yaw: h.yaw, zone: 'tower', path: UP_AND_OUT.map(q => q.slice()), model: h.model }))],
  };
  const start = L.start.map(p => [p[0], gnd(p[0], p[2]), p[2]]);
  return { geo: {}, def, start, startYaw: L.startYaw, floorY: null, cars: P.cars.map(c => ({ kind: c.kind, pos: c.pos.slice(), yaw: c.yaw })) };
}
