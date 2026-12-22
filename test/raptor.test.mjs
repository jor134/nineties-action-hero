// The Rapture's twin (22 Dec, Jordan: "coordinate with his twin on objectives and kills"): on the real Jungle map he keeps to your path,
// finds a way round what's between you, kills who comes near, does what he's told, and is shot at like anyone; not released.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Heightfield, World } from '../js/game/world.js';
import { buildJungle } from '../js/game/levels/jungle.js';
import { Mission } from '../js/game/mission.js';
import { HEROES, heroMoves, Abilities } from '../js/game/heroes.js';
import { Progress, MISSIONS } from '../js/game/progress.js';
import { Twin, TWIN, Pather } from '../js/game/twin.js';
import { distXZ } from '../js/game/math.js';

const H = HEROES.raptor; assert(H.hp === 300 && H.pace === 2 && H.noGuns && H.pair && H.kick === null && !H.killHeal && !H.regen);
{ const p = new Progress({ done: Object.keys(MISSIONS) }); p.all = true; assert(!p.heroOpen('raptor'), 'hidden from players'); }
{ const A = new Abilities('raptor'); assert.equal(A.sprint(0.1, true, true), 1); assert.equal(A.kick([0, 0, 0], 0, [{ id: 0, pos: [0, 0, -1], alive: true }]), null); assert(!/KICK|RUN/.test(A.label())); assert(heroMoves('raptor').length >= 5 && !heroMoves('raptor').some(m => m[0] === 'KICK' || m[0] === 'BLOCK')); }

const hf = new Heightfield(new Uint8Array(readFileSync(new URL('../static/assets/jungle_height.bin', import.meta.url)))), world = new World({ hf }), J = buildJungle(world, 5), m = new Mission(J.def, world, 5), dt = 1 / 60;
for (const e of m.enemies) e.state = 'off';
const start = J.start[0].slice(), T = new Twin(world, world.move(start, 1.8, 0, 0.3, 1.5), 0, 300);
// you run to the first hostage by the searched way; he comes along behind and ends near you
const goal = m.hostages[0].pos.slice(); let worst = 0, t0 = Date.now(); const P = new Pather(world, start, goal, 60000); while (!P.path) P.step(500); assert(P.path.length > 5, 'a way to the hostage');
console.log('way', P.path.length, 'points,', P.n, 'looks,', Date.now() - t0, 'ms');
let you = start.slice(), i = 0; while (i < P.path.length) { const q = P.path[i], d = distXZ(q, you), s = 5.2 * dt; if (d < s) { you = q.slice(); i++; } else you = [you[0] + (q[0] - you[0]) / d * s, q[1], you[2] + (q[2] - you[2]) / d * s]; T.tick(dt, { pos: you }, m.enemies); worst = Math.max(worst, distXZ(T.pos, you)); }
for (let k = 0; k < 240; k++) T.tick(dt, { pos: you }, m.enemies);
assert(distXZ(T.pos, you) < TWIN.near + 1, 'he is beside you: ' + distXZ(T.pos, you).toFixed(1)); assert(worst < 22, 'never left far behind: ' + worst.toFixed(1));
// told to free the hostage: slower than a hand, and he comes back to you when it's done
T.command({ k: 'work', kind: 'free', id: 0, at: goal }); let sec = 0, said = null; const job = O => !m.hostages[O.id].freed; const near = distXZ(T.pos, goal) < 3;
while (sec < 30 && !said) { sec += dt; for (const a of T.tick(dt, { pos: you }, m.enemies, job)) { if (a.work) m.work(a.work, a.id, 'me', a.dt); if (a.say) said = a.say; } }
assert(m.hostages[0].freed && said === 'TWIN: DONE' && T.order.k === 'follow', 'freed by the twin'); assert(sec > 2.5, 'half your speed: ' + sec.toFixed(1) + ' s'); assert(near);
// a terrorist who comes near: slashed; one behind him out of reach of the hunt: left alone; a boss: never
const put = (e, d) => { e.state = 'idle'; e.pos = world.move(T.pos, d, 0, 0.3, 1.7); return m.enemies.indexOf(e); }, [a, b] = m.enemies.filter(e => !e.boss), ia = put(a, 3); let hits = [];
const run = s => { for (let k = 0; k < s * 60; k++) for (const x of T.tick(dt, { pos: you }, m.enemies, job)) if (x.hit !== undefined) { hits.push(x.hit); m.hitEnemy(x.hit, 'body', 1000, 'me', 0, null, null, true); } };
if (distXZ(a.pos, T.pos) > 1) run(3); else run(1); assert.deepEqual(hits, [ia], 'one slash'); assert(!a.alive);
hits = []; put(b, 3); b.boss = { arena: {} }; run(2); assert.equal(hits.length, 0, 'bosses are yours'); b.boss = null; b.state = 'off';
// stay: he keeps his post while you go; follow: he comes
T.command({ k: 'stay', at: T.pos.slice() }); const post = T.pos.slice(), was = you.slice(); for (let k = P.path.length - 1; k > P.path.length - 80 && k > 0; k--) { you = P.path[k].slice(); for (let j = 0; j < 8; j++) T.tick(dt, { pos: you }, m.enemies); } assert(distXZ(T.pos, post) < 1.2, 'he stays'); assert(distXZ(you, was) > 8);
T.command({ k: 'follow' }); for (let k = 0; k < 600; k++) T.tick(dt, { pos: you }, m.enemies); assert(distXZ(T.pos, you) < TWIN.near + 1, 'and comes when called');
// changing places
{ const p0 = T.pos.slice(), w = T.swap(you, 1, 120); assert(distXZ(w.pos, p0) < 1e-6 && w.hp === 300 && T.hp === 120 && distXZ(T.pos, you) < 1e-6); you = w.pos.slice(); for (let k = 0; k < 120; k++) T.tick(dt, { pos: you }, m.enemies); assert(distXZ(T.pos, you) < TWIN.near + 1); }
// nowhere to get to: says so, doesn't hang
{ T.command({ k: 'go', at: [T.pos[0], T.pos[1] + 40, T.pos[2]] }); let s = null; const c0 = Date.now(); for (let k = 0; k < 60 * 20 && !s; k++) for (const x of T.tick(dt, { pos: you }, m.enemies)) if (x.say) s = x.say; assert(/CAN'T/.test(s || ''), 'cannot reach it'); console.log('gave up in', Date.now() - c0, 'ms of work'); }
// the terrorists shoot at him too, but he doesn't hold up the helicopter
{ for (const e of m.enemies) e.state = 'off'; b.state = 'alert'; b.pos = world.move(T.pos, 0, 5, 0.3, 1.7); b.cool = 0; b.react = 0; b.stun = 0; b.lastSeen = [T.pos[0], T.pos[1] + 1.6, T.pos[2]]; b.yaw = Math.atan2(b.pos[0] - T.pos[0], b.pos[2] - T.pos[2]); const far = { id: 'me', head: [start[0], start[1] + 1.6, start[2]], feet: start, alive: true, ghost: true }, tw = { id: 'me~t', head: [T.pos[0], T.pos[1] + 1.6, T.pos[2]], feet: T.pos.slice(), alive: true, twin: true }; let shots = 0;
  for (let k = 0; k < 600; k++) for (const e of m.update(1 / 30, [far, tw]).slice()) if ((e.t === 'eshot' && e.hit === 'me~t') || (e.t === 'epunch' && e.to === 'me~t')) shots++; assert(shots > 0, 'the twin gets hurt'); }
console.log('raptor: all passed');
