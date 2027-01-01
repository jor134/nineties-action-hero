// PvP: one match, up to 16 players (22 Dec, Jordan). This is the server's side: worker/match.js runs one of these per match code, and it
// decides everything that counts - who hit whom, for how much, who died, the score, where and when you come back. A headset only says
// "I shot from here to there and hit him"; that is checked here against where he really was, the map, the gun and the hero.
// Two modes: teams take and hold three areas (28 Dec, Jordan), where a player at 0 health goes down and a teammate can bring him back;
// free for all counts kills.  PLAY NOW is always 16 with bots in the empty places; a custom match is the host's: how many, bots or none (1 Jan, Jordan), free players get the three free heroes.
// Pure logic, no engine and no network, so the tests run it (test/pvp.test.mjs).
import { HEROES } from './heroes.js';
import { WEAPONS } from './weapons.js';
import { START_HEROES } from './progress.js';
import { Pather } from './twin.js';
import { Crowd } from './crowd.js';
import { add, addScaled, sub, norm, dist, distXZ, qrot, forward, yawOf, wrapAngle, clamp, segSeg } from './math.js';

export const PVP = {
  sizes: [16, 12, 10, 8, 6, 4, 2],   // a custom match's choices
  max: 16, hz: 15, count: 5, load: 40, respawn: 4, safe: 3, end: 15,   // seconds: the countdown, the longest wait for someone loading, down before you're back, untouchable after, the scores shown
  modes: { teams: { name: 'TEAMS', goal: 'HOLD THE AREAS', score: 200, time: 600 }, ffa: { name: 'FREE FOR ALL', goal: 'MOST KILLS', score: 20, time: 600 } },
  zone: { take: 6, more: 0.5, crowd: 3, pay: 1 / 3 },   // seconds for one player to take a free area (an enemy's: as long again to lose it first), how much each one more helps, up to how many; points a second for each area held
  down: { hp: 50, time: 15, grace: 0.7, hold: 2, reach: 2.4, back: 0.5, safe: 1.5 },   // teams: his health on the ground, how long he lasts, untouched right after falling (the same burst can't finish him), a teammate's grip (as in the missions), up with this much of his health, untouchable then
  heal: 40,                  // health back per kill for the heroes nothing kills in the missions (John, GP-T800, Policebot): here they can die
  teams: ['RED', 'BLUE'],
};
export const FREE_PVP = 'cave';   // the map free players get
export const HERO_IDS = Object.keys(HEROES);   // a pose names its hero by number
const BOT_HEROES = ['rambo', 'neo', 'cruise', 'mcclane', 'noir', 'blade', 't800'];
const SWORD = { base: [0, 0, -0.07], tip: [0, 0, -0.86] };   // wle/chars.js SWORD: the edge, in the sword's own frame
const tough = h => !!(h.unkillable || h.power);
export const maxHp = h => h.hp || 100;

// ---- poses on the wire: [flags, hero, weapon, body 4, head 7, left 7, right 7, gun 7 | 0, other hand's weapon 8 | 0, disguise] ----
export const F = { rightGun: 1, twoHands: 2, moving: 4, cloaked: 8, flying: 16, guard: 32, noBullets: 64, block: 128, swing: 256, dance: 512 };
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, pq = a => a.map((v, i) => i < 3 ? r2(v) : r3(v));
export function packPose(P, extra = 0, dg = null) {   // P: what game.js netTick builds for a teammate
  const f = (P.hand === 'L' ? 0 : F.rightGun) | (P.th ? F.twoHands : 0) | (P.mv ? F.moving : 0) | (P.ck ? F.cloaked : 0) | (P.fl ? F.flying : 0) | extra;
  return [f, Math.max(0, HERO_IDS.indexOf(P.hk)), P.w === 'rifle' ? 1 : P.w === 'pistol' ? 2 : 0, [r2(P.b[0]), r2(P.b[1]), r2(P.b[2]), r3(P.b[3])], pq(P.h), pq(P.l), pq(P.r), P.g ? pq(P.g) : 0, P.d ? [...pq(P.d.slice(0, 7)), P.d[7] || 0] : 0, dg ? HERO_IDS.indexOf(dg) + 1 : 0];
}
export function openPose(p, alive = true) {
  const f = p[0]; return { t: 'p', b: p[3], h: p[4], l: p[5], r: p[6], w: ['none', 'rifle', 'pistol'][p[2]] || 'none', g: p[7] || undefined, d: p[8] || undefined, hand: f & F.rightGun ? 'R' : 'L', th: f & F.twoHands ? 1 : 0, mv: f & F.moving ? 1 : 0, ck: f & F.cloaked ? 1 : 0, fl: f & F.flying ? 1 : undefined, alive, mode: 'mission', hk: HERO_IDS[p[1]] || 'rambo', dgk: p[9] ? HERO_IDS[p[9] - 1] : null };
}
const nums = (a, n) => Array.isArray(a) && a.length === n && a.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 2000);
export function goodPose(p) { return Array.isArray(p) && p.length === 10 && Number.isInteger(p[0]) && Number.isInteger(p[1]) && p[1] >= 0 && p[1] < HERO_IDS.length && [0, 1, 2].includes(p[2]) && nums(p[3], 4) && nums(p[4], 7) && nums(p[5], 7) && nums(p[6], 7) && (p[7] === 0 || nums(p[7], 7)) && (p[8] === 0 || nums(p[8], 8)) && Number.isInteger(p[9]) && p[9] >= 0 && p[9] <= HERO_IDS.length; }

// the gun in a slot of a hero's ('rifle' | 'pistol'), or null: a sword, a knife or an empty slot shoots nothing
export function gunOf(h, slot) {
  if (!h || h.noGuns) return null; const k = slot === 'rifle' ? (h.primary === undefined ? 'rifle' : h.primary) : slot === 'pistol' ? (h.sidearm === undefined || h.sidearm === 'spistol' ? 'pistol' : h.sidearm) : null;
  return k && WEAPONS[k] ? { id: k, ...WEAPONS[k] } : null;
}
// the most one blow of his can do
export function meleeMax(h) { let m = 0; if (h.punch) m = Math.max(m, h.punch.dmg); if (h.kick) m = Math.max(m, 999); if (h.knife) m = Math.max(m, h.knife.dmg); if (h.sword) m = Math.max(m, h.sword.dmg); if (h.deathPunch) m = 1000; return m; }
// ... and a player on the ground: he lies any way round, so a low, wide target
function lineToLying(o, d, at, range) { return Math.max(0, segSeg(o, addScaled(o, d, range), [at[0], at[1] + 0.1, at[2]], [at[0], at[1] + 0.5, at[2]]).d - 0.6); }
// a line from o along d passes this near a standing body at `at`
function lineToBody(o, d, at, range) { const h = segSeg(o, addScaled(o, d, range), [at[0], at[1] + 0.15, at[2]], [at[0], at[1] + 1.75, at[2]]); return h.d; }

