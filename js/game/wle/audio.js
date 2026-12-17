// Sound effects from assets/sfx (CC0, see CREDITS.md there), played with Web Audio. 3D sounds use a panner
// that follows the listener (the player's head). Names in BLX are Pixabay clips (the city's hostage voices, the club's music) that
// ship as obfuscated .blx packs (tools/obf_audio.py: their licence asks that they can't be lifted out as plain files).
// say(): spoken lines through the browser's text-to-speech (the hostages' words, as in You Can't Hide).
const SEED = 0x9E3779B9;
export function unpackBlx(buf) {
  const dv = new DataView(buf); if (dv.getUint32(0, false) !== 0x424C5831) throw new Error('not a BLX1 pack');
  const n = dv.getUint32(4, true), src = new Uint8Array(buf, 8, n), out = new Uint8Array(n); let x = SEED;
  for (let i = 0; i < n; i++) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; out[i] = src[i] ^ (x & 0xFF); }
  return out.buffer;
}
export const BLX = new Set(['club_music', 'dojo_music', 'bf_music', 'bf_war', 'vo_c_cry_f_1', 'vo_c_cry_f_2', 'vo_c_cry_f_3', 'vo_c_cry_f_4', 'vo_c_cry_m_1', 'vo_c_cry_m_2', 'vo_c_cry_m_3',
  'vo_c_die_f_1', 'vo_c_die_m_1', 'vo_c_help_f_1', 'vo_c_help_m_1', 'vo_c_sigh_f_1', 'vo_c_sigh_m_1']);
const TTS = typeof globalThis !== 'undefined' && globalThis.speechSynthesis ? globalThis.speechSynthesis : null;
export class Sfx {
  constructor(base = 'assets/sfx/') { this.base = base; this.buf = new Map(); this.ctx = null; this.vol = 0.9; }
  unlock() {
    if (!this.ctx) { try { this.ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)(); this.out = this.ctx.createGain(); this.out.gain.value = this.vol; this.out.connect(this.ctx.destination); } catch (e) { return; } }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (TTS && !this.ttsPrimed) { this.ttsPrimed = true; try { TTS.cancel(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; TTS.speak(u); } catch (e) { /* no speech */ } }   // speech is only allowed after a tap
  }
  // a spoken line (text-to-speech): pitch above 1 for a woman's voice; Quest's browser can leave the queue stuck, so keep it short
  say(text, pitch = 1) {
    if (!TTS) return; const now = performance.now();
    try {
      if (TTS.paused) TTS.resume(); if ((TTS.speaking || TTS.pending) && now - (this.ttsLast || 0) > 4000) TTS.cancel(); if (TTS.pending) TTS.cancel();
      const v = TTS.getVoices(), voice = v.find(x => /^en(-|_)(US|GB)/i.test(x.lang) && x.localService) || v.find(x => /^en/i.test(x.lang)) || null;
      const u = new SpeechSynthesisUtterance(text); u.rate = 1.15; u.pitch = pitch; if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-US';
      u.onend = () => { this.ttsLast = performance.now(); }; TTS.speak(u); this.ttsLast = now;
    } catch (e) { /* no speech */ }
  }
  // a looping sound at a place (the club's music): returns { stop() }
  loop(name, pos, gain = 1, ref = 6) {
    if (!this.ctx) return null; const b = this.buf.get(name); if (!b) return null;
    const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; const g = this.ctx.createGain(); g.gain.value = gain; s.connect(g);
    const p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.4;
    if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; } else p.setPosition(...pos);
    g.connect(p); p.connect(this.out); s.start();
    return { stop() { try { s.stop(); } catch (e) { /* stopped */ } }, at(q) { if (p.positionX) { p.positionX.value = q[0]; p.positionY.value = q[1]; p.positionZ.value = q[2]; } else p.setPosition(...q); } };
  }
  // background music, not placed anywhere (the dojo's): returns { stop(), gain(v) }; fades in over a second
  bgLoop(name, gain = 0.3) {
    if (!this.ctx) return null; const b = this.buf.get(name); if (!b) return null;
    const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; const g = this.ctx.createGain(), t = this.ctx.currentTime;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 1); s.connect(g); g.connect(this.out); s.start();
    const ctx = this.ctx; return { stop() { try { s.stop(); } catch (e) { /* stopped */ } }, gain(v) { g.gain.setTargetAtTime(v, ctx.currentTime, 0.3); } };
  }
  async load(names) {
    this.unlock(); if (!this.ctx) return;
    await Promise.all(names.map(async n => { try { if (this.buf.has(n)) return; const r = await fetch(this.base + n + (BLX.has(n) ? '.blx' : '.mp3')), ab = await r.arrayBuffer(); this.buf.set(n, await this.ctx.decodeAudioData(BLX.has(n) ? unpackBlx(ab) : ab)); } catch (e) { console.warn('sound', n, e); } }));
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
  'step_concrete_1', 'step_concrete_2', 'step_concrete_3', 'step_concrete_4', 'step_wood_1', 'step_wood_2', 'step_wood_3', 'step_wood_4', 'power_1', 'power_2', 'unlock', 'kick_1', 'kick_2', 'clink_1', 'snip_1',
  'cuff_1', 'cuff_2', ...[...BLX].filter(n => n.startsWith('vo_c_'))];   // (the club's music loads with the city: game.js)
