// Policebot (21 Dec, Jordan): locks on by himself, a button moves to the next target, shots go to arms and legs; a leg hit: on his
// knees; an arm hit: his gun on the floor for a few seconds; three limb hits kill. Not released: open only with DEV's test switch.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Heightfield, World } from '../js/game/world.js';
import { buildJungle } from '../js/game/levels/jungle.js';
import { Mission, LIMB } from '../js/game/mission.js';
import { HEROES, Abilities, lockables, pickLimb, limbPoints, heroMoves } from '../js/game/heroes.js';
import { Progress, MISSIONS } from '../js/game/progress.js';
import { DOJO } from '../js/game/levels/dojo.js';

const H = HEROES.policebot, L = H.lock;
// hidden: nothing a player can do opens him
{ const p = new Progress({ done: Object.keys(MISSIONS) }); assert(!p.heroOpen('policebot')); p.all = true; assert(!p.heroOpen('policebot'), 'not even UNLOCK EVERYTHING');
  assert(!DOJO.heroSlots.some(s => s.id === 'policebot'), 'no pedestal'); Progress.test = () => true; assert(p.heroOpen('policebot'), 'DEV opens him'); Progress.test = () => false; }
assert(!H.dual && H.sidearm === 'silver' && H.primary === 'none' && H.killRounds === 4 && H.killHeal === 20 && H.unkillable, 'one pistol; 4 rounds and 20 health a kill; can\'t be killed');
assert(heroMoves('policebot').some(m => m[0] === 'TARGETING') && !heroMoves('policebot').some(m => m[0] === 'SILVER PISTOLS' || m[0] === 'GOLD PISTOLS'));

{ const A = new Abilities('policebot'); for (let k = 0; k < 30; k++) A.sprint(1 / 30, k === 0, true); assert(!A.sprinting && A.sprint(1 / 30, true, true) === 1 && !heroMoves('policebot').some(m => m[0] === 'RUN' || m[0] === 'SPRINT'), 'he never runs'); }

// who he can lock: in the cone, in range, in sight, alive, not a boss; left to right
const man = (x, z, o = {}) => ({ pos: [x, 0, z], yaw: Math.PI, alive: true, ...o }), o = [0, 1.4, 0], d = [0, 0, -1], all = () => true;
{ const E = [man(3, -10), man(-3, -10), man(0, 10), man(0, -60), man(0, -8, { alive: false }), man(0, -8, { boss: {} }), man(0, -9)];
  assert.deepEqual(lockables(L, o, d, E, all).map(t => t.id), [1, 6, 0], 'left to right, only the ones he can lock');
  assert.deepEqual(lockables(L, o, d, E, e => e !== E[6]).map(t => t.id), [1, 0], 'not through a wall'); }
{ const e = man(0, -8), low = pickLimb(e, o, [0, -0.12, -0.99])[0], high = pickLimb(e, o, [0.03, 0, -1])[0]; assert(low.part === 'leg' && high.part === 'arm', 'aim low: a leg; high: an arm');
  assert(limbPoints({ ...e, kneeling: true })[0].at[1] < limbPoints(e)[0].at[1] - 0.3, 'lower when he is on his knees'); }

// what a limb hit does, on the real map
const hf = new Heightfield(new Uint8Array(readFileSync(new URL('../static/assets/jungle_height.bin', import.meta.url))));
const world = new World({ hf }), J = buildJungle(world, 5), m = new Mission(J.def, world, 5);
const i = m.enemies.findIndex(e => e.alive && !e.boss), e = m.enemies[i], feet = world.move(e.pos.slice(), 0, 4), hero = () => [{ id: 'h1', head: [feet[0], feet[1] + 1.6, feet[2]], feet, alive: true }];
const run = s => { let shots = 0; for (let k = 0; k < s * 30; k++) { m.update(1 / 30, hero()); for (const v of m.events.splice(0)) if (v.t === 'eshot' && v.e === i) shots++; } return shots; };
for (const x of m.enemies) if (x !== e) x.state = 'off'; e.state = 'alert'; e.react = 0;
assert(run(5) > 0, 'he shoots at first');
const eye = e.eye()[1]; m.hitEnemy(i, 'arm', 25, 'h1'); assert(e.disarmed && e.alive && !e.kneeling, 'an arm: the gun is dropped');
assert.equal(run(LIMB.drop - 0.5), 0, 'no shots without his gun'); assert(run(5) > 0, 'he picks it up again');
m.hitEnemy(i, 'leg', 25, 'h1'); assert(e.kneeling && e.eye()[1] < eye - 0.3, 'a leg: down on his knees');
const at = e.pos.slice(); m.walk(e, [at[0] + 5, at[1], at[2]], 1, 3); assert.deepEqual(e.pos, at, 'he can\'t walk on his knees');
{ const c = new Mission(J.def, world, 5); c.applySnapshot(JSON.parse(JSON.stringify(m.snapshot()))); assert(c.enemies[i].kneeling && !c.enemies[i].disarmed, 'teammates see it too'); }
run(LIMB.kneel + 0.5); assert(!e.kneeling, 'up again after a few seconds');
m.hitEnemy(i, 'leg', 25, 'h1'); assert(!e.alive, 'the third limb hit finishes him');
{ const b = m.enemies.find(x => x.state === 'off'); b.state = 'alert'; b.hp = b.maxHp = 400; for (let k = 0; k < 3; k++) { assert(b.alive); m.hitEnemy(b.id, 'arm', 25, 'h1'); } assert(!b.alive, 'three, however tough'); }
console.log('policebot: all passed');
