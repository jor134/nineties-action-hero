// Weapons: stats and the manual handling state machine, ported from You Can't Hide (core/weapon.js) so the guns behave the same:
// a magazine is in the gun or not (mag: rounds left, or null), a round is in the chamber or not, the bolt locks back when the
// last round goes, semi or auto. Pure logic; the VR side decides when a magazine is dropped, inserted, or the bolt is worked.
export const WEAPONS = {
  rifle: { name: 'M4 CARBINE', magSize: 30, mags: 5, rpm: 705, auto: true, dmg: 34, headMul: 3, spread: 0.0035, recoil: 1, range: 150, sound: ['rifle_1', 'rifle_2'], magIn: 'magin', magOut: 'magout_1', rack: 'rack' },
  // Rambo's long gun (heroes.js primary: 'mg'): 150 rounds and no reloading (out: draw the knife), full auto from the start,
  // heavier hits, more kick and spread
  mg: { name: 'DIESEL MG', magSize: 149, mags: 0, rpm: 560, auto: true, mode: 'auto', noReload: true, dmg: 42, headMul: 3, spread: 0.006, recoil: 1.7, range: 160, sound: ['rifle_1', 'rifle_2'], magIn: 'magin', magOut: 'magout_1', rack: 'rack' },
  // GP-T800's pump shotgun (You Can't Hide's Remington 870): two shells, then a pump of the fore-end reloads both (10 reloads a
  // mission; without your hand on the pump it reloads itself in 2.4 s). 8 pellets in a cone: one shot kills within 5 m, then the
  // pellets weaken to nothing at 15 m.
  shotgun: { name: 'SHOTGUN', magSize: 1, mags: 0, rpm: 110, auto: false, dmg: 25, headMul: 1.5, spread: 0.07, recoil: 2.2, range: 20, pellets: 8, near: 5, far: 15, pump: true, spare: 10, sound: ['rifle_1', 'rifle_2'], magIn: 'magin', magOut: 'magout_1', rack: 'rack' },
  // Castor Trays' gold Desert Eagles (heroes.js sidearm: 'deagle', one on each hip): 7 rounds (6 + 1), a body shot kills, slow and
  // heavy. No magazines: put one back on its hip and it comes out full (game.js holsterReload).
  deagle: { name: 'GOLD .50', magSize: 6, mags: 0, rpm: 220, auto: false, dmg: 100, headMul: 2, spread: 0.007, recoil: 2.6, range: 70, holsterReload: true, sound: ['pistol_1', 'pistol_2'], magIn: 'pistol_magin_1', magOut: 'pistol_magout_1', rack: 'pistol_rack' },
  // John Mcellans' silver pair (heroes.js sidearm: 'silver', one on each side): the gold pistols' gun, but its rounds come from
  // what he takes off the dead (game.js pool): holstered, it refills only from that pool
  silver: { name: 'SILVER .50', magSize: 6, mags: 0, rpm: 220, auto: false, dmg: 25, headMul: 4, spread: 0.007, recoil: 2.6, range: 70, holsterReload: true, pool: true, sound: ['pistol_1', 'pistol_2'], magIn: 'pistol_magin_1', magOut: 'pistol_magout_1', rack: 'pistol_rack' },   // 16 Dec (Jordan): a sidearm's damage like everyone else's (was the gold .50's 100: a body shot killed)
  // West Pipes' SMG (heroes.js sidearm: 'smg', on the hip): 50 rounds a magazine, full auto, light hits, some spread
  smg: { name: 'SMG', magSize: 50, mags: 4, rpm: 850, auto: true, mode: 'auto', dmg: 20, headMul: 3, spread: 0.011, recoil: 0.9, range: 60, sound: ['pistol_1', 'pistol_2'], magIn: 'pistol_magin_1', magOut: 'pistol_magout_1', rack: 'pistol_rack' },
  pistol: { name: 'SIDEARM', magSize: 17, mags: 3, rpm: 600, auto: false, dmg: 25, headMul: 4, spread: 0.006, recoil: 1.6, range: 60, sound: ['pistol_1', 'pistol_2'], magIn: 'pistol_magin_1', magOut: 'pistol_magout_1', rack: 'pistol_rack' },
};

