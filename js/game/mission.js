// Mission simulation: terrorists, charges, hostages, timer, win/lose. Runs on the host only; clients get snapshots.
// Pure logic over a World (collision) so it runs the same in the headset and in Node tests.
import { sub, norm, dist, distXZ, forward, yawOf, wrapAngle, clamp, rng } from './math.js';
import { deathKind } from './anim.js';

const EYE = 1.6, TURN = 3.2, WALK = 1.5, RUN = 3.2;
export const PHASE = { PLAY: 'play', EXTRACT: 'extract', WON: 'won', LOST: 'lost' };

export const WIRES = ['RED', 'BLUE', 'YELLOW'];
export const THROW = { hit: 60, stun: 2.5, land: 35, wall: 25 };   // a thrown terrorist: damage to those he hits, their daze (s), his own landing (and into a wall)
export class Enemy {
  constructor(id, d) {
    this.id = id; this.pos = d.pos.slice(); this.yaw = d.yaw || 0; this.hp = d.hp || 100; this.maxHp = this.hp; this.hvt = !!d.hvt; this.state = 'idle'; this.model = d.model || 'thug';   // hvt: a target the mission needs dead (the businessman)
    this.patrol = d.patrol || null; this.pi = 0; this.wait = 0; this.target = null; this.react = 0; this.cool = 0; this.burst = 0; this.lastSeen = null;
    this.alertT = 0; this.deadT = 0; if (d.reserve) this.state = 'off'; this.hunt = d.hunt || null; this.hi = 0; this.moving = false; this.walkPhase = 0; this.accuracy = d.accuracy || 0.4; this.hearing = d.hearing || 28;
    this.bomber = d.bomber ?? null;   // the city: carries the note that says which wire cuts his bomb (charge index)
    // a hand-to-hand boss: boss { arena: { x0, x1, z0, z1, y0, y1 }, hp, perPlayer }: no guns, fights only players in his arena,
    // only fists and feet hurt him; melee: his punch (MELEE's fields)
    this.boss = d.boss || null; this.melee = d.melee || null; this.home = this.pos.slice(); this.fightOn = false; this.ledge = null; this.captured = false;
  }
  get alive() { return this.state !== 'dead' && this.state !== 'off'; }   // 'off': a backup terrorist not called in yet
  get kneeling() { return this.kneelT > 0; }
  get disarmed() { return this.dropT > 0; }
  eye() { return [this.pos[0], this.pos[1] + EYE - (this.kneeling ? 0.5 : 0), this.pos[2]]; }
}

// a terrorist's punch up close: reach (m), wind-up (s), damage, then `cool` s before the next
export const MELEE = { reach: 1.0, wind: 0.6, dmg: 15, cool: 1.6 };
// a rooftop boss over the edge: hangs `catch` s for someone to grab him; a holder has `hold` s to pull him up before going over too.
// hang: his hands' height below the parapet top; out: how far outside the edge he hangs
export const GRAB_HOLD = 5;    // seconds a grabbed terrorist (or the dojo's sparring partner) stays in your grip before he breaks loose (16 Dec, Jordan: 10 s, then 5)
// Policebot's limb hits (21 Dec): a leg: on his knees `kneel` s (dazed for the first `daze` s); an arm: his gun on the floor for `drop` s;
// the `kill`th finishes him
export const LIMB = { kneel: 6, daze: 0.8, drop: 4, kill: 3 };
export const LEDGE = { near: 0.65, catch: 4.4, hold: 8, reach: 1.3, hang: 0.15, out: 0.5 };
// hanging on his own he tries to pull himself back up, twice, and loses his grip (Jordan, 17 Dec): [start s, end s, height m]
export const LEDGE_TRIES = [[0.8, 2.0, 0.65], [2.6, 3.7, 0.45]];
export const ledgePull = t => { for (const [a, b, h] of LEDGE_TRIES) if (t > a && t < b) { const k = (t - a) / (b - a); return h * (k < 0.75 ? Math.sin(k / 0.75 * Math.PI / 2) : (1 - k) / 0.25); } return 0; };
// a ledge side's outward direction: a box arena's 0-3 (-x, +x, -z, +z), a round arena's 4 and up (RING_SIDES round the circle)
export const RING_SIDES = 64;
export const sideN = side => side < 4 ? [[-1, 0, 0], [1, 0, 0], [0, 0, -1], [0, 0, 1]][side] : [Math.cos((side - 4) / RING_SIDES * 2 * Math.PI), 0, Math.sin((side - 4) / RING_SIDES * 2 * Math.PI)];

// (21 Dec, Jordan) players as terrorists ("invaders"): a player takes over one live terrorist; his AI stops and the player drives
// him (the host checks every move and shot). He can't touch hostages or bombs and his shots only hit heroes. Down, he's given
// another terrorist out of the heroes' sight after `respawn` s. Up to `max` at once; his own health is the terrorist's.
export const INVADE = { max: 2, respawn: 3, speed: 3.6, rof: 0.13, aimR: 0.45, range: 60, dmg: [6, 10], away: 12 };
export const HOSTAGE_PENALTY = 300;   // seconds off the clock for a hostage one of you killed

