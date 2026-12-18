// Mission 06: THE FUTURE BATTLEFIELD (being built: DEV > MAP IN PROGRESS). An open wasteland of a war after the end, ~300 m square,
// to take in any order (Jordan, 17 Dec): blow up the radio tower (north-east) and the ammo depot (east), free the prisoners of war
// (the wire-fenced camp, west), and fight GP-T800 hand to hand in the concrete bunker (north) - he only dies if he can't recharge in
// the sun: two holes in its roof throw shafts of sun on the floor; keep him in the shade (stage 4).
// Map, colliders and named points: tools/battlefield_make.py (static/assets/battlefield.glb, battlefield_height.bin, battlefield_layout.js).
// Stage 4 (17 Dec): the mission. C4 on the mast and the depot (12 s fuses); while the mast stands, being spotted gets backup
// called in from the north. Four POWs, in the camp's cages and huts, each with a guard; freed, they walk out of the gate and wait.
// GP-T800 waits in the bunker (mission.js sunPower): only fists and feet reach him, and they don't hurt him - his power does. It
// runs down in the shade; when it's low he heads for a shaft of sun and recharges, guard down: hit him out of the light. Out of
// power, he shuts down. Then the chopper at the LZ (south-west). Finishing it opens GP-T800 (progress.js).
import { COLLIDERS, OBBS, P } from './battlefield_layout.js';
import { BOSS_MELEE } from './dam.js';
import { rng, norm } from '../math.js';