export class Match {
  // world: the map's colliders and ground (world.js); map: { id, bases: { north, south }, points } and, where it isn't the cave: spots (where
  // people come back; else the points), mid, reach (how far from it counts), fwd (teams come back at least this far from it), sight (the
  // bots'), uneven (the teams change ends every round);
  // in a building: lift, gap, pick, hop (levels/prisonpvp.js). maps: { id: { world, map } }, all the host can choose; send(player, text): to one headset
  constructor(world, map, { r = Math.random, now = () => Date.now(), maps = null } = {}) {
    this.maps = maps || { [map.id || 'cave']: { world, map } }; this.flip = 0; this.r = r; this.now = now; this.P = new Array(PVP.max).fill(null); this.phase = 'lobby'; this.t = 0; this.cfg = { mode: 'teams', size: PVP.max, bots: true, map: map.id || 'cave' }; this.next = null;
    this.score = [0, 0]; this.ev = []; this.frame = 0; this.dirty = true; this.turn = 0; this.joins = 0;
    this.useMap(world, map);
  }
  useMap(world, map) {
    this.w = world; this.map = map; const M = this.mid = map.mid || [0, 0, 0], near = L => L.filter(p => Math.hypot(p[0] - M[0], p[2] - M[2]) < (map.reach || 60)).map(p => [p[0], world.ground(p[0], p[2], p[1] + 1), p[2]]);
    this.near = near(map.points); this.zoneAt = map.zones || []; this.way = this.zoneAt.map((z, i) => { const L = map.points.filter(p => Math.hypot(p[0] - M[0], p[2] - M[2]) < (map.reach || 60)), W = map.way && map.way[i]; return L.map(p => W ? W[map.points.indexOf(p)] : distXZ(p, z)); }); this.zonesFresh(); this.spots = map.spots ? near(map.spots) : this.near;
  }
  zonesFresh() { this.Z = this.zoneAt.map(z => ({ at: z.slice(0, 3), r: z[3], own: -1, v: 0, hot: false })); }   // v: -1 all red ... 1 all blue
  end(p) { return p.team ^ this.flip; }   // 0: he starts in the north, 1: in the south
  // a custom match: by its code only, its host picks the size and the bots. Any other is 16 with bots, whatever a headset asks for
  static anyCustom = false;   // the tests turn it on
  get custom() { return !!this.priv || Match.anyCustom; }
  get cap() { return this.custom ? this.cfg.size : PVP.max; }
  get humans() { return this.P.filter(p => p && !p.bot); }
  get all() { return this.P.filter(Boolean); }
  get host() { return this.humans.reduce((a, b) => (!a || b.join < a.join ? b : a), null); }
  get rules() { return PVP.modes[this.cfg.mode]; }
  foes(a, b) { return a !== b && (this.cfg.mode === 'ffa' || a.team !== b.team); }

  // ---- who's in ----
  join(send) {   // a headset connected; null: full
    if (this.humans.length >= this.cap) return null; let s = this.P.findIndex(p => !p); if (s < 0) { const b = [...this.all].reverse().find(p => p.bot); if (!b) return null; s = b.slot; this.drop(b); }
    const p = this.P[s] = this.fresh(s, false); p.send = send; p.join = ++this.joins; p.team = this.smaller(p); this.dirty = true;
    send(JSON.stringify({ t: 'welcome', slot: s, id: p.id, phase: this.phase })); this.balance(); return p;
  }
  fresh(slot, bot) { return { slot, id: (bot ? 'b' : 'p') + slot + '-' + Math.floor(this.r() * 1e6).toString(36), bot, send: null, hero: 'rambo', hk: 'rambo', want: null, paid: false, team: 0, ready: bot, alive: false, hp: 0, safe: 0, back: 0, k: 0, d: 0, a: 0, down: false, left: 0, grace: 0, downBy: null, helped: 0, rev: null, pose: null, raw: null, at: null, yaw: 0, hist: [], tok: {}, guard: {}, blockT: 0, bleed: false, lastBy: null, mine: [], msgs: 0 }; }
  leave(p) { if (!p || this.P[p.slot] !== p) return; this.drop(p); this.dirty = true; if (!this.humans.length) { this.phase = 'lobby'; this.P.fill(null); this.ev = []; this.priv = false; this.next = null; this.cfg.size = PVP.max; this.cfg.bots = true; } else this.balance(); }
  drop(p) { this.P[p.slot] = null; for (const q of this.all) { if (q.lastBy === p) q.lastBy = null; if (q.downBy === p) q.downBy = null; if (q.rev && q.rev.v === p) q.rev = null; } }
  smaller(me) { const n = [0, 0], h = [0, 0]; for (const p of this.all) if (p !== me) { n[p.team]++; if (!p.bot) h[p.team]++; } return h[0] !== h[1] ? (h[0] < h[1] ? 0 : 1) : n[0] <= n[1] ? 0 : 1; }
  // bots in the empty places, the teams level (people are never moved)
  balance() {
    const want = this.custom && !this.cfg.bots ? 0 : Math.max(0, this.cap - this.humans.length); let bots = this.all.filter(p => p.bot);
    const cnt = t => this.all.filter(p => p.team === t).length;
    while (bots.length > want) { const t = cnt(0) > cnt(1) ? 0 : 1, b = bots.find(p => p.team === t) || bots[0]; this.drop(b); bots = this.all.filter(p => p.bot); this.dirty = true; }
    while (bots.length < want) { const s = this.P.findIndex(p => !p); if (s < 0) break; const b = this.P[s] = this.fresh(s, true), used = this.all.map(p => p.hero), free = BOT_HEROES.filter(h => !used.includes(h)); b.hero = b.hk = (free.length ? free : BOT_HEROES)[Math.floor(this.r() * (free.length || BOT_HEROES.length))]; b.team = cnt(0) - 1 <= cnt(1) ? 0 : 1;   /* (he's counted in red already) */ b.brain = { path: [], find: null, wait: this.r(), foe: null, look: this.r() * 0.3, react: 0, burst: 0, gap: 0, side: 1, sideT: 0, stuck: 0 }; bots.push(b); this.dirty = true; if (this.phase === 'play' || this.phase === 'warm') this.spawn(b, true); }
    if (this.cfg.mode === 'teams') for (let g = 0; g < 16; g++) { const d = cnt(0) - cnt(1); if (Math.abs(d) < 2) break; const b = this.all.find(p => p.bot && p.team === (d > 0 ? 0 : 1)); if (!b) break; b.team ^= 1; this.dirty = true; if (this.phase === 'play') this.spawn(b); }
  }
  heroFor(p, id) { const H = HEROES[id]; if (!H) return p.hero; return p.paid || START_HEROES.includes(id) ? id : START_HEROES.includes(p.hero) ? p.hero : START_HEROES[0]; }   // free players: the three free heroes