export class Mission {
  // def: { time, start, enemies[], charges[], hostages[], lz }
  constructor(def, world, seed = 7) {
    this.def = def; this.world = world; this.r = rng(seed); this.time = def.time; this.phase = PHASE.PLAY; this.reason = '';
    this.enemies = def.enemies.map((e, i) => new Enemy(i, e));
    this.charges = def.charges.map((c, i) => ({ id: i, pos: c.pos.slice(), yaw: c.yaw || 0, armed: true, prog: 0, by: null, plant: !!c.plant, fuse: 0, boomed: false,
      wires: !!c.wires, right: c.right || 0, cut: [0, 0, 0], cprog: [0, 0, 0], wrong: 0, clue: false }));   // wires: cut the right one of three (the city), right: which   // plant: C4 to place (it goes off 12 s later), not a bomb to disarm
    this.hostages = def.hostages.map((h, i) => ({ id: i, pos: h.pos.slice(), path: h.path || null, end: h.end || null, yaw: h.yaw || 0, freed: false, dead: false, prog: 0, by: null, safe: false, wp: 0 }));
    this.inv = new Map();   // invaders: player id -> { e: terrorist index or -1, wait: s to the next, score }
    this.events = []; this.noise = []; this.kills = 0; this.radioDown = false; this.callT = 0; this.called = false; this.shotsHit = 0; this.extractT = 0;
  }
  // players: [{ id, head:[x,y,z], feet:[x,y,z], alive, cloak? (metres he can be seen from while cloaked), disguise? (Ethan Prey
  // dressed as a terrorist: a terrorist within that many metres, with a line of sight, sees through it - event 'unmask') }]
  // Events handed out last time are dropped; ones pushed since (a player's shot killing a terrorist, between updates) go out now.
  // (Clearing them all here lost every kill by a player: no kill sound, and the Predator never healed.)
  update(dt, players) { this.clock = (this.clock || 0) + dt; this.players = players; this.events.splice(0, this.served || 0); const r = this.step(dt, players); this.served = this.events.length; return r; }
  step(dt, players) {
    if (this.phase === PHASE.WON || this.phase === PHASE.LOST) return this.events;
    if (this.def.arena) return this.events;   // a PvP map: no clock, terrorists or helicopter
    this.time -= dt;
    // (18 Dec, Jordan) out of time ends every mission now, bombs or not (so a hostage's 5 minutes always count); each mission got 5 more
    if (this.time <= 0) { const armed = this.charges.some(c => c.armed); return this.end(false, armed || this.def.timeoutAny ? (this.def.timeoutMsg || 'THE DAM WAS DESTROYED') : 'OUT OF TIME - THEY GOT AWAY'); }
    const living = players.filter(p => p.alive);
    if (players.length && !living.length) return this.end(false, 'TEAM DOWN');
    const wasAlert = this.enemies.some(e => e.state === 'alert');
    const targets = living.filter(p => !p.ghost);   // ghost: just arrived (still loading in): not seen, not shot at (game.js ARRIVE)
    for (const e of this.enemies) this.think(e, dt, targets);
    this.invTick(dt, targets);
    this.charges.forEach(c => this.fuseTick(c, dt));
    // spotted while the radio stands: they call for backup, which sets off unless the radio goes down first
    const B = this.def.backup;
    if (B && !this.called && !this.radioDown) {
      if (!this.callT && !wasAlert && this.enemies.some(e => e.state === 'alert')) { this.callT = B.delay; this.events.push({ t: 'say', msg: B.callMsg || 'THEY ARE RADIOING FOR BACKUP - TAKE OUT THE RADIO' }); }
      if (this.callT > 0 && (this.callT -= dt) <= 0) {
        this.called = true; this.callT = 0; const p = living[0];
        for (const e of this.enemies) if (e.state === 'off') { e.state = 'alert'; e.lastSeen = p ? p.feet.slice() : (e.patrol ? e.patrol[e.patrol.length - 1].slice() : e.pos.slice()); e.react = 1; }
        this.events.push({ t: 'say', msg: B.goMsg || 'ENEMY BACKUP INBOUND FROM THE NORTH' });
      }
    }
    // released hostages walk out along the exit path to the landing zone
    for (const h of this.hostages) {
      if (!h.freed || h.safe || h.dead) continue;
      const path = h.path || this.def.exitPath || [], goal = h.wp < path.length ? path[h.wp] : (h.end || this.def.lz);
      const to = sub(goal, h.pos); to[1] = 0; const d = Math.hypot(to[0], to[2]);
      if (h.wp < path.length && d < 0.5) { h.wp++; continue; }
      if (h.wp >= path.length && d < 1.5) { h.safe = true; continue; }
      const st = Math.min(d, RUN * 0.8 * dt); h.pos = this.world.move(h.pos, to[0] / d * st, to[2] / d * st, 0.25, 1.7); h.yaw = yawOf(norm(to));
    }
    // unattended progress drains away (you have to keep at it); remote players' work arrives in 10 Hz steps, hence the grace time
    for (const o of [...this.charges, ...this.hostages]) { o.idle = (o.idle || 0) + dt; if (o.idle > 0.35 && !o.freed && o.armed !== false) o.prog = Math.max(0, o.prog - dt * 0.5); }
    this.noise.length = 0;
    const hvtDown = this.enemies.every(e => !e.hvt || e.state === 'dead');
    const objectives = this.charges.every(c => !c.armed) && this.hostages.every(h => h.freed || h.dead) && hvtDown;
    if (this.phase === PHASE.PLAY && !hvtDown && !this.hvtNag && this.charges.every(c => !c.armed) && this.hostages.every(h => h.freed || h.dead)) { this.hvtNag = true; this.events.push({ t: 'say', msg: this.def.hvtNag || 'THE BUSINESSMAN IS STILL UP THERE - LAST TOWER ON THE DAM' }); }
    if (this.phase === PHASE.PLAY && objectives) { this.phase = PHASE.EXTRACT; this.events.push({ t: 'say', msg: 'CHOPPER INBOUND - GET TO THE LZ' }); }
    if (this.phase === PHASE.EXTRACT) {
      this.extractT += dt;
      const atLz = living.length && living.every(p => p.twin || distXZ(p.feet, this.def.lz) < 6 && Math.abs(p.feet[1] - this.def.lz[1]) < 3);
      if (atLz && this.extractT > 8) return this.end(true, this.hostages.some(h => h.dead) ? (this.def.winLossMsg || 'DAM SAVED - HOSTAGE LOST') : (this.def.winMsg || 'DAM SAVED'));
    }
    return this.events;
  }
  // planted C4 counts down, then goes off: the target is gone, terrorists near it die, the game shakes and burns whoever is close
  fuseTick(c, dt) {
    if (!c.plant || c.armed || c.boomed || (c.fuse -= dt) > 0) return;
    c.boomed = true; const d = this.def.charges[c.id], at = d.blast || c.pos;
    if (d.zone === 'radio') { this.radioDown = true; if (this.callT > 0) { this.callT = 0; this.events.push({ t: 'say', msg: 'RADIO DOWN - NO BACKUP' }); } }
    this.events.push({ t: 'boom', id: c.id, pos: at.slice() }, { t: 'say', msg: d.zone === 'radio' ? 'RADIO MAST DESTROYED' : 'AMMO DUMP DESTROYED' });
    this.enemies.forEach((e, i) => { if (e.alive && Math.hypot(e.pos[0] - at[0], e.pos[2] - at[2]) < 7) this.hitEnemy(i, 'body', 500, 'blast'); });
    this.heard(at); this.heard([at[0] + 20, at[1], at[2]]);
  }
  end(won, why) { this.phase = won ? PHASE.WON : PHASE.LOST; this.reason = why; this.events.push({ t: won ? 'won' : 'lost', msg: why }); return this.events; }

