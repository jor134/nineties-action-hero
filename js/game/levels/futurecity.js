// Mission 05: FUTURE CITY (17 Dec). A compact downtown of the future: ten towers round two avenues and a tube bridge, five glass
// pavilions in the plazas (three floors, stairs inside, a balcony on every upper floor), and the curved landmark with a glass lift
// up its west face to a sky deck 80 m up. A crew in white and graphite armour (tools/prisoner_make.py fut_*) holds it: four bombs on
// the pavilions' balconies, three hostages on their upper floors - Key Neo (who can fly) gets to the balconies straight from the
// street; everyone else fights up the stairs. Then the lift to the sky deck and Key Neo himself, hand to hand: he can only be hurt
// standing on the deck; three clean hits and he takes off, swoops at you, lands again; the third time he's down (mission.js flyTick).
// Finishing it opens Key Neo (progress.js). By day or night (the signs, lamps and car lights glow).
// The towers come in two levels of detail (game.js lodTick: P.lodBoxes, the full model within P.lodNear metres of its walls).
// Map, colliders and named points: tools/futurecity_make.py (static/assets/futurecity.glb, futurecity_near_a/_b.glb, ..._layout.js).
import { COLLIDERS, OBBS, P } from './futurecity_layout.js';
import { BOSS_MELEE } from './dam.js';
import { rng } from '../math.js';

