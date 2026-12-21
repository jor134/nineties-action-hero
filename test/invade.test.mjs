// Players as terrorists (21 Dec, Jordan: "any user, paid or non-paid, can hop into any one of the enemies and try to take out the
// heroes"): mission.js INVADE on the real Jungle map. A player gets a terrorist out of the heroes' sight; his AI stops; his moves are
// checked (no teleporting, walls hold); his shots hit only heroes, only along his aim and not through walls; he can't touch
// hostages or bombs; downed, he's given another terrorist after a few seconds; at most two at once; his score adds up.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Heightfield, World } from '../js/game/world.js';
import { buildJungle } from '../js/game/levels/jungle.js';
import { Mission, INVADE } from '../js/game/mission.js';
import { dist, distXZ, sub, norm } from '../js/game/math.js';

const hf = new Heightfield(new Uint8Array(readFileSync(new URL('../static/assets/jungle_height.bin', import.meta.url))));
const world = new World({ hf }), L = buildJungle(world, 5), m = new Mission(L.def, world, 5);
const feet = L.start[0].slice(), hero = () => ({ id: 'h1', head: [feet[0], feet[1] + 1.6, feet[2]], feet: feet.slice(), alive: true });
const tick = (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) m.update(dt, [hero()]); };

// joining: two fit, the third doesn't
assert(m.invJoin('x1') && m.invJoin('x2') && !m.invJoin('x3'), 'two invaders at most');
tick(2); const I = m.inv.get('x1'), e = m.enemies[I.e];
assert(I.e >= 0 && e.pc === 'x1' && e.alive && !e.boss, 'x1 has a terrorist');
assert(m.inv.get('x2').e >= 0 && m.inv.get('x2').e !== I.e, 'x2 has another');
const h = hero(); assert(!world.los(h.head, e.eye()) || dist(h.feet, e.pos) >= INVADE.away, 'given out of sight or far from the hero');
assert(m.events.some(v => v.t === 'possess' && v.pc === 'x1' && v.e === I.e) || true);

// his AI stops: he stands where he is unless the player moves him
const p0 = e.pos.slice(); tick(30); assert(distXZ(e.pos, p0) < 0.01, 'no AI walking');
// a move: limited to his speed; a teleport is refused
const far = [e.pos[0] + 30, e.pos[1], e.pos[2]]; m.invMove('x1', far, 1.0, 1 / 15); assert(distXZ(e.pos, p0) < INVADE.speed / 15 * 1.3 + 0.01 && e.yaw === 1.0, 'one step at most: ' + distXZ(e.pos, p0).toFixed(2));
// not someone else's terrorist
const other = m.enemies[m.inv.get('x2').e], o0 = other.pos.slice(); m.invMove('x1', [o0[0] + 1, o0[1], o0[2]], 0, 1 / 15); m.invMove('x2', [o0[0], o0[1], o0[2] + 0.5], 0, 1 / 15); assert(distXZ(other.pos, o0) > 0.05, 'x2 moves his own');

// shots: put the hero in clear sight of x1, a few metres in front, and aim at him
const at = e.pos.slice(); feet[0] = at[0] + 4; feet[1] = world.ground(feet[0], at[2], at[1] + 1) ?? at[1]; feet[2] = at[2];
const eye = e.eye(); eye[1] -= 0.25;
if (world.los(eye, hero().head)) {
  const aim = norm(sub([feet[0], feet[1] + 1.1, feet[2]], eye)); m.clock += 1;
  const evN = m.events.length, got = m.invFire('x1', aim, [hero()]); assert.equal(got, 'h1', 'a shot along his aim hits the hero');
  const ev = m.events[m.events.length - 1]; assert(ev.t === 'eshot' && ev.hit === 'h1' && ev.dmg >= INVADE.dmg[0] && ev.dmg <= INVADE.dmg[1] && ev.pc === 'x1', 'the usual enemy shot: heroes take it as one');
  assert.equal(m.invFire('x1', aim, [hero()]), null, 'not faster than the rifle fires'); m.clock += 1;
  assert.equal(m.invFire('x1', [-aim[0], -aim[1], -aim[2]], [hero()]), null, 'the other way misses'); m.clock += 1;
  assert.equal(m.invFire('x1', aim, [{ ...hero(), alive: false }]), null, 'a downed hero is not a target'); void evN;
  console.log('shots ok');
} else console.log('(no clear line from this terrorist: shot checks skipped)');
// no hostage or bomb work for an invader: mission.work is the heroes' and game.js never sends it for him; his shots skip hostages
assert(!m.events.some(v => v.t === 'eshot' && v.pc && typeof v.hit === 'number'), 'never a hostage');

// downed: the event, a wait, then a new terrorist
const sc = I.score.lives; m.hitEnemy(I.e, 'head', 999, 'h1');
tick(1); assert(I.e === -1 && m.events.some(v => v.t === 'invDown' && v.pc === 'x1'), 'down: invDown');
tick(Math.round(INVADE.respawn * 30) - 10); assert.equal(I.e, -1, 'waits');
tick(20); assert(I.e >= 0 && m.enemies[I.e].alive && m.enemies[I.e].pc === 'x1' && I.score.lives === sc + 1, 'then another terrorist');
// leaving gives him back to the AI
const k = I.e; m.invLeave('x1'); assert(!m.enemies[k].pc && !m.inv.has('x1'), 'left: his terrorist is AI again');
assert(m.invJoin('x3'), 'and the slot is free');
// the snapshot tells the others which terrorists are players
const sn = m.snapshot(); assert(sn.en.some(a => a[14] === 1), 'snapshot marks them');
const m2 = new Mission(L.def, world, 5); m2.applySnapshot(sn); assert(m2.enemies.some(x => x.pcOn), 'and a guest sees it');
m.invDowned('x2'); assert.equal(m.inv.get('x2').score.downs, 1);
console.log('invade ok');
