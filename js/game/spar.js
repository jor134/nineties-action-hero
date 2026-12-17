// Sparring in the dojo ring (no engine: the tests run it). A partner squares up to you in the ring, keeps about an arm and a half
// away, and every few seconds throws a telegraphed punch (a wind-up, then the strike): step back or lean away in time or it lands.
// Your punches and kicks stagger it. First to 5 hits wins the round; it resets after a pause. No damage either way: it's training.
// Friends: players standing in the ring are targets for each other too (Game.landStrike sends the hit); first to 3 wins.
// Grab practice (16 Dec): grip it by the chest like a terrorist (Game.sparGrabTick): it hangs from your hand, breaks loose after GRAB_HOLD
// s like they do; let go while swinging and it flies (a throw that lands is a point to you), slower and it drops, dazed.
import { GRAB_HOLD } from './mission.js';
export const SPAR = { throwV: 2.5, reach: 0.95, keep: 1.25, speed: 1.2, windup: 0.5, strike: 0.15, gapMin: 1.8, gapMax: 3.2, win: 5, pvpWin: 3, stun: 0.7, pause: 3 };

export class Sparring {
  constructor(ring, seed = 3) {
    this.ring = ring; this.k = seed; this.reset();
  }
  r() { this.k = (this.k * 16807) % 2147483647; return this.k / 2147483647; }
  reset() {
    const R = this.ring;
    this.partner = { id: 'spar', spar: true, pos: [R.x, R.h, R.z - 1.2], yaw: Math.PI, alive: true, stun: 0, swing: 0, next: 2.5, punchAt: null, hand: 'R' };
    this.score = { you: 0, it: 0 }; this.over = 0; this.events = [];
  }
  inRing(p, m = 0) { const R = this.ring; return Math.abs(p[0] - R.x) <= R.half - m && Math.abs(p[2] - R.z) <= R.half - m; }
  // player: { head:[x,y,z], body:[x,y,z], block(): the arm blocking ('L'/'R') or null }. Returns events: { t: 'swing' } (wind-up starts),
// { t: 'hitYou' }, { t: 'blocked', side }, { t: 'miss' }, { t: 'round', won }
  update(dt, player) {
    const P = this.partner, R = this.ring; this.events = [];
    if (P.held) { P.heldT += dt; P.swing = 0; P.punchAt = null; if (P.heldT >= GRAB_HOLD) { P.held = false; P.stun = 0.3; this.events.push({ t: 'loose' }); } return this.events; }
    if (P.fly) {   // thrown: flies on (gravity), stopped by the ropes, lands dazed
      const F = P.fly; F.t += dt; F.v[1] -= 9.8 * dt; F.y += F.v[1] * dt;
      const nx = P.pos[0] + F.v[0] * dt, nz = P.pos[2] + F.v[2] * dt; if (this.inRing([nx, 0, nz], 0.4)) { P.pos[0] = nx; P.pos[2] = nz; } else { F.v[0] = 0; F.v[2] = 0; }
      if (F.y <= 0 || F.t > 2) { P.fly = null; P.stun = 1.4; if (F.thrown && this.over <= 0) { this.score.you++; this.events.push({ t: 'thrown' }); this.checkRound(); } }
      return this.events;
    }
    if (this.over > 0) { this.over -= dt; if (this.over <= 0) { this.score = { you: 0, it: 0 }; P.next = 2.5; } return this.events; }
    const here = player && this.inRing(player.body);
    if (P.stun > 0) { P.stun -= dt; P.swing = 0; P.punchAt = null; return this.events; }
    if (!here) { P.swing = 0; P.punchAt = null; return this.events; }   // waits for you to step into the ring
    // face you, keep the distance, stay inside the ring
    const dx = player.body[0] - P.pos[0], dz = player.body[2] - P.pos[2], d = Math.hypot(dx, dz) || 1;
    P.yaw = Math.atan2(-dx, -dz);
    if (!P.swing) { const want = d - SPAR.keep, st = Math.max(-SPAR.speed * dt, Math.min(SPAR.speed * dt, want)); const nx = P.pos[0] + dx / d * st, nz = P.pos[2] + dz / d * st; if (this.inRing([nx, 0, nz], 0.4)) { P.pos[0] = nx; P.pos[2] = nz; } }
    // the punch: wind-up, then the strike lands where your head was when it began
    if (!P.swing) { P.next -= dt; if (P.next <= 0 && d < SPAR.keep + 0.6) { P.swing = SPAR.windup + SPAR.strike; P.punchAt = player.head.slice(); P.hand = this.r() < 0.5 ? 'L' : 'R'; this.events.push({ t: 'swing' }); } }
    else {
      const before = P.swing; P.swing = Math.max(0, P.swing - dt);
      if (before > SPAR.strike && P.swing <= SPAR.strike) {   // the strike: lands if your head is still within reach of where it aimed
        const h = player.head, sh = [P.pos[0], P.pos[1] + 1.45, P.pos[2]], toHead = Math.hypot(h[0] - sh[0], h[2] - sh[2]), moved = Math.hypot(h[0] - P.punchAt[0], h[1] - P.punchAt[1], h[2] - P.punchAt[2]);
        const blk = toHead < SPAR.reach + 0.35 && moved < 0.25 && player.block ? player.block() : null;   // your forearm across your face (Game.blockArm)
        if (blk) this.events.push({ t: 'blocked', side: blk });
        else if (toHead < SPAR.reach + 0.35 && moved < 0.25) { this.score.it++; this.events.push({ t: 'hitYou' }); } else this.events.push({ t: 'miss' });
        this.checkRound();
      }
      if (P.swing <= 0) { P.punchAt = null; P.next = SPAR.gapMin + this.r() * (SPAR.gapMax - SPAR.gapMin); }
    }
    return this.events;
  }
  // grabbed (Game.sparGrabTick): it hangs from your hand at hand (world [x, y, z]) until you let go or it breaks loose
  grab() { const P = this.partner; if (P.held || P.fly) return false; P.held = true; P.heldT = 0; P.swing = 0; P.punchAt = null; return true; }
  holdAt(hand) { const P = this.partner; if (!P.held) return; const x = hand[0], z = hand[2]; if (this.inRing([x, 0, z], 0.3)) { P.pos[0] = x; P.pos[2] = z; } }
  // let go with the hand's velocity v: fast, it flies (a point to you when it lands); slow, it drops dazed
  release(v = [0, 0, 0], handY = 1.35) {
    const P = this.partner; if (!P.held) return; P.held = false;
    if (Math.hypot(v[0], v[2]) >= SPAR.throwV) P.fly = { v: v.slice(), y: Math.max(0.2, handY - 1.35 - this.ring.h + 0.4), t: 0, thrown: true };
    else P.stun = Math.max(P.stun, 0.8);
  }
  // you landed a punch or kick on the partner (Game.landStrike): it staggers back
  hit(k) {
    const P = this.partner; if (this.over > 0) return false;
    P.stun = Math.max(P.stun, SPAR.stun); P.swing = 0; P.punchAt = null;
    if (k && k.push) { const nx = P.pos[0] + k.push[0], nz = P.pos[2] + k.push[2]; if (this.inRing([nx, 0, nz], 0.4)) { P.pos[0] = nx; P.pos[2] = nz; } }
    this.score.you++; this.checkRound(); return true;
  }
  checkRound() {
    if (this.score.you >= SPAR.win || this.score.it >= SPAR.win) { this.events.push({ t: 'round', won: this.score.you >= SPAR.win }); this.over = SPAR.pause; }
  }
  label() { return this.over > 0 ? (this.score.you >= SPAR.win ? 'YOU WIN THE ROUND' : 'SPARRING PARTNER WINS') : `SPAR  YOU ${this.score.you} - ${this.score.it} PARTNER`; }
}