const O = P.ours, DECK = O.deck, PAV = ['nw', 'sw', 'mn', 'ms', 'se'];
const yawTo = (a, b) => Math.atan2(-(b[0] - a[0]), -(b[2] - a[2]));   // facing from a toward b (the game's yaw: 0 looks down -z)
const START = [[-88, 0, -2], [-88, 0, 0], [-88, 0, 2]];
const SAFE = [-84, 0, 0];   // where a freed hostage heads once he's out of his pavilion: back by the start
export const FUTURECITY = {
  id: 'futurecity', title: 'MISSION 05: FUTURE CITY', time: 2100,
  terrain: 'assets/futurecity.glb', height: 'assets/futurecity_height.bin',
  lodBoxes: P.lodBoxes, lodNear: P.lodNear,
  // the towers' full models: two files of their own (a Worker serves 25 MiB at most), placed where they are made
  props: [{ model: 'fc_near_a', file: 'assets/futurecity_near_a.glb', pos: [0, 0, 0], yaw: 0 }, { model: 'fc_near_b', file: 'assets/futurecity_near_b.glb', pos: [0, 0, 0], yaw: 0 }],
  // hover cars ("Whaler future cars pack", tools/fcar_make.py): the full car within game.js CAR_NEAR, a light one beyond (as Downtown);
  // the crew (Key Neo is the hero's own model: always loaded)
  models: { fcars: 'assets/models/fcars.glb', fcars_lo: 'assets/models/fcars_lo.glb',
    fut_thug: 'assets/models/fut_thug.glb', fut_gunman: 'assets/models/fut_gunman.glb', lo_fut_thug: 'assets/models/lo/fut_thug.glb', lo_fut_gunman: 'assets/models/lo/fut_gunman.glb',
    hero_fut_thug: 'assets/models/hero_fut_thug.glb', hero_fut_gunman: 'assets/models/hero_fut_gunman.glb' },
  carModels: { hi: 'fcars', lo: 'fcars_lo' },
  sky: [0.62, 0.72, 0.85, 1], fog: 0.004, ambient: [0.4, 0.4, 0.44, 1], sun: { dir: [-0.4, -0.8, 0.35] },
  // (21 Dec, Jordan) a city on the horizon: a painted panorama on a dome round the map, a day and a night one (tools/city_sky.py)
  backdrop: { tex: 'assets/sky_future_day.png', night: 'assets/sky_future_night.png', r: 420, repeat: 2, segs: 64, H: 384,
    rows: [[-4, 383], [0, 336], [3, 296], [6, 256], [9, 216], [12, 180], [16, 148], [22, 116], [35, 76], [55, 36], [90, 0]] },
  // the host's NIGHT: deep blue sky, a little haze; the street lights and the pavilions' floors light up (the four nearest are real
  // lights), the signs, lamps and cars glow (game.js fcShine)
  night: { sky: [0.02, 0.03, 0.07, 1], fog: 0.008, ambient: [0.13, 0.14, 0.19, 1], sun: { dir: [0.3, -0.85, -0.4], color: [0.5, 0.58, 0.85], intensity: 0.1, set: true } },
  lamps: P.lamps, intLamps: P.intLamps,
  start: START, startYaw: -Math.PI / 2,
  lz: [DECK.pad[0] + 4, DECK.y, DECK.pad[2]], heliAt: [DECK.pad[0], DECK.y + 3, DECK.pad[2]],
  lifts: [{ down: O.lift.down, up: O.lift.up, half: O.lift.half }],
  hostageCount: 3, bombCount: 4, sight: 45,
  ways: { nodes: { LZ: [DECK.pad[0] + 4, DECK.pad[2]] }, links: '' },   // (the hostages' ways out: each pavilion's stairs, P.ours.*.down)
  chargeWord: 'BOMBS', brief: 'CUT THE FOUR BOMBS ON THE PAVILIONS\' BALCONIES, FREE THE THREE HOSTAGES - THEN THE LIFT TO THE SKY DECK: KEY NEO',
  bombMsg: 'A BOMB WENT OFF - THE CITY BURNS', timeoutMsg: 'THE BOMBS WENT OFF',
  hvtNag: 'KEY NEO IS ON THE LANDMARK\'S SKY DECK - TAKE THE GLASS LIFT', hvtDown: 'KEY NEO IS DOWN - CHOPPER INBOUND, ON THE SKY DECK', hvtTask: 'TAKE DOWN KEY NEO',
  winMsg: 'THE CITY IS OURS AGAIN', winLossMsg: 'CITY SECURED - A HOSTAGE WAS LOST',
};
// the crew: on the avenues behind cover, in every pavilion (a floor each), at the lift's foot; plus one by each bomb and over each hostage
function crew(r) {
  const E = [], pick = a => a[Math.floor(r() * a.length)];
  // behind the cover nearest each stretch of avenue, facing west (the way you come), a third patrolling
  const cov = P.cover.filter(([x]) => x > -70).sort((a, b) => a[0] - b[0]);
  cov.forEach(([x, z], i) => { if (i % 2) return; const p = [x + 1.3, 0, z]; E.push({ pos: p, yaw: Math.PI / 2 + (r() - 0.5) * 0.8, model: i % 4 ? 'fut_thug' : 'fut_gunman', ...(i % 6 === 0 ? { patrol: [p, [x + 1.3, 0, z + (r() < 0.5 ? -6 : 6)]] } : {}) }); });
  for (const k of PAV) {
    const o = O[k];
    o.inside.forEach((q, f) => { E.push({ pos: [q[0] - 2.5, q[1], q[2] + 1.5], yaw: r() * 6.28, model: pick(['fut_thug', 'fut_gunman']) }); if (f) E.push({ pos: [q[0] + 3, q[1], q[2] - 1], yaw: r() * 6.28, model: 'fut_thug' }); });
  }
  const L = O.lift.down; E.push({ pos: [L[0] - 4, 0, L[2] - 3], yaw: Math.PI / 2, model: 'fut_gunman' }, { pos: [L[0] - 4, 0, L[2] + 3], yaw: Math.PI / 2, model: 'fut_thug' });
  return E;
}
FUTURECITY.enemies = crew(rng(1));   // (each run's are its own: buildFuturecity; this list is for the menu and the map checks)
FUTURECITY.areas = [{ label: 'START', pos: START[1], align: 'left' }, { label: 'PAVILIONS: BOMBS, HOSTAGES', pos: [0, 0, 0] }, { label: 'SKY DECK: KEY NEO', pos: [DECK.pad[0], 0, DECK.pad[2]], align: 'right' }];
FUTURECITY.route = [START[1], [-33, 0, 0], [38, 0, 0], [O.lift.down[0], 0, O.lift.down[2]]];