  // ---- what a headset says ----
  message(p, m) {
    if (!m || typeof m !== 'object' || this.P[p.slot] !== p) return; const host = this.host === p;
    if (m.t === 'p') return this.moved(p, m.p);
    if (m.t === 'h') return this.claim(p, m);
    if (m.t === 'rev') return this.reviving(p, this.P[m.e]);
    if (m.t === 'giveup') { if (p.down && this.phase === 'play') this.kill(p, p.downBy, 'b'); return; }
    if (m.t === 'shot') { if (p.alive && this.phase !== 'end' && nums(m.o, 3) && nums(m.h, 3) && this.spend(p, 'fx', 24, 24)) { this.ev.push(['shot', p.slot, m.o.map(r2), m.h.map(r2), ['rifle', 'pistol', 'dart'].includes(m.w) ? m.w : 'rifle', m.q ? 1 : 0]); p.safe = Math.min(p.safe, 0); } return; }
    if (m.t === 'fx') { if (['kick', 'splits', 'dance', 'puff'].includes(m.k) && this.spend(p, 'fx', 24, 24)) this.ev.push(['fx', p.slot, m.k, m.k === 'puff' ? (nums(m.v, 3) ? m.v.map(r2) : p.at || [0, 0, 0]) : m.v ? 1 : 0, typeof m.s === 'string' ? m.s.slice(0, 12) : '']); return; }
    if (m.t === 'hello') { p.paid = !!m.paid; p.free = !p.paid; this.freeMap(); if (m.priv && host) this.priv = true; /* opened for friends: quick match leaves it alone */ p.hero = p.hk = this.heroFor(p, m.hero); this.dirty = true; if (m.resume && host && this.phase === 'lobby') { this.setCfg(m.resume); this.go(); } return; }   // resume: the server restarted under a match: its first player back sets it going again
    if (m.t === 'hero') { const h = this.heroFor(p, m.hero); if (p.alive && this.phase === 'play') p.want = h; else { p.hero = p.hk = h; p.want = null; } this.dirty = true; return; }
    if (m.t === 'ready') { if (m.map && m.map !== this.cfg.map) return; /* he's still on the last one */ p.ready = true; this.dirty = true; if (this.phase === 'warm' || this.phase === 'play') this.spawn(p, true); return; }
    if (m.t === 'team' && this.phase === 'lobby') { p.team ^= 1; this.balance(); this.dirty = true; return; }
    if (!host) return;
    if (m.t === 'cfg') { if (!this.custom) m = { ...m, map: this.phase === 'lobby' ? this.cfg.map : (this.next || {}).map }; if (this.phase === 'lobby') this.setCfg(m); else { this.next = { mode: m.mode, size: m.size, bots: m.bots, map: m.map }; this.freeMap(); } this.dirty = true; return; }
    if (m.t === 'start' && this.phase === 'lobby') { if (!this.custom && !this.anyFree) { const L = Object.keys(this.maps); this.cfg.map = L[Math.floor(this.r() * L.length)]; this.dirty = true; } return this.go(); }
    if (m.t === 'lobby' && this.phase !== 'lobby') { this.phase = 'lobby'; for (const q of this.all) { q.alive = q.down = false; q.ready = q.bot; } this.dirty = true; }
  }
  // (30 Dec, Jordan) free players play the Cave: with one in, the match stays there (worker/match.js turns him away from a match on another map)
  get anyFree() { return this.humans.some(p => p.free); }
  freeMap() { if (this.next && this.anyFree) this.next.map = FREE_PVP; }
  setCfg(c) { if (this.anyFree && Object.hasOwn(this.maps, FREE_PVP)) c = { ...c, map: FREE_PVP }; if (PVP.modes[c.mode]) this.cfg.mode = c.mode; if (this.custom) { if (PVP.sizes.includes(c.size)) this.cfg.size = Math.max(c.size, PVP.sizes.filter(n => n >= this.humans.length).at(-1)); /* never fewer than are in */ if (typeof c.bots === 'boolean') this.cfg.bots = c.bots; } if (typeof c.map === 'string' && Object.hasOwn(this.maps, c.map)) this.cfg.map = c.map; this.balance(); this.dirty = true; }
  // PLAY NOW's maps (1 Jan, Jordan: "so you don't have to choose"): a match opens on any of them and moves on to the next every round. A
  // free player can only play the Cave, so with one in it stays there; a custom match stays on the map its host picks
  rotate() { if (this.custom) return; const L = Object.keys(this.maps); this.next = { mode: this.cfg.mode, ...(this.next || {}), map: this.anyFree && L.includes(FREE_PVP) ? FREE_PVP : L[(L.indexOf(this.cfg.map) + 1) % L.length] }; }
  go() {
    const N = this.maps[this.cfg.map]; if (N.map !== this.map) { this.useMap(N.world, N.map); this.flip = 0; for (const p of this.all) { p.at = null; p.pose = null; p.raw = null; p.hist = []; p.alive = p.down = false; if (!p.bot) p.ready = false; } }   // another map: everyone loads it
    else if (this.map.uneven) this.flip ^= 1; else this.flip = 0;
    this.phase = 'warm'; this.t = PVP.load; this.score = [0, 0]; this.zonesFresh(); for (const p of this.all) { p.k = p.d = p.a = 0; p.down = false; if (p.bot) this.spawn(p, true); } this.balance(); this.dirty = true; }
  // a spender: at most `max` at once, refilled `rate` a second (how fast a gun can fire, a fist can swing)
  spend(p, k, rate, max, n = 1) { const t = this.now() / 1000, T = p.tok[k] || (p.tok[k] = { v: max, t }); T.v = Math.min(max, T.v + (t - T.t) * rate); T.t = t; if (T.v < n) return false; T.v -= n; return true; }
  moved(p, a) {
    if (!goodPose(a) || !p.ready) return; const t = this.now(), H = HEROES[p.hero]; let hk = HERO_IDS[a[1]];
    if (hk !== p.hero && !(H.morph && !HEROES[hk].hidden)) { hk = p.hero; a[1] = HERO_IDS.indexOf(hk); }   // only Castor wears another face
    const b = a[3];
    // nobody moves faster than the fastest hero, with room for a hiccup in the connection; further than that he's put back
    // (28 Dec: a running count, so many small jumps don't add up either; on the ground he only crawls)
    if (p.at && (p.alive || p.down)) { const d = distXZ(b, p.at); if (d > 0.02 && !(p.down ? this.spend(p, 'crawl', 1, 1.5, d) : this.spend(p, 'move', 13, 26, d))) { if (t > (p.held || 0)) { p.held = t + 500; p.mine.push(['back', p.at.map(r2)]); } return; } }
    if (!p.alive && !p.down) { p.raw = null; p.pose = a; return; }   // dead: he lies where he fell
    p.hk = hk; p.pose = a; p.raw = null; p.at = b.slice(0, 3); p.yaw = yawOf(norm((f => [f[0], 0, f[2]])(qrot(a[4].slice(3), [0, 0, -1])))); p.poseT = t; p.hist.push({ t, at: p.at, yaw: p.yaw }); if (p.hist.length > 14) p.hist.shift();
  }
  // ---- a hit, as the headset that made it saw it ----
  // m: { e: slot, k: 'g' gun | 'd' dart | 'm' blow, w: 'rifle' | 'pistol', part, o: muzzle, h: where it hit, n: pellets, nh: in the head, dmg }
  claim(p, m) {
    const v = this.P[m.e]; if (this.phase !== 'play' || !p.alive || !p.at || !v || !(v.alive || v.down) || !v.at || !this.foes(p, v)) return 'no';
    const H = HEROES[p.hk], now = this.now(); let dmg = 0, how = 'g', o = p.pose ? p.pose[4].slice(0, 3) : add(p.at, [0, 1.6, 0]);
    // where he was, as this player saw him: anywhere in the last 0.7 s
    const was = v.hist.filter(q => now - q.t < 700); if (!was.length) was.push({ at: v.at, yaw: v.yaw });
    if (m.k === 'm') {
      const cap = meleeMax(H); if (!cap || !this.spend(p, 'm', 4, 3)) return 'fast'; if (!was.some(q => distXZ(q.at, p.at) < 3 && Math.abs(q.at[1] - p.at[1]) < 2.2)) return 'far';
      dmg = clamp(+m.dmg || 0, 0, cap); how = 'm';
    } else {
      if (!nums(m.o, 3) || !nums(m.h, 3)) return 'bad'; const L = dist(m.o, m.h); if (L < 1e-3 || dist(m.o, o) > 2.6) return 'muzzle'; const d = norm(sub(m.h, m.o));
      let G; if (m.k === 'd') { G = H.dart && { dmg: H.dart.dmg, headMul: H.dart.headMul, range: H.dart.range, rpm: 60 / H.dart.cool * 2 }; how = 'd'; } else G = gunOf(H, m.w); if (!G) return 'gun';
      if (!this.spend(p, 'g' + how + m.w, G.rpm / 60 * (H.dual ? 2 : 1) * 1.15, H.dual ? 4 : 3)) return 'fast';
      const near = was.map(q => ({ q, d: v.down ? lineToLying(m.o, d, q.at, G.range + 2) : lineToBody(m.o, d, q.at, G.range + 2) })).sort((a, b) => a.d - b.d)[0]; if (near.d > 0.55) return 'wide'; const D = dist(m.o, [near.q.at[0], m.h[1], near.q.at[2]]); if (D > G.range + 2) return 'range';
      const chest = add(near.q.at, [0, v.down ? 0.4 : 1.25, 0]), top = add(near.q.at, [0, v.down ? 0.8 : 1.65, 0]); if (!this.w.los(o, chest) && !this.w.los(o, top) && !this.w.los(m.o, m.h)) return 'wall';
      const head = !v.down && m.part === 'head' && m.h[1] - near.q.at[1] > 1.3;
      if (G.pellets) { const n = clamp(Math.floor(+m.n || 1), 1, G.pellets), nh = clamp(Math.floor(+m.nh || 0), 0, n), fall = D <= G.near ? 1 : Math.max(0, 1 - (D - G.near) / (G.far - G.near)); dmg = G.dmg * fall * (n + nh * (G.headMul - 1)); }
      else dmg = H.lock ? 34 : G.dmg * (head ? G.headMul : m.part === 'limb' || m.part === 'leg' || m.part === 'arm' ? 0.7 : 1);   // Policebot's lock finds arms and legs: three stop anyone
      if (dmg < 0.5) return 'spent'; o = m.o;
    }
    return this.strike(p, v, dmg, how, o, m.h);
  }
  // his defences, then the damage. Returns what happened
  strike(p, v, dmg, how, o = null, at = null) {
    p.safe = 0; if (v.down) {   // on the ground nothing protects him but the first moment; whoever put him down gets the kill
      if (v.grace > 0) return 'grace'; v.hp -= dmg; v.mine.push(['hurt', Math.round(dmg), p.slot, how]); p.mine.push(['hit', v.slot, Math.round(dmg)]); if (v.hp <= 0) this.kill(v, v.downBy || p, how); return 'hit'; } if (v.safe > 0) { p.mine.push(['held', v.slot, 'safe']); return 'safe'; }
    const H = HEROES[v.hk], f = v.pose ? v.pose[0] : 0, stop = w => { p.mine.push(['held', v.slot, w]); v.mine.push(['held', v.slot, w]); return w; };
    if (f & F.guard && this.guarding(v, 'guard')) return stop('guard');   // Jean-Claude Dam after the splits
    if (how !== 'm' && f & F.noBullets && this.guarding(v, 'noBullets')) return stop('bullets');   // Key Neo's bullet time; Jean-Claude Dam running
    if (how !== 'm' && o && at && H.sword && f & F.swing) { const s = this.blade(v); if (s && segSeg(o, addScaled(at, norm(sub(at, o)), 0.6), s[0], s[1]).d < H.sword.guard + 0.12) return stop('sword'); }
    if (how === 'm' && f & F.block && H.block && this.now() > v.blockT) { v.blockT = this.now() + H.block.cool * 1000; return stop('block'); }
    v.hp -= dmg; v.lastBy = p; if (H.bleed && v.hk === v.hero) v.bleed = true;
    v.mine.push(['hurt', Math.round(dmg), p.slot, how]); p.mine.push(['hit', v.slot, Math.round(dmg)]);
    if (v.hp <= 0) this.fall(v, p, how); return 'hit';
  }
  // how long a power can hold, kept here: a headset can't claim to be untouchable for ever
  guarding(v, k) { const G = this.budget(v, k); return !!G && G.left > 0; }
  budget(v, k) {
    const H = HEROES[v.hk], A = k === 'guard' ? H.deathPunch && [H.deathPunch.invuln, H.deathPunch.cool - H.deathPunch.invuln] : H.stop ? [H.stop.time, H.stop.recharge] : H.runProof && H.sprint ? [H.sprint.time, H.sprint.recharge] : null; if (!A) return null;
    return v.guard[k] || (v.guard[k] = { left: A[0] + 0.7, max: A[0] + 0.7, fill: (A[0] + 0.7) / Math.max(1, A[1]) });
  }
  blade(v) { const a = v.pose, g = a && (a[8] && a[8][7] === 2 ? a[8] : a[2] === 1 ? a[7] : null); if (!g) return null; const q = g.slice(3, 7), at = g.slice(0, 3); return [add(at, qrot(q, SWORD.base)), add(at, qrot(q, SWORD.tip))]; }
  // out of health: in teams, with a teammate in the match, he goes down; else that's it
  fall(v, by, how) {
    if (this.cfg.mode !== 'teams' || this.phase !== 'play' || !this.all.some(q => q !== v && q.team === v.team)) return this.kill(v, by, how);
    const D = PVP.down; v.alive = false; v.down = true; v.hp = D.hp; v.left = D.time; v.grace = D.grace; v.downBy = by && this.P[by.slot] === by ? by : null; v.bleed = false; v.rev = null; v.helped = 0; v.tok.crawl = null; if (v.brain) Object.assign(v.brain, { foe: null, path: [], find: null });
    const near = this.all.filter(q => q.brain && q.alive && !q.brain.foe && q.team === v.team && distXZ(q.at, v.at) < 40).sort((a, b) => distXZ(a.at, v.at) - distXZ(b.at, v.at))[0]; if (near) Object.assign(near.brain, { path: [], find: null, wait: 0.3 });   // the nearest bot of his side drops what he's doing
    this.ev.push(['down', v.slot, v.downBy ? v.downBy.slot : -1, how]);
  }
  // a teammate's grip on him, said several times a second for as long as it lasts
  reviving(p, v) {
    const D = PVP.down, t = this.now(); if (this.phase !== 'play' || !p.alive || !p.at || !v || !v.down || !v.at || v.team !== p.team || distXZ(p.at, v.at) > D.reach || Math.abs(p.at[1] - v.at[1]) > 2) { p.rev = null; return; }
    const R = p.rev && p.rev.v === v && t - p.rev.t < 600 ? p.rev : null; if (!R) v.mine.push(['rev', p.slot]); p.rev = { v, t, got: R ? R.got + (t - R.t) / 1000 : 0 }; v.helped = t; if (p.rev.got >= D.hold - 0.05) { p.rev = null; this.up(v, p); }
  }
  up(v, by) { v.down = false; v.alive = true; v.hp = Math.ceil(maxHp(HEROES[v.hero]) * PVP.down.back); v.safe = PVP.down.safe; v.lastBy = v.downBy = null; v.guard = {}; v.blockT = 0; by.a++; if (v.brain) Object.assign(v.brain, { wait: 0.4, react: 0.6 }); this.ev.push(['up', v.slot, by.slot]); this.dirty = true; }
  // ---- the areas: whoever stands in one alone takes it; both sides in it: it stays as it is; nobody: it slides back to its owner ----
  zones(dt) {
    const Q = PVP.zone; this.Z.forEach((z, i) => {
      const L = this.all.filter(p => p.alive && p.at && distXZ(p.at, z.at) < z.r && Math.abs(p.at[1] - z.at[1]) < 2.2), n = [0, 1].map(t => L.filter(p => p.team === t).length); z.hot = n[0] > 0 && n[1] > 0;
      if (!z.hot && (n[0] || n[1])) { const t = n[0] ? 0 : 1, g = t ? 1 : -1; z.v = clamp(z.v + g * dt * (1 + Q.more * (Math.min(n[t], Q.crowd) - 1)) / Q.take, -1, 1); if (z.own === 1 - t && z.v * g >= 0) { z.own = -1; this.ev.push(['zone', i, -1, t]); } if (z.own !== t && z.v * g >= 1) { z.own = t; for (const p of L) p.a++; this.dirty = true; this.ev.push(['zone', i, t, t]); } }
      else if (!z.hot) { const to = z.own < 0 ? 0 : z.own ? 1 : -1, d = to - z.v; z.v += clamp(d, -dt / Q.take / 2, dt / Q.take / 2); }
      if (z.own >= 0) this.score[z.own] += Q.pay * dt; });
  }
  get points() { return this.score.map(Math.floor); }
  kill(v, by, how) {
    v.hp = 0; v.alive = false; v.down = false; v.downBy = null; v.back = PVP.respawn; v.d++; v.bleed = false; if (v.brain) { v.brain.foe = null; v.brain.path = []; v.brain.find = null; }
    if (by && by !== v && this.P[by.slot] === by) {
      by.k++; const B = HEROES[by.hero], top = maxHp(B); const up = tough(B) ? PVP.heal : B.killHeal || (B.bleed ? B.bleed.heal : 0);
      if (up && by.alive) by.hp = Math.min(top, by.hp + up); if (B.bleed) by.bleed = false;
    } else by = null;
    this.ev.push(['kill', v.slot, by ? by.slot : -1, how]);
  }