const PL = P.places, B = P.bunker, PW = P.pow;
const yawTo = (a, b) => Math.atan2(-(b[0] - a[0]), -(b[2] - a[2]));   // facing from a toward b (the game's yaw: 0 looks down -z)
const SUN = [0.35, -0.75, -0.45];                                     // the way the sunlight travels
export const SUN_TOWARD = norm(SUN.map(v => -v));
const GATE_IN = [PW.gate[0], 0, PW.gate[2] - 4], GATE_OUT = [PW.gate[0], 0, PW.gate[2] + 1], SAFE = [PW.gate[0] + 6, 0, PW.gate[2] + 9];   // freed POWs wait south of the gate
export const BATTLEFIELD = {
  id: 'battlefield', title: 'MISSION 06: THE FUTURE BATTLEFIELD', time: 2100,
  terrain: 'assets/battlefield.glb', height: 'assets/battlefield_height.bin',
  // the crew in future armour (Future City's), and GP-T800 himself (his hero model: loaded if you aren't playing him)
  models: { fut_thug: 'assets/models/fut_thug.glb', fut_gunman: 'assets/models/fut_gunman.glb', lo_fut_thug: 'assets/models/lo/fut_thug.glb', lo_fut_gunman: 'assets/models/lo/fut_gunman.glb',
    hero_fut_thug: 'assets/models/hero_fut_thug.glb', hero_fut_gunman: 'assets/models/hero_fut_gunman.glb', hero_t800: 'assets/models/hero_t800.glb',
    bfveh: 'assets/models/bf_vehicles.glb', bfveh_lo: 'assets/models/bf_vehicles_lo.glb' },
  // the black cyber tanks and military trucks round the plain (tools/bf_vehicles.py; 17 Dec, Jordan): placed as cars, the full
  // model within game.js CAR_NEAR, the light one beyond
  carModels: { hi: 'bfveh', lo: 'bfveh_lo' },
  // an apocalyptic red sky (17 Dec, Jordan) and a red haze; a hard low sun from the south-west, burning orange (the bunker's roof
  // holes throw it on its floor). The haze is the colour of the dome's foot, so the ground runs into the painted skyline.
  sky: [150 / 255, 52 / 255, 32 / 255, 1], fog: 0.0065, ambient: [0.42, 0.27, 0.23, 1], sun: { dir: SUN, color: [1, 0.6, 0.42], intensity: 0.95, set: true },
  // the skyline: a painted panorama on a dome round the map (tools/battlefield_sky.py; its ROWS: [degrees up, image row]), wrapped
  // twice; and bombs and missiles falling on it (game.js barrage: a strike every 1.5-5 s, sometimes a carpet of bombs)
  backdrop: { tex: 'assets/battlefield_sky.png', r: 420, repeat: 2, segs: 64, H: 384,
    rows: [[-4, 383], [0, 336], [3, 296], [6, 256], [9, 216], [12, 180], [16, 148], [22, 116], [35, 76], [55, 36], [90, 0]] },
  barrage: { r: 400, every: [1.5, 5], up: [0.5, 9] },
  sunShadow: { range: 70, cascades: 2 },
  start: P.start, startYaw: 0, lz: P.lz, heliAt: P.heli,
  hostageCount: 4, sight: 55,
  backup: { delay: 40, callMsg: 'THEY\'RE RADIOING FOR BACKUP - BLOW THE RADIO TOWER (NORTH-EAST)', goMsg: 'ENEMY BACKUP INBOUND FROM THE NORTH' },
  ways: { nodes: { LZ: [P.lz[0], P.lz[2]] }, links: '' },
  // the two things to blow up (17 Dec, Jordan: he couldn't find where): a table by each with the bomb on it (the city's bomb
  // model, game.js); hold grip on the bomb to set it (3 s), it goes off 12 s later. pos: the table's spot on the ground
  targets: [
    { pos: [P.mast[0], 0, P.mast[2] + 1.2], yaw: 0, zone: 'radio', label: 'RADIO TOWER - SET THE BOMB', node: 'bf-mast', blast: P.mastCentre },
    { pos: [P.dump[0] - 0.8, 0, P.dump[2]], yaw: Math.PI / 2, zone: 'dump', label: 'AMMO DEPOT - SET THE BOMB', node: 'bf-dump', blast: P.dumpCentre },
  ],
  // the war music, and the battle going on all round under it (Pixabay: game.js level loops; the music follows the MUSIC setting)
  loops: [{ name: 'bf_music', gain: 0.34, music: true }, { name: 'bf_war', gain: 0.5 }],
  chargeWord: 'C4', brief: 'BLOW THE RADIO TOWER AND THE AMMO DEPOT, FREE THE FOUR POWS - THEN GP-T800 IN THE BUNKER: KEEP HIM OUT OF THE SUN',
  hvtNag: 'GP-T800 IS IN THE BUNKER (NORTH) - FISTS ONLY: KEEP HIM IN THE SHADE TILL HIS POWER RUNS OUT', hvtDown: 'GP-T800 IS DOWN - CHOPPER INBOUND, AT THE LZ (SOUTH-WEST)',
  hvtTask: 'SHUT DOWN GP-T800', hvtPower: true,
  timeoutAny: true, timeoutMsg: 'THE POWS WERE MOVED', winMsg: 'THE BATTLEFIELD IS OURS', winLossMsg: 'BATTLEFIELD TAKEN - A POW WAS LOST',
};
// GP-T800's arena: the bunker inside (below its roof); its three rooms off the hall, by their doorways in the corridor wall
const ROOMS = B.rooms.map(r => ({ x0: r[0] - 4.25, x1: r[0] + 4.25, z0: B.box[1], z1: (B.box[1] + B.box[3]) / 2 - 1.5, door: [r[0] + (r[0] < -1 ? 0.75 : r[0] > 1 ? -0.75 : 0), B.y, (B.box[1] + B.box[3]) / 2 - 0.7], inPt: [r[0] + (r[0] < -1 ? 0.75 : r[0] > 1 ? -0.75 : 0), B.y, (B.box[1] + B.box[3]) / 2 - 2.3] }));
// where the sun falls through each roof hole at chest height (1.2 m): the hole's centre traced back down the sunbeam
const ROOF_MID = B.y + B.h + 0.25;
export const SUN_SPOTS = B.holes.map(([hx, hz]) => { const t = (ROOF_MID - (B.y + 1.2)) / SUN_TOWARD[1]; return { at: [hx - SUN_TOWARD[0] * t, B.y, hz - SUN_TOWARD[2] * t] }; });
// (17 Dec, Jordan couldn't beat him and died: 70 s of shade was longer than you last against his punches - now ~40 s, every clean
// hit counts for more, he recharges slower, and he hits softer)
export const T800_SUN = { toward: SUN_TOWARD, spots: SUN_SPOTS, shade: 40, perPlayer: 12, full: 30, seek: 0.55, leave: 0.85, hitCost: 0.04, knock: 3, stun: 1.5,
  startMsg: 'GP-T800 RUNS ON SUNLIGHT - KEEP HIM IN THE SHADE TILL HE SHUTS DOWN' };
