// PvP's server (js/game/pvpmatch.js, worker/match.js) on the real cave map: who's in, the clock, hits judged on the server, every hero's
// defences, scores, coming back, bots, the free and paid rules, and what a full match costs to run and send.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Heightfield, World } from '../js/game/world.js';
import { CAVE, buildCave } from '../js/game/levels/cave.js';
import { JUNGLEPVP, buildJunglepvp } from '../js/game/levels/junglepvp.js';
import { BATTLEPVP, buildBattlepvp, BOX } from '../js/game/levels/battlepvp.js';
import { PVP_MAPS } from '../js/game/levels/pvpmaps.js';
import { Match, PVP, packPose, openPose, goodPose, gunOf, meleeMax, F, HERO_IDS } from '../js/game/pvpmatch.js';
import { HEROES } from '../js/game/heroes.js';
import { distXZ } from '../js/game/math.js';
import { ticket, goodTicket } from '../worker/match.js';
const w = new World({ hf: new Heightfield(new Uint8Array(readFileSync(new URL('../static/' + CAVE.height, import.meta.url)))) }); buildCave(w);
let s = 9, T = 1e6; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
const make = () => new Match(w, { bases: CAVE.bases, points: CAVE.points }, { r, now: () => T });
const run = (m, sec) => { for (let i = 0; i < Math.round(sec * PVP.hz); i++) { T += 1000 / PVP.hz; m.tick(1 / PVP.hz); } };
const add = (m, hello = {}) => { const got = [], p = m.join(t => got.push(JSON.parse(t))); p.got = got; m.message(p, { t: 'hello', hero: 'rambo', paid: true, ...hello }); return p; };
const pose = (p, o = {}) => { const a = o.at || p.at, y = o.yaw ?? 0, q = [0, Math.sin(y / 2), 0, Math.cos(y / 2)]; return packPose({ b: [...a, y], h: [a[0], a[1] + 1.65, a[2], ...q], l: [a[0] - 0.2, a[1] + 1.2, a[2] - 0.3, ...q], r: [a[0] + 0.2, a[1] + 1.2, a[2] - 0.3, ...q], w: o.w || 'rifle', g: o.g || [a[0] + 0.2, a[1] + 1.2, a[2] - 0.3, ...q], hand: 'R', hk: o.hk || p.hero }, o.f || 0, o.dg || null); };
const say = (m, p, o) => m.message(p, { t: 'p', p: pose(p, o) });
// a clear, level stage near the middle: two spots that see each other
const A = [0, w.ground(0, 0, 9), 0]; let B = null; for (let a = 0; a < 6.28 && !B; a += 0.1) { const x = Math.cos(a) * 6, z = Math.sin(a) * 6, g = w.ground(x, z, 9); if (Math.abs(g - A[1]) < 0.6 && w.los([0, A[1] + 1.6, 0], [x, g + 1.2, z]) && !w.blockedAt(x, z, g, 0.3, 1.7)) B = [x, g, z]; } assert(B, 'a stage');
const put = (m, p, at, o = {}) => { p.at = at.slice(); p.alive = true; p.safe = 0; p.hist = []; p.pose = null; p.poseT = T; say(m, p, { at, ...o }); };
const shoot = (m, p, v, o = {}) => m.claim(p, { e: v.slot, k: o.k || 'g', w: o.w || 'rifle', part: o.part || 'body', o: [p.at[0], p.at[1] + 1.4, p.at[2]], h: [v.at[0], v.at[1] + (o.part === 'head' ? 1.64 : 1.2), v.at[2]], n: o.n, nh: o.nh, dmg: o.dmg, ...o.raw });
const duel = (ha = 'rambo', hb = 'neo', cfg = { mode: 'teams', fill: 0 }) => { const m = make(), a = add(m, { hero: ha }), b = add(m, { hero: hb }); m.message(a, { t: 'cfg', ...cfg }); m.message(a, { t: 'start' }); for (const p of [a, b]) m.message(p, { t: 'ready' }); run(m, PVP.count + 0.5); assert.equal(m.phase, 'play'); put(m, a, A); put(m, b, B); return [m, a, b]; };