  // ---- coming back ----
  // teams: your base to start with, then the nearest spot to the middle on your side with no enemy near or looking at it; free for all: the
  // spot furthest from everyone
  spot(p, first) {
    const foes = this.all.filter(q => q.alive && q.at && this.foes(p, q)), mates = this.all.filter(q => q.at && q !== p && q.alive), north = this.end(p) === 0, base = north ? this.map.bases.north : this.map.bases.south, side = north ? -1 : 1, Z = this.mid[2], on = a => [a[0], this.w.ground(a[0], a[2], a[1] + 1), a[2]];
    const lift = this.map.lift || 0, need = this.map.gap || 28, gap = a => Math.min(99, ...foes.map(q => distXZ(q.at, a) + Math.abs(q.at[1] - a[1]) * lift)), free = a => !mates.some(q => distXZ(q.at, a) < 1.6 && Math.abs(q.at[1] - a[1]) < 2);
    if (this.cfg.mode === 'teams') {
      const B = base.map(on); if (!first) { const fwd = this.spots.filter(a => (a[2] - Z) * side > (this.map.fwd || 24)).concat(B).filter(a => free(a) && gap(a) > need && !foes.some(q => this.w.los(add(q.at, [0, 1.6, 0]), add(a, [0, 1.4, 0])))).sort((a, b) => Math.abs(a[2] - Z) - Math.abs(b[2] - Z)); if (fwd.length) return fwd[Math.floor(this.r() * Math.min(this.map.pick || 3, fwd.length))]; }
      const F = B.filter(free); return (F.length ? F : B)[Math.floor(this.r() * (F.length || B.length))];
    }
    const L = this.spots.filter(free).map(a => ({ a, g: gap(a) + this.r() * 6 - (foes.some(q => distXZ(q.at, a) < 50 && this.w.los(add(q.at, [0, 1.6, 0]), add(a, [0, 1.4, 0]))) ? 25 : 0) })).sort((x, y) => y.g - x.g); return (L[0] || { a: this.spots[0] }).a;
  }
  spawn(p, first = false) {
    if (p.want) { p.hero = p.want; p.want = null; this.dirty = true; } p.hk = p.hero; const H = HEROES[p.hero], a = this.spot(p, first), mid = this.spots[0];
    p.at = a.slice(); p.yaw = yawOf(norm([mid[0] - a[0] || 0.01, 0, mid[2] - a[2]])); p.alive = true; p.down = false; p.rev = null; p.hp = H.startHp || maxHp(H); p.safe = PVP.safe; p.bleed = false; p.lastBy = null; p.guard = {}; p.blockT = 0; p.hist = []; p.pose = null; p.raw = null; p.poseT = this.now(); p.acc = 0;
    if (p.brain) Object.assign(p.brain, { path: [], find: null, wait: this.r() * 0.8, foe: null, burst: 0 });
    this.ev.push(['spawn', p.slot, a.map(r2), r3(p.yaw)]);
  }

