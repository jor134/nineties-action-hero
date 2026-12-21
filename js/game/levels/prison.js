// Mission 04: THE PRISON. Castor Trays has seized a round Bentham prison: he planted bombs, opened every cell and
// gave the prisoners guns. You go in at the ground-floor entrance and fight up through it floor by floor - each floor's stairs are
// on the far side from the last, so you cross every gallery half way round under fire from across the well - defuse the bombs,
// free the guards they took, climb the ladder from the top floor onto the roof and face Castor hand to hand on the roof's
// walkway. Knock him against the knee-high parapet and over he goes (mission.js LEDGE, a round arena). The chopper picks you up
// off the roof.
// Also: bridges from every gallery across the well to the inspection tower (rooms on every floor); the tower's control room
// (floor 3) to take back - until you do, being spotted gets the lower block opened and a wave of prisoners comes up the stairs
// after you (mission.js backup + hunt); and a night version (floodlights, lamps round the galleries).
// Map, colliders and named points: tools/prison_make.py (static/assets/prison.glb, prison_height.bin, levels/prison_layout.js).
// The prisoners: the terrorists in orange (tools/prisoner_make.py). The boss: Castor Trays, the hero's own model (17 Dec, Jordan: he
// replaces the general - he's the villain until you beat him, and beating him unlocks him, progress.js).
import { rng } from '../math.js';
import { COLLIDERS, RINGS, OBBS, P } from './prison_layout.js';
import { BOSS_MELEE } from './dam.js';

const D2R = Math.PI / 180, LV = P.levels, R = P.r, DECK = P.deck, RG = R.gallery;
// a point round the building: angle a (degrees from east toward south: 90 is south, the entrance; 270 north), radius r, height y
const pol = (a, r, y = 0) => [r * Math.cos(a * D2R), r * Math.sin(a * D2R), y];          // [x, z, y]: the levels' people and slots
const pol3 = (a, r, y = 0) => [r * Math.cos(a * D2R), y, r * Math.sin(a * D2R)];         // [x, y, z]
const inward = a => Math.atan2(Math.cos(a * D2R), Math.sin(a * D2R));                      // a person at angle a facing the middle
const outward = a => inward(a) + Math.PI;
const stairBay = i => i % 2 === 0 ? P.bays.north : P.bays.south;                          // the stair from floor i to i + 1
const PRIS = ['pris_thug', 'pris_gunman'];
const ENTRANCE_OUT = [0, 0, 24];                                                           // outside the front door: where the freed guards go

// someone on floor `lv` at angle a: a ring of them round the gallery (r 10.9), the hall (lv 0) or in a cell (r 14)
// (on a gallery: looking along it toward the stair you come up by - the gallery's wall hides the well since 16 Dec)
const lookAt = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[1] - from[1]));
const alongTo = (lv, a, r) => { const arr = stairBay(lv - 1), d = ((arr - a + 540) % 360) - 180; return lookAt(pol(a, r), pol(a + Math.sign(d || 1) * 25, r)); };
const at = (lv, a, r = RG, model = PRIS[Math.round(a) % 2], extra = {}) => ({ pos: pol(a, r, LV[lv]), yaw: r < 9.5 ? outward(a) : lv > 0 && r < 12 ? alongTo(lv, a, r) : inward(a), model, ...extra });
const facing = (lv, a, r, look, model, extra = {}) => ({ pos: pol(a, r, LV[lv]), yaw: look, model, ...extra });