// the wire
{ const p = { slot: 0, hero: 'blade', at: [1.234, 2, 3] }, q = pose(p, { hk: 'blade', f: F.swing }); assert(goodPose(q)); const o = openPose(JSON.parse(JSON.stringify(q)), true); assert(o.hk === 'blade' && o.w === 'rifle' && o.hand === 'R' && Math.abs(o.b[0] - 1.23) < 1e-9); assert(!goodPose([...q.slice(0, 3), [1, 2, null, 4], ...q.slice(4)]) && !goodPose('x') && !goodPose(q.slice(1))); }
// in, teams, bots filling up, a person taking a bot's place, 17th refused
{ const m = make(), a = add(m); m.message(a, { t: 'cfg', mode: 'teams', fill: 16 }); assert.equal(m.all.length, 16); assert.equal(m.all.filter(p => p.team === 0).length, 8, 'eight a side');
  const L = [a]; for (let i = 1; i < 16; i++) { L.push(add(m)); assert.equal(m.all.length, 16); assert(Math.abs(m.all.filter(p => p.team === 0).length - 8) <= 1, 'level: ' + m.all.map(p => p.team)); } assert.equal(m.humans.length, 16); assert.equal(m.join(() => { }), null, 'full'); assert.equal(m.humans.filter(p => p.team === 0).length, 8);
  const h = m.host; assert.equal(h, a); m.leave(a); assert(m.host === L[1] && m.all.length === 16 && m.humans.length === 15, 'the next one hosts, a bot steps in'); m.message(L[2], { t: 'start' }); assert.equal(m.phase, 'lobby', 'only the host starts it'); for (const p of L.slice(1)) m.leave(p); assert(m.phase === 'lobby' && !m.all.length, 'empty: all gone'); }
// everyone loads, the countdown, the start; nobody can be hurt before it
{ const m = make(), a = add(m), b = add(m); m.message(a, { t: 'cfg', mode: 'teams', fill: 0 }); assert.notEqual(a.team, b.team); m.message(a, { t: 'start' }); m.message(a, { t: 'ready' }); run(m, 8); assert(m.phase === 'warm' && a.alive && !b.alive, 'waiting for the second'); m.message(b, { t: 'ready' }); put(m, a, A); put(m, b, B); assert.equal(shoot(m, a, b), 'no', 'not before the start'); run(m, 6); assert.equal(m.phase, 'play');
  assert(distXZ(a.at, b.at) > 100, 'a base each: ' + distXZ(a.at, b.at)); assert(a.got.some(q => q.t === 'w' && q.e.some(e => e[0] === 'spawn' && e[1] === a.slot))); assert(a.safe > 0); }
// a shot: judged here, whatever the headset says it did
{ const [m, a, b] = duel(); assert.equal(shoot(m, a, b, { dmg: 5000 }), 'hit'); assert.equal(b.hp, 100 - 42, 'the machine gun\'s own damage'); T += 500;
  assert.equal(shoot(m, a, b, { raw: { h: [B[0] + 3, B[1] + 1, B[2] - 3] } }), 'wide'); T += 500; assert.equal(shoot(m, a, b, { raw: { o: [40, 3, 40] } }), 'muzzle'); T += 500; assert.equal(shoot(m, a, b, { w: 'pistol' }), 'gun', 'he carries a knife there');
  let n = 0; b.hp = 1e6; for (let i = 0; i < 30; i++) if (shoot(m, a, b) === 'hit') n++; assert(n <= 3, 'no faster than the gun fires: ' + n); T += 1000; b.hp = 100; assert.equal(shoot(m, a, b, { part: 'head' }), 'hit'); assert(!b.alive && a.k === 1 && b.d === 1 && m.score[a.team] === 1, 'a headshot: dead, scored'); assert.equal(shoot(m, a, b), 'no', 'not twice');
  run(m, PVP.respawn + 0.2); assert(b.alive && b.hp === 100 && b.safe > 0 && distXZ(b.at, a.at) > 28, 'back, away from his killer'); put(m, b, B); b.safe = 2; assert.equal(shoot(m, a, b), 'safe'); assert(b.hp === 100); }