export class Gun {
  // id: the slot ('rifle' = the long gun, 'pistol'); defId: which gun is in it (Rambo's long gun is the 'mg')
  constructor(id, defId = id) { this.id = id; this.def = WEAPONS[defId] || WEAPONS[id]; this.reset(); }
  reset() { this.spare = this.def.spare || 0; this.rl = 0; this.mag = this.def.magSize; this.chamber = true; this.locked = false; this.mode = this.mode || this.def.mode || 'semi'; this.reserve = this.def.mags; this.cool = 0; this.held = false; this.click = false; }
  get hasMag() { return this.mag !== null; }
  get chambered() { return this.chamber; }
  // rounds fed into the belt (Ramon's MG: 10 a kill), up to full; returns how many went in
  addRounds(n) { let k = Math.max(0, Math.min(n, this.def.magSize + 1 - this.rounds)); const got = k; if (!this.chamber && k > 0) { this.chamber = true; this.locked = false; k--; } this.mag = (this.mag || 0) + k; return got; }
  // John Mcellans: rounds off a dead terrorist: into the rifle (chamber, then the magazine in it), the rest loose until a magazine's worth
  addLoose(n) { const got = this.mag === null ? 0 : this.addRounds(n); this.loose = (this.loose || 0) + n - got; while (this.loose >= this.def.magSize) { this.loose -= this.def.magSize; this.reserve++; } return n; }
  get rounds() { return (this.mag || 0) + (this.chamber ? 1 : 0); }
  get auto() { return this.def.auto && this.mode === 'auto'; }
  // every frame with the trigger state; returns how many shots go off this frame. Empty: one dry click per pull.
  trigger(down, dt) {
    this.cool = Math.max(0, this.cool - dt); let shots = 0;
    const edge = down && !this.held; this.held = down; this.click = false;
    if (!down || (!edge && !this.auto)) return 0;
    if (!this.chamber) { this.click = edge; return 0; }
    while (this.cool <= 0 && this.chamber) {
      shots++; this.chamber = false; this.cool += 60 / this.def.rpm;
      if (this.mag > 0) { this.mag--; this.chamber = true; } else if (this.mag === 0) this.locked = true;   // last round: bolt locks back
      if (!this.auto) break;
    }
    return shots;
  }
  // the magazine drops out with whatever is left in it (gone: you only carry full ones)
  ejectMag() { if (this.mag === null || this.def.noReload || this.def.pump) return false; this.mag = null; return true; }   // noReload: the belt stays in
  // a full magazine from the vest goes in; the chamber is untouched (bolt release or rack to load it)
  insertMag() { if (this.mag !== null || this.reserve <= 0) return false; this.reserve--; this.mag = this.def.magSize; return true; }
  takeMag() { if (this.reserve <= 0) return false; this.reserve--; return true; }      // a magazine in the support hand
  putBackMag() { this.reserve++; }
  seatMag() { if (this.mag !== null) return false; this.mag = this.def.magSize; return true; }   // the magazine already in the hand goes in
  // bolt / slide release (B / Y on the gun hand): only does anything with the bolt locked back
  release() {
    if (!this.locked) return null; this.locked = false;
    if (this.mag > 0) { this.mag--; this.chamber = true; return 'chamber'; }
    return 'empty';
  }
  // pull the charging handle / slide fully back and let go: a live round in the chamber flies out
  rack() {
    const live = this.chamber; this.chamber = false; this.locked = false;
    if (this.mag > 0) { this.mag--; this.chamber = true; return live ? 'ejected-live' : 'chamber'; }
    if (this.mag === 0) this.locked = true;
    return live ? 'ejected-live' : 'empty';
  }
  // the pump: back and forward again reloads both shells (one of the spare reloads)
  pumpReload() { if (!this.def.pump || this.rounds >= this.def.magSize + 1 || this.spare <= 0) return false; this.spare--; this.mag = this.def.magSize; this.chamber = true; this.locked = false; this.rl = 0; return true; }
  toggleMode() { if (this.def.auto) this.mode = this.mode === 'auto' ? 'semi' : 'auto'; return this.mode; }
  // desktop R: the whole reload in one go
  quickReload() { this.ejectMag(); if (!this.insertMag()) return false; if (!this.chamber) { if (this.locked) this.release(); else this.rack(); } return true; }
}