  // up close, terrorists punch (a rifle butt): a wind-up you can see, then the strike; the player it's aimed at decides if he blocked
  // it (Game 'epunch': his forearms are on his headset). e.melee (a boss) overrides the numbers
  // the punch: winding up (then the strike if he's still within reach), or starting one at `best` within reach. True: busy punching
  meleeTick(e, dt, best, players) {
    if (e.disarmed) { e.punchT = 0; return false; }   // a hand shot by Policebot: no punches till he's over it
    const ML = e.melee || MELEE; e.meleeCool = Math.max(0, (e.meleeCool || 0) - dt);
    if (e.punchT > 0) {
      e.punchT -= dt; e.moving = false;
      if (e.punchT <= 0) { e.punchT = 0; const p = players.find(q => q.id === e.punchAt); if (p && p.alive && distXZ(p.feet, e.pos) < ML.reach + 0.45 && Math.abs(p.feet[1] - e.pos[1]) < 1.2) this.events.push({ t: 'epunch', e: e.id, to: p.id, dmg: ML.dmg, push: ML.push || 0 }); e.meleeCool = ML.cool; }
      return true;
    }
    if (best && best.alive && e.meleeCool <= 0 && distXZ(best.feet, e.pos) < ML.reach && Math.abs(best.feet[1] - e.pos[1]) < 1.2) { e.punchT = ML.wind; e.punchAt = best.id; e.yaw = yawOf(norm(sub(best.head, e.pos))); this.events.push({ t: 'ewind', e: e.id }); return true; }
    return false;
  }
  // a hand-to-hand boss: waits until someone steps into his arena, then (his health set by how many of you there are) closes in
  // and punches; he never leaves the arena and goes back to his spot when it's empty
  bossTick(e, dt, players) {
    if (e.ledge) { this.ledgeTick(e, dt, players); return; }
    if (e.air) { this.flyTick(e, dt, players); return; }
    const A = e.boss.arena, inA = p => p.alive && p.feet[1] > A.y0 && p.feet[1] < A.y1 && (A.ring ? Math.abs(Math.hypot(p.feet[0] - A.ring.c[0], p.feet[2] - A.ring.c[1]) - (A.ring.r0 + A.ring.r1) / 2) < (A.ring.r1 - A.ring.r0) / 2 + 0.3 : p.feet[0] > A.x0 && p.feet[0] < A.x1 && p.feet[2] > A.z0 && p.feet[2] < A.z1);
    const here = players.filter(inA); e.moving = false;
    if (!here.length) { e.punchT = 0; if (distXZ(e.pos, e.home) > 0.5) this.walk(e, e.home, dt, WALK); return; }
    if (!e.fightOn) { e.fightOn = true; const n = Math.max(1, players.filter(p => p.alive).length); e.hp = e.maxHp = e.boss.hp + (e.boss.perPlayer || 0) * (n - 1); e.state = 'alert'; this.events.push({ t: 'boss', e: e.id, hp: e.hp }); }
    if (e.boss.fly && !e.flewIn) { e.flewIn = true; this.takeOff(e, e.boss.fly.intro); return; }   // Key Neo opens in the air
    let best = null, bd = 1e9; for (const p of here) { const d = distXZ(p.feet, e.pos); if (d < bd) { bd = d; best = p; } }
    e.target = best.id; e.lastSeen = best.head.slice();
    if (this.meleeTick(e, dt, best, players)) return;
    const ML = e.melee || MELEE;
    if (e.boss.sun && e.seek) {   // low on power: to the nearest shaft of sun (punching whoever's in reach on the way), then stand in it
      if (e.sunlit) { e.yaw = yawOf(norm(sub(best.head, e.pos))); return; }
      const sp = this.sunSpot(e); this.walk(e, this.bossGoal(e, sp.at), dt, RUN * 0.75); return;
    }
    if (bd > ML.reach * 0.8) this.walk(e, this.bossGoal(e, best.feet), dt, RUN * 0.7); else e.yaw = yawOf(norm(sub(best.head, e.pos)));
  }
  // GP-T800 (boss.sun, the Battlefield's bunker; Jordan, 17 Dec): fists and feet don't hurt him - his power does. It runs down
  // while he's in the shade (`shade` s from full, `perPlayer` s more for each of you past the first; each clean hit costs `hitCost`)
  // and fills in `full` s standing in the sun. Below `seek` he heads for the nearest shaft of sun under the bunker's roof holes
  // (`spots`, worked out from the sun's direction) and stays in it until he's back to `leave`; standing in it he drops his guard,
  // and a clean hit knocks him out of the light (`knock` m, dazed `stun` s). Out of power, he shuts down. His bar is his power.
  // In the sun: a clear line from his chest toward the sun (`toward`), the same test as the hero's own recharge (game.js inSun).
  sunLit(e) { const S = e.boss.sun, c = [e.pos[0], e.pos[1] + 1.2, e.pos[2]]; return !!this.world.los(c, [c[0] + S.toward[0] * 80, c[1] + S.toward[1] * 80, c[2] + S.toward[2] * 80]); }
  sunSpot(e) { let b = null, bd = 1e9; for (const sp of e.boss.sun.spots) { const d = distXZ(sp.at, e.pos); if (d < bd) { bd = d; b = sp; } } return b; }
  sunPower(e, dt) {
    const S = e.boss.sun;
    if (e.drainT === undefined) { const n = Math.max(1, (this.players || []).filter(p => p.alive && !p.twin).length); if (e.pow === undefined) e.pow = 1; e.drainT = S.shade + (S.perPlayer || 0) * (n - 1); e.seek = !!e.seek; e.sunlit = false; if (S.startMsg) this.events.push({ t: 'say', msg: S.startMsg }); }
    const lit = this.sunLit(e);
    if (lit && !e.sunlit && e.seek && (this.time < (this.sunSaid || 1e9) - 10)) { this.sunSaid = this.time; this.events.push({ t: 'say', msg: S.chargeMsg || 'HE\'S RECHARGING IN THE SUN - KNOCK HIM OUT OF THE LIGHT' }); }
    if (lit !== e.sunlit) this.events.push({ t: 'tsun', e: e.id, on: lit });
    e.sunlit = lit;
    e.pow = lit ? Math.min(1, e.pow + dt / S.full) : e.pow - dt / e.drainT;
    if (!e.seek && e.pow < S.seek) e.seek = true; else if (e.seek && e.pow >= S.leave) e.seek = false;
    e.hp = Math.max(1, Math.round(e.maxHp * e.pow));
    if (e.pow > 0) return false;
    const by = e.lastBy || 'power'; e.hp = 0; e.pow = 0; e.dk = deathKind(e.pos, e.yaw, null, false); e.state = 'dead'; e.deadT = 0; this.kills++;
    this.events.push({ t: 'kill', e: e.id, by }, { t: 'say', msg: S.downMsg || 'OUT OF POWER - HE\'S SHUT DOWN' }); return true;
  }
  // a boss's next step toward `to` through his arena's rooms (arena.rooms: [{ x0, x1, z0, z1, door, inPt }], door on the outer side
  // of its doorway, inPt just inside): out of his own room by its doorway, into the target's by its - the bunker's rooms are boxes off one hall
  bossGoal(e, to) {
    const R = e.boss.arena.rooms; if (!R) return to;
    const inR = (p, r) => p[0] > r.x0 && p[0] < r.x1 && p[2] > r.z0 && p[2] < r.z1, a = R.find(r => inR(e.pos, r)), b = R.find(r => inR(to, r));
    if (a === b) return to;
    if (a) return Math.abs(e.pos[0] - a.door[0]) > 0.4 ? a.inPt : a.door;
    const dx = b.inPt[0] - b.door[0], dz = b.inPt[2] - b.door[2], k = ((e.pos[0] - b.door[0]) * dx + (e.pos[2] - b.door[2]) * dz) / (dx * dx + dz * dz);   // how far from the doorway in
    return Math.abs((e.pos[0] - b.door[0]) * dz - (e.pos[2] - b.door[2]) * dx) / Math.hypot(dx, dz) > 0.4 || k < -0.3 ? b.door : b.inPt;
  }
  // A flying boss (boss.fly, Key Neo on Future City's sky deck; Jordan, 17 Dec): he can only be hurt standing on the deck. Every
  // `hits` clean punches or kicks (past his guard) he takes off: circles over the deck, swoops down on one of you with a punch,
  // climbs, swoops again, and after `air` seconds lands somewhere away from you and fights on. The `rounds`-th time, he's down.
  takeOff(e, air) {
    const F = e.boss.fly; e.air = { ph: 'up', t: 0, T: 0, Tmax: air || F.air, from: e.pos.slice(), ang: Math.random() * 6.283, swoopT: F.swoopEvery * 0.6 };
    e.punchT = 0; e.moving = false; this.events.push({ t: 'say', msg: e.round ? 'HE\'S UP AGAIN - WATCH THE SKY' : 'HE CAN FLY - HIT HIM WHEN HE LANDS' });
  }
  flyTick(e, dt, players) {
    const F = e.boss.fly, A = e.boss.arena, Ar = e.air, fl = A.floor, cx = (A.x0 + A.x1) / 2, cz = (A.z0 + A.z1) / 2, R = Math.min(A.x1 - A.x0, A.z1 - A.z0) / 2 - 2;
    const here = players.filter(p => p.alive && p.feet[1] > A.y0 && p.feet[1] < A.y1 && p.feet[0] > A.x0 - 1 && p.feet[0] < A.x1 + 1 && p.feet[2] > A.z0 - 1 && p.feet[2] < A.z1 + 1);
    Ar.t += dt; Ar.T += dt; e.moving = true;
    const toward = (q, v) => { const d = sub(q, e.pos), l = Math.hypot(d[0], d[1], d[2]); if (l < 1e-4) return 0; const k = Math.min(1, v * dt / l); e.pos = [e.pos[0] + d[0] * k, e.pos[1] + d[1] * k, e.pos[2] + d[2] * k]; if (Math.hypot(d[0], d[2]) > 0.05) e.yaw = yawOf(norm([d[0], 0, d[2]])); return l; };
    const hover = fl + F.height + Math.sin(Ar.T * 2.1) * 0.25;
    if (Ar.ph === 'up') { const k = Math.min(1, Ar.t / 1.0); e.pos = [Ar.from[0], Ar.from[1] + (hover - Ar.from[1]) * (k * k * (3 - 2 * k)), Ar.from[2]]; if (k >= 1) { Ar.ph = 'circle'; Ar.t = 0; } return; }
    if (Ar.ph === 'circle') {
      Ar.ang += F.speed / Math.max(2, R) * dt; toward([cx + Math.cos(Ar.ang) * R, hover, cz + Math.sin(Ar.ang) * R], F.speed);
      if (Ar.T > Ar.Tmax) {   // down, away from you
        let best = null, bd = -1; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, q = [cx + Math.cos(a) * R * 0.8, fl, cz + Math.sin(a) * R * 0.8]; const d = here.length ? Math.min(...here.map(p => distXZ(p.feet, q))) : 9; if (d > bd) { bd = d; best = q; } }
        Ar.ph = 'land'; Ar.t = 0; Ar.to = best; return;
      }
      if ((Ar.swoopT -= dt) <= 0 && here.length) {
        let tg = here[0], bd = 1e9; for (const p of here) { const d = distXZ(p.feet, e.pos); if (d < bd) { bd = d; tg = p; } }
        Ar.ph = 'swoop'; Ar.t = 0; Ar.tg = tg.id; e.punchT = 0.5; this.events.push({ t: 'ewind', e: e.id });
      }
      return;
    }
    if (Ar.ph === 'swoop') {
      const p = players.find(q => q.id === Ar.tg);
      if (!p || !p.alive || Ar.t > 2.5) { Ar.ph = 'rise'; Ar.t = 0; e.punchT = 0; return; }
      const chest = [p.feet[0], p.feet[1] + 0.2, p.feet[2]]; e.punchT = 0.5;   // he comes in feet first at your chest level (his body above)
      const l = toward(chest, F.swoopSpeed);
      if (l < 1.0) { this.events.push({ t: 'epunch', e: e.id, to: p.id, dmg: F.dmg, push: 1.2 }); Ar.ph = 'rise'; Ar.t = 0; e.punchT = 0; }
      return;
    }
    if (Ar.ph === 'rise') { e.punchT = 0; if (toward([e.pos[0], hover, e.pos[2]], 5) < 0.2 || Ar.t > 2) { Ar.ph = 'circle'; Ar.t = 0; Ar.swoopT = F.swoopEvery; } return; }
    if (Ar.ph === 'land') {
      if (toward(Ar.to, 6) < 0.1 || Ar.t > 4) { e.pos = [Ar.to[0], this.world.ground(Ar.to[0], Ar.to[2], fl + 0.5), Ar.to[2]]; if (!Number.isFinite(e.pos[1])) e.pos[1] = fl; e.air = null; e.moving = false; e.meleeCool = 0.8; this.events.push({ t: 'say', msg: 'HE\'S DOWN ON THE DECK - HIT HIM NOW' }); }
    }
  }
  // the roof's edge (boss.edges: his arena's sides are drops with a knee-high parapet): which side he's against, if within `near`.
  // A box arena's sides are 0-3 (-x, +x, -z, +z); a round one's (arena.ring { c: [x, z], r0, r1 }: a roof walkway round a dome, its
  // outer edge the drop) is cut into RING_SIDES pieces, sides 4 and up
  edgeOf(e) {
    const A = e.boss.arena;
    if (A.ring) { const R = A.ring, dx = e.pos[0] - R.c[0], dz = e.pos[2] - R.c[1], k = ((Math.round(Math.atan2(dz, dx) / (2 * Math.PI) * RING_SIDES) % RING_SIDES) + RING_SIDES) % RING_SIDES; return { side: 4 + k, d: R.r1 - Math.hypot(dx, dz), n: sideN(4 + k) }; }
    const d = [e.pos[0] - A.x0, A.x1 - e.pos[0], e.pos[2] - A.z0, A.z1 - e.pos[2]], i = d.indexOf(Math.min(...d));
    return { side: i, d: d[i], n: sideN(i) };
  }
  // the edge point straight out from him, at the parapet's top (where his hands are), and where his body hangs
  ledgeSpot(e, side) {
    const A = e.boss.arena, n = sideN(side), top = A.top;
    if (side >= 4 && A.ring) { const R = A.ring, ex = R.c[0] + n[0] * R.r1, ez = R.c[1] + n[2] * R.r1; return { n, top: [ex + n[0] * 0.15, top, ez + n[2] * 0.15], body: [ex + n[0] * LEDGE.out, top - LEDGE.hang - 1.75, ez + n[2] * LEDGE.out] }; }
    const x = side === 0 ? A.x0 : side === 1 ? A.x1 : clamp(e.pos[0], A.x0 + 0.5, A.x1 - 0.5), z = side === 2 ? A.z0 : side === 3 ? A.z1 : clamp(e.pos[2], A.z0 + 0.5, A.z1 - 0.5);
    return { n, top: [x + n[0] * 0.15, top, z + n[2] * 0.15], body: [x + n[0] * LEDGE.out, top - LEDGE.hang - 1.75, z + n[2] * LEDGE.out] };
  }
  // knocked against the parapet by a hit that drives him outward: over it he goes, hanging by his hands
  overEdge(e, push) {
    if (!e.boss || !e.boss.edges || e.ledge || !push) return false;
    const E = this.edgeOf(e); if (E.d > LEDGE.near || push[0] * E.n[0] + push[2] * E.n[2] <= 0.01) return false;
    const S = this.ledgeSpot(e, E.side); e.ledge = { side: E.side, t: 0, by: null, held: 0 }; e.pos = S.body; e.yaw = yawOf([-S.n[0], 0, -S.n[2]]); e.punchT = 0; e.stun = 0; e.moving = false;
    this.events.push({ t: 'ledge', e: e.id }); return true;
  }
  ledgeTick(e, dt, players) {
    const L = e.ledge; L.t += dt; e.moving = false;
    if (!L.by) {   // nobody caught him: he tries to climb back, slips, and falls (a kick or punch to him sends him now)
      e.pos[1] = this.ledgeSpot(e, L.side).body[1] + ledgePull(L.t);
      if (L.t > LEDGE.catch) this.bossFalls(e, null); return;
    }
    const H = players.find(p => p.id === L.by); if (!H || !H.alive) { this.bossFalls(e, L.by); return; }
    L.held += dt;
    if (L.held > LEDGE.hold) { const by = L.by; this.bossFalls(e, by); this.events.push({ t: 'ledgeOver', e: e.id, by }); this.end(false, 'YOU WENT OVER THE EDGE WITH HIM'); }   // held on too long: his weight takes you over
  }
  bossFalls(e, by) {
    const L = e.ledge, n = L ? sideN(L.side) : [0, 0, 1]; e.ledge = null;
    e.hp = 0; e.state = 'dead'; e.deadT = 0; e.fell = true; e.dk = 0; this.kills++; e.kv = [n[0] * 1.5, -0.5, n[2] * 1.5];
    e.fallFrom = e.pos.slice(); e.fallN = n;   // all the way down, clear of the wall (think): no ragdoll to catch on the eaves
    this.events.push({ t: 'kill', e: e.id, by: by || 'fall', kv: e.kv, fell: 1 });
  }
  think(e, dt, players) {
    if (e.state === 'dead') {
      e.deadT += dt;
      if (e.fallFrom && !e.landed) {   // off the roof: out from the wall and down to the ground
        const t = e.deadT, F = e.fallFrom, n = e.fallN, o = Math.min(1.4, 1.6 * t), x = F[0] + n[0] * o, z = F[2] + n[2] * o, y = F[1] - 4.9 * t * t;
        const g = this.world.ground(x, z, F[1]); const gy = Number.isFinite(g) ? g : 0;
        e.pos = [x, Math.max(gy, y), z]; if (y <= gy) e.landed = true;
      }
      return;
    }
    if (e.state === 'off') return;
    if (e.kneelT > 0) e.kneelT = Math.max(0, e.kneelT - dt); if (e.dropT > 0) e.dropT = Math.max(0, e.dropT - dt);   // shot in a leg / an arm (LIMB)
    if (e.held) { this.heldTick(e, players, dt); return; }   // in Jean-Claude Dam's grip: a human shield
    if (e.thrown) { this.thrownTick(e, dt); return; }      // thrown: flying, then down
    if (e.boss && e.boss.sun && e.fightOn && this.sunPower(e, dt)) return;   // GP-T800: his power runs down in the shade (even dazed)
    if (e.stun > 0) { e.stun -= dt; e.moving = false; return; }   // kicked: down for a moment
    if (e.pc) { if (e.moving) e.walkPhase += dt * 7; if ((e.pcStill = (e.pcStill || 0) + dt) > 0.25) e.moving = false; return; }   // a player drives him (invade)
    if (e.boss) { this.bossTick(e, dt, players.filter(p => !p.twin)); if (e.moving) e.walkPhase += dt * 7; return; }
    e.cool = Math.max(0, e.cool - dt);
    if (e.blind && (this.noise.some(n => dist(n.pos, e.pos) < Math.max(e.hearing, 30)) || e.hp < e.maxHp)) e.blind = false;   // a shot (or being hit) wakes them
    // who can I see?
    let best = null, bd = 1e9;
    const eye = e.eye(), fwd = forward(e.yaw);
    for (const p of (e.blind ? [] : players)) {
      const d = dist(eye, p.head); if (d > 60) continue;
      const dir = norm(sub(p.head, eye)), facing = dir[0] * fwd[0] + dir[2] * fwd[2];
      const inView = (facing > (e.state === 'alert' ? -0.2 : 0.4) && (e.state === 'alert' || d < (this.def.sight || 40))) || d < 2.5;
      if (p.disguise) { if (d <= p.disguise && this.world.los(eye, p.head)) this.unmask(p, e); continue; }   // Ethan Prey in disguise: passed over, unless this close (then he's seen, from the next look)
      if (!inView || (p.cloak && d > p.cloak) || !this.world.los(eye, p.head)) continue;   // cloaked (the Predator): seen only within p.cloak m
      if (d < bd) { bd = d; best = p; }
    }
    if (!best && e.state !== 'alert') for (const n of this.noise) {
      if (dist(n.pos, e.pos) >= e.hearing) continue;
      if (n.silent) {   // a suppressed shot: only a terrorist who can see the shooter takes it in (and sees through a disguise)
        const p = players.find(q => q.id === n.src); if (!p || !p.alive) continue;
        const d = dist(eye, p.head), dir = norm(sub(p.head, eye)); if (dir[0] * fwd[0] + dir[2] * fwd[2] < 0.4 || d > (this.def.sight || 40) || !this.world.los(eye, p.head)) continue;
        if (p.disguise) this.unmask(p, e);
      }
      e.state = 'alert'; e.lastSeen = n.pos.slice(); e.react = 0.4 + this.r() * 0.4; break;
    }
    if (best && e.state !== 'alert') {
      // not instant: an unaware terrorist takes a moment to notice you (quicker when you are close)
      e.aware = (e.aware || 0) + dt * clamp(14 / bd, 0.5, 4);
      if (e.aware >= 1) { e.state = 'alert'; e.react = 0.35 + this.r() * 0.4; this.events.push({ t: 'shout', e: e.id }); }
      else best = null;
    } else if (!best && e.state !== 'alert') e.aware = Math.max(0, (e.aware || 0) - dt * 0.3);
    if (best) { e.target = best.id; e.lastSeen = best.head.slice(); e.alertT += dt; }
    e.moving = false;
    if (this.meleeTick(e, dt, e.state === 'alert' ? best : null, players)) return;
    if (e.state === 'alert' && e.lastSeen) {
      const want = yawOf(norm(sub(e.lastSeen, e.pos))); const dy = wrapAngle(want - e.yaw); e.yaw += clamp(dy, -TURN * dt, TURN * dt);
      e.react -= dt;
      const rush = e.hunt && e.hi < e.hunt.length && (!best || Math.abs(best.feet[1] - e.pos[1]) > 2);   // backup on its way up: keeps climbing until it's on your floor
      if (best && !rush && e.react <= 0 && Math.abs(dy) < 0.35 && e.cool <= 0) this.shoot(e, best, bd);
      if (rush) { const q = e.hunt[e.hi]; if (distXZ(e.pos, q) < 0.5 && Math.abs(e.pos[1] - q[1]) < 1.2) e.hi++; else this.walk(e, q, dt, RUN * 0.7); }   // backup with a way to follow (the prison's: up the stairs after you)
      else if (!best && distXZ(e.pos, e.lastSeen) > 2.5 && e.patrol) this.walk(e, e.lastSeen, dt, RUN * 0.6);   // go and look
    } else if (e.patrol) {
      if (e.wait > 0) e.wait -= dt;
      else { const wp = e.patrol[e.pi]; if (distXZ(e.pos, wp) < 0.4) { e.pi = (e.pi + 1) % e.patrol.length; e.wait = 1.5 + this.r() * 2; } else this.walk(e, wp, dt, WALK); }
    }
    if (e.moving) e.walkPhase += dt * 7;
  }
  walk(e, to, dt, speed) {
    if (e.kneeling) return;
    const d = sub(to, e.pos); d[1] = 0; const l = Math.hypot(d[0], d[2]); if (l < 0.05) return;
    const want = yawOf([d[0] / l, 0, d[2] / l]); e.yaw += clamp(wrapAngle(want - e.yaw), -TURN * dt, TURN * dt);
    const st = Math.min(l, speed * dt), np = this.world.move(e.pos, d[0] / l * st, d[2] / l * st, 0.3, 1.8);
    e.moving = Math.abs(np[0] - e.pos[0]) + Math.abs(np[2] - e.pos[2]) > 1e-4; e.pos = np;
  }
  shoot(e, p, d) {
    if (e.disarmed) return;   // his gun is on the floor
    e.burst++; e.cool = e.burst % 3 === 0 ? 0.9 + this.r() * 0.9 : 0.13;
    // hit chance: worse with distance and on the first shots after spotting you
    const settle = clamp(e.alertT / 2.5, 0.35, 1), chance = e.accuracy * settle * clamp(1.15 - d / 45, 0.15, 1);
    const hit = this.r() < chance; const o = e.eye(); o[1] -= 0.25;
    // a human shield: the one Jean-Claude Dam holds takes the shots that come at him from in front of the body (from beyond his friend)
    const sh = p.hold !== undefined && p.hold !== null ? this.enemies[p.hold] : null;
    if (sh && sh.alive && sh.held === p.id) {
      const tp = [p.feet[0] - e.pos[0], 0, p.feet[2] - e.pos[2]], ts = [sh.pos[0] - e.pos[0], 0, sh.pos[2] - e.pos[2]], lp = Math.hypot(tp[0], tp[2]) || 1, ls = Math.hypot(ts[0], ts[2]) || 1;
      if (ls < lp && (tp[0] * ts[0] + tp[2] * ts[2]) / (lp * ls) > 0.9) {
        this.events.push({ t: 'eshot', e: e.id, o, to: [sh.pos[0], sh.pos[1] + 1.3, sh.pos[2]], hit: null, dmg: 0, shield: sh.id });
        if (hit) this.hitEnemy(sh.id, 'body', 18, 'friendly');
        return;
      }
    }
    const aim = p.head.slice(); aim[1] -= 0.35; if (!hit) { aim[0] += (this.r() - 0.5) * 1.6; aim[1] += (this.r() - 0.3) * 1.2; aim[2] += (this.r() - 0.5) * 1.6; }
    this.events.push({ t: 'eshot', e: e.id, o, to: aim, hit: hit ? p.id : null, dmg: hit ? 6 + Math.floor(this.r() * 5) : 0 });
  }
  // held: he hangs from the holder's hand (players[].hand: where it is); the holder gone or down drops him
  heldTick(e, players, dt = 0) {
    const p = players.find(q => q.id === e.held && q.alive);
    if (!p || !p.hand) { e.held = null; e.stun = 0.8; this.events.push({ t: 'thrown', e: e.id, v: [0, 0, 0], by: null }); return; }
    // GRAB_HOLD s and he breaks loose: on his feet, facing whoever held him, ready to fight
    if ((e.heldT = (e.heldT || 0) + dt) >= GRAB_HOLD) { const by = e.held; e.held = null; e.heldT = 0; e.stun = 0.3; e.state = 'alert'; e.react = 0.6; e.yaw = yawOf(norm(sub([p.feet[0], 0, p.feet[2]], [e.pos[0], 0, e.pos[2]]))); e.pos[1] = this.world.ground(e.pos[0], e.pos[2], e.pos[1] + 1) || e.pos[1]; this.events.push({ t: 'loose', e: e.id, by }); return; }
    const g = this.world.ground(p.hand[0], p.hand[2], p.hand[1]); e.pos = [p.hand[0], Math.max(g, p.hand[1] - 1.35), p.hand[2]]; e.moving = false;
  }
  // thrown: he flies on (gravity), knocking down every terrorist he meets; a wall stops him; he lands hurt and dazed
  thrownTick(e, dt) {
    const T = e.thrown; T.t += dt; T.v[1] -= 9.8 * dt; T.y += T.v[1] * dt;
    const np = this.world.move(e.pos, T.v[0] * dt, T.v[2] * dt, 0.3, 1.0), wall = Math.hypot(np[0] - e.pos[0] - T.v[0] * dt, np[2] - e.pos[2] - T.v[2] * dt) > 0.05;
    e.pos = np; const sp = Math.hypot(T.v[0], T.v[2]);
    for (const o of this.enemies) {
      if (!o.alive || T.hit.has(o.id) || o.held) continue;
      if (Math.hypot(o.pos[0] - e.pos[0], o.pos[2] - e.pos[2]) < 0.85 && T.y < 1.9) {
        T.hit.add(o.id); const kv = [T.v[0] * 0.6, 1.2, T.v[2] * 0.6];
        this.hitEnemy(o.id, 'body', THROW.hit, T.by, THROW.stun, [T.v[0] / sp * 0.8, 0, T.v[2] / sp * 0.8], kv);
        this.events.push({ t: 'say', msg: 'BOWLED OVER' }); T.v[0] *= 0.5; T.v[2] *= 0.5;
      }
    }
    if (wall) { T.v[0] = 0; T.v[2] = 0; }
    if ((T.y <= 0 && T.t > 0.1) || T.t > 3) { const by = T.by; e.thrown = null; e.stun = THROW.stun; this.hitEnemy(e.id, 'body', THROW.land + (wall ? THROW.wall : 0), by, THROW.stun); }
  }
  // a player's shot hit enemy id in part ('head' | 'body' | 'limb')
  // (stun: seconds it can't move or shoot; push: [x,0,z] metres it is knocked back, from a kick)
  // melee: a punch or kick (only those hurt a hand-to-hand boss: bullets, blades and blasts do nothing; a death punch takes 150)
  // A boss keeps his guard up: a punch or kick from in front of him (within 70 degrees of where he faces) is blocked, except while
  // he winds up his own punch (the opening: hit him then) - or from behind, a friend's flank. Jordan wanted the fight ~3x longer:
  // the wind-up is about a third of his punch cycle (0.55 s of 1.75 s).
  bossGuards(e, by, dir) {
    if (e.punchT > 0 || e.ledge || (e.boss && e.boss.sun && e.sunlit && e.seek)) return false;   // (GP-T800 drops his guard charging in the sun)
    const P = (this.players || []).find(p => p.id === by);
    let to = P ? sub(P.head || P.feet, e.pos) : dir ? [-dir[0], 0, -dir[2]] : null; if (!to) return true;
    to = [to[0], 0, to[2]]; const L = Math.hypot(to[0], to[2]); if (L < 1e-4) return true;
    const f = forward(e.yaw); return (f[0] * to[0] + f[2] * to[2]) / L > Math.cos(70 * Math.PI / 180);
  }
  hitEnemy(id, part, dmg, by, stun = 0, push = null, kv = null, melee = false) {
    const e = this.enemies[id]; if (!e || !e.alive) return false;
    if (e.boss && e.ledge && melee && !e.ledge.by) { this.bossFalls(e, by); return true; }   // a kick or punch to his hands: off he goes
    if (e.boss && e.air) { if (by !== 'blast' && by !== 'friendly') this.events.push({ t: 'immune', e: id, by }); return false; }   // in the air: out of reach
    if (e.boss) { if (!melee || e.ledge) { if (!melee && by !== 'blast' && by !== 'friendly') this.events.push({ t: 'immune', e: id, by }); return false; }
      if (this.bossGuards(e, by, push || kv)) { this.events.push({ t: 'bblock', e: id, by }); return false; }   // his guard: fists up in front
      const drive = push || (kv ? [kv[0] * 0.1, 0, kv[2] * 0.1] : null);   // a death punch's fling drives him too
      dmg = Math.min(dmg, 150); stun *= 0.3; push = drive ? drive.map(v => v * 0.6) : null; kv = null;
      if (push) e.pos = this.world.move(e.pos, push[0], push[2], 0.3, 1.7);
      if (this.overEdge(e, push)) return true;   // over the parapet: no damage now, he's hanging on
      push = null; e.lastBy = by;
      if (e.boss.sun) {   // GP-T800: a clean hit costs him power; in the sun it knocks him out of the light and dazes him
        const S = e.boss.sun; if (e.pow !== undefined) { e.pow = Math.max(0.002, e.pow - S.hitCost); e.hp = Math.max(1, Math.round(e.maxHp * e.pow)); }
        e.state = 'alert';
        if (e.sunlit) { const sp = this.sunSpot(e), P = (this.players || []).find(p => p.id === by); let d = P ? sub(e.pos, P.feet) : sub(e.pos, sp.at); d[1] = 0; const L = Math.hypot(d[0], d[2]) || 1;
          e.pos = this.world.move(e.pos, d[0] / L * S.knock, d[2] / L * S.knock, 0.3, 1.7); e.stun = Math.max(e.stun || 0, S.stun); e.punchT = 0; this.events.push({ t: 'tknock', e: id, by }); }
        return true;
      }
      if (e.boss.fly) {   // a clean hit counts, not its damage: `hits` of them and he takes off; the last round's last and he's down
        const F = e.boss.fly; e.roundHits = (e.roundHits || 0) + 1; e.round = e.round || 0; e.state = 'alert';
        const done = e.round * F.hits + e.roundHits; e.hp = Math.max(1, Math.round(e.maxHp * (1 - done / (F.rounds * F.hits))));
        if (e.roundHits >= F.hits) { e.round++; e.roundHits = 0; if (e.round < F.rounds) { this.takeOff(e); return true; } dmg = e.hp + 1; }
        else return true;
      } }
    if ((part === 'arm' || part === 'leg') && !e.boss) {   // Policebot: three limb hits finish anyone, whatever his health
      e.limbs = (e.limbs || 0) + 1; dmg = e.limbs >= LIMB.kill ? e.hp : Math.ceil(e.maxHp / LIMB.kill);
      if (part === 'leg') { e.kneelT = LIMB.kneel; stun = Math.max(stun, LIMB.daze); e.moving = false; } else { e.dropT = LIMB.drop; e.punchT = 0; }
      this.events.push({ t: 'limb', e: id, part, by });
    }
    if (stun) e.stun = Math.max(e.stun || 0, stun);
    if (push) e.pos = this.world.move(e.pos, push[0], push[2], 0.3, 1.7);
    e.hp -= dmg; e.state = e.state === 'dead' ? 'dead' : 'alert'; e.react = Math.min(e.react, 0.25);
    if (e.hp <= 0) { const P = (this.players || []).find(p => p.id === by); e.dk = deathKind(e.pos, e.yaw, P && P.head, part === 'head'); e.state = 'dead'; e.deadT = 0; e.held = null; e.thrown = null; this.kills++; e.kv = kv; this.events.push(kv ? { t: 'kill', e: id, by, kv: kv.map(v => Math.round(v * 100) / 100) } : { t: 'kill', e: id, by }); if (e.bomber !== null && this.charges[e.bomber] && !this.charges[e.bomber].clue) { const c = this.charges[e.bomber]; c.clue = true; if (c.armed) this.events.push({ t: 'say', msg: `BOMBER DOWN - HIS NOTE: CUT THE ${WIRES[c.right]} WIRE` }); } if (e.hvt) this.events.push({ t: 'say', msg: this.def.hvtDown || 'THE BUSINESSMAN IS DOWN' }); }
    return true;
  }
  // (18 Dec, Jordan) a hostage shot by one of you: five minutes off the mission clock (at least 10 s left), not a failure
  hitHostage(id, by) {
    const h = this.hostages[id]; if (!h || h.dead) return; h.dead = true;
    this.time = Math.max(10, this.time - HOSTAGE_PENALTY);
    this.events.push({ t: 'say', msg: `HOSTAGE DOWN! - 5 MINUTES OFF THE CLOCK - ${Math.floor(this.time / 60)}:${String(Math.floor(this.time % 60)).padStart(2, '0')} LEFT` });
  }
  // a gunshot others can hear (alerts terrorists in range)
  heard(pos, silent = false, src = null) { this.noise.push({ pos: pos.slice(), silent, src }); }   // silent: a suppressed shot by player src
  unmask(p, e) { if (p.unmasked) return; p.unmasked = true; p.disguise = 0; this.events.push({ t: 'unmask', id: p.id, e: e.id }); }   // Ethan Prey seen through (once per look)
  // a player keeps working on an objective this frame: kind 'disarm' | 'free'
  work(kind, id, by, dt) {
    if (kind === 'ledge-grab' || kind === 'ledge-up' || kind === 'ledge-drop') {   // the boss hanging off the roof (id: him)
      const e = this.enemies[id]; if (!e || !e.ledge) return null; const L = e.ledge;
      if (kind === 'ledge-grab') { if (L.by) return null; const p = (this.players || []).find(q => q.id === by), S = this.ledgeSpot(e, L.side); if (p && distXZ(p.feet, S.top) > LEDGE.reach + 0.6) return null; L.by = by; L.held = 0; this.events.push({ t: 'ledgeGrab', e: id, by }); return 1; }
      if (L.by !== by) return null;
      if (kind === 'ledge-drop') { this.bossFalls(e, by); return 1; }
      const S = this.ledgeSpot(e, L.side); e.ledge = null; e.captured = true; e.state = 'dead'; e.hp = 0; e.deadT = 0; this.kills++;   // pulled back up: captured
      e.pos = [S.top[0] - S.n[0] * 1.0, e.boss.arena.y0 + 1, S.top[2] - S.n[2] * 1.0]; e.pos[1] = this.world.ground(e.pos[0], e.pos[2], S.top[1] + 1) || e.pos[1]; e.yaw = yawOf(S.n);
      this.events.push({ t: 'captured', e: id, by }); return 1;
    }
    if (kind === 'grab') {   // Jean-Claude Dam takes a terrorist by the collar (id: which); he holds him until he lets go (throw)
      const e = this.enemies[id]; if (!e || !e.alive || e.held || e.thrown || e.state === 'off' || e.boss) return null;   // the boss can't be picked up
      e.held = by; e.heldT = 0; e.moving = false; e.state = 'alert'; this.events.push({ t: 'grab', e: id, by }); return 1;
    }
    if (kind === 'throw') {  // ...and lets go: dt carries the hand's velocity [x, y, z] (m/s); slow: dropped at his feet
      const e = this.enemies[id]; if (!e || e.held !== by) return null; e.held = null; const v = Array.isArray(dt) ? dt.map(x => clamp(x, -14, 14)) : [0, 0, 0];
      if (!e.alive) { this.events.push({ t: 'thrown', e: id, v, by }); return 1; }
      if (Math.hypot(v[0], v[2]) < 2.5) { e.stun = Math.max(e.stun || 0, 0.8); this.events.push({ t: 'thrown', e: id, v: [0, 0, 0], by }); return 1; }
      e.thrown = { v, y: 1.0, by, hit: new Set([id]), t: 0 }; this.events.push({ t: 'thrown', e: id, v, by }); return 1;
    }
    if (kind === 'sneak') {   // John Mcellans came in through the vent: the guards up there (above def.sneakY) don't know he's there until a shot is fired
      for (const e of this.enemies) if (e.state !== 'dead' && e.state !== 'alert' && e.pos[1] > (this.def.sneakY ?? 1e9)) e.blind = true;
      return 1;
    }
    if (kind === 'cut') {   // id = charge * 3 + wire: a short hold snips it. The right one disarms; a wrong one halves the clock, a second sets it off
      const c = this.charges[Math.floor(id / 3)], w = id % 3; if (!c || !c.armed || !c.wires || c.cut[w]) return null; c.by = by;
      c.cprog[w] += dt / 0.6; if (c.cprog[w] < 1) return c.cprog[w];
      c.cut[w] = 1; this.events.push({ t: 'snip', id: c.id, w });
      if (w === c.right) { c.armed = false; c.prog = 1; this.events.push({ t: 'disarmed', id: c.id, by }); this.events.push({ t: 'say', msg: `${WIRES[w]} WIRE - BOMB DISARMED` }); }
      else if (++c.wrong >= 2) { c.boomed = true; this.events.push({ t: 'boom', pos: c.pos.slice(), big: true }); this.end(false, this.def.bombMsg || 'THE BOMB WENT OFF'); }
      else { this.time = Math.max(10, this.time / 2); this.events.push({ t: 'say', msg: `WRONG WIRE - THE CLOCK JUMPS - ${Math.floor(this.time / 60)}:${String(Math.floor(this.time % 60)).padStart(2, '0')} LEFT` }); }
      return 1;
    }
    if (kind === 'disarm') {
      const c = this.charges[id]; if (!c || !c.armed) return null; c.by = by; c.idle = 0; c.prog += dt / 3.0;
      if (c.prog >= 1) {
        c.armed = false; c.prog = 1; this.events.push({ t: 'disarmed', id, by });
        if (c.plant) { c.fuse = 12; this.events.push({ t: 'say', msg: 'C4 PLANTED - 12 SECONDS - GET CLEAR' }); }
        else if (this.def.charges[id].lock) { this.radioDown = true; this.callT = 0; this.events.push({ t: 'say', msg: this.def.charges[id].lockMsg || 'CONTROL TAKEN - NO BACKUP' }); }   // a control panel to take (the prison's): no backup once it's yours
        else this.events.push({ t: 'say', msg: `CHARGE ${id + 1} DISARMED` });
      }
      return c.prog;
    }
    const h = this.hostages[id]; if (!h || h.freed || h.dead) return null; h.by = by; h.idle = 0; h.prog += dt / 1.5;
    if (h.prog >= 1) { h.freed = true; this.events.push({ t: 'freed', id, by }); this.events.push({ t: 'say', msg: 'HOSTAGE FREED - HEADING FOR THE LZ' }); }
    return h.prog;
  }
  // compact state for clients (10 Hz)
  // ---- invaders (INVADE): the host's side
  invJoin(pid) {   // a player wants a terrorist: false if the mission's full of them
    if (this.inv.has(pid)) return true; if (this.inv.size >= INVADE.max || this.phase === PHASE.WON || this.phase === PHASE.LOST) return false;
    this.inv.set(pid, { e: -1, wait: 0, score: { downs: 0, hits: 0, lives: 0, t: 0 } }); return true;
  }
  invLeave(pid) { const I = this.inv.get(pid); if (!I) return; const e = this.enemies[I.e]; if (e && e.pc === pid) { e.pc = null; e.state = e.alive ? 'alert' : e.state; } this.inv.delete(pid); }
  // the terrorist to give him: alive, on his feet, not a boss or bomber or the businessman, nobody else's; out of every hero's sight
  // and at least INVADE.away m from them if there is one, else the farthest
  invPick(heroes) {
    let best = -1, bs = -1e9;
    for (const e of this.enemies) {
      if (!e.alive || e.pc || e.boss || e.hvt || e.bomber !== null || e.held || e.thrown || e.ledge || e.captured) continue;
      const near = heroes.length ? Math.min(...heroes.map(p => dist(p.feet, e.pos))) : 99, seen = heroes.some(p => dist(p.head, e.eye()) < 60 && this.world.los(p.head, e.eye()));
      const sc = (seen ? -1000 : 0) + (near >= INVADE.away ? 500 : 0) + Math.min(near, 80); if (sc > bs) { bs = sc; best = e.id; }
    }
    return best;
  }
  invTick(dt, heroes) {
    for (const [pid, I] of this.inv) {
      const e = this.enemies[I.e];
      if (e && e.pc === pid && e.alive) { I.score.t += dt; continue; }
      if (e && e.pc === pid && !e.alive) { e.pc = null; I.e = -1; I.wait = INVADE.respawn; this.events.push({ t: 'invDown', pc: pid }); }
      if (I.e >= 0 && (!e || e.pc !== pid)) I.e = -1;
      if ((I.wait -= dt) > 0) continue;
      const k = this.invPick(heroes); if (k < 0) { I.wait = 2; continue; }
      const n = this.enemies[k]; n.pc = pid; n.state = 'alert'; n.stun = 0; n.moving = false; I.e = k; I.score.lives++;
      this.events.push({ t: 'possess', pc: pid, e: k, pos: n.pos.map(v => Math.round(v * 100) / 100), yaw: Math.round(n.yaw * 100) / 100 });
    }
  }
  // his move: where he says he is, as far as the floor lets him get there from where he was at INVADE.speed (a cheat can't teleport)
  invMove(pid, to, yaw, dt) {
    const I = this.inv.get(pid), e = I && this.enemies[I.e]; if (!e || e.pc !== pid || !e.alive || e.stun > 0 || e.kneeling || e.held || e.thrown || !Array.isArray(to)) return;
    const d = [to[0] - e.pos[0], 0, to[2] - e.pos[2]], l = Math.hypot(d[0], d[2]), st = Math.min(l, INVADE.speed * Math.min(0.25, Math.max(dt, 0.02)) * 1.25);
    if (l > 0.01) { const np = this.world.move(e.pos, d[0] / l * st, d[2] / l * st, 0.3, 1.8); e.moving = Math.abs(np[0] - e.pos[0]) + Math.abs(np[2] - e.pos[2]) > 1e-3; e.pos = np; if (e.moving) e.pcStill = 0; }
    if (Number.isFinite(yaw)) e.yaw = yaw; e.lastSeen = null;
  }
  // his shot: from his terrorist's eye along `dir`; it hits the hero nearest the line within INVADE.aimR (his body, not through walls)
  invFire(pid, dir, players) {
    const I = this.inv.get(pid), e = I && this.enemies[I.e]; if (!e || e.pc !== pid || !e.alive || e.stun > 0 || e.disarmed || e.held || e.thrown) return null;
    if (!Array.isArray(dir) || !dir.every(Number.isFinite)) return null; const L = Math.hypot(...dir); if (L < 1e-6) return null; const u = dir.map(v => v / L);
    const now = this.clock || 0; if (now - (e.pcShot || -9) < INVADE.rof * 0.8) return null; e.pcShot = now;
    const o = e.eye(); o[1] -= 0.25; let hit = null, hd = INVADE.range;
    for (const p of players) {
      if (!p.alive || p.ghost) continue;
      for (const c of [p.head, [p.feet[0], p.feet[1] + 1.1, p.feet[2]]]) {
        const v = sub(c, o), t = v[0] * u[0] + v[1] * u[1] + v[2] * u[2]; if (t <= 0 || t > hd) continue;
        const off = Math.hypot(v[0] - u[0] * t, v[1] - u[1] * t, v[2] - u[2] * t); if (off > INVADE.aimR || !this.world.los(o, c)) continue;
        hit = p; hd = t; break;
      }
    }
    const to = hit ? [o[0] + u[0] * hd, o[1] + u[1] * hd, o[2] + u[2] * hd] : [o[0] + u[0] * 40, o[1] + u[1] * 40, o[2] + u[2] * 40];
    const dmg = hit ? INVADE.dmg[0] + Math.floor(this.r() * (INVADE.dmg[1] - INVADE.dmg[0] + 1)) : 0; if (hit) I.score.hits++;
    this.events.push({ t: 'eshot', e: e.id, o, to, hit: hit ? hit.id : null, dmg, pc: pid }); this.heard(o, false, null);
    return hit ? hit.id : null;
  }
  invDowned(pid) { const I = this.inv.get(pid); if (I) I.score.downs++; }   // a hero he shot went down (game.js tells us)
  snapshot() {
    const r2 = v => Math.round(v * 100) / 100;
    return {
      ph: this.phase, tm: r2(this.time), rs: this.reason, x: r2(this.extractT),
      rd: this.radioDown ? 1 : 0,
      en: this.enemies.map(e => [r2(e.pos[0]), r2(e.pos[1]), r2(e.pos[2]), r2(e.yaw), e.state === 'dead' ? 2 : e.state === 'alert' ? 1 : e.state === 'off' ? 3 : 0, e.moving ? 1 : 0, Math.max(0, e.hp), e.dk || 0, e.held || 0, e.thrown ? 1 : 0, e.stun > 0 ? 1 : 0, e.punchT > 0 ? 1 : 0, e.ledge ? 1 + e.ledge.side : e.captured ? -1 : 0, e.ledge && e.ledge.by ? e.ledge.by : 0, e.pc ? 1 : 0, (e.kneeling ? 1 : 0) + (e.disarmed ? 2 : 0)]),
      ch: this.charges.map(c => [c.armed ? 1 : 0, r2(c.prog), c.boomed ? 1 : 0, r2(c.fuse), c.cut[0] + 2 * c.cut[1] + 4 * c.cut[2], c.wrong, c.clue ? 1 : 0]),
      hs: this.hostages.map(h => [r2(h.pos[0]), r2(h.pos[1]), r2(h.pos[2]), r2(h.yaw), h.dead ? 2 : h.safe ? 3 : h.freed ? 1 : 0, r2(h.prog)]),
    };
  }
  applySnapshot(s) {
    this.phase = s.ph; this.time = s.tm; this.reason = s.rs; this.extractT = s.x;
    s.en.forEach((a, i) => { const e = this.enemies[i]; if (!e) return; const wasDead = e.state === 'dead'; e.pos = [a[0], a[1], a[2]]; e.yaw = a[3]; e.pcOn = !!a[14]; e.kneelT = a[15] & 1 ? 1 : 0; e.dropT = a[15] & 2 ? 1 : 0; e.state = a[4] === 2 ? 'dead' : a[4] === 1 ? 'alert' : a[4] === 3 ? 'off' : 'idle'; e.moving = !!a[5]; const lg = a[12] || 0; e.captured = lg === -1; e.ledge = lg >= 1 ? Object.assign(e.ledge || { t: 0, held: 0 }, { side: lg - 1, by: a[13] || null }) : null; if (a[11] && !(e.punchT > 0)) e.punchT = (e.melee || MELEE).wind; else if (!a[11]) e.punchT = 0; e.hp = a[6]; e.dk = a[7] || 0; e.held = a[8] || null; e.thrownC = !!a[9]; e.down = !!a[10]; if (e.state === 'dead' && !wasDead) e.deadT = 0; });
    s.ch.forEach((a, i) => { const c = this.charges[i]; if (c) { c.armed = !!a[0]; c.prog = a[1]; c.boomed = !!a[2]; c.fuse = a[3] || 0; const k = a[4] || 0; c.cut = [k & 1, (k >> 1) & 1, (k >> 2) & 1]; c.wrong = a[5] || 0; c.clue = !!a[6]; } }); this.radioDown = !!s.rd;
    s.hs.forEach((a, i) => { const h = this.hostages[i]; if (!h) return; h.pos = [a[0], a[1], a[2]]; h.yaw = a[3]; h.dead = a[4] === 2; h.safe = a[4] === 3; h.freed = a[4] >= 1 && a[4] !== 2; h.prog = a[5]; });
  }
  tickClient(dt) { for (const e of this.enemies) { if (e.punchT > 0) e.punchT = Math.max(0, e.punchT - dt); if (e.state === 'dead') e.deadT += dt; if (e.moving) e.walkPhase += dt * 7; } }
}