// through rock: no. A teammate: no
{ const [m, a, b] = duel(); let rock = null; for (const p of CAVE.points) { const q = [p[0], w.ground(p[0], p[2], p[1] + 1), p[2]]; if (Math.hypot(p[0], p[2]) < 50 && Math.hypot(p[0], p[2]) > 8 && !w.los([0, A[1] + 1.6, 0], [q[0], q[1] + 1.6, q[2]]) && !w.los([0, A[1] + 1.4, 0], [q[0], q[1] + 1.2, q[2]])) rock = q; } assert(rock); put(m, b, rock); T += 300; assert.equal(shoot(m, a, b), 'wall'); put(m, b, B); b.team = a.team; assert.equal(shoot(m, a, b), 'no', 'no friendly fire'); }
// where he was, not where he is: a runner hit where the shooter saw him 0.2 s ago
{ const [m, a, b] = duel(); const was = b.at.slice(); for (let i = 1; i <= 3; i++) { T += 66; b.at = [B[0] + i * 0.35, B[1], B[2]]; b.hist.push({ t: T, at: b.at.slice(), yaw: 0 }); } assert.equal(m.claim(a, { e: b.slot, k: 'g', w: 'rifle', part: 'body', o: [0, A[1] + 1.4, 0], h: [was[0], was[1] + 1.2, was[2]] }), 'hit'); }
// blows: near enough, no harder than his hands, and an arm across the face stops one
{ const [m, a, b] = duel('jcvd', 'rambo'); assert.equal(shoot(m, a, b, { k: 'm', dmg: 34 }), 'far'); const near = [A[0] + (B[0] - A[0]) / 6, A[1], A[2] + (B[2] - A[2]) / 6]; put(m, b, near); T += 900; b.hp = 150; assert.equal(shoot(m, a, b, { k: 'm', dmg: 34 }), 'hit'); assert.equal(b.hp, 116); put(m, b, near, { f: F.block }); T += 900; assert.equal(shoot(m, a, b, { k: 'm', dmg: 34 }), 'block'); T += 900; assert.equal(shoot(m, a, b, { k: 'm', dmg: 34 }), 'hit', 'that arm needs its 5 s'); assert.equal(meleeMax(HEROES.predator), 1000); }
// powers: bullet time stops bullets, but not for ever; the splits stop everything; the sword only where it is and only swung
{ const [m, a, b] = duel('rambo', 'neo'); put(m, b, B, { f: F.noBullets }); T += 500; assert.equal(shoot(m, a, b), 'bullets'); for (let i = 0; i < 12 * PVP.hz; i++) { T += 1000 / PVP.hz; say(m, b, { at: B, f: F.noBullets }); m.tick(1 / PVP.hz); a.alive = b.alive = true; } assert.equal(shoot(m, a, b), 'hit', 'claiming it longer than it lasts does nothing'); }
{ const [m, a, b] = duel('rambo', 'rambo'); put(m, b, B, { f: F.noBullets | F.guard }); T += 500; assert.equal(shoot(m, a, b), 'hit', 'Ramon has no such power'); }
{ const [m, a, b] = duel('rambo', 'jcvd'); put(m, b, B, { f: F.guard, w: 'none' }); T += 500; assert.equal(shoot(m, a, b), 'guard'); }
{ const [m, a, b] = duel('rambo', 'blade'), d = Math.hypot(B[0], B[2]), u = [-B[0] / d, 0, -B[2] / d], g = [B[0] + u[0] * 0.5, B[1] + 0.85, B[2] + u[2] * 0.5, Math.sin(Math.PI / 4), 0, 0, Math.cos(Math.PI / 4)]; put(m, b, B, { g, f: F.swing }); T += 500; assert.equal(shoot(m, a, b), 'sword', 'the blade in the way'); put(m, b, B, { g }); T += 500; assert.equal(shoot(m, a, b), 'hit', 'held still it stops nothing'); }
// the three nobody can kill in the missions die here, and take 40 back for a kill (Jordan)
for (const id of ['mcclane', 't800', 'policebot']) { const [m, a, b] = duel(id, 'neo'); assert.equal(a.hp, 100); a.hp = 30; b.hp = 1; const w_ = gunOf(HEROES[id], 'rifle') ? 'rifle' : 'pistol'; T += 1000; assert.equal(shoot(m, a, b, { w: w_, n: 8 }), 'hit', id); assert(!b.alive && a.hp === 70, id + ' +40: ' + a.hp); put(m, b, B); a.hp = 1; T += 1000; assert.equal(shoot(m, b, a), 'hit'); assert(!a.alive && b.k === 1, id + ' can die'); }
{ const [m, a, b] = duel('predator', 'rambo'); T += 500; shoot(m, b, a); assert(a.bleed); a.hp = 3; run(m, 2); assert(!a.alive && b.k === 1, 'bled out: his shooter\'s'); }
{ const [m, a, b] = duel('t800', 'rambo'); b.hp = 150; T += 900; assert.equal(shoot(m, a, b, { n: 8, raw: {} }), 'hit'); assert(b.hp < 0 || !b.alive || b.hp < 150 * 0.5, 'all pellets at 6 m: ' + b.hp); }
// too fast to be true: put back
{ const [m, a] = duel(); T += 66; say(m, a, { at: [30, A[1], 30] }); assert(a.at[0] === 0 && a.mine.some(e => e[0] === 'back')); }
// free players: the three free heroes, whatever they ask for
{ const m = make(), a = add(m, { hero: 'neo', paid: false }); assert.equal(a.hero, 'rambo'); m.message(a, { t: 'hero', hero: 't800' }); assert.equal(a.hero, 'rambo'); m.message(a, { t: 'hero', hero: 'cruise' }); assert.equal(a.hero, 'cruise'); const b = add(m, { hero: 'neo' }); assert.equal(b.hero, 'neo'); }
// a new hero in the middle of a match: at the next start
{ const [m, a, b] = duel(); m.message(b, { t: 'hero', hero: 'blade' }); assert.equal(b.hero, 'neo'); b.hp = 1; T += 500; shoot(m, a, b); run(m, PVP.respawn + 0.2); assert(b.hero === 'blade' && Math.round(b.hp) === 100, b.hero + b.hp); }
// score limit, the end, the winner, the next round by itself with the host's new settings
{ const [m, a, b] = duel(); m.message(a, { t: 'cfg', mode: 'ffa', fill: 4 }); assert.equal(m.cfg.mode, 'teams', 'not mid-match'); m.score[a.team] = 49; b.hp = 1; T += 500; shoot(m, a, b); run(m, 0.1); assert.equal(m.phase, 'end'); assert.deepEqual(m.winner(), { team: a.team }); assert.equal(shoot(m, b, a), 'no'); run(m, PVP.end + PVP.count + 1); assert(m.phase === 'play' && m.cfg.mode === 'ffa' && m.all.length === 4 && a.k === 0, m.phase + ' ' + m.cfg.mode + m.all.length); assert(m.foes(a, b)); const F4 = m.all.map(p => p.at); assert(F4.every((p, i) => F4.every((q, j) => i === j || distXZ(p, q) > 8)), 'spread out'); }
// the server restarted under a match: the first one back sets it going again
{ const m = make(), a = add(m, { resume: { mode: 'ffa', fill: 8 } }); assert(m.phase === 'warm' && m.cfg.mode === 'ffa' && m.all.length === 8); void a; }
// a whole match of bots with one person watching: they find each other, everyone fights, it ends; what it costs
for (const mode of ['teams', 'ffa']) {
  const m = make(), a = add(m); let bytes = 0, big = 0; const push = a.send; a.send = t => { bytes += t.length; big = Math.max(big, t.length); void push; }; m.message(a, { t: 'cfg', mode, fill: 16 }); m.message(a, { t: 'start' }); m.message(a, { t: 'ready' }); run(m, 6); let worst = 0, n = 0; const t0 = performance.now();
  while (m.phase === 'play' && n < 660 * PVP.hz) { const t = performance.now(); T += 1000 / PVP.hz; m.tick(1 / PVP.hz); worst = Math.max(worst, performance.now() - t); n++; }
  const ms = (performance.now() - t0) / n, K = m.all.map(p => p.k), sec = n / PVP.hz; console.log(`${mode}: ${sec.toFixed(0)} s, score ${mode === 'teams' ? m.score : Math.max(...K)}, kills each ${K}, ${ms.toFixed(2)} ms a tick (worst ${worst.toFixed(0)}), ${(bytes / sec / 1024).toFixed(0)} KB/s a player, biggest ${big}`);
  assert(K.reduce((x, y) => x + y, 0) > 20, 'they fight'); assert(m.all.filter(p => p.bot && (p.k || p.d)).length >= 13, 'nearly everyone'); assert(ms < 12, 'cheap enough'); if (mode === 'teams') assert(Math.min(...m.score) > Math.max(...m.score) * 0.45, 'neither side has it easy: ' + m.score);
}
// the ticket: only the right PIN's, not for ever, not made up
{ const t = await ticket('2468'); assert(await goodTicket('2468', t)); assert(!await goodTicket('1111', t) && !await goodTicket('2468', t.replace(/.$/, c => c === '0' ? '1' : '0')) && !await goodTicket('2468', '') && !await goodTicket('', t) && !await goodTicket('2468', t, Date.now() + 31 * 864e5)); }
void HERO_IDS; // the Jungle Base (23 Dec, Jordan): the host picks the map; everyone loads it again; the teams change ends each round; a full match of bots there
{ const J = new World({ hf: new Heightfield(new Uint8Array(readFileSync(new URL('../static/' + JUNGLEPVP.height, import.meta.url)))) }); buildJunglepvp(J); const F = new World({ hf: new Heightfield(new Uint8Array(readFileSync(new URL('../static/' + BATTLEPVP.height, import.meta.url)))) }); buildBattlepvp(F); const maps = { cave: { world: w, map: CAVE }, junglepvp: { world: J, map: JUNGLEPVP }, battlepvp: { world: F, map: BATTLEPVP } }; assert.deepEqual(Object.keys(PVP_MAPS), Object.keys(maps));
  const m = new Match(w, CAVE, { r, now: () => T, maps }), a = add(m), b = add(m); m.message(b, { t: 'cfg', mode: 'teams', fill: 0, map: 'junglepvp' }); assert.equal(m.cfg.map, 'cave', 'only the host'); m.message(a, { t: 'cfg', mode: 'teams', fill: 0, map: 'toString' }); assert.equal(m.cfg.map, 'cave', 'only real maps'); m.message(a, { t: 'cfg', mode: 'teams', fill: 0, map: 'junglepvp' });
  m.message(a, { t: 'start' }); assert(m.w === J && m.map === JUNGLEPVP); m.message(a, { t: 'ready', map: 'cave' }); assert(!a.ready, 'still on the last map'); for (const p of [a, b]) m.message(p, { t: 'ready', map: 'junglepvp' }); run(m, PVP.count + 1); assert.equal(m.phase, 'play');
  const end = p => p.at[2] < -120 ? 'n' : p.at[2] > 5 ? 's' : '?', e1 = [end(a), end(b)]; assert.deepEqual(e1.slice().sort(), ['n', 's'], 'an end each: ' + [a.at, b.at]); assert(a.got.filter(q => q.t === 'roster').at(-1).cfg.map === 'junglepvp');
  for (let i = 0; i < 40; i++) for (const p of [a, b]) { p.alive = false; m.spawn(p); const s0 = m.end(p) === 0 ? -1 : 1; assert((p.at[2] + 62) * s0 > 40 && distXZ(p.at, (p === a ? b : a).at) > 28, 'back on his own side: ' + p.at); }
  // the camp's log fence stops a shot; the gate lets one through
  a.hist = []; b.hist = []; put(m, a, [20, J.ground(20, -24, 5), -24]); put(m, b, [20, J.ground(20, -31, 5), -31]); T += 500; assert.equal(shoot(m, a, b), 'wall', 'the fence'); put(m, a, [0, J.ground(0, -24, 5), -24]); put(m, b, [0, J.ground(0, -31, 5), -31]); T += 500; assert.equal(shoot(m, a, b), 'hit', 'through the gate');
  m.score[0] = 50; run(m, 0.1); assert.equal(m.phase, 'end'); run(m, PVP.end + PVP.count + 1); assert(m.phase === 'play' && a.ready); assert.deepEqual([end(a), end(b)], e1.slice().reverse(), 'the ends change');
  // back to the cave for the next round: nobody plays until he has it
  m.message(a, { t: 'cfg', mode: 'ffa', fill: 0, map: 'cave' }); assert.equal(m.next.map, 'cave'); m.score[1] = 50; run(m, 0.1); run(m, PVP.end + 0.2); assert(m.phase === 'warm' && m.w === w && !a.ready && !a.alive && a.at === null); m.message(a, { t: 'ready', map: 'cave' }); m.message(b, { t: 'ready', map: 'cave' }); run(m, PVP.count + 1); assert(m.phase === 'play' && a.alive && b.alive);
  // the Battlefield's added cover: on the ground, the same every time (the server's is the headset's)
  { const H = () => JSON.stringify(Object.values(buildBattlepvp(new World({ hf: F.hf })).geo).map(q => q.p)); assert.equal(H(), H()); }
  for (const [W, D, mode] of [[J, JUNGLEPVP, 'teams'], [J, JUNGLEPVP, 'ffa'], [F, BATTLEPVP, 'teams'], [F, BATTLEPVP, 'ffa']]) { const M = new Match(W, D, { r, now: () => T, maps }), h = add(M); M.message(h, { t: 'cfg', mode, fill: 16 }); M.message(h, { t: 'start' }); M.message(h, { t: 'ready' }); const far = new Map(), was = new Map(), z = [0, 0, 0]; let t0 = performance.now(), worst = 0, n = 0;
    run(M, PVP.count + 0.5); while (M.phase === 'play' && n < 620 * PVP.hz) { const q = performance.now(); T += 1000 / PVP.hz; M.tick(1 / PVP.hz); worst = Math.max(worst, performance.now() - q); n++; for (const p of M.all) if (p.bot && p.at) { const l = was.get(p.slot); if (l && distXZ(l, p.at) < 3) far.set(p.slot, (far.get(p.slot) || 0) + distXZ(l, p.at)); was.set(p.slot, p.at.slice()); z[p.at[2] < D.mid[2] - 38 ? 0 : p.at[2] < D.mid[2] + 38 ? 1 : 2]++; assert(W === J ? p.at[2] < 34 && Math.abs(p.at[0]) < 50 : p.at[0] > BOX[0] && p.at[0] < BOX[2] && p.at[2] > BOX[1] && p.at[2] < BOX[3], 'nobody leaves the map: ' + p.at); } }
    assert(M.phase === 'end' && [...far.values()].every(v => v > 100), 'every bot plays: ' + [...far.values()].map(Math.round)); console.log(`${D.id} ${mode}: ${Math.round(n / PVP.hz)} s, score ${M.score}, kills ${M.all.map(p => p.k)}, north / middle / south ${z.map(v => Math.round(v / (z[0] + z[1] + z[2]) * 100))}%, ${((performance.now() - t0) / n).toFixed(2)} ms a tick (worst ${worst.toFixed(0)})`); }
}
console.log('pvp: all passed');