  // ---- the clock: PVP.hz times a second ----
  tick(dt) {
    this.frame++; if (!this.humans.length) return;
    if (this.phase === 'warm') {   // everyone loads the map, then the countdown
      this.t -= dt; const wait = this.humans.some(p => !p.ready); if (!wait && this.t > PVP.count) { this.t = PVP.count; this.dirty = true; } if (this.t <= 0) this.begin();
    } else if (this.phase === 'play') {
      this.t -= dt; if (this.cfg.mode === 'teams') this.zones(dt); const R = this.rules; if (this.t <= 0 || (this.cfg.mode === 'teams' ? Math.max(...this.score) : Math.max(0, ...this.all.map(p => p.k))) >= R.score) this.finish();
    } else if (this.phase === 'end') { this.t -= dt; if (this.t <= 0) { if (this.next) { const n = this.next; this.next = null; this.setCfg(n); } this.go(); for (const p of this.humans) if (p.ready) this.spawn(p, true); } }
    if (this.phase === 'warm' || this.phase === 'play') {
      for (const p of this.all) {
        if (!p.ready) continue; if (p.safe > 0) p.safe -= dt;
        if (p.down) { p.grace -= dt; if (this.now() - p.helped > 600 && (p.left -= dt) <= 0) this.kill(p, p.downBy, 'b'); continue; }   // (the clock waits while someone is bringing him back)
        if (!p.alive) { if ((p.back -= dt) <= 0) this.spawn(p); continue; }
        const H = HEROES[p.hk], top = maxHp(HEROES[p.hero]), f = p.pose ? p.pose[0] : 0;
        for (const k of ['guard', 'noBullets']) { const G = p.guard[k] || (f & F[k] ? this.budget(p, k) : null); if (G) G.left = f & F[k] ? G.left - dt : Math.min(G.max, G.left + dt * G.fill); }
        if (H.regen) p.hp = Math.min(top, p.hp + dt * H.regen.amount / H.regen.every); if (H.dance && f & F.dance) p.hp = Math.min(top, p.hp + dt * H.dance.heal);
        if (p.bleed && H.bleed) { p.hp -= H.bleed.rate * dt; if (p.hp <= 0) this.fall(p, p.lastBy, 'b'); }
      }
      this.think(dt);
    }
    this.tell();
  }
  begin() { this.phase = 'play'; this.t = this.rules.time; this.score = [0, 0]; this.zonesFresh(); for (const p of this.all) { p.k = p.d = p.a = 0; p.alive = p.down = false; } for (const p of this.all) if (p.ready) this.spawn(p, true); this.dirty = true; }
  finish() { this.rotate(); this.phase = 'end'; this.t = PVP.end; this.dirty = true; }
  winner() {   // the end screen's: { team } | { slot } | null for a draw
    if (this.cfg.mode === 'teams') { const S = this.points; return S[0] === S[1] ? null : { team: S[0] > S[1] ? 0 : 1 }; }
    const L = this.all.slice().sort((a, b) => b.k - a.k || a.d - b.d); return L[0] && (!L[1] || L[0].k > L[1].k || L[0].d < L[1].d) ? { slot: L[0].slot } : null;
  }