// Dojo shooting drill: pop-up targets in a random order, timed.
export class Drill {
  constructor(targets, seed = 3) { this.targets = targets; this.r = rng(seed); this.state = 'idle'; this.t = 0; this.hits = 0; this.shots = 0; this.best = null; this.order = []; this.cur = -1; this.gap = 0; }
  start() { this.state = 'run'; this.t = 0; this.hits = 0; this.shots = 0; this.order = Array.from({ length: 10 }, () => Math.floor(this.r() * this.targets.length)); this.cur = -1; this.gap = 1.2; for (const t of this.targets) t.up = false; }
  update(dt) {
    if (this.state !== 'run') return;
    this.t += dt;
    if (this.cur < 0 || !this.targets[this.order[this.cur]].up) {
      this.gap -= dt; if (this.gap > 0) return;
      this.cur++; if (this.cur >= this.order.length) { this.state = 'done'; if (this.best === null || this.score() > this.best) this.best = this.score(); return; }
      this.targets[this.order[this.cur]].up = true; this.targets[this.order[this.cur]].upT = 0; this.gap = 0.4 + this.r() * 0.8;
    }
  }
  hit(i) { const t = this.targets[i]; if (!t || !t.up) return false; t.up = false; this.hits++; return true; }
  score() { return Math.max(0, Math.round(this.hits * 100 - this.t * 4 - (this.shots - this.hits) * 10)); }
}