// the crew: round the mast and the depot, the camp (gate, watchtower), the trenches, the ruins, behind the pillboxes and wrecks, at the
// bunker's doors; a backup squad waiting off the north edge (called in while the mast stands)
function crew(r) {
  const E = [], pick = () => r() < 0.45 ? 'fut_gunman' : 'fut_thug', ring = (c, n, rad, model) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r(); E.push({ pos: [c[0] + Math.cos(a) * rad, c[2] + Math.sin(a) * rad], yaw: r() * 6.28, model: model || pick() }); } };
  ring(PL.radio, 4, 7); E.push({ pos: [PL.radio[0], PL.radio[2] + 12], yaw: Math.PI, model: 'fut_gunman', patrol: [[PL.radio[0] - 8, PL.radio[2] + 12], [PL.radio[0] + 8, PL.radio[2] + 12]] });
  ring(PL.depot, 4, 8); E.push({ pos: [PL.depot[0] - 13, PL.depot[2]], yaw: -Math.PI / 2, model: 'fut_gunman', patrol: [[PL.depot[0] - 13, PL.depot[2] - 8], [PL.depot[0] - 13, PL.depot[2] + 8]] });
  E.push({ pos: [GATE_IN[0] - 2, GATE_IN[2] + 5.5], yaw: Math.PI, model: 'fut_gunman' }, { pos: [GATE_IN[0] + 3, GATE_IN[2] + 5.5], yaw: Math.PI, model: 'fut_thug' },
    { pos: [PW.tower[0], PW.tower[2]], y: PW.tower[1], yaw: Math.PI * 0.75, model: 'fut_gunman' },
    { pos: [PL.pow[0] + 10, PL.pow[2]], yaw: 0, model: 'fut_thug', patrol: [[PL.pow[0] + 10, PL.pow[2] - 4], [PL.pow[0] - 16, PL.pow[2] - 4]] });
  for (const t of P.trenches) for (let i = 1; i < t.length - 1; i += 3) E.push({ pos: [t[i][0], t[i][1]], yaw: r() * 6.28, model: 'fut_gunman', trench: true });
  for (const ru of P.ruins) E.push({ pos: [ru[0], ru[2]], y: ru[1], yaw: r() * 6.28, model: pick() });
  for (const [x, , z] of P.pillboxes) E.push({ pos: [x + 3, z + 3], yaw: Math.PI, model: 'fut_gunman' });
  P.wrecks.forEach(([x, z], i) => { if (i % 3 === 0) E.push({ pos: [x + 3.2, z], yaw: r() * 6.28, model: pick() }); });
  for (const d of B.doors) E.push({ pos: [d[0] + 2, d[2] + (d[2] > B.box[3] ? 1.5 : 0)], yaw: yawTo(B.hall, d), model: 'fut_gunman' }, { pos: [d[0] - 2, d[2] + (d[2] > B.box[3] ? 1.5 : 0)], yaw: yawTo(B.hall, d), model: 'fut_thug' });
  for (let i = 0; i < 6; i++) E.push({ pos: [-40 + i * 16, -140], yaw: Math.PI, model: i % 2 ? 'fut_thug' : 'fut_gunman', reserve: true, hunt: true });
  return E;
}
BATTLEFIELD.enemies = crew(rng(1));   // (each run's are its own: buildBattlefield; this list is for the menu and the map checks)
BATTLEFIELD.areas = [{ label: 'START', pos: P.start[1] }, { label: 'RADIO TOWER', pos: PL.radio, align: 'right' }, { label: 'AMMO DEPOT', pos: PL.depot, align: 'right' },
  { label: 'POW CAMP', pos: PL.pow, align: 'left' }, { label: 'BUNKER: GP-T800', pos: PL.bunker }, { label: 'LZ', pos: PL.lz, align: 'left' }];
BATTLEFIELD.route = [P.start[1], [PL.depot[0] - 30, 0, PL.depot[2]], [PL.radio[0] - 20, 0, PL.radio[2] + 20], [PL.bunker[0], 0, PL.bunker[2] + 20]];
// the POWs' slots: kneeling in a cage (by its door, south) or in a hut (its doorway south); each one's walk out to the gate
const SLOTS = [...PW.cages.map(c => ({ pos: [c[0], c[1], c[2] - 0.2], yaw: 0, zone: 'cage', out: [[c[0], 0, c[2] + 2.2]] })),
  ...PW.huts.map(h => ({ pos: [h[0], h[1], h[2] - 0.6], yaw: 0, zone: 'hut', out: [[h[0], 0, h[2] + 1.2], [h[0], 0, h[2] + 3.4], [-104, 0, -50], [-104, 0, -40]] }))];