  // ---- bots: walk the map, look, turn, shoot with a gun of their hero's (they miss a good deal), strafe ----
  think(dt) {
    const B = this.all.filter(p => p.bot && p.alive), S = B.filter(p => p.brain.find); let left = 260;   // the way-finding shared out: a little each time, however many bots
    for (let i = 0; i < S.length && left > 0; i++) { const b = S[(this.turn + i) % S.length].brain, n = Math.min(left, 130), p = b.find.step(n); left -= n; if (p) { b.path = p; b.find = null; if (!p.length) b.wait = 0.5; } } this.turn++;
    for (const p of B) {
      const b = p.brain, H = HEROES[p.hero], slot = gunOf(H, 'rifle') ? 'rifle' : 'pistol', G = gunOf(H, slot), eye = add(p.at, [0, 1.6, 0]); let go = null, sp = 2.6;
      if ((b.look -= dt) <= 0) {
        b.look = 0.3; let best = null, bd = this.map.sight || 48; for (const q of this.all) { if (!q.alive || !q.at || !this.foes(p, q) || (q.pose && q.pose[0] & F.cloaked && distXZ(q.at, p.at) > 2)) continue; const d = distXZ(q.at, p.at) * (q === b.foe ? 0.7 : 1); if (d < bd && this.w.los(eye, add(q.at, [0, 1.4, 0]))) { bd = d; best = q; } }
        if (!best && b.mean === undefined) b.mean = this.r() < 0.4; if (!best && b.mean) for (const q of this.all) if (q.down && q.at && q.left < PVP.down.time - 3 && this.foes(p, q) && distXZ(q.at, p.at) < 14 && Math.abs(q.at[1] - p.at[1]) < 2 && this.w.los(eye, add(q.at, [0, 0.5, 0]))) { best = q; break; }   /* some finish off a player on the ground, if nobody else is about */
        if (best !== b.foe) { b.foe = best; b.react = 0.45 + this.r() * 0.5; }
      }
      const q = b.foe && (b.foe.alive || b.foe.down) && this.P[b.foe.slot] === b.foe ? b.foe : null; if (!q) b.foe = null;
      if (q) {
        const v = sub(q.at, p.at), d = Math.hypot(v[0], v[2]), want = yawOf(norm([v[0] || 0.001, 0, v[2]])), off = wrapAngle(want - p.yaw); p.yaw += clamp(off, -4.5 * dt, 4.5 * dt); b.react -= dt; b.gap -= dt;
        if ((b.sideT -= dt) <= 0) { b.sideT = 0.6 + this.r(); b.side = this.r() < 0.4 ? 0 : this.r() < 0.5 ? -1 : 1; }
        const f = forward(want), rt = [-f[2], 0, f[0]], close = G.pellets ? 5 : 16, fw = d > close ? 1 : d < close * 0.4 ? -1 : 0; go = [f[0] * fw + rt[0] * b.side, 0, f[2] * fw + rt[2] * b.side]; sp = 2; b.path = []; b.find = null;
        if (b.react <= 0 && b.gap <= 0 && Math.abs(off) < 0.25 && d < Math.min(G.range, 48) && this.phase === 'play') {
          if (b.burst <= 0) { b.burst = G.auto ? 3 + Math.floor(this.r() * 4) : 1 + Math.floor(this.r() * 2); } b.burst--; b.gap = b.burst > 0 ? Math.max(1 / PVP.hz, 60 / G.rpm) : 0.6 + this.r() * 0.9;
          const o = add(addScaled(p.at, forward(p.yaw), 0.6), [0, 1.36, 0]), quick = q.pose && q.pose[0] & F.moving ? 0.6 : 1, hit = this.r() < clamp(0.5 - d / 95, 0.08, 0.5) * quick, aim = add(q.at, [0, q.down ? 0.3 : 1.15, 0]), miss = [(this.r() - 0.5) * 1.8, (this.r() - 0.3) * 1.2, (this.r() - 0.5) * 1.8], to = hit ? aim : add(aim, miss), u = norm(sub(to, o)), wall = this.w.ray(o, u, dist(o, to) - 0.3);
          this.ev.push(['shot', p.slot, o.map(r2), (wall ? addScaled(o, u, wall.t) : hit ? to : addScaled(o, u, 30)).map(r2), slot, H.sidearm === 'spistol' ? 1 : 0]); p.safe = 0;
          if (hit && !wall) { const fall = G.pellets ? (d <= G.near ? 5 : Math.max(0, 5 * (1 - (d - G.near) / (G.far - G.near)))) : 1; if (fall > 0) this.strike(p, q, Math.min(60, G.dmg * fall * 0.8), 'g', o, to); }
        }
      } else if (this.cfg.mode === 'teams' && this.phase === 'play' && this.helping(p)) { /* on his knees by a teammate */ }
      else if (b.wait > 0) b.wait -= dt;
      else if (b.path.length) { sp = this.cfg.mode === 'teams' ? b.saves && b.saves.down ? 4.4 : 3.2 : 2.6; while (b.path.length > 1 && distXZ(b.path[0], p.at) < 0.5) b.path.shift(); const to = b.path[0], v = [to[0] - p.at[0], 0, to[2] - p.at[2]], l = Math.hypot(v[0], v[2]); if (l < 0.5) { b.path.shift(); if (!b.path.length) b.wait = this.r() * 1.2; } else { go = [v[0] / l, 0, v[2] / l]; p.yaw += clamp(wrapAngle(yawOf(go) - p.yaw), -5 * dt, 5 * dt); } }
      else if (!b.find && this.cfg.mode === 'teams' && this.Z.length) b.find = new Pather(this.w, p.at, this.errand(p), 16000);
      else if (!b.find) { const side = this.end(p) === 0 ? 1 : -1, C = this.near.filter(a => { const d = distXZ(a, p.at) + Math.abs(a[1] - p.at[1]) * (this.map.lift || 0); return d > 8 && d < (this.map.hop || 62); }), F = this.cfg.mode === 'teams' ? C.filter(a => a[2] * side > p.at[2] * side - 5) : C, L = F.length ? F : C; b.find = new Pather(this.w, p.at, L[Math.floor(this.r() * L.length)] || this.near[0], 16000); }
      let mv = false; if (go) { const l = Math.hypot(go[0], go[2]); if (l > 0.1) { const s = sp * dt, n = this.w.move(p.at, go[0] / l * s, go[2] / l * s, 0.25, 1.7); if (Number.isFinite(n[1])) { mv = distXZ(n, p.at) > s * 0.3; if (!mv && !q && (b.stuck += dt) > 0.8) { b.stuck = 0; b.path = []; b.wait = 0.2; } else if (mv) b.stuck = 0; p.at = n; } } }
      p.hist.push({ t: this.now(), at: p.at.slice(), yaw: p.yaw }); if (p.hist.length > 14) p.hist.shift();
      p.pose = packPose({ ...Crowd.prototype.pose.call(null, { pos: p.at, yaw: p.yaw, hero: p.hero, w: slot, path: mv ? [1] : [] }) }); p.raw = null;
    }
  }

