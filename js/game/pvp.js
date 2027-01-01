// PvP on the headset (22 Dec, Jordan; 28 Dec: on the main menu for everyone with the full game). The server runs the match (js/game/pvpmatch.js, worker/match.js); this
// connects to it and fits it to the game as it is. Two tricks keep every hero's powers working unchanged:
//  - PvpNet stands in for the co-op connection (game.net): same calls, but a hit goes to the server as a claim it checks
//  - every other player also stands in the mission as an "enemy" (mission.enemies[slot]), so guns, fists, claws, swords, darts and
//    Policebot's lock find them as they find terrorists; one who's down, on your side or not there is simply not alive
// PVP_METHODS are mixed into Game (game.js), so `this` is the game.
import { HEROES, Abilities } from './heroes.js';
import { START_HEROES } from './progress.js';
import { PVP, F, packPose, openPose, maxHp, gunOf } from './pvpmatch.js';
import { newCode } from './net.js';
import { dist, distXZ, qrot, qyaw, yawOf, norm, sub } from './math.js';
import { Geo } from './geo.js';
import { Gfx, setActive } from './wle/gfx.js';
import { WEAPONS } from './weapons.js';
import { PVP_MAPS } from './levels/pvpmaps.js';

const store = { get: (k, d) => { try { const v = localStorage.getItem('nah_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('nah_' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };
const clock = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const SIDE = [[1, 0.16, 0.1, 1], [0.15, 0.5, 1, 1]];

export class PvpNet {
  constructor(game) { this.g = game; this.ws = null; this.status = 'offline'; this.id = null; this.code = null; this.peers = new Map(); this.host = 'server'; this.open = true; this.tries = 0; this.timer = null; this.ray = null; }
  get online() { return this.status === 'online' || this.status === 'reconnecting'; }   // while it reconnects you still don't run a match of your own
  get isHost() { return false; }   // the server is
  on() { return this; }
  connect(code, hello) {
    this.code = code; this.hello = hello; if (this.status !== 'reconnecting') this.status = 'connecting'; const L = typeof location !== 'undefined' ? location : { protocol: 'https:', host: 'localhost' };
    const ws = this.ws = new WebSocket(`${L.protocol === 'http:' ? 'ws' : 'wss'}://${L.host}/ws/pvp/${code}`);
    ws.onopen = () => { this.raw({ t: 'hello', ...this.hello() }); };
    ws.onmessage = ev => { if (this.ws !== ws) return; let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.t === 'welcome') { this.status = 'online'; this.tries = 0; } this.g.pvpReceive(m); };
    ws.onclose = ev => {
      if (this.ws !== ws) return; this.ws = null; const was = this.status;
      if ((was === 'online' || was === 'reconnecting') && ev.code !== 1013 && ev.code !== 1008 && this.tries < 8) { this.status = 'reconnecting'; if (!this.tries++) this.g.say('CONNECTION LOST - RECONNECTING...'); clearTimeout(this.timer); this.timer = setTimeout(() => { if (this.status === 'reconnecting') this.connect(this.code, this.hello); }, 500 * Math.min(4, this.tries)); return; }
      this.status = 'offline'; this.g.pvpLeave(was === 'connecting' ? (ev.code === 1008 ? 'THAT MATCH IS ON A MAP OF THE FULL GAME' : ev.code === 1013 ? 'THAT MATCH IS FULL' : 'COULD NOT JOIN - TRY AGAIN') : 'LOST THE CONNECTION TO THE MATCH');
    };
    ws.onerror = () => { };
  }
  raw(m) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  // what the game says as if to its co-op friends, turned into the match's own words
  send(m) {
    const g = this.g, V = g.mp; if (!V) return;
    if (m.t === 'p') { this.raw({ t: 'p', p: packPose({ ...m, hk: g.heroId }, g.pvpFlags(), g.abil.dg || null) }); return; }
    if (m.t === 'shot') { this.ray = m; this.raw({ t: 'shot', o: m.o, h: m.h, w: m.w, q: m.q }); return; }
    if (m.t === 'hit') {
      const r = this.ray; if (m.m) this.raw({ t: 'h', e: m.e, k: 'm', dmg: m.dmg });
      else if (r) this.raw({ t: 'h', e: m.e, k: r.w === 'dart' ? 'd' : 'g', w: r.w, part: m.part, o: r.o, h: m.at || r.h, n: m.n, nh: m.nh }); return;
    }
    if (m.t === 'puff') { this.raw({ t: 'fx', k: 'puff', v: m.p, s: m.snd }); return; }
    if (m.t === 'kick' || m.t === 'splits') { this.raw({ t: 'fx', k: m.t }); return; }
    if (m.t === 'dance') this.raw({ t: 'fx', k: 'dance', v: m.on ? 1 : 0 });
  }   // everything else (noise, work, spar, mission talk) means nothing here
  close() { clearTimeout(this.timer); const w = this.ws; this.ws = null; this.status = 'offline'; if (w) try { w.close(); } catch (e) { /* closed */ } }
}

export const PVP_METHODS = {
  // ---------- getting in ----------
  async pvpFind(quick) {
    if (this.mp) return; const M = this.menu; M.status = quick ? 'FINDING YOU A MATCH...' : 'OPENING YOUR MATCH...'; M.draw(); let r = null, code = null;
    try { r = await fetch('/api/pvp/quick' + (this.fullGame() ? '' : '?free=1'), { cache: 'no-store' }); if (r && r.ok) code = (await r.json()).code; } catch (e) { r = null; }
    if (this.mp || M.page !== 'pvp') return; if (!r || !r.ok) { M.status = 'NO CONNECTION - TRY AGAIN'; M.draw(); return; }
    this.pvpConnect(quick && /^[A-Z0-9]{4}$/.test(code || '') ? code : newCode(this.r), !quick, quick);
  },
  pvpConnect(code, priv = false, auto = false) {   // priv: a custom match, for those with its code; auto: PLAY NOW, which starts by itself
    if (this.mp) return; this.net.close(); this.dropRemotes(); const N = new PvpNet(this), V = this.mp = { net: N, coop: this.net, code, slot: -1, phase: 'lobby', cfg: { mode: 'teams', map: 'cave' }, next: null, pl: new Map(), score: [0, 0], left: 0, back: 0, safe: false, host: false, win: null, inMap: false, want: null, hero: this.heroId, alive: 0, low: 0, down: false, z: [], give: 0, custom: priv, auto }; this.net = N;
    if (!this.pvpHeroOk(this.heroId)) this.setHero(START_HEROES[0]); this.menu.status = 'JOINING ' + code + '...'; this.menuPvp();
    N.connect(code, () => ({ hero: this.morphFrom || this.heroId, paid: this.fullGame(), ...(priv || V.custom ? { priv: 1 } : {}), ...(V.inMap ? { resume: V.cfg } : {}) }));
  },
  pvpHeroOk(id) { return this.prog.heroOpen(id) && (this.fullGame() || START_HEROES.includes(id)); },
  pvpLeave(msg = '') {
    const V = this.mp; if (!V) return; this.mp = null; V.net.close(); this.net = V.coop; this.paused = false; if (this.morphFrom) this.setHero(this.morphFrom, true); this.morphFrom = null; this.dropRemotes(); this.pvpZonesDrop();
    if (this.mode !== 'dojo') this.enterDojo(); this.menu.status = msg; this.menuPvp(); if (msg) this.say(msg);
  },
  // the match starts (or is on already): the map, then tell the server you're in
  async pvpEnter() {
    const V = this.mp; if (V.inMap || V.entering) return; V.entering = true; this.dropRemotes(); if (this.movesBoard) this.movesBoard.show(false);
    const id = PVP_MAPS[V.cfg.map] ? V.cfg.map : 'cave'; await this.enterMission(1, id); V.entering = false; if (this.mp !== V) { if (this.mode === 'mission' && !this.mp) this.enterDojo(); return; } if (this.mode !== 'mission') return this.pvpLeave('THE MAP DID NOT LOAD - TRY AGAIN');
    if (V.phase === 'lobby') { this.enterDojo(); this.menuPvp(); return; }   // the host called it off meanwhile
    if (PVP_MAPS[V.cfg.map] && V.cfg.map !== id) return this.pvpEnter();   // the next round moved on to another map while this one loaded
    V.map = id; V.inMap = true; this.steps.step('pvp'); this.mission.enemies = Array.from({ length: PVP.max }, (_, i) => ({ id: i, pos: [0, -50, 0], yaw: 0, alive: false, state: 'off', model: 'thug', pvp: true, deadT: 0 })); this.p.alive = false; V.net.raw({ t: 'ready', map: V.map });
  },
  // what your powers are doing, for the server's own count of them
  pvpFlags() {
    let f = 0; const H = this.hero; if (this.invulnT > 0) f |= F.guard; if (this.abil.stopping || (H.runProof && this.abil.sprinting)) f |= F.noBullets; if (this.blockArm && this.blockArm()) f |= F.block; if (this.swordOut && this.edge && this.edge.fast > 0) f |= F.swing; if (this.danceT > 0 && this.danceE > 0.55) f |= F.dance; return f;
  },

  // ---------- what the server says ----------
  pvpReceive(m) {
    const V = this.mp; if (!V) return;
    if (m.t === 'welcome') { const again = V.slot >= 0; V.slot = m.slot; V.net.id = 's' + m.slot; if (again) { this.dropRemotes(); this.say('RECONNECTED'); } if (V.inMap) V.net.raw({ t: 'ready', map: V.map }); return; }
    if (m.t === 'roster') return this.pvpRoster(m);
    if (m.t !== 'w' || !V.inMap || this.mode !== 'mission') return;
    const now = performance.now(), was = V.back; V.left = m.c; V.alive = m.a; V.back = m.r; V.safe = !!m.s; V.low = m.d || 0; V.left_ = m.o || 0; if (m.S) V.score = m.S; if (m.z) V.z = m.z; V.net.peers.clear();
    for (const [s, p] of m.p) { if (s === V.slot) continue; const id = 's' + s; let r = this.remotes.get(id); if (!r) this.remotes.set(id, r = { id, show: null, slot: s }); r.pvpSlot = s; const P = openPose(p, !!(m.a >> s & 1)), Q = V.pl.get(s); if (P.dgk && Q && this.pvpFoe(s)) { P.hk = P.dgk; r.fake = true; } else r.fake = false; r.pose = P; r.seen = now; }
    for (const r of this.remotes.values()) if (r.pose) { r.pose.alive = !!(m.a >> r.pvpSlot & 1); r.pvpDown = !!(V.low >> r.pvpSlot & 1); }
    for (const e of m.e) this.pvpEvent(e);
    if (this.p.alive || V.down) { this.p.hp = m.h; this.bleeding = !!m.b; } if (!this.p.alive && m.r && m.r !== was) this.say(`BACK IN ${m.r}`);
  },
  pvpRoster(m) {
    const V = this.mp, was = V.phase; Object.assign(V, { free: !!m.free, custom: !!m.custom, phase: m.phase, cfg: m.cfg, next: m.next, left: m.left, score: m.score, host: m.host === V.slot, win: m.win });
    V.pl = new Map(m.pl.map(([slot, id, hero, team, bot, k, d, ready, a]) => [slot, { slot, id, hero, team, bot: !!bot, k, d, a: a || 0, ready: !!ready }]));
    for (const [id, r] of [...this.remotes]) if (r.pvpSlot !== undefined && (!V.pl.has(r.pvpSlot) || (r.pvpId && r.pvpId !== V.pl.get(r.pvpSlot).id))) { this.dropRemoteVisual(r); this.pvpMarkDrop(r); this.remotes.delete(id); } else if (r.pvpSlot !== undefined) r.pvpId = V.pl.get(r.pvpSlot).id;
    if (m.phase !== 'lobby' && V.inMap && PVP_MAPS[m.cfg.map] && m.cfg.map !== V.map) { V.inMap = false; this.paused = false; this.say('NEXT MAP: ' + PVP_MAPS[m.cfg.map].name); }   // the host picked another map for this round
    if (m.phase !== 'lobby' && !V.inMap) { this.pvpEnter(); return; }
    if (m.phase === 'lobby' && V.auto && V.host) { V.auto = false; V.net.raw({ t: 'start' }); this.menu.status = 'STARTING...'; this.menu.draw(); return; }   // PLAY NOW opened this one: straight in
    if (m.phase === 'lobby') { if (V.inMap) { V.inMap = false; this.dropRemotes(); this.enterDojo(); this.menuPvp(); this.say('BACK TO THE LOBBY'); } else if (!V.entering && this.mode === 'dojo' && this.menu.page === 'pvp') { this.menu.status = ''; this.menuPvp(); } return; }
    if (was !== m.phase) {
      if (m.phase === 'play') { this.menuPvpClose(); this.say(V.cfg.mode === 'teams' ? `YOU ARE ${PVP.teams[this.pvpTeam()]} - TAKE AND HOLD THE AREAS` : `EVERYONE FOR THEMSELVES - FIRST TO ${PVP.modes.ffa.score}`); this.sfx.play('power_1', null, 0.8); }
      else if (m.phase === 'end') this.menuPvpEnd(); else if (m.phase === 'warm') { this.menuPvpClose(); this.say('NEXT ROUND STARTING'); }
    }
    if (this.menu.visible && this.menu.page === 'pvpscore') this.menuPvpScore();
  },
  pvpTeam() { const q = this.mp.pl.get(this.mp.slot); return q ? q.team : 0; },
  pvpFoe(s) { const V = this.mp, q = V.pl.get(s); return !!q && s !== V.slot && (V.cfg.mode === 'ffa' || q.team !== this.pvpTeam()); },
  pvpName(s) { const V = this.mp, q = V.pl.get(s); if (!q) return 'SOMEONE'; const n = (HEROES[q.hero] || {}).name || 'HERO'; return s === V.slot ? 'YOU' : n + (q.bot ? ' (BOT)' : ' P' + (s + 1)); },
  pvpEvent(e) {
    const V = this.mp, me = V.slot, k = e[0], r = s => this.remotes.get('s' + s), at = s => { const q = r(s); return q && q.pose ? q.pose.b.slice(0, 3) : this.headWorld(); };
    if (k === 'shot') { if (e[1] === me) return; this.shotFx(e[2], e[3], e[4], false); const q = V.pl.get(e[1]), G = q && gunOf(HEROES[q.hero], e[4]); this.sfx.play(e[4] === 'dart' ? 'snip_1' : (G || WEAPONS.rifle).sound, e[2], e[5] ? 0.2 : 0.9); }
    else if (k === 'fx') { if (e[1] === me) return; const q = r(e[1]);
      if (e[2] === 'kick') { if (q && q.show && q.show.c && q.show.c.kickLeg) q.show.c.kickLeg(); } else if (e[2] === 'splits') { if (q) q.splitT = 0; } else if (e[2] === 'dance') this.remoteDance('s' + e[1], !!e[3]);
      else if (e[2] === 'puff' && Array.isArray(e[3])) { this.smokeAt(e[3], 2.6, 0.45); if (/^(kick_[12]|impact_[1-4])$/.test(e[4])) this.sfx.play(e[4], e[3], 0.9); } }
    else if (k === 'spawn') { if (e[1] === me) this.pvpSpawn(e[2], e[3]); else { const q = r(e[1]); if (q) { q.s = null; if (q.pose) q.pose.b = [...e[2], e[3]]; } } }
    else if (k === 'back') { this.p.body = e[1].slice(); this.p.feet = e[1].slice(); this.p.air = 0; this.p.vy = 0; this.placeRig(true); }
    else if (k === 'hurt') { const I = this.input, p = at(e[2]); this.sfx.play(['hurt_1', 'hurt_2', 'hurt_3'], null, 0.8); I.haptic(I.L, 0.9, 80); I.haptic(I.R, 0.9, 80); if (e[3] === 'm') this.sfx.play(['impact_1', 'impact_2'], p, 0.9); }
    else if (k === 'hit') { this.sfx.play('click', this.headWorld(), 0.55); this.input.haptic(this.gunHand, 0.5, 30); if (this.abil.disguised) this.dropDisguise('DISGUISE BLOWN'); }
    else if (k === 'held') { const mine = e[1] === me; if (e[2] === 'block' && mine) { const sd = this.blockArm(); if (sd) this.useBlock(sd); } else this.sfx.play('impact_3', mine ? this.headWorld() : at(e[1]), 0.7); if (!mine && !(this.heldSaid > performance.now())) { this.heldSaid = performance.now() + 2500; this.say({ safe: 'HE JUST CAME IN - UNTOUCHABLE', guard: 'UNTOUCHABLE', bullets: 'BULLETS DON\'T REACH HIM', sword: 'HIS SWORD STOPPED IT', block: 'BLOCKED' }[e[2]] || 'BLOCKED'); } }
    else if (k === 'down') {   // teams: out of health, on the ground: a teammate can bring him back
      const [, v, by] = e; if (v === me) { V.down = true; V.give = 0; this.p.hp = PVP.down.hp; this.p.alive = false; this.bleeding = false; if (this.danceT > 0) { this.danceT = 0; this.danceSend(false); } if (this.abil.disguised) this.abil.breakDisguise(); this.say((by >= 0 ? this.pvpName(by) + ' PUT YOU DOWN' : 'YOU ARE DOWN') + ' - A TEAMMATE CAN REVIVE YOU'); this.sfx.play('impact_2', this.headWorld(), 1); }
      else { const q = r(v); if (q) { q.pvpDown = true; q.revive = 0; if (q.pose) q.pose.alive = false; } if (by === me) { this.say(this.pvpName(v) + ' IS DOWN'); this.sfx.play('ok', this.headWorld(), 0.5); } else { this.sfx.play(['hurt_1', 'hurt_2'], at(v), 0.6); if (!this.pvpFoe(v) && this.p.alive && dist(at(v), this.headWorld()) < 45) this.say(this.pvpName(v) + ' NEEDS A REVIVE'); } }
    }
    else if (k === 'rev') this.say(this.pvpName(e[1]) + ' IS REVIVING YOU');
    else if (k === 'up') { const [, v, by] = e, Q = V.pl.get(by); if (Q) Q.a++; if (v === me) { V.down = false; this.p.alive = true; this.p.hp = Math.ceil(this.maxHp * PVP.down.back); this.say('BACK ON YOUR FEET'); this.sfx.play('power_1', null, 0.6); } else { const q = r(v); if (q) q.pvpDown = false; if (by === me) { this.say('TEAMMATE REVIVED'); this.sfx.play('ok', this.headWorld(), 0.6); } } }
    else if (k === 'zone') { const [, i, own, by] = e, L = 'ABC'[i], my = by === this.pvpTeam(); if (V.z[i]) V.z[i][0] = own; if (own >= 0) { this.say(my ? `AREA ${L} IS YOURS` : `${PVP.teams[by]} TOOK AREA ${L}`); this.sfx.play(my ? 'power_1' : 'power_2', null, 0.7); } else if (!my) this.say(`YOU'RE LOSING AREA ${L}`); }
    else if (k === 'kill') {
      const [, v, by] = e, q = V.pl.get(v), K = V.pl.get(by); if (q) q.d++; if (K) K.k++;
      if (v === me) { V.down = false; this.p.hp = 0; this.p.alive = false; this.bleeding = false; if (this.danceT > 0) { this.danceT = 0; this.danceSend(false); } if (this.abil.disguised) this.abil.breakDisguise(); this.say(K ? this.pvpName(by) + ' GOT YOU' : 'YOU BLED OUT'); this.sfx.play('impact_2', this.headWorld(), 1); }
      else if (by === me) { this.onEvent({ t: 'kill', e: v, by: V.net.id }); this.say('YOU GOT ' + this.pvpName(v)); const H = HEROES[this.morphFrom || this.heroId]; if (H.unkillable || H.power) this.say('+' + PVP.heal + ' HEALTH'); this.sfx.play('ok', this.headWorld(), 0.6); }   // (his rounds, health and power for a kill: the same as for a terrorist)
      else this.sfx.play(['hurt_1', 'hurt_2'], at(v), 0.6);
    }
  },
  // you, back on your feet: full health, full guns, powers ready
  pvpSpawn(at, yaw) {
    const V = this.mp; V.down = false; V.give = 0; if (this.morphFrom) { const b = this.morphFrom; this.morphFrom = null; this.setHero(b, true); } if (V.want && V.want !== this.heroId) this.setHero(V.want); if (this.movesBoard && !this.paused) this.movesBoard.show(false); V.want = null; this.morphT = 0; this.morphCool = 0;
    this.p.body = at.slice(); this.p.feet = at.slice(); this.p.air = 0; this.p.vy = 0; this.p.pitch = 0; const off = this.headYaw() - this.p.yaw; this.p.yaw = yaw - off; this.p.alive = true; this.p.hp = this.startHp; this.bleeding = false; this.crouched = false; this.climb = null;
    this.abil = new Abilities(this.heroId); for (const G of Object.values(this.guns)) G.reset(); if (this.dual && this.dual.G) this.dual.G.reset(); this.pool = this.hero.pool || 0; this.power = this.hero.power ? this.hero.power.time : null; this.splitT = null; this.invulnT = 0; this.dpArmed = null; this.dpCool = 0; this.danceT = 0; this.danceCool = 0; this.grab = null; this.blockCool = { L: 0, R: 0 }; this.kickLand = null; this.blinkT = 0.15;
    this.placeRig(true); this.sfx.play('power_1', at, 0.5);
  },

  // ---------- every frame ----------
  pvpTick(dt) {
    const V = this.mp; if (!V || !V.inMap || this.mode !== 'mission' || !this.mission) return; V.left = Math.max(0, V.left - dt); const E = this.mission.enemies, head = this.headWorld(), on = V.phase === 'play';
    for (const e of E) { const r = this.remotes.get('s' + e.id), P = r && r.pose; e.lie = !!(r && r.pvpDown && P && !P.alive); e.alive = !!(on && P && (P.alive || e.lie) && this.pvpFoe(e.id)); e.lieYaw = r ? r.crawlYaw : 0; e.state = e.alive ? 'alert' : 'off'; if (P) { e.pos = P.b.slice(0, 3); const f = qrot(P.h.slice(3, 7), [0, 0, -1]); e.yaw = Math.atan2(-f[0], -f[2]); } }
    // down: hold the trigger to give up and come back at a base
    if (V.down && on) { const I = this.input, was = V.give; V.give = I.xr && I.down(this.gunHand, 'trigger') && !this.paused && !this.menuActive() ? V.give + dt : 0; if (V.give > 1.5 && was <= 1.5) V.net.raw({ t: 'giveup' }); }
    this.pvpZones(dt);
    // your side: a coloured diamond over each head (an enemy Ethan Prey dressed as one of yours has one too). Free for all: none
    for (const r of this.remotes.values()) {
      const P = r.pose, show = !!(P && P.alive && V.cfg.mode === 'teams' && (!this.pvpFoe(r.pvpSlot) || r.fake)); if (!show) { if (r.mark) setActive(r.mark, false); continue; }
      if (!r.mark || r.markRoot !== this.levelRoot || r.markTeam !== this.pvpTeam()) { this.pvpMarkDrop(r); r.mark = this.gfx.draw(this.levelRoot, this.pvpGeo || (this.pvpGeo = new Geo().box([-0.09, -0.09, -0.09], [0.09, 0.09, 0.09], 1)), this.pvpMat(this.pvpTeam()), 'pvp-mark'); r.markRoot = this.levelRoot; r.markTeam = this.pvpTeam(); }
      const at = [P.b[0], (r.s ? r.s[1] : P.h[1]) + 0.42, P.b[2]], k = Math.max(1, dist(at, head) / 14); setActive(r.mark, true); r.mark.setPositionWorld(at); r.mark.setRotationWorld(qyaw(performance.now() / 700)); r.mark.setScalingLocal([k, k, k]);
    }
  },
  // ---------- the areas: a ring of short posts of light and a letter over it, in its owner's colour (white: nobody's), blinking while both sides are in it ----------
  pvpZones(dt) {
    const V = this.mp, D = this.levelDef, L = V.cfg.mode === 'teams' && D && D.zones; if (!L) { if (V.zo) this.pvpZonesDrop(); return; }
    if (!V.zo || V.zo.root !== this.levelRoot) {
      V.zo = { root: this.levelRoot, t: 0, L: L.map((z, i) => {
        const ring = new Geo(), N = 36; for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, x = z[0] + Math.cos(a) * z[3], q = z[2] + Math.sin(a) * z[3], y = this.world.ground(x, q, z[1] + 1.4); if (Math.abs(y - z[1]) < 1.8 && !this.world.blockedAt(x, q, y, 0.05, 0.5)) ring.box([x - 0.05, y - 0.05, q - 0.05], [x + 0.05, y + 0.32, q + 0.05], 1); }
        const s = D.zoneSign || [3.4, 0.9], g = new Geo(), B = (x0, y0, x1, y1) => g.box([x0 * s[1], y0 * s[1], -0.06], [x1 * s[1], y1 * s[1], 0.06], 1);   // block letters, 1 x 1.4
        if (i === 0) { B(-0.5, -0.7, -0.26, 0.7); B(0.26, -0.7, 0.5, 0.7); B(-0.26, 0.46, 0.26, 0.7); B(-0.26, -0.12, 0.26, 0.12); } else if (i === 1) { B(-0.5, -0.7, -0.26, 0.7); B(-0.26, 0.46, 0.36, 0.7); B(-0.26, -0.12, 0.36, 0.12); B(-0.26, -0.7, 0.36, -0.46); B(0.26, 0.12, 0.5, 0.52); B(0.26, -0.52, 0.5, -0.12); } else { B(-0.5, -0.7, -0.26, 0.7); B(-0.26, 0.46, 0.5, 0.7); B(-0.26, -0.7, 0.5, -0.46); }
        const o = this.gfx.draw(this.levelRoot, ring, this.pvpMat(2), 'pvp-zone'), n = this.gfx.draw(this.levelRoot, g, this.pvpMat(2), 'pvp-letter'); n.setPositionWorld([z[0], z[1] + s[0], z[2]]); return { o, n, at: z.slice(0, 3), r: z[3], own: -1 }; }) };
    }
    const O = V.zo, head = this.headWorld(); O.t += dt; O.L.forEach((q, i) => {
      const S = V.z[i] || [-1, 0, 0]; if (q.own !== S[0]) { q.own = S[0]; for (const o of [q.o, q.n]) for (const m of o.getComponents('mesh')) m.material = this.pvpMat(S[0] < 0 ? 2 : S[0]); }
      const on = !S[2] || O.t % 0.5 < 0.32; setActive(q.o, on); const at = q.n.getPositionWorld([0, 0, 0]), d = distXZ(at, head), k = Math.max(1, Math.min(3.5, d / 22)); setActive(q.n, on && d > 1.5); q.n.setRotationWorld(qyaw(yawOf(norm(sub([head[0] || 0.001, 0, head[2]], [at[0], 0, at[2]]))) + Math.PI)); const s = D.zoneSign ? 1 : k; q.n.setScalingLocal([s, s, s]);
    });
  },
  pvpZonesDrop() { const O = this.mp && this.mp.zo; if (this.mp) this.mp.zo = null; if (O && O.root === this.levelRoot) for (const q of O.L) for (const o of [q.o, q.n]) try { o.destroy(); } catch (e) { /* went with the map */ } },
  // the area you're standing in (the bar at the top of your view)
  pvpZoneBar() {
    const V = this.mp, L = this.levelDef && this.levelDef.zones; if (!V || !V.inMap || V.phase !== 'play' || V.cfg.mode !== 'teams' || !L || !this.p.alive) return null; const b = this.p.body, i = L.findIndex(z => distXZ(z, b) < z[3] && Math.abs(z[1] - b[1]) < 2.2); if (i < 0) return null;
    const [own, v, hot] = V.z[i] || [-1, 0, 0], me = this.pvpTeam(), f = v / 100 * (me ? 1 : -1); return { label: 'AREA ' + 'ABC'[i], icon: 'area', color: hot ? '#ffd040' : f >= 0 ? (me ? '#4a90ff' : '#ff5040') : me ? '#ff5040' : '#4a90ff', frac: Math.abs(f), state: hot || own !== me ? 'on' : 'ready' };
  },
  pvpMat(t) { this.pvpMats = this.pvpMats || []; if (!this.pvpMats[t]) { this.pvpMats[t] = this.gfx.glow(SIDE[t] || [0.95, 0.95, 0.9, 1]); if (this.fog) Gfx.set(this.pvpMats[t], 'fogColor', [0, 0, 0, 0]); } return this.pvpMats[t]; },
  pvpMarkDrop(r) { if (r.mark && r.markRoot === this.levelRoot) try { r.mark.destroy(); } catch (e) { /* went with the map */ } r.mark = null; },
  pvpLines(ammo) {
    const V = this.mp, me = V.pl.get(V.slot) || { k: 0, d: 0 }, t = this.pvpTeam(), top = Math.max(0, ...[...V.pl.values()].filter(q => q.slot !== V.slot).map(q => q.k)), hp = `HP ${Math.max(0, Math.round(this.p.hp))}`;
    if (!V.inMap) return ['PVP']; const head = V.phase === 'warm' ? `STARTS IN ${Math.ceil(V.left)}` : V.phase === 'end' ? 'ROUND OVER' : clock(V.left);
    return [`${head}  ${this.p.alive ? hp + (V.safe ? ' SAFE' : '') : V.down ? `DOWN ${V.left_}S  ${hp}` : 'OUT'}`, V.cfg.mode === 'teams' ? `${PVP.teams[t]} ${V.score[t]} - ${V.score[1 - t]} ${PVP.teams[1 - t]}   K ${me.k} D ${me.d}` : `KILLS ${me.k}  DEATHS ${me.d}  BEST ${top}`, ...(V.down ? ['HOLD TRIGGER: GIVE UP'] : V.cfg.mode === 'teams' && this.levelDef && this.levelDef.zones ? [this.levelDef.zones.map((z, i) => `${'ABC'[i]} ${(V.z[i] || [-1])[0] < 0 ? 'FREE' : V.z[i][0] === t ? 'OURS' : 'THEIRS'} ${Math.round(distXZ(z, this.p.body))}M`).join('  ')] : []), ammo, ...this.abil.labelLines()];
  },

  // ---------- menus ----------
  menuPvp() {
    const M = this.menu, V = this.mp; M.page = 'pvp'; M.title = 'PVP'; this.hidePreview(); M.info = [V && V.cfg.mode === 'teams' ? 'TAKE AND HOLD AREAS A, B AND C. DOWN? A TEAMMATE HOLDS GRIP ON YOU TO REVIVE' : !V ? 'PLAY NOW: 16 IN THE MATCH, BOTS IN THE EMPTY PLACES. CUSTOM: PLAY IT YOUR WAY WITH FRIENDS' : 'HEROES KEEP ALL THEIR POWERS', `HERO: ${this.hero.name}  (CHANGE HIM IN THE DOJO OR WHILE YOU PLAY)`];
    if (!V || V.slot < 0) { M.sub = V ? 'CONNECTING...' : 'TEAMS: HOLD THE AREAS   -   OR FREE FOR ALL'; M.setItems(V ? [{ id: 'pvp:leave', label: 'CANCEL' }] : [{ id: 'pvp:quick', label: 'PLAY NOW', note: this.fullGame() ? '16 PLAYERS, A NEW MAP EVERY ROUND' : 'A FULL MATCH OF 16', big: true }, { id: 'pvp:new', label: 'CUSTOM MATCH', note: 'PICK PLAYERS, BOTS, MAP, MODE' }, { id: 'pvp:join', label: 'JOIN WITH A CODE' }, ...(this.fullGame() ? [] : [{ id: 'fullgame', label: 'UNLOCK 3 MORE MAPS', note: (this.unlock ? this.unlock.price : 'US$14.99') + '  -  AND 6 HEROES, 5 MISSIONS' }]), { id: 'main', label: '< BACK' }]); M.draw(); return; }
    const P = [...V.pl.values()], H = P.filter(q => !q.bot), h = V.host, R = PVP.modes[V.cfg.mode]; M.sub = `MATCH ${V.code}  -  ${H.length} ${H.length === 1 ? 'PLAYER' : 'PLAYERS'}, ${P.length - H.length} BOTS${h ? '  -  YOU ARE HOST' : ''}`;
    M.setItems([{ id: 'pvp:start', label: h ? 'START' : 'WAITING FOR THE HOST', note: !h ? '' : P.length < 2 ? 'WAITING FOR A FRIEND, OR TURN BOTS ON' : 'EVERYONE GOES TO THE MAP', disabled: !h || P.length < 2 }, { id: 'pvp:map', label: 'MAP: ' + PVP_MAPS[V.cfg.map].name, note: !this.fullGame() ? 'MORE MAPS WITH THE FULL GAME' : V.free ? 'THE CAVE ONLY: SOMEONE HERE HAS THE FREE GAME' : 'CHANGE MAP', disabled: !h || V.free || !this.fullGame() }, { id: 'pvp:mode', label: 'MODE: ' + R.name, note: `${R.goal}: FIRST TO ${R.score}, ${R.time / 60} MINUTES`, disabled: !h },
      ...(V.custom ? [{ id: 'pvp:size', label: 'PLAYERS: ' + (V.cfg.mode === 'teams' ? `${V.cfg.size / 2} V ${V.cfg.size / 2}` : V.cfg.size), half: true, disabled: !h }, { id: 'pvp:bots', label: 'BOTS: ' + (V.cfg.bots ? 'ON' : 'OFF'), half: true, disabled: !h }] : []),
      ...(V.cfg.mode === 'teams' ? [{ id: 'pvp:team', label: 'YOUR TEAM: ' + PVP.teams[this.pvpTeam()], note: 'CHANGE SIDES' }] : []), { id: 'noop', label: 'CODE: ' + V.code, note: H.map(q => this.pvpName(q.slot)).slice(0, 4).join(', ') + (H.length > 4 ? ' +' + (H.length - 4) : ''), disabled: true }, { id: 'pvp:leave', label: 'LEAVE' }]); M.draw();
  },
  menuPvpFrames() { const M = this.menu; M.page = 'pvpframes'; M.title = 'FRAME TEST'; M.sub = 'YOU ALONE WITH UP TO 15 HEROES: 75 SECONDS A MAP'; M.info = []; M.setItems([...Object.entries(PVP_MAPS).map(([k, m]) => ({ id: 'go:' + k, label: m.name })), { id: 'dev', label: '< BACK' }]); M.draw(); },   // (only from DEV, behind the PIN)
  menuPvpPause() {
    const M = this.menu, V = this.mp, n = V.next || V.cfg, h = V.host; M.page = 'pause'; M.title = 'PVP'; M.sub = 'THE MATCH KEEPS RUNNING  -  CODE ' + V.code; M.info = [];
    M.setItems([{ id: 'resume', label: 'RESUME' }, { id: 'pvp:heroes', label: 'CHANGE HERO', note: V.want ? 'NEXT: ' + HEROES[V.want].name : 'WHEN YOU COME BACK' }, { id: 'pvp:score', label: 'SCORES', half: true }, { id: 'moves', label: 'HERO\'S MOVES', half: true },
      ...(h ? [...(V.custom ? [{ id: 'pvp:map', disabled: V.free || !this.fullGame(), label: 'NEXT ROUND: ' + (PVP_MAPS[n.map] || PVP_MAPS.cave).name }] : []), { id: 'pvp:mode', label: 'NEXT ROUND: ' + PVP.modes[n.mode].name }, ...(V.custom ? [{ id: 'pvp:size', label: 'NEXT: ' + n.size + ' PLAYERS', half: true }, { id: 'pvp:bots', label: 'NEXT: BOTS ' + (n.bots ? 'ON' : 'OFF'), half: true }, { id: 'pvp:lobby', label: 'ALL TO THE LOBBY', half: true }] : [])] : []), { id: 'pvp:leave', label: 'LEAVE THE MATCH', half: true }]); M.draw();
  },
  menuPvpHeroes() {
    const M = this.menu, V = this.mp; M.page = 'pvpheroes'; M.title = 'CHANGE HERO'; M.sub = 'FROM THE NEXT TIME YOU COME BACK'; M.info = [];
    M.setItems([...Object.keys(HEROES).filter(k => this.pvpHeroOk(k)).map(k => ({ id: 'pvp:h:' + k, label: HEROES[k].name, note: k === V.want ? 'NEXT' : k === (this.morphFrom || this.heroId) ? 'NOW' : maxHp(HEROES[k]) + ' HEALTH' })), { id: 'pvp:pause', label: '< BACK' }]); M.draw();
  },
  pvpBoard() { return [...this.mp.pl.values()].sort((a, b) => this.mp.cfg.mode === 'teams' ? b.k + b.a - a.k - a.a || a.d - b.d : b.k - a.k || a.d - b.d); },
  pvpRows(n) { const V = this.mp; return this.pvpBoard().slice(0, n).map((q, i) => ({ id: 'noop', label: `${i + 1}. ${this.pvpName(q.slot)}`, note: `${V.cfg.mode === 'teams' ? PVP.teams[q.team] + '   ' : ''}${q.k} KILLS   ${q.d} DEATHS${V.cfg.mode === 'teams' ? `   ${q.a} HELP` : ''}`, disabled: q.slot !== V.slot })); },
  menuPvpScore() { const M = this.menu, V = this.mp; M.page = 'pvpscore'; M.title = 'SCORES'; M.sub = V.cfg.mode === 'teams' ? `RED ${V.score[0]}  -  BLUE ${V.score[1]}   (FIRST TO ${PVP.modes.teams.score})` : 'FIRST TO ' + PVP.modes.ffa.score; M.info = []; M.setItems([...this.pvpRows(8), { id: 'pvp:pause', label: '< BACK' }]); M.draw(); },
  menuPvpEnd() {
    const M = this.menu, V = this.mp, w = V.win; M.page = 'pvpend'; const mine = w && (w.team !== undefined ? w.team === this.pvpTeam() : w.slot === V.slot);
    M.title = !w ? 'A DRAW' : w.team !== undefined ? (mine ? 'YOUR TEAM WINS' : PVP.teams[w.team] + ' WINS') : mine ? 'YOU WIN' : this.pvpName(w.slot) + ' WINS'; M.sub = (V.cfg.mode === 'teams' ? `RED ${V.score[0]}  -  BLUE ${V.score[1]}   ` : '') + `${V.next && PVP_MAPS[V.next.map] && V.next.map !== V.cfg.map ? 'NEXT: ' + PVP_MAPS[V.next.map].name + ' IN' : 'NEXT ROUND IN'} ${PVP.end} SECONDS`; M.info = [];
    M.setItems([...this.pvpRows(7), { id: 'pvp:leave', label: 'LEAVE THE MATCH' }]); M.draw(); this.menuFront(); M.show(true); this.sfx.play(mine ? 'ok' : 'power_2', null, 0.8);
  },
  menuPvpClose() { if (this.menu.visible && this.mode === 'mission' && !this.paused) this.menu.show(false); else if (this.menu.page === 'pvpend') { this.menu.show(false); this.paused = false; } },
  pvpPick(id) {
    const V = this.mp, k = id.slice(4), N = V && V.net, step = (L, v) => L[(L.indexOf(v) + 1) % L.length];
    if (id === 'pvp') { this.menu.status = ''; this.menuPvp(); } else if (k === 'quick') this.pvpFind(true); else if (k === 'new') this.pvpFind(false); else if (k === 'frames') { if (this.devOk) this.menuPvpFrames(); }
    else if (k === 'join') { this.joinPvp = true; this.joinCode = ''; this.menuJoin(); } else if (!V) return;
    else if (k === 'leave') this.pvpLeave(); else if (k === 'start') { this.menu.status = 'STARTING...'; this.menu.draw(); N.raw({ t: 'start' }); } else if (k === 'team') N.raw({ t: 'team' }); else if (k === 'lobby') N.raw({ t: 'lobby' });
    else if (['mode', 'map', 'size', 'bots'].includes(k)) { const c = { ...(V.phase === 'lobby' ? V.cfg : V.next || V.cfg) }; if (k === 'mode') c.mode = step(Object.keys(PVP.modes), c.mode); else if (k === 'map') c.map = step(Object.keys(PVP_MAPS), c.map); else if (k === 'bots') c.bots = !c.bots; else { const fit = PVP.sizes.filter(q => q >= [...V.pl.values()].filter(p => !p.bot).length); c.size = step(fit, c.size); } N.raw({ t: 'cfg', ...c }); if (V.phase !== 'lobby') { V.next = c; this.menuPvpPause(); } else { V.cfg = c; this.menuPvp(); } }
    else if (k === 'score') this.menuPvpScore(); else if (k === 'pause') this.menuPvpPause(); else if (k === 'heroes') this.menuPvpHeroes();
    else if (k.startsWith('h:') && this.pvpHeroOk(k.slice(2))) { const h = k.slice(2); V.want = h; N.raw({ t: 'hero', hero: h }); this.say('NEXT TIME: ' + HEROES[h].name); this.menuPvpHeroes(); }
  },
};
