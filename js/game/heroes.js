// Heroes and their special abilities. Each hero picks numbers for the shared abilities; game.js reads the input and calls these.
// Sprint: click the move stick (desktop: Shift) for a short burst of speed that drains a meter and recharges when you stop.
// Kick: pull the trigger of the hand without the gun (desktop: F) to kick the nearest terrorist in front of you: damage, a knock back
// and a short stun.
// Fly (Neo): hold B on the right controller (desktop: Space) to fly for up to `time` s: toward where you look with the move stick, hovering
// without it; let go and you fall. The meter refills on the ground.
// Punch: close an empty hand into a fist (grip + trigger) and swing it into a terrorist (desktop: G). Three punches drop one; two
// punches and then a kick on the same terrorist is a combo that finishes him. Pure logic here so the tests run it without the engine.
export const HEROES = {
  jcvd: {
    name: 'JEAN-CLAUDE DAM', tag: '"THE SPLITS FROM THE SPILLWAY"', rig: 'hero',   // display name (rename before a store release), model
    sprint: { mult: 2.1, time: 2.5, recharge: 6, minStart: 0.25 },     // x walk speed, seconds of burst from full, seconds to refill, meter to start
    kick: { range: 1.9, cone: 0.5, dmg: 55, cool: 1.1, stun: 1.6, push: 1.2 },   // cone: cos of the half angle (60 degrees)
    // punch: 34 damage (3 drop a terrorist at 100), fist at least `speed` m/s toward him and within `reach` m of his body,
    // `cool` s per hand; combo: two punches on one terrorist, then a kick within `combo` s, finishes him
    punch: { dmg: 34, speed: 1.6, reach: 0.32, cool: 0.35, stun: 0.5, push: 0.25, combo: 3 },
  },  // heroes still to be named and given their own abilities: the martial-arts kit for now (filled in below)
  rambo: { name: 'UNNAMED HERO', tag: '(RAMBO MODEL: name and abilities to come)', rig: 'hero_rambo', base: true, primary: 'mg', sidearm: 'knife',   // primary: his long gun; sidearm: a knife instead of the pistol
    knife: { dmg: 1000, speed: 1.3, reach: 0.36, cool: 0.4 } },   // one stab kills: blade tip moving at least `speed` m/s into a terrorist, within `reach` m of his body
  mcclane: { name: 'UNNAMED HERO', tag: '(MCCLANE MODEL: name and abilities to come)', rig: 'hero_mcclane', base: true },
  t800: { name: 'UNNAMED HERO', tag: '(TERMINATOR MODEL: name and abilities to come)', rig: 'hero_t800', base: true },
  noir: { name: 'UNNAMED HERO', tag: '(SPIDER NOIR MODEL: name and abilities to come)', rig: 'hero_noir', base: true },
  cruise: { name: 'UNNAMED HERO', tag: '(CRUISE MODEL: name and abilities to come)', rig: 'hero_cruise', base: true },
  blade: { name: 'UNNAMED HERO', tag: '(BLADE MODEL: name and abilities to come)', rig: 'hero_blade', base: true },
  predator: { name: 'UNNAMED HERO', tag: '(PREDATOR MODEL: name and abilities to come)', rig: 'hero_predator', base: true },
  // Neo: everything the martial-arts hero has, and flight
  neo: {
    name: 'KEY NEO', tag: '"THE ONE"', rig: 'neo',
    sprint: { mult: 2.1, time: 2.5, recharge: 6, minStart: 0.25 },
    kick: { range: 1.9, cone: 0.5, dmg: 55, cool: 1.1, stun: 1.6, push: 1.2 },
    punch: { dmg: 34, speed: 1.6, reach: 0.32, cool: 0.35, stun: 0.5, push: 0.25, combo: 3 },
    fly: { time: 5, recharge: 8, speed: 4.5, minStart: 0.2 },   // seconds of flight from full, seconds to refill, m/s
  },

};

// a hero without abilities of his own yet gets the martial-arts hero's
for (const h of Object.values(HEROES)) if (h.base) for (const k of ['sprint', 'kick', 'punch']) if (!h[k]) h[k] = HEROES.jcvd[k];

