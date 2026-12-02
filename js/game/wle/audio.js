// Sound effects from assets/sfx (CC0, see CREDITS.md there), played with Web Audio. 3D sounds use a panner
// that follows the listener (the player's head).
export class Sfx {
  constructor(base = 'assets/sfx/') { this.base = base; this.buf = new Map(); this.ctx = null; this.vol = 0.9; }
  unlock() {
    if (!this.ctx) { try { this.ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)(); this.out = this.ctx.createGain(); this.out.gain.value = this.vol; this.out.connect(this.ctx.destination); } catch (e) { return; } }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  async load(names) {
    this.unlock(); if (!this.ctx) return;
    await Promise.all(names.map(async n => { try { const r = await fetch(this.base + n + '.mp3'); this.buf.set(n, await this.ctx.decodeAudioData(await r.arrayBuffer())); } catch (e) { console.warn('sound', n, e); } }));
  }
  listener(pos, fwd, up = [0, 1, 0]) {
    if (!this.ctx) return; const L = this.ctx.listener, t = this.ctx.currentTime;
    if (L.positionX) { L.positionX.setValueAtTime(pos[0], t); L.positionY.setValueAtTime(pos[1], t); L.positionZ.setValueAtTime(pos[2], t); L.forwardX.setValueAtTime(fwd[0], t); L.forwardY.setValueAtTime(fwd[1], t); L.forwardZ.setValueAtTime(fwd[2], t); L.upX.setValueAtTime(up[0], t); L.upY.setValueAtTime(up[1], t); L.upZ.setValueAtTime(up[2], t); }
    else if (L.setPosition) { L.setPosition(...pos); L.setOrientation(...fwd, ...up); }
  }
  // name may be an array (random pick); pos: world position for 3D, or null for 2D
  play(name, pos = null, gain = 1, rate = 1) {
    if (!this.ctx) return; const n = Array.isArray(name) ? name[(Math.random() * name.length) | 0] : name, b = this.buf.get(n); if (!b) return;
    const s = this.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
    const gn = this.ctx.createGain(); gn.gain.value = gain; s.connect(gn);
    if (pos) { const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2; p.rolloffFactor = 1.1; p.maxDistance = 400;
      if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; } else p.setPosition(...pos); gn.connect(p); p.connect(this.out); }
    else gn.connect(this.out);
    s.start(); return s;
  }
  // a low droning tone for the countdown and the menu (synthesised, no file)
  hum(on) {
    if (!this.ctx) return;
    if (on && !this.humNode) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 55; g.gain.value = 0.025; const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220; o.connect(f); f.connect(g); g.connect(this.out); o.start(); this.humNode = { o, g }; }
    else if (!on && this.humNode) { try { this.humNode.o.stop(); } catch (e) { /* stopped */ } this.humNode = null; }
  }
}
export const SFX_LIST = ['rifle_1', 'rifle_2', 'rifle_far', 'pistol_1', 'pistol_2', 'magin', 'magout_1', 'magout_2', 'rack', 'pistol_magin_1', 'pistol_magout_1', 'pistol_rack',
  'impact_1', 'impact_2', 'impact_3', 'impact_4', 'hurt_1', 'hurt_2', 'hurt_3', 'boom_1', 'boom_2', 'ui_1', 'ui_2', 'click', 'ok', 'error',
  'step_concrete_1', 'step_concrete_2', 'step_concrete_3', 'step_concrete_4', 'step_wood_1', 'step_wood_2', 'step_wood_3', 'step_wood_4', 'power_1', 'power_2', 'unlock', 'kick_1', 'kick_2', 'clink_1', 'snip_1'];