// the stairs all the way up: in at the front door, round the hall to the north stair, each floor round to its next stair, to the
// top floor's south cell (the ladder): the backup wave's way up after you
const WAY_UP = (() => {
  const path = [[0, 0, 22], pol3(90, 18, 0), pol3(90, 13, 0), pol3(90, 10.4, 0), ...arc(90, 270, 10.4, 0)]; let cur = 270;
  for (let i = 0; i < 5; i++) { const b = stairBay(i), S = P.stairs[i]; path.push(...arc(cur, b, i ? RG : 10.4, LV[i]), S[0], S[1], S[2], S[3], pol3(b, RG, LV[i + 1])); cur = b; }
  path.push(...arc(cur, 90, RG, LV[5])); return path;
})();
export const PRISON = {
  id: 'prison', title: 'MISSION 04: THE PRISON', time: 2100,
  terrain: 'assets/prison.glb', height: 'assets/prison_height.bin',
  models: { pris_thug: 'assets/models/pris_thug.glb', pris_gunman: 'assets/models/pris_gunman.glb', lo_pris_thug: 'assets/models/lo/pris_thug.glb',
    lo_pris_gunman: 'assets/models/lo/pris_gunman.glb', hero_pris_thug: 'assets/models/hero_pris_thug.glb', hero_pris_gunman: 'assets/models/hero_pris_gunman.glb',
    hero_noir: 'assets/models/hero_noir.glb' },   // (his light copy is already loaded for the dojo's pedestals)
  // a clear afternoon; more ambient light than outdoors elsewhere (the galleries are under a roof, lit by the skylights and windows)
  sky: [0.6, 0.7, 0.82, 1], fog: 0.006, ambient: [0.42, 0.42, 0.45, 1], sun: { dir: [-0.35, -0.85, 0.4] },
  // (21 Dec, Jordan) a city on the horizon: a painted panorama on a dome round the map, a day and a night one (tools/city_sky.py)
  backdrop: { tex: 'assets/sky_prison_day.png', night: 'assets/sky_prison_night.png', r: 420, repeat: 2, segs: 64, H: 384,
    rows: [[-4, 383], [0, 336], [3, 296], [6, 256], [9, 216], [12, 180], [16, 148], [22, 116], [35, 76], [55, 36], [90, 0]] },
  // the host's NIGHT: dark blue sky and haze, a weak moon; the floodlights in the yard, the lamps round the galleries and in the tower
  // light up (game.js cityLights: the four nearest are real lights). A little more ambient than Downtown's night: it's indoors
  night: { sky: [0.02, 0.025, 0.055, 1], fog: 0.016, ambient: [0.11, 0.11, 0.14, 1], sun: { dir: [0.3, -0.85, -0.4], color: [0.45, 0.52, 0.8], intensity: 0.08, set: true } },
  lamps: P.lamps, intLamps: P.intLamps,
  // the frame rate (17 Dec, 52-70 fps and stuttering): one shadow cascade covers the building; a prisoner behind the gallery walls
  // (on another floor) isn't drawn or posed (game.js hideUnseen)
  sunShadow: { range: 45, cascades: 1 }, hideUnseen: true,
  start: P.start, startYaw: 0, lz: P.lz, heliAt: P.heli,
  hostageCount: 2, sight: 40,
  ways: { nodes: { LZ: [P.lz[0], P.lz[2]] }, links: '' },   // (the freed guards' ways out are made by wayDown: every floor's stairs)
  chargeWord: 'BOMBS', brief: 'FIGHT UP FLOOR BY FLOOR: CUT THE BOMBS, FREE THE GUARDS, TAKE THE CONTROL ROOM - CASTOR TRAYS IS ON THE ROOF',
  bombMsg: 'THE BOMB WENT OFF - THE PRISON IS RUBBLE', timeoutMsg: 'THE BOMBS WENT OFF',
  // spotted while he still holds the control room: he opens the lower block and its prisoners come up the stairs after you
  backup: { delay: 45, callMsg: 'HE\'S OPENING THE LOWER BLOCK - TAKE THE CONTROL ROOM IN THE TOWER (FLOOR 3)', goMsg: 'THE LOWER BLOCK IS OPEN - THEY\'RE COMING UP THE STAIRS' },
  control: { pos: P.control.pos, yaw: P.control.yaw, label: 'CONTROL ROOM - TAKE CONTROL', lockMsg: 'CONTROL ROOM TAKEN - THE CELL BLOCKS ARE LOCKED DOWN' },
  hvtNag: 'CASTOR TRAYS IS ON THE ROOF - LADDER IN THE TOP FLOOR\'S SOUTH CELL', hvtDown: 'CASTOR IS DOWN - CHOPPER INBOUND, ON THE ROOF', hvtTask: 'TAKE DOWN CASTOR TRAYS',
  winMsg: 'THE PRISON IS BACK IN OUR HANDS', winLossMsg: 'PRISON RETAKEN - A GUARD WAS LOST',
  // the ladder up through the roof hatch (top floor, south cell): any hero, both ways
  // in the headset you climb it yourself, hand over hand (game.js climbTick); on a desktop it's a link as before
  links: [{ a: P.hatch.down, b: P.hatch.up, half: [0.6, 0.6], h: 0.8, t: 1.6, both: true, climb: true, msg: 'UP THE LADDER - ONTO THE ROOF', back: 'DOWN THE LADDER' }],
  climbs: [{ at: P.hatch.ladder, y0: P.hatch.y0, y1: P.hatch.y1, bottom: P.hatch.down, top: P.hatch.up }],
  // bombs: one low, one in the middle floors, one high each run, on a cell's floor by its gate (wires toward the gallery)
  bombSlots: [
    { lv: 0, a: 30, zone: 'low' }, { lv: 0, a: 165, zone: 'low' }, { lv: 1, a: 15, zone: 'low' }, { lv: 1, a: 225, zone: 'low' },
    { lv: 2, a: 150, zone: 'mid' }, { lv: 2, a: 345, zone: 'mid' }, { lv: 3, a: 45, zone: 'mid' }, { lv: 3, a: 195, zone: 'mid' },
    { lv: 4, a: 120, zone: 'high' }, { lv: 4, a: 315, zone: 'high' }, { lv: 5, a: 60, zone: 'high' }, { lv: 5, a: 240, zone: 'high' },
  ],
  // the guards they took: kneeling in a cell, hands on heads (two of these each run, on different floors)
  hostageSlots: [{ lv: 1, a: 105 }, { lv: 2, a: 300 }, { lv: 3, a: 135 }, { lv: 3, a: 330 }, { lv: 4, a: 75 }, { lv: 5, a: 285 }],
  enemies: [
    // the yard: round the building
    facing(0, 60, 23, inward(60) + 0.6, 'pris_gunman', { patrol: [pol(60, 23), pol(20, 23)] }), facing(0, 125, 24, inward(125) - 0.5, 'pris_thug'),
    facing(0, 205, 25, inward(205), 'pris_thug', { patrol: [pol(205, 25), pol(245, 25)] }), facing(0, 330, 24, inward(330), 'pris_gunman'),
    // the hall: behind the mess tables, by the guard post, at the far stair
    at(0, 52, 8.6), at(0, 120, 8.0), at(0, 180, 9.2), at(0, 0, 9.2), at(0, 230, 7.4), at(0, 305, 7.4), at(0, 262, 10.6, 'pris_gunman'), at(0, 150, 14),
    // floor 1 (up the north stair, across to the south): on the gallery, and across the well shooting over
    at(1, 300, RG), at(1, 0, RG), at(1, 45, RG), at(1, 140, RG), at(1, 200, RG), at(1, 330, 14), at(1, 60, 14),
    // floor 2 (south to north)
    at(2, 120, RG), at(2, 180, RG), at(2, 225, RG), at(2, 60, RG), at(2, 330, RG), at(2, 210, 14),
    // floor 3 (north to south)
    at(3, 300, RG), at(3, 30, RG), at(3, 60, RG), at(3, 150, RG), at(3, 240, RG), at(3, 0, 14),
    // floor 4 (south to north)
    at(4, 135, RG), at(4, 195, RG), at(4, 240, RG), at(4, 30, RG), at(4, 330, RG), at(4, 165, 14),
    // floor 5 (north to the south cell's ladder): his last guard
    at(5, 300, RG), at(5, 330, RG), at(5, 30, RG), at(5, 60, RG), at(5, 180, RG), at(5, 225, RG), at(5, 105, 14, 'pris_gunman'),
    // the inspection tower: a guard in some of its rooms; the control room held by three (one at the master panel)
    at(1, 60, 1.4, 'pris_thug'), at(2, 45, 1.6, 'pris_gunman'), at(4, 135, 1.6, 'pris_thug'),
    facing(3, 270, 1.3, inward(270) + Math.PI, 'pris_gunman', { accuracy: 0.45 }), facing(3, 30, 1.6, outward(30), 'pris_thug'), facing(3, 150, 1.6, outward(150), 'pris_gunman'),
    // the lower block's prisoners: locked in until he opens it (backup), then up the stairs after you, floor by floor to the top
    ...[[-1.2, 0], [0, 0.8], [1.2, 0], [-0.6, 1.8], [0.6, 1.8], [0, 2.8]].map(([x, z], i) => ({ pos: [x, 27 + z], yaw: 0, model: PRIS[i % 2], reserve: true, hunt: WAY_UP.map(q => q.slice()) })),
    // Castor Trays: on the roof's walkway, north side; hand to hand (no guns up there): the whole walkway is his arena
    { pos: pol(270, 15.2, DECK), yaw: inward(270) + Math.PI / 2, model: 'hero_noir', hp: 600, hvt: true, hearing: 20, name: 'CASTOR TRAYS',
      boss: { arena: { ring: { c: [0, 0], r0: R.step, r1: R.outer - 0.42 }, y0: DECK - 1, y1: DECK + 2.5, top: P.parapet }, hp: 600, perPlayer: 300, edges: true }, melee: BOSS_MELEE },
  ],
};
PRISON.areas = [{ label: 'ENTRANCE', pos: pol3(90, 20), align: 'left' }, { label: 'THE HALL AND 5 GALLERIES', pos: pol3(200, 7) }, { label: 'ROOF: CASTOR TRAYS', pos: pol3(270, 17), align: 'right' }];
PRISON.route = [P.start[1], pol3(90, 14), pol3(140, 10.5), pol3(200, 10.5), pol3(262, 11.2)];