export class Abilities {
  constructor(hero = 'jcvd') { this.hero = HEROES[hero] || HEROES.jcvd; this.meter = 1; this.sprinting = false; this.kickCool = 0; this.punchCool = { L: 0, R: 0 }; this.combo = null; this.t = 0; this.fuel = 1; this.flying = false; }
  // click: the sprint button was pressed this frame; moving: the move stick is pushed. Returns the speed multiplier.
  sprint(dt, click, moving) {
    const S = this.hero.sprint;
    if (click && !this.sprinting && this.meter >= S.minStart && moving) this.sprinting = true;
    else if (click && this.sprinting) this.sprinting = false;
    if (this.sprinting && (!moving || this.meter <= 0)) this.sprinting = false;
    if (this.sprinting) this.meter = Math.max(0, this.meter - dt / S.time);
    else this.meter = Math.min(1, this.meter + dt / S.recharge);
    return this.sprinting ? S.mult : 1;
  }
  // flight: hold = the fly button is held, grounded = standing on something. Returns whether you are flying this frame.
  fly(dt, hold, grounded) {
    const F = this.hero.fly; if (!F) return false;
    if (!hold) this.flyLatch = false;   // after the fuel runs out, take off again only with a fresh press
    if (hold && !this.flying && !this.flyLatch && this.fuel >= F.minStart) this.flying = true;
    if (this.flying && (!hold || this.fuel <= 0)) { if (hold) this.flyLatch = true; this.flying = false; }
    if (this.flying) this.fuel = Math.max(0, this.fuel - dt / F.time);
    else if (grounded) this.fuel = Math.min(1, this.fuel + dt / F.recharge);
    return this.flying;
  }
  tick(dt) {
    this.t += dt; this.kickCool = Math.max(0, this.kickCool - dt); this.stabCool = Math.max(0, (this.stabCool || 0) - dt);
    for (const k in this.punchCool) this.punchCool[k] = Math.max(0, this.punchCool[k] - dt);
    if (this.combo && this.t - this.combo.t > this.hero.punch.combo) this.combo = null;
  }
  // a fist (side 'L' | 'R') at `fist` moving at `vel` (m/s, world): the terrorist it lands on, or null. Bodies are upright
  // cylinders from 0.8 m to 1.85 m above their feet. Returns { target, dmg, stun, push, combo } and starts that hand's cooldown.
  punch(side, fist, vel, enemies) {
    const P = this.hero.punch, sp = Math.hypot(vel[0], vel[1], vel[2]);
    if (this.punchCool[side] > 0 || sp < P.speed) return null;
    let best = null, bd = Infinity;
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.pos[0] - fist[0], dz = e.pos[2] - fist[2], d = Math.hypot(dx, dz), y = fist[1] - e.pos[1];
      if (d > P.reach || y < 0.8 || y > 1.85) continue;
      if (d > 0.05 && (dx * vel[0] + dz * vel[2]) / (d * sp) < 0.2) continue;   // moving into him, not pulling back
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) return null;
    this.punchCool[side] = P.cool;
    if (this.combo && this.combo.id === best.id) { this.combo.n++; this.combo.t = this.t; } else this.combo = { id: best.id, n: 1, t: this.t };
    const h = Math.hypot(vel[0], vel[2]) || 1;
    return { target: best, dmg: P.dmg, stun: P.stun, push: [vel[0] / h * P.push, 0, vel[2] / h * P.push], combo: this.combo.n };
  }
  // Rambo's knife: the blade tip moving into a terrorist's body kills him in one stab. Same rules as a punch, from the tip, and
  // anywhere from the thigh to the head. Silent (no shot for the others to hear).
  stab(tip, vel, enemies) {
    const K = this.hero.knife, sp = Math.hypot(vel[0], vel[1], vel[2]);
    if (!K || this.stabCool > 0 || sp < K.speed) return null;
    let best = null, bd = Infinity;
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.pos[0] - tip[0], dz = e.pos[2] - tip[2], d = Math.hypot(dx, dz), y = tip[1] - e.pos[1];
      if (d > K.reach || y < 0.5 || y > 1.9) continue;
      if (d > 0.05 && (dx * vel[0] + dz * vel[2]) / (d * sp) < 0.1 && vel[1] > -K.speed) continue;   // moving into him, or stabbing down
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) return null;
    this.stabCool = K.cool;
    return { target: best, dmg: K.dmg, stun: 0, push: [0, 0, 0], combo: 0 };
  }
  // the terrorist a kick from `at` facing `yaw` (0 = -z) lands on, or null. enemies: [{ id, pos, alive }]
  kickTarget(at, yaw, enemies) {
    const K = this.hero.kick, fx = -Math.sin(yaw), fz = -Math.cos(yaw); let best = null, bd = Infinity;
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.pos[0] - at[0], dz = e.pos[2] - at[2], d = Math.hypot(dx, dz), dy = Math.abs(e.pos[1] - at[1]);
      if (d > K.range || dy > 1.2) continue;
      if (d > 0.3 && (dx * fx + dz * fz) / d < K.cone) continue;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  // try a kick: returns { target, dmg, stun, push:[x,0,z] } or { target: null } for a whiff, or null while it is cooling down
  kick(at, yaw, enemies) {
    if (this.kickCool > 0) return null;
    const K = this.hero.kick; this.kickCool = K.cool;
    const t = this.kickTarget(at, yaw, enemies); if (!t) return { target: null };
    const dx = t.pos[0] - at[0], dz = t.pos[2] - at[2], d = Math.hypot(dx, dz) || 1;
    const finish = !!(this.combo && this.combo.id === t.id && this.combo.n >= 2); this.combo = null;   // two punches, then the kick
    return { target: t, dmg: finish ? 999 : K.dmg, stun: K.stun, push: [dx / d * K.push, 0, dz / d * K.push], finish };
  }
  // wrist panel line
  label() {
    const n = Math.round(this.meter * 6), bar = '#'.repeat(n) + '-'.repeat(6 - n);
    const fly = this.hero.fly ? '  FLY ' + '#'.repeat(Math.round(this.fuel * 4)) + '-'.repeat(4 - Math.round(this.fuel * 4)) : '';
    return `RUN ${bar}  KICK ${this.kickCool > 0 ? '..' : 'OK'}${fly}`;
  }
}