export function buildFuturecity(world, seed = 1) {
  const L = FUTURECITY;
  for (const [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot] of COLLIDERS) world.addBox([x0, y0, z0], [x1, y1, z1], tag, { walk, solid, shoot });
  for (const [x, z, hx, hz, ang, y0, y1, tag, walk, solid, shoot] of OBBS) world.addObb([x, z], [hx, hz], ang, y0, y1, tag, { walk, solid, shoot });
  const r = rng(seed * 7919 + 5), shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  // four bombs, each on a different pavilion's balcony (floor 1 or 2); three hostages on upper floors without a bomb outside
  const order = shuffle(PAV), bombs = order.slice(0, L.bombCount).map(k => ({ k, f: 1 + Math.floor(r() * 2) }));
  const slots = shuffle(PAV.flatMap(k => [1, 2].map(f => ({ k, f })))).filter(s => !bombs.some(b => b.k === s.k && b.f === s.f));
  const hostages = []; for (const s of slots) if (hostages.length < L.hostageCount && !hostages.some(h => h.k === s.k)) hostages.push(s);
  const charges = bombs.map(b => { const o = O[b.k], q = o.balconies[b.f - 1], c = [(o.box[0] + o.box[2]) / 2, (o.box[1] + o.box[3]) / 2];
    return { pos: [q[0], q[1] + 0.16, q[2]], yaw: yawTo(q, [c[0], 0, c[1]]), zone: b.k + ' ' + b.f, wires: true, right: Math.floor(r() * 3) }; });
  const bombers = bombs.map((b, i) => { const q = O[b.k].inside[b.f]; return { pos: [q[0] + 1.5, q[1], q[2]], yaw: r() * 6.28, model: 'fut_gunman', bomber: i }; });
  const guards = hostages.map(h => { const q = O[h.k].hostage[h.f - 1]; return { pos: [q[0] - 2.2, q[1], q[2] + 1.2], yaw: yawTo([q[0] - 2.2, 0, q[2] + 1.2], q), model: 'fut_thug' }; });
  const A = DECK.box, neo = { pos: [DECK.pad[0] - 4, DECK.y, DECK.pad[2]], yaw: Math.PI / 2, model: 'neo', hp: 900, hvt: true, hearing: 25, name: 'KEY NEO',
    boss: { arena: { x0: A[0] + 0.3, x1: A[2] - 0.3, z0: A[1] + 0.3, z1: A[3] - 0.3, y0: DECK.y - 1, y1: DECK.y + 9, top: DECK.y + 0.5, floor: DECK.y }, hp: 900, perPlayer: 0,
      fly: { rounds: 3, hits: 3, air: 10, intro: 6, height: 4.5, swoopEvery: 3.2, speed: 7, swoopSpeed: 11, dmg: 15 } }, melee: BOSS_MELEE };
  const def = {
    time: L.time, lz: [L.lz[0], L.lz[1] + 0.03, L.lz[2]], heliAt: L.heliAt, sight: L.sight, hvtNag: L.hvtNag, hvtDown: L.hvtDown, hvtTask: L.hvtTask,
    winMsg: L.winMsg, winLossMsg: L.winLossMsg, chargeWord: L.chargeWord, bombMsg: L.bombMsg, timeoutMsg: L.timeoutMsg,
    enemies: [...crew(r), ...bombers, ...guards, neo].map(e => ({ ...e, pos: e.pos.slice(), patrol: e.patrol && e.patrol.map(p => p.slice()) })),
    charges,
    hostages: hostages.map((h, i) => { const q = O[h.k].hostage[h.f - 1], path = O[h.k].down[h.f - 1].map(p => p.slice()); path.push(SAFE.slice());
      return { pos: q.slice(), yaw: yawTo(q, O[h.k].inside[h.f]), zone: h.k + ' ' + h.f, path, end: SAFE.slice(), model: ['civ_m1', 'civ_f1', 'civ_m2'][i % 3] }; }),
  };
  return { geo: {}, def, start: L.start.map(p => p.slice()), startYaw: L.startYaw, floorY: null, cars: P.cars.map(c => ({ kind: c.kind, pos: c.pos.slice(), yaw: c.yaw })) };
}