export function buildBattlefield(world, seed = 1) {
  const L = BATTLEFIELD;
  for (const [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot] of COLLIDERS) world.addBox([x0, y0, z0], [x1, y1, z1], tag, { walk, solid, shoot });
  for (const [x, z, hx, hz, ang, y0, y1, tag, walk, solid, shoot] of OBBS) world.addObb([x, z], [hx, hz], ang, y0, y1, tag, { walk, solid, shoot });
  const r = rng(seed * 7919 + 61), shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  // standing ground under a point (y: the floor to look below, else the open ground), nudged out of anything solid
  const stand = (x, z, y = null) => {
    const g = (xx, zz) => { const v = world.ground(xx, zz, y === null ? 50 : y + 1); return Number.isFinite(v) ? v : 0; };
    for (let k = 0; k < 40; k++) { const a = k * 2.4, d = k ? 0.4 + k * 0.12 : 0, xx = x + Math.cos(a) * d, zz = z + Math.sin(a) * d, gy = g(xx, zz);
      if (!world.blockedAt(xx, zz, gy, 0.35, 1.7)) return [xx, gy, zz]; }
    return [x, g(x, z), z];
  };
  // four POWs: at most three in cages; a guard by each
  const picks = []; for (const s of shuffle(SLOTS)) { if (picks.length >= L.hostageCount) break; if (s.zone === 'cage' && picks.filter(q => q.zone === 'cage').length >= 3) continue; picks.push(s); }
  const guards = picks.map(h => { const g = [h.pos[0] + 2.2, h.pos[2] + (h.zone === 'cage' ? 2.4 : 3.6)]; return { pos: g, yaw: yawTo([g[0], 0, g[1]], h.pos), model: 'fut_thug' }; });
  const t800 = { pos: [B.hall[0], B.hall[2]], y: B.y, yaw: 0, model: 'hero_t800', hp: 1000, hvt: true, hearing: 20, name: 'GP-T800',
    boss: { arena: { x0: B.box[0] + 0.3, x1: B.box[2] - 0.3, z0: B.box[1] + 0.3, z1: B.box[3] - 0.3, y0: B.y - 1, y1: B.y + 2.6, rooms: ROOMS }, hp: 1000, perPlayer: 0, sun: T800_SUN },
    melee: { ...BOSS_MELEE, dmg: 9, cool: 1.8, push: 0.8 } };
  const place = e => ({ ...e, pos: stand(e.pos[0], e.pos[1], e.y ?? null), patrol: e.patrol && e.patrol.map(q => stand(q[0], q[1])) });
  const def = {
    time: L.time, lz: [L.lz[0], (world.ground(L.lz[0], L.lz[2], 50) || 0) + 0.03, L.lz[2]], heliAt: L.heliAt, sight: L.sight, backup: L.backup,
    hvtNag: L.hvtNag, hvtDown: L.hvtDown, hvtTask: L.hvtTask, hvtPower: L.hvtPower,
    winMsg: L.winMsg, winLossMsg: L.winLossMsg, chargeWord: L.chargeWord, timeoutAny: L.timeoutAny, timeoutMsg: L.timeoutMsg,
    enemies: [...crew(r), ...guards, t800].map(place),
    charges: L.targets.map(t => { const T = { y: world.ground(t.pos[0], t.pos[2], 50) || 0, top: 0.85, w: 1.2, d: 0.7 }, q = [t.pos[0], T.y + T.top + 0.16, t.pos[2]];
      const hw = (t.yaw ? T.d : T.w) / 2, hd = (t.yaw ? T.w : T.d) / 2; world.addBox([t.pos[0] - hw, T.y, t.pos[2] - hd], [t.pos[0] + hw, T.y + T.top, t.pos[2] + hd], 'table', { walk: true, solid: true, shoot: true });
      return { pos: q, yaw: t.yaw, zone: t.zone, plant: true, label: t.label, node: t.node, blast: t.blast, table: T }; }),
    hostages: picks.map((h, i) => { const path = [...h.out, GATE_IN, GATE_OUT].map(q => stand(q[0], q[2])); return { pos: h.pos.slice(), yaw: h.yaw, zone: h.zone, path, end: stand(SAFE[0], SAFE[2]), model: ['civ_m1', 'civ_m2', 'civ_m3', 'civ_f1'][i % 4] }; }),
  };
  return { geo: {}, def, start: L.start.map(p => p.slice()), startYaw: L.startYaw, floorY: null, cars: P.vehicles.map(([x, y, z, yaw, kind]) => ({ kind, pos: [x, y, z], yaw })) };
}