  // a bot next to a teammate on the ground brings him back
  helping(p) { const v = this.all.find(q => q.down && q.at && q.team === p.team && distXZ(q.at, p.at) < 1.6 && Math.abs(q.at[1] - p.at[1]) < 1.5); if (!v) return false; this.reviving(p, v); p.yaw = yawOf(norm([v.at[0] - p.at[0] || 0.001, 0, v.at[2] - p.at[2]])); return true; }
  // where a bot goes in teams: a teammate on the ground close by; else an area - one his side doesn't hold first, near before far, not
  // all of them to the same one. Far off, he goes from spot to spot along the way that's shortest on foot (levels/pvp_zones.js)
  errand(p) {
    const lift = this.map.lift || 1, far = a => distXZ(a, p.at) + Math.abs(a[1] - p.at[1]) * lift, hop = this.map.hop || 62, b = p.brain, near = a => [a[0], this.w.ground(a[0], a[2], a[1] + 1), a[2]];
    const M = this.all.filter(q => q.down && q.at && q.team === p.team && far(q.at) < 40 && !this.all.some(o => o !== p && o.brain && o.brain.saves === q)).sort((x, y) => far(x.at) - far(y.at))[0]; b.saves = M || null; if (M) return M.at.slice();
    const W = this.Z.map((z, i) => { let k = 0, kd = Infinity; this.near.forEach((a, n) => { const d = far(a); if (d < kd) { kd = d; k = n; } }); const foot = this.way[i][k] + kd, mates = this.all.filter(q => q !== p && q.brain && q.team === p.team && q.brain.zone === i).length; return { i, z, v: foot + mates * 22 + (z.own === p.team && !z.hot && Math.abs(z.v) > 0.95 ? 55 : 0) + this.r() * 25 }; }).sort((x, y) => x.v - y.v);
    const { i, z } = W[0]; b.zone = i; if (far(z.at) < hop) { for (let n = 0; n < 8; n++) { const a = this.r() * 6.283, l = Math.sqrt(this.r()) * z.r * 0.75, g = near([z.at[0] + Math.cos(a) * l, z.at[1], z.at[2] + Math.sin(a) * l]); if (Math.abs(g[1] - z.at[1]) < 1.5 && !this.w.blockedAt(g[0], g[2], g[1], 0.3, 1.7)) return g; } return z.at.slice(); }
    let best = null, bd = Infinity; this.near.forEach((a, n) => { const d = far(a); if (d < 6 || d > hop) return; const v = this.way[i][n] + d + this.r() * 8; if (v < bd) { bd = v; best = a; } }); return best || this.near[0];
  }

