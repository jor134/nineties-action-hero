// Weapons: stats and the magazine / chamber state. Pure logic; the VR side decides when a magazine is pulled or inserted.
export const WEAPONS = {
  rifle: { name: 'M4 CARBINE', magSize: 30, mags: 5, rpm: 750, auto: true, dmg: 34, headMul: 3, spread: 0.0035, recoil: 0.035, range: 150, sound: ['rifle_1', 'rifle_2'], magIn: 'magin', magOut: 'magout_1', rack: 'rack' },
  pistol: { name: 'SIDEARM', magSize: 15, mags: 3, rpm: 400, auto: false, dmg: 25, headMul: 4, spread: 0.006, recoil: 0.06, range: 60, sound: ['pistol_1', 'pistol_2'], magIn: 'pistol_magin_1', magOut: 'pistol_magout_1', rack: 'pistol_rack' },
};

export class Gun {
  constructor(id) { this.id = id; this.def = WEAPONS[id]; this.reset(); }
  reset() { this.mag = this.def.magSize; this.chambered = true; this.hasMag = true; this.reserve = this.def.mags; this.cool = 0; this.held = false; this.fired = false; }
  get rounds() { return (this.hasMag ? this.mag : 0) + (this.chambered ? 1 : 0); }
  // call every frame with the trigger state; returns how many shots go off this frame
  trigger(down, dt) {
    this.cool = Math.max(0, this.cool - dt); let shots = 0;
    const edge = down && !this.held; this.held = down; this.click = edge && !this.chambered;   // empty: click
    if (!down) { this.fired = false; return 0; }
    if (!this.def.auto && !edge) return 0;
    while (this.cool <= 0 && this.chambered) {
      shots++; this.chambered = false; this.cool += 60 / this.def.rpm;
      if (this.hasMag && this.mag > 0) { this.mag--; this.chambered = true; }
      if (!this.def.auto) break;
    }
    if (shots) this.fired = true;
    return shots;
  }
  ejectMag() { if (!this.hasMag) return false; this.hasMag = false; return true; }        // the magazine (and what is left in it) is dropped
  insertMag() { if (this.hasMag || this.reserve <= 0) return false; this.reserve--; this.hasMag = true; this.mag = this.def.magSize; if (!this.chambered) { this.mag--; this.chambered = true; } return true; }
}
