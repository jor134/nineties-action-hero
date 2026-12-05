// Heroes and their special abilities. Each hero picks numbers for the shared abilities; game.js reads the input and calls these.
// Sprint: click the move stick (desktop: Shift) for a short burst of speed that drains a meter and recharges when you stop.
// Kick: pull the trigger of the hand without the gun (desktop: F) to kick the nearest terrorist in front of you: damage, a knock back
// and a short stun. Pure logic here so the tests can run it without the engine.
export const HEROES = {
  jcvd: {
    name: 'JCVD',
    sprint: { mult: 2.1, time: 2.5, recharge: 6, minStart: 0.25 },     // x walk speed, seconds of burst from full, seconds to refill, meter to start
    kick: { range: 1.9, cone: 0.5, dmg: 55, cool: 1.1, stun: 1.6, push: 1.2 },   // cone: cos of the half angle (60 degrees)
  },
};

export class Abilities {
  constructor(hero = 'jcvd') { this.hero = HEROES[hero] || HEROES.jcvd; this.meter = 1; this.sprinting = false; this.kickCool = 0; }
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
  tick(dt) { this.kickCool = Math.max(0, this.kickCool - dt); }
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
    return { target: t, dmg: K.dmg, stun: K.stun, push: [dx / d * K.push, 0, dz / d * K.push] };
  }
  // wrist panel line
  label() {
    const n = Math.round(this.meter * 6), bar = '#'.repeat(n) + '-'.repeat(6 - n);
    return `RUN ${bar}  KICK ${this.kickCool > 0 ? '..' : 'OK'}`;
  }
}