  // ---- out: one bundle a headset, PVP.hz times a second: everyone who moved (those far off every other time), what happened, your health ----
  tell() {
    if (this.dirty) { this.dirty = false; const h = this.host, s = JSON.stringify({ t: 'roster', host: h ? h.slot : -1, phase: this.phase, cfg: this.cfg, next: this.next, free: this.anyFree ? 1 : 0, custom: this.custom ? 1 : 0, left: Math.ceil(this.t), score: this.points, win: this.phase === 'end' ? this.winner() : null, pl: this.all.map(p => [p.slot, p.id, p.hero, p.team, p.bot ? 1 : 0, p.k, p.d, p.ready ? 1 : 0, p.a]) }); for (const p of this.humans) p.send(s); }
    if (this.phase === 'lobby') { this.ev = []; for (const p of this.humans) p.mine = []; return; }
    let up = 0, low = 0; const T = this.cfg.mode === 'teams' && this.Z.length ? `,"S":[${this.points}],"z":[${this.Z.map(z => `[${z.own},${Math.round(z.v * 100)},${z.hot ? 1 : 0}]`)}]` : ''; for (const p of this.all) { if (p.alive) up |= 1 << p.slot; if (p.down) low |= 1 << p.slot; if (!p.raw && p.pose) p.raw = `[${p.slot},${JSON.stringify(p.pose)}]`; }
    const E = this.ev.length ? JSON.stringify(this.ev).slice(1, -1) : ''; this.ev = [];
    for (const p of this.humans) {
      if (!p.ready) { p.mine = []; continue; }
      const L = []; for (const q of this.all) if (q !== p && q.raw && (!p.at || !q.at || distXZ(p.at, q.at) < 45 || (this.frame + q.slot) % 2)) L.push(q.raw);
      const M = p.mine.length ? JSON.stringify(p.mine).slice(1, -1) : ''; p.mine = [];
      p.send(`{"t":"w","c":${Math.round(this.t * 10) / 10},"a":${up},"d":${low}${T},"h":${Math.ceil(Math.max(0, p.hp))},"b":${p.bleed ? 1 : 0},"s":${p.safe > 0 ? 1 : 0},"r":${p.alive || p.down ? 0 : Math.ceil(p.back)},"o":${p.down ? Math.max(1, Math.ceil(p.left)) : 0},"p":[${L.join(',')}],"e":[${E}${E && M ? ',' : ''}${M}]}`);
    }
  }
}