// the way out for a freed guard on floor lv at angle a: out of the cell, round each gallery to its stair down, down it, ... across the
// hall to the entrance and out into the yard
function arc(a0, a1, r, y) { const d = ((a1 - a0 + 540) % 360) - 180, n = Math.max(1, Math.ceil(Math.abs(d) / 10)); return Array.from({ length: n }, (_, i) => pol3(a0 + d * (i + 1) / n, r, y)); }
export function wayDown(lv, a) {
  const path = [pol3(a, 12.6, LV[lv]), pol3(a, RG, LV[lv])]; let cur = a;
  for (let l = lv; l >= 1; l--) {
    const b = stairBay(l - 1), S = P.stairs[l - 1];
    path.push(...arc(cur, b, RG, LV[l]), S[3], S[2], S[1], S[0]); cur = b;
  }
  path.push(pol3(cur, 10.4, 0), ...arc(cur, 90, 10.4, 0), pol3(90, 13, 0), pol3(90, 18, 0), ENTRANCE_OUT.slice());
  return path;
}

export function buildPrison(world, seed = 1) {
  const L = PRISON;
  for (const [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot] of COLLIDERS) world.addBox([x0, y0, z0], [x1, y1, z1], tag, { walk, solid, shoot });
  for (const [r0, r1, y0, y1, gaps, tag, walk, solid, shoot] of RINGS) world.addRing([0, 0], r0, r1, y0, y1, gaps, tag, { walk, solid, shoot });
  for (const [x, z, hx, hz, ang, y0, y1, tag, walk, solid, shoot] of OBBS) world.addObb([x, z], [hx, hz], ang, y0, y1, tag, { walk, solid, shoot });
  const r = rng(seed * 15485863 + 11), shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  // a bomb in each zone; the guards on two different floors
  const bombs = ['low', 'mid', 'high'].map(z => shuffle(L.bombSlots.filter(s => s.zone === z))[0]);
  const hostages = []; for (const h of shuffle(L.hostageSlots)) if (hostages.length < L.hostageCount && !hostages.some(o => o.lv === h.lv)) hostages.push(h);
  // a prisoner by each bomb (his note says which wire) and one over each guard
  const bombers = bombs.map((b, i) => ({ pos: pol(b.a + 5, 11.3, LV[b.lv]), yaw: inward(b.a + 5), model: 'pris_gunman', bomber: i }));
  const guards = hostages.map(h => ({ pos: pol(h.a - 4.5, 13.2, LV[h.lv]), yaw: inward(h.a - 4.5) + Math.PI, model: 'pris_thug' }));
  const place = p => [p[0], p[2] || 0, p[1]];
  const def = {
    time: L.time, lz: [L.lz[0], L.lz[1] + 0.03, L.lz[2]], heliAt: L.heliAt, backup: L.backup, sight: L.sight, hvtNag: L.hvtNag, hvtDown: L.hvtDown, hvtTask: L.hvtTask,
    winMsg: L.winMsg, winLossMsg: L.winLossMsg, chargeWord: L.chargeWord, bombMsg: L.bombMsg, timeoutMsg: L.timeoutMsg,
    enemies: [...L.enemies, ...bombers, ...guards].map(e => ({ ...e, pos: place(e.pos), patrol: e.patrol && e.patrol.map(place) })),
    charges: [...bombs.map(b => { const p = pol3(b.a, 12.55, LV[b.lv] + 0.16); return { pos: p, yaw: Math.atan2(-Math.cos(b.a * D2R), -Math.sin(b.a * D2R)), zone: b.zone, wires: true, right: Math.floor(r() * 3) }; }),
      { pos: L.control.pos.slice(), yaw: L.control.yaw, zone: 'control', lock: true, label: L.control.label, lockMsg: L.control.lockMsg }],   // the control room's master panel: hold grip to take it
    hostages: hostages.map((h, i) => ({ pos: pol3(h.a + 2, 14.6, LV[h.lv]), yaw: inward(h.a + 2), zone: 'floor ' + h.lv, path: wayDown(h.lv, h.a + 2), end: ENTRANCE_OUT.slice(), model: i ? 'cop_f' : 'cop_m' })),
  };
  const start = L.start.map(p => [p[0], 0, p[2]]);
  return { geo: {}, def, start, startYaw: L.startYaw, floorY: null, cars: [] };
}
