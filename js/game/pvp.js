// PvP on the headset (22 Dec, Jordan; under the dev lock: DEV > PVP). The server runs the match (js/game/pvpmatch.js, worker/match.js); this
// connects to it and fits it to the game as it is. Two tricks keep every hero's powers working unchanged:
//  - PvpNet stands in for the co-op connection (game.net): same calls, but a hit goes to the server as a claim it checks
//  - every other player also stands in the mission as an "enemy" (mission.enemies[slot]), so guns, fists, claws, swords, darts and
//    Policebot's lock find them as they find terrorists; one who's down, on your side or not there is simply not alive
// PVP_METHODS are mixed into Game (game.js), so `this` is the game.
import { HEROES, Abilities } from './heroes.js';
import { START_HEROES } from './progress.js';
import { PVP, F, packPose, openPose, maxHp, gunOf } from './pvpmatch.js';
import { newCode } from './net.js';
import { dist, qrot, qyaw } from './math.js';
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
    const ws = this.ws = new WebSocket(`${L.protocol === 'http:' ? 'ws' : 'wss'}://${L.host}/ws/pvp/${code}?k=${encodeURIComponent(store.get('devTicket', ''))}`);
    ws.onopen = () => { this.raw({ t: 'hello', ...this.hello() }); };
    ws.onmessage = ev => { if (this.ws !== ws) return; let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.t === 'welcome') { this.status = 'online'; this.tries = 0; } this.g.pvpReceive(m); };
    ws.onclose = ev => {
      if (this.ws !== ws) return; this.ws = null; const was = this.status;
      if ((was === 'online' || was === 'reconnecting') && ev.code !== 1013 && this.tries < 8) { this.status = 'reconnecting'; if (!this.tries++) this.g.say('CONNECTION LOST - RECONNECTING...'); clearTimeout(this.timer); this.timer = setTimeout(() => { if (this.status === 'reconnecting') this.connect(this.code, this.hello); }, 500 * Math.min(4, this.tries)); return; }
      this.status = 'offline'; this.g.pvpLeave(was === 'connecting' ? (ev.code === 1013 ? 'THAT MATCH IS FULL' : 'COULD NOT JOIN - TRY AGAIN') : 'LOST THE CONNECTION TO THE MATCH');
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
  // the server asks for the ticket the DEV PIN gives; a headset unlocked before PvP was made types the PIN once more
  async pvpFind(quick) {
    if (this.mp) return; const M = this.menu; M.status = quick ? 'LOOKING FOR A MATCH...' : 'OPENING A MATCH...'; M.draw(); let r = null, code = null;
    try { r = await fetch('/api/pvp/quick?k=' + encodeURIComponent(store.get('devTicket', '')), { cache: 'no-store' }); if (r && r.ok) code = (await r.json()).code; } catch (e) { r = null; }
    if (this.mp || M.page !== 'pvp') return; if (r && r.status === 403) { this.pinFor = 'pvp'; this.devPin = ''; M.status = 'TYPE THE PIN ONCE MORE FOR PVP'; this.menuDevLock(); return; } if (!r || !r.ok) { M.status = 'NO CONNECTION - TRY AGAIN'; M.draw(); return; }
    this.pvpConnect(quick && /^[A-Z0-9]{4}$/.test(code || '') ? code : newCode(this.r));
  },
  pvpConnect(code) {
    if (this.mp) return; this.net.close(); this.dropRemotes(); const N = new PvpNet(this), V = this.mp = { net: N, coop: this.net, code, slot: -1, phase: 'lobby', cfg: { mode: 'teams', fill: 8, map: 'cave' }, next: null, pl: new Map(), score: [0, 0], left: 0, back: 0, safe: false, host: false, win: null, inMap: false, want: null, hero: this.heroId, alive: 0 }; this.net = N;
    if (!this.pvpHeroOk(this.heroId)) this.setHero(START_HEROES[0]); this.menu.status = 'JOINING ' + code + '...'; this.menuPvp();
    N.connect(code, () => ({ hero: this.morphFrom || this.heroId, paid: this.fullGame(), ...(V.inMap ? { resume: V.cfg } : {}) }));
  },
  pvpHeroOk(id) { return this.prog.heroOpen(id) && (this.fullGame() || START_HEROES.includes(id)); },
  pvpLeave(msg = '') {
    const V = this.mp; if (!V) return; this.mp = null; V.net.close(); this.net = V.coop; this.paused = false; if (this.morphFrom) this.setHero(this.morphFrom, true); this.morphFrom = null; this.dropRemotes();
    if (this.mode !== 'dojo') this.enterDojo(); this.menu.status = msg; this.menuPvp(); if (msg) this.say(msg);
  },
  // the match starts (or is on already): the map, then tell the server you're in
  async pvpEnter() {
    const V = this.mp; if (V.inMap || V.entering) return; V.entering = true; this.dropRemotes(); if (this.movesBoard) this.movesBoard.show(false);
    const id = PVP_MAPS[V.cfg.map] ? V.cfg.map : 'cave'; await this.enterMission(1, id); V.entering = false; if (this.mp !== V) { if (this.mode === 'mission' && !this.mp) this.enterDojo(); return; } if (this.mode !== 'mission') return this.pvpLeave('THE MAP DID NOT LOAD - TRY AGAIN');
    if (V.phase === 'lobby') { this.enterDojo(); this.menuPvp(); return; }   // the host called it off meanwhile
    if (PVP_MAPS[V.cfg.map] && V.cfg.map !== id) return this.pvpEnter();   // the next round moved on to another map while this one loaded
    V.map = id; V.inMap = true; this.mission.enemies = Array.from({ length: PVP.max }, (_, i) => ({ id: i, pos: [0, -50, 0], yaw: 0, alive: false, state: 'off', model: 'thug', pvp: true, deadT: 0 })); this.p.alive = false; V.net.raw({ t: 'ready', map: V.map });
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
    const now = performance.now(), was = V.back; V.left = m.c; V.alive = m.a; V.back = m.r; V.safe = !!m.s; V.net.peers.clear();
    for (const [s, p] of m.p) { if (s === V.slot) continue; const id = 's' + s; let r = this.remotes.get(id); if (!r) this.remotes.set(id, r = { id, show: null, slot: s }); r.pvpSlot = s; const P = openPose(p, !!(m.a >> s & 1)), Q = V.pl.get(s); if (P.dgk && Q && this.pvpFoe(s)) { P.hk = P.dgk; r.fake = true; } else r.fake = false; r.pose = P; r.seen = now; }
    for (const r of this.remotes.values()) if (r.pose) r.pose.alive = !!(m.a >> r.pvpSlot & 1);
    for (const e of m.e) this.pvpEvent(e);
    if (this.p.alive) { this.p.hp = m.h; this.bleeding = !!m.b; } if (!this.p.alive && m.r && m.r !== was) this.say(`BACK IN ${m.r}`);
  },
  pvpRoster(m) {
    const V = this.mp, was = V.phase; Object.assign(V, { phase: m.phase, cfg: m.cfg, next: m.next, left: m.left, score: m.score, host: m.host === V.slot, win: m.win });
    V.pl = new Map(m.pl.map(([slot, id, hero, team, bot, k, d, ready]) => [slot, { slot, id, hero, team, bot: !!bot, k, d, ready: !!ready }]));
    for (const [id, r] of [...this.remotes]) if (r.pvpSlot !== undefined && (!V.pl.has(r.pvpSlot) || (r.pvpId && r.pvpId !== V.pl.get(r.pvpSlot).id))) { this.dropRemoteVisual(r); this.pvpMarkDrop(r); this.remotes.delete(id); } else if (r.pvpSlot !== undefined) r.pvpId = V.pl.get(r.pvpSlot).id;
    if (m.phase !== 'lobby' && V.inMap && PVP_MAPS[m.cfg.map] && m.cfg.map !== V.map) { V.inMap = false; this.paused = false; this.say('NEXT MAP: ' + PVP_MAPS[m.cfg.map].name); }   // the host picked another map for this round
    if (m.phase !== 'lobby' && !V.inMap) { this.pvpEnter(); return; }
    if (m.phase === 'lobby') { if (V.inMap) { V.inMap = false; this.dropRemotes(); this.enterDojo(); this.menuPvp(); this.say('BACK TO THE LOBBY'); } else if (!V.entering && this.mode === 'dojo' && this.menu.page === 'pvp') { this.menu.status = ''; this.menuPvp(); } return; }
    if (was !== m.phase) {
      if (m.phase === 'play') { this.menuPvpClose(); this.say(V.cfg.mode === 'teams' ? `YOU ARE ${PVP.teams[this.pvpTeam()]} - FIRST TO ${PVP.modes.teams.score}` : `EVERYONE FOR THEMSELVES - FIRST TO ${PVP.modes.ffa.score}`); this.sfx.play('power_1', null, 0.8); }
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
    else if (k === 'kill') {
      const [, v, by] = e, q = V.pl.get(v), K = V.pl.get(by); if (q) q.d++; if (K) { K.k++; if (V.cfg.mode === 'teams') V.score[K.team]++; }
      if (v === me) { this.p.hp = 0; this.p.alive = false; this.bleeding = false; if (this.danceT > 0) { this.danceT = 0; this.danceSend(false); } if (this.abil.disguised) this.abil.breakDisguise(); this.say(K ? this.pvpName(by) + ' GOT YOU' : 'YOU BLED OUT'); this.sfx.play('impact_2', this.headWorld(), 1); }
      else if (by === me) { this.onEvent({ t: 'kill', e: v, by: V.net.id }); this.say('YOU GOT ' + this.pvpName(v)); const H = HEROES[this.morphFrom || this.heroId]; if (H.unkillable || H.power) this.say('+' + PVP.heal + ' HEALTH'); this.sfx.play('ok', this.headWorld(), 0.6); }   // (his rounds, health and power for a kill: the same as for a terrorist)
      else this.sfx.play(['hurt_1', 'hurt_2'], at(v), 0.6);
    }
  },
  // you, back on your feet: full health, full guns, powers ready
  pvpSpawn(at, yaw) {
    const V = this.mp; if (this.morphFrom) { const b = this.morphFrom; this.morphFrom = null; this.setHero(b, true); } if (V.want && V.want !== this.heroId) this.setHero(V.want); if (this.movesBoard && !this.paused) this.movesBoard.show(false); V.want = null; this.morphT = 0; this.morphCool = 0;
    this.p.body = at.slice(); this.p.feet = at.slice(); this.p.air = 0; this.p.vy = 0; this.p.pitch = 0; const off = this.headYaw() - this.p.yaw; this.p.yaw = yaw - off; this.p.alive = true; this.p.hp = this.startHp; this.bleeding = false; this.crouched = false; this.climb = null;
    this.abil = new Abilities(this.heroId); for (const G of Object.values(this.guns)) G.reset(); if (this.dual && this.dual.G) this.dual.G.reset(); this.pool = this.hero.pool || 0; this.power = this.hero.power ? this.hero.power.time : null; this.splitT = null; this.invulnT = 0; this.dpArmed = null; this.dpCool = 0; this.danceT = 0; this.danceCool = 0; this.grab = null; this.blockCool = { L: 0, R: 0 }; this.kickLand = null; this.blinkT = 0.15;
    this.placeRig(true); this.sfx.play('power_1', at, 0.5);
  },

  // ---------- every frame ----------
  pvpTick(dt) {
    const V = this.mp; if (!V || !V.inMap || this.mode !== 'mission' || !this.mission) return; V.left = Math.max(0, V.left - dt); const E = this.mission.enemies, head = this.headWorld(), on = V.phase === 'play';
    for (const e of E) { const r = this.remotes.get('s' + e.id), P = r && r.pose; e.alive = !!(on && P && P.alive && this.pvpFoe(e.id)); e.state = e.alive ? 'alert' : 'off'; if (P) { e.pos = P.b.slice(0, 3); const f = qrot(P.h.slice(3, 7), [0, 0, -1]); e.yaw = Math.atan2(-f[0], -f[2]); } }
    // your side: a coloured diamond over each head (an enemy Ethan Prey dressed as one of yours has one too). Free for all: none
    for (const r of this.remotes.values()) {
      const P = r.pose, show = !!(P && P.alive && V.cfg.mode === 'teams' && (!this.pvpFoe(r.pvpSlot) || r.fake)); if (!show) { if (r.mark) setActive(r.mark, false); continue; }
      if (!r.mark || r.markRoot !== this.levelRoot || r.markTeam !== this.pvpTeam()) { this.pvpMarkDrop(r); r.mark = this.gfx.draw(this.levelRoot, this.pvpGeo || (this.pvpGeo = new Geo().box([-0.09, -0.09, -0.09], [0.09, 0.09, 0.09], 1)), this.pvpMat(this.pvpTeam()), 'pvp-mark'); r.markRoot = this.levelRoot; r.markTeam = this.pvpTeam(); }
      const at = [P.b[0], (r.s ? r.s[1] : P.h[1]) + 0.42, P.b[2]], k = Math.max(1, dist(at, head) / 14); setActive(r.mark, true); r.mark.setPositionWorld(at); r.mark.setRotationWorld(qyaw(performance.now() / 700)); r.mark.setScalingLocal([k, k, k]);
    }
  },
  pvpMat(t) { this.pvpMats = this.pvpMats || []; if (!this.pvpMats[t]) { this.pvpMats[t] = this.gfx.glow(SIDE[t]); if (this.fog) Gfx.set(this.pvpMats[t], 'fogColor', [0, 0, 0, 0]); } return this.pvpMats[t]; },
  pvpMarkDrop(r) { if (r.mark && r.markRoot === this.levelRoot) try { r.mark.destroy(); } catch (e) { /* went with the map */ } r.mark = null; },
  pvpLines(ammo) {
    const V = this.mp, me = V.pl.get(V.slot) || { k: 0, d: 0 }, t = this.pvpTeam(), top = Math.max(0, ...[...V.pl.values()].filter(q => q.slot !== V.slot).map(q => q.k)), hp = `HP ${Math.max(0, Math.round(this.p.hp))}`;
    if (!V.inMap) return ['PVP']; const head = V.phase === 'warm' ? `STARTS IN ${Math.ceil(V.left)}` : V.phase === 'end' ? 'ROUND OVER' : clock(V.left);
    return [`${head}  ${this.p.alive ? hp + (V.safe ? ' SAFE' : '') : 'DOWN'}`, V.cfg.mode === 'teams' ? `${PVP.teams[t]} ${V.score[t]} - ${V.score[1 - t]} ${PVP.teams[1 - t]}   K ${me.k} D ${me.d}` : `KILLS ${me.k}  DEATHS ${me.d}  BEST ${top}`, ammo, ...this.abil.labelLines()];
  },

  // ---------- menus ----------
  menuPvp() {
    const M = this.menu, V = this.mp; M.page = 'pvp'; M.title = 'PVP (TEST)'; this.hidePreview(); M.info = ['UP TO 16 PLAYERS. ONLY HEADSETS WITH DEV OPEN CAN SEE THIS OR JOIN', `HERO: ${this.hero.name}  (CHANGE HIM IN THE DOJO OR WHILE YOU PLAY)`];
    if (!V || V.slot < 0) { M.sub = V ? 'CONNECTING...' : 'TEAMS OR FREE FOR ALL'; M.setItems(V ? [{ id: 'pvp:leave', label: 'CANCEL' }] : [{ id: 'pvp:quick', label: 'QUICK MATCH', note: 'JOIN ONE, OR OPEN ONE' }, { id: 'pvp:new', label: 'NEW MATCH', note: 'FRIENDS JOIN WITH ITS CODE' }, { id: 'pvp:join', label: 'JOIN WITH A CODE' }, { id: 'pvp:frames', label: 'FRAME TEST', note: 'HOW FAST EACH MAP RUNS WITH 16 HEROES' }, { id: 'dev', label: '< BACK' }]); M.draw(); return; }
    const P = [...V.pl.values()], H = P.filter(q => !q.bot), h = V.host, R = PVP.modes[V.cfg.mode]; M.sub = `MATCH ${V.code}  -  ${H.length} ${H.length === 1 ? 'PLAYER' : 'PLAYERS'}, ${P.length - H.length} BOTS${h ? '  -  YOU ARE HOST' : ''}`;
    M.setItems([{ id: 'pvp:start', label: h ? 'START' : 'WAITING FOR THE HOST', note: h ? 'EVERYONE GOES TO THE MAP' : '', disabled: !h }, { id: 'pvp:map', label: 'MAP: ' + PVP_MAPS[V.cfg.map].name, note: 'CHANGE MAP', disabled: !h }, { id: 'pvp:mode', label: 'MODE: ' + R.name, note: `FIRST TO ${R.score}, ${R.time / 60} MINUTES`, disabled: !h }, { id: 'pvp:fill', label: 'BOTS: ' + (V.cfg.fill ? 'FILL UP TO ' + V.cfg.fill : 'NONE'), note: 'THEY MAKE ROOM FOR PEOPLE', disabled: !h },
      ...(V.cfg.mode === 'teams' ? [{ id: 'pvp:team', label: 'YOUR TEAM: ' + PVP.teams[this.pvpTeam()], note: 'CHANGE SIDES' }] : []), { id: 'noop', label: 'CODE: ' + V.code, note: H.map(q => this.pvpName(q.slot)).slice(0, 4).join(', ') + (H.length > 4 ? ' +' + (H.length - 4) : ''), disabled: true }, { id: 'pvp:leave', label: 'LEAVE' }]); M.draw();
  },
  menuPvpFrames() { const M = this.menu; M.page = 'pvpframes'; M.title = 'FRAME TEST'; M.sub = 'YOU ALONE WITH UP TO 15 HEROES: 75 SECONDS A MAP'; M.info = []; M.setItems([...Object.entries(PVP_MAPS).map(([k, m]) => ({ id: 'go:' + k, label: m.name })), { id: 'pvp', label: '< BACK' }]); M.draw(); },
  menuPvpPause() {
    const M = this.menu, V = this.mp, n = V.next || V.cfg, h = V.host; M.page = 'pause'; M.title = 'PVP'; M.sub = 'THE MATCH KEEPS RUNNING  -  CODE ' + V.code; M.info = [];
    M.setItems([{ id: 'resume', label: 'RESUME' }, { id: 'pvp:score', label: 'SCORES' }, { id: 'pvp:heroes', label: 'CHANGE HERO', note: V.want ? 'NEXT: ' + HEROES[V.want].name : 'WHEN YOU COME BACK' }, { id: 'moves', label: 'YOUR HERO\'S MOVES' },
      ...(h ? [{ id: 'pvp:map', label: 'NEXT ROUND: ' + (PVP_MAPS[n.map] || PVP_MAPS.cave).name }, { id: 'pvp:mode', label: 'NEXT ROUND: ' + PVP.modes[n.mode].name }, { id: 'pvp:fill', label: 'NEXT ROUND: ' + (n.fill ? 'BOTS UP TO ' + n.fill : 'NO BOTS') }, { id: 'pvp:lobby', label: 'EVERYONE BACK TO THE LOBBY' }] : []), { id: 'pvp:leave', label: 'LEAVE THE MATCH' }]); M.draw();
  },
  menuPvpHeroes() {
    const M = this.menu, V = this.mp; M.page = 'pvpheroes'; M.title = 'CHANGE HERO'; M.sub = 'FROM THE NEXT TIME YOU COME BACK'; M.info = [];
    M.setItems([...Object.keys(HEROES).filter(k => this.pvpHeroOk(k)).map(k => ({ id: 'pvp:h:' + k, label: HEROES[k].name, note: k === V.want ? 'NEXT' : k === (this.morphFrom || this.heroId) ? 'NOW' : maxHp(HEROES[k]) + ' HEALTH' })), { id: 'pvp:pause', label: '< BACK' }]); M.draw();
  },
  pvpBoard() { return [...this.mp.pl.values()].sort((a, b) => b.k - a.k || a.d - b.d); },
  pvpRows(n) { const V = this.mp; return this.pvpBoard().slice(0, n).map((q, i) => ({ id: 'noop', label: `${i + 1}. ${this.pvpName(q.slot)}`, note: `${V.cfg.mode === 'teams' ? PVP.teams[q.team] + '   ' : ''}${q.k} KILLS   ${q.d} DEATHS`, disabled: q.slot !== V.slot })); },
  menuPvpScore() { const M = this.menu, V = this.mp; M.page = 'pvpscore'; M.title = 'SCORES'; M.sub = V.cfg.mode === 'teams' ? `RED ${V.score[0]}  -  BLUE ${V.score[1]}   (FIRST TO ${PVP.modes.teams.score})` : 'FIRST TO ' + PVP.modes.ffa.score; M.info = []; M.setItems([...this.pvpRows(8), { id: 'pvp:pause', label: '< BACK' }]); M.draw(); },
  menuPvpEnd() {
    const M = this.menu, V = this.mp, w = V.win; M.page = 'pvpend'; const mine = w && (w.team !== undefined ? w.team === this.pvpTeam() : w.slot === V.slot);
    M.title = !w ? 'A DRAW' : w.team !== undefined ? (mine ? 'YOUR TEAM WINS' : PVP.teams[w.team] + ' WINS') : mine ? 'YOU WIN' : this.pvpName(w.slot) + ' WINS'; M.sub = (V.cfg.mode === 'teams' ? `RED ${V.score[0]}  -  BLUE ${V.score[1]}   ` : '') + `NEXT ROUND IN ${PVP.end} SECONDS`; M.info = [];
    M.setItems([...this.pvpRows(7), { id: 'pvp:leave', label: 'LEAVE THE MATCH' }]); M.draw(); this.menuFront(); M.show(true); this.sfx.play(mine ? 'ok' : 'power_2', null, 0.8);
  },
  menuPvpClose() { if (this.menu.visible && this.mode === 'mission' && !this.paused) this.menu.show(false); else if (this.menu.page === 'pvpend') { this.menu.show(false); this.paused = false; } },
  pvpPick(id) {
    const V = this.mp, k = id.slice(4), N = V && V.net, step = (L, v) => L[(L.indexOf(v) + 1) % L.length];
    if (id === 'pvp') { this.menu.status = ''; this.menuPvp(); } else if (k === 'quick') this.pvpFind(true); else if (k === 'new') this.pvpFind(false); else if (k === 'frames') this.menuPvpFrames();
    else if (k === 'join') { this.joinPvp = true; this.joinCode = ''; this.menuJoin(); } else if (!V) return;
    else if (k === 'leave') this.pvpLeave(); else if (k === 'start') { this.menu.status = 'STARTING...'; this.menu.draw(); N.raw({ t: 'start' }); } else if (k === 'team') N.raw({ t: 'team' }); else if (k === 'lobby') N.raw({ t: 'lobby' });
    else if (k === 'mode' || k === 'fill' || k === 'map') { const c = { ...(V.phase === 'lobby' ? V.cfg : V.next || V.cfg) }; if (k === 'mode') c.mode = step(Object.keys(PVP.modes), c.mode); else if (k === 'map') c.map = step(Object.keys(PVP_MAPS), c.map); else c.fill = step(PVP.fill, c.fill); N.raw({ t: 'cfg', ...c }); if (V.phase !== 'lobby') { V.next = c; this.menuPvpPause(); } else { V.cfg = c; this.menuPvp(); } }
    else if (k === 'score') this.menuPvpScore(); else if (k === 'pause') this.menuPvpPause(); else if (k === 'heroes') this.menuPvpHeroes();
    else if (k.startsWith('h:') && this.pvpHeroOk(k.slice(2))) { const h = k.slice(2); V.want = h; N.raw({ t: 'hero', hero: h }); this.say('NEXT TIME: ' + HEROES[h].name); this.menuPvpHeroes(); }
  },
};
