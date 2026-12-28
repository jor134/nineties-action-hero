// (18 Dec) every pedestal: the full hero within 1.5 m, the light copy at 12 m, once everything has loaded
// Runs the real game code (js/game/game.js) on the mock engine: boots the dojo, shoots targets, runs the drill,
// plays the Dam mission (kills, disarms, frees, extracts) and a 2-player co-op session through an in-memory room
// that behaves like the Durable Object in worker/index.js.
import { HEROES } from '../js/game/heroes.js';
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { makeEngine, FakeCanvas } from './mock-wle.mjs';
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
globalThis.OffscreenCanvas = FakeCanvas;
globalThis.fetch = async (u) => { const b = readFileSync(ROOT + '/static/' + u); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
// Jean-Claude Dam has no guns (heroes.js noGuns, 15 Dec). These tests use him as the hero with ordinary guns to test the gun
// handling, so his lock is off here (vr.test.mjs's NO GUNS test switches it back on)
const { HEROES: H0 } = await import('../js/game/heroes.js'); const NOGUNS = H0.jcvd.noGuns; delete H0.jcvd.noGuns; void NOGUNS;
// in-memory co-op room (same rules as worker/index.js Room)
const rooms = new Map();
globalThis.location = { protocol: 'https:', host: 'test' };
globalThis.WebSocket = class {
  constructor(url) {
    this.code = url.split('/').pop(); this.readyState = 0; const room = rooms.get(this.code) || []; rooms.set(this.code, room);
    setTimeout(() => {
      if (room.length >= 3) { this.onclose && this.onclose({ code: 409, reason: 'room full' }); return; }
      this.id = 'p' + Math.random().toString(36).slice(2, 6); this.joined = Date.now() + room.length; room.push(this); this.readyState = 1; this.onopen && this.onopen();
      const host = room.reduce((a, b) => a.joined <= b.joined ? a : b).id;
      this.deliver({ t: 'welcome', id: this.id, host, players: room.map(w => ({ id: w.id, name: 'HERO' })) });
      for (const w of room) if (w !== this) w.deliver({ t: 'join', id: this.id, host });
    }, 0);
  }
  deliver(m) { this.onmessage && this.onmessage({ data: JSON.stringify(m) }); }
  send(s) { const m = JSON.parse(s); m.f = this.id; const room = rooms.get(this.code); if (m.t === 'hello') return; for (const w of room) if (w !== this && (!m.to || m.to === w.id)) w.deliver(m); }
  close() { const room = rooms.get(this.code); const i = room.indexOf(this); if (i >= 0) room.splice(i, 1); this.readyState = 3; }
};
const { Game, MISSION_FILMS, ENDING_FILM } = await import('../js/game/game.js');
const { HEROES: HEROES_T } = await import('../js/game/heroes.js');
const DM = (await import('../js/game/levels/dojo.js')).DOJO.menu;   // the Matrix terminal
const { PHASE } = await import('../js/game/mission.js');
const { distXZ, forward, yawOf, norm, sub } = await import('../js/game/math.js');

async function newGame() {
  const engine = makeEngine(ROOT); const s = engine.scene;
  const player = s.addObject(null); player.name = 'Player'; { const sun = s.addObject(null); sun.name = 'Sun'; sun.addComponent('light', { shadows: false, shadowRange: 40 }); } const cam = s.addObject(player); cam.name = 'NonVrCamera';
  const g = new Game(engine, { player, cam, left: s.addObject(player), right: s.addObject(player) }); g.heroId = 'jcvd'; g.prog.all = true; g.arriveMs = 0; await g.boot(); g.guns.rifle.mode = 'auto'; return g;   // the rifle starts on semi; these runs hold the trigger. (These tests start as Jean-Claude Dam with everything open: DEV > UNLOCK EVERYTHING)
}
const step = (g, n = 1, dt = 1 / 72) => { for (let i = 0; i < n; i++) g.tick(dt); };
const lookAt = (g, p) => { const h = g.headWorld(), d = norm(sub(p, h)); g.p.yaw = yawOf(norm([d[0], 0, d[2]])); g.p.pitch = Math.asin(d[1]); g.placeRig(); };
const shootAt = (g, p, frames = 3) => { lookAt(g, p); g.input.mouse.locked = true; g.input.mouse.down = true; step(g, frames); g.input.mouse.down = false; step(g, 2); };


const g = await newGame();
for (let k = 0; k < 600; k++) { const all = g.displays.length >= 9 && g.displays.every(D => D.lo && D.hi); if (all) break; await new Promise(r => setTimeout(r, 50)); }
assert.equal(g.displays.length, 9, 'nine pedestals'); console.log('displays', g.displays.length, g.displays.map(D => D.slot.id + ':' + (D.lo ? 'lo' : '-') + (D.hi ? 'hi' : '-')).join(' '));
for (const D of g.displays) {
  const s = D.slot.pos, a = s.yaw !== undefined ? D.slot.yaw : 0;
  g.p.body = [s[0] + Math.sin(D.slot.yaw) * 1.5, 0, s[2] + Math.cos(D.slot.yaw) * 1.5]; g.p.feet = g.p.body.slice(); g.placeRig(); step(g, 3);
  const near = D.c === D.hi; g.p.body = [s[0] + Math.sin(D.slot.yaw) * 12, 0, s[2] + Math.cos(D.slot.yaw) * 12]; g.p.feet = g.p.body.slice(); g.placeRig(); step(g, 3);
  const far = D.c === D.lo; const h = g.headWorld(); assert(near && far, D.slot.id + ': full up close (' + near + '), light far away (' + far + ')');
}

// (19 Dec) no headset (desktop E): standing at a pedestal and pressing it picks that hero
{
  const D = g.displays.find(d => d.slot.id !== g.heroId && g.prog.heroOpen(d.slot.id)), s = D.slot.pos;
  g.p.body = [s[0] + Math.sin(D.slot.yaw) * 1.2, 0, s[2] + Math.cos(D.slot.yaw) * 1.2]; g.p.feet = g.p.body.slice(); g.placeRig(); step(g, 2);
  g.input.pressedKeys.add('KeyE'); g.input.keys.add('KeyE'); step(g, 1); g.input.keys.delete('KeyE'); step(g, 2);
  assert.equal(g.heroId, D.slot.id, 'E at a pedestal picks his hero'); console.log('E picks', D.slot.id);
  g.p.body = [s[0] + Math.sin(D.slot.yaw) * 6, 0, s[2] + Math.cos(D.slot.yaw) * 6]; g.p.feet = g.p.body.slice(); g.placeRig(); step(g, 2);
  const was = g.heroId; g.input.pressedKeys.add('KeyE'); step(g, 1); assert.equal(g.heroId, was, 'E far from every pedestal picks nobody');
}

// (20 Dec) pressing E / gripping at a pedestal always opens that hero's board beside him: the hero you already are, and a locked one
{
  const at = D => { const s = D.slot.pos; g.p.body = [s[0] + Math.sin(D.slot.yaw) * 1.2, 0, s[2] + Math.cos(D.slot.yaw) * 1.2]; g.p.feet = g.p.body.slice(); g.placeRig(); step(g, 2); };
  const press = () => { g.input.pressedKeys.add('KeyE'); step(g, 1); };
  const titles = []; const B = g.movesBoard, set0 = B.set.bind(B); B.set = (t, sub, rows) => { titles.push([t, sub]); return set0(t, sub, rows); };
  const HS = g.heroScreen, hset0 = HS.set.bind(HS); HS.set = (t, sub, rows) => { titles.push([t, sub]); return hset0(t, sub, rows); };
  const cur = g.displays.find(d => d.slot.id === g.heroId); B.show(false); at(cur); press();
  assert((B.visible || g.heroScreen.visible) && titles.length && titles.at(-1)[0].startsWith(HEROES[g.heroId].name) && /YOUR MOVES/.test(titles.at(-1)[1]), 'your own hero: his board opens: ' + JSON.stringify(titles.at(-1)));
  const locked = g.displays.find(d => d.slot.id !== g.heroId);   // lock one for the check (this test save has them all open)
  const open0 = g.prog.heroOpen.bind(g.prog), lock0 = g.prog.heroLock.bind(g.prog);
  g.prog.heroOpen = id => id === locked.slot.id ? false : open0(id); g.prog.heroLock = id => id === locked.slot.id ? 'FINISH THE PRISON' : lock0(id);
  if (locked) { B.show(false); const was = g.heroId; at(locked); press();
    assert((B.visible || g.heroScreen.visible) && titles.at(-1)[0].startsWith(HEROES[locked.slot.id].name) && /LOCKED|FULL GAME/.test(titles.at(-1)[1]) && g.heroId === was, 'a locked hero: his board, marked locked, and you stay who you were: ' + JSON.stringify(titles.at(-1)));
    console.log('locked board', titles.at(-1)); }
  g.prog.heroOpen = open0; g.prog.heroLock = lock0; B.set = set0; HS.set = hset0;
}

// (20 Dec) a black screen on the wall beside every hero: on the wall (just in front of its face), lit with that hero's moves when you
// grip him, black again when you walk off
{
  const fwd = y => [-Math.sin(y), 0, -Math.cos(y)], inWall = p => g.world.boxes.some(b => b.kind === 'wall' || b.tag === 'wall' || b.type === 'wall' ? (p[0] >= b.min[0] && p[0] <= b.max[0] && p[2] >= b.min[2] && p[2] <= b.max[2] && p[1] >= b.min[1] && p[1] <= b.max[1]) : false);
  const anyBox = p => g.world.boxes.some(b => p[0] >= b.min[0] && p[0] <= b.max[0] && p[2] >= b.min[2] && p[2] <= b.max[2] && p[1] >= b.min[1] && p[1] <= b.max[1]);
  const { HERO_SCREEN } = await import('../js/game/game.js'); assert(Math.abs(HERO_SCREEN.w / HERO_SCREEN.h - 16 / 9) < 1e-6, 'the screen is 16:9, as the films are');
  assert.equal(g.heroScreens.size, g.displays.length, 'a screen per pedestal');
  for (const D of g.displays) {
    const sc = g.heroScreens.get(D.slot.id), f = fwd(D.slot.yaw), back = [-f[0], 0, -f[2]];
    const d = [sc.pos[0] - D.slot.pos[0], sc.pos[2] - D.slot.pos[2]], behind = d[0] * back[0] + d[1] * back[2];
    assert(behind > 0.6 && behind < 0.75, D.slot.id + ': screen just in front of the wall behind him, ' + behind.toFixed(2) + ' m back');
    assert(!anyBox(sc.pos), D.slot.id + ': screen face is in the open');
    const deeper = [sc.pos[0] + back[0] * 0.25, sc.pos[1], sc.pos[2] + back[2] * 0.25]; assert(anyBox(deeper), D.slot.id + ': 25 cm behind the screen is the wall');
    const rt = [-back[2], 0, back[0]];   // along the wall
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const c = [sc.pos[0] + rt[0] * a * (HERO_SCREEN.w / 2 + 0.06), sc.pos[1] + b * (HERO_SCREEN.h / 2 + 0.06), sc.pos[2] + rt[2] * a * (HERO_SCREEN.w / 2 + 0.06)];
      assert(!anyBox(c), D.slot.id + ': screen corner in the open'); assert(anyBox([c[0] + back[0] * 0.25, c[1], c[2] + back[2] * 0.25]), D.slot.id + ': wall behind every corner (no doorway, no wing end)');
    }
  }
  const D = g.displays.find(d => d.slot.id !== g.heroId) || g.displays[0], s = D.slot.pos;
  g.p.body = [s[0] + Math.sin(D.slot.yaw) * 1.2, 0, s[2] + Math.cos(D.slot.yaw) * 1.2]; g.p.feet = g.p.body.slice(); g.placeRig(); step(g, 2);
  g.heroScreen.show(false); g.movesBoard.show(false); g.input.pressedKeys.add('KeyE'); step(g, 1);
  assert(g.heroScreen.visible && g.heroScreenOn === D.slot.id && !g.movesBoard.visible, 'grip: his wall screen lights, no floating board');
  g.p.body = [s[0] + Math.sin(D.slot.yaw) * 6, 0, s[2] + Math.cos(D.slot.yaw) * 6]; g.p.feet = g.p.body.slice(); g.placeRig(); step(g, 2);
  assert(!g.heroScreen.visible && g.heroScreenOn === null, 'walk off: black again'); console.log('wall screens ok');
}

// (20 Dec) hero films: gripping a hero with a film plays it on his wall screen, then his moves; gripping again skips; walking off stops it
{
  const { statSync } = await import('node:fs'), { HERO_FILMS } = await import('../js/game/game.js');
  for (const [id, src] of Object.entries(HERO_FILMS)) { assert(HEROES[id], src + ' is for a real hero'); assert(statSync(new URL('../static/' + src, import.meta.url)).size < 25 * 1024 * 1024, src + ' fits a Worker asset'); }
  const vids = []; globalThis.document = { createElement: t => t === 'canvas' ? new FakeCanvas(1, 1) : (vids.push({ t, readyState: 4, currentTime: 0, duration: 10, paused: false, ended: false, muted: false,
    setAttribute() {}, removeAttribute() { this.src = null; }, load() {}, pause() { this.paused = true; }, play() { this.paused = false; return Promise.resolve(); } }), vids.at(-1)) };
  const id = Object.keys(HERO_FILMS)[0], D = g.displays.find(d => d.slot.id === id), s = D.slot.pos;
  const go = r => { g.p.body = [s[0] + Math.sin(D.slot.yaw) * r, 0, s[2] + Math.cos(D.slot.yaw) * r]; g.p.feet = g.p.body.slice(); g.placeRig(); step(g, 2); };
  const grip = () => { g.input.pressedKeys.add('KeyE'); step(g, 1); };
  go(6); go(1.2); grip();
  assert(g.heroFilm && g.heroFilm.id === id && vids.at(-1).src === HERO_FILMS[id] && !g.heroScreen.visible, id + ': his film plays on his screen');
  vids.at(-1).currentTime = 3; step(g, 3); assert(g.heroFilm, 'still playing');
  vids.at(-1).onended(); step(g, 2); assert(!g.heroFilm && g.heroScreen.visible && g.heroScreenOn === id, 'film over: his moves on the screen');
  grip(); assert(g.heroFilm, 'grip again: the film again'); grip(); assert(!g.heroFilm && g.heroScreen.visible, 'grip while it plays: skips to his moves');
  grip(); assert(g.heroFilm, 'and again'); go(6); assert(!g.heroFilm && !g.heroScreen.visible, 'walk off: film stopped, screen black');
  const other = g.displays.find(d => !HERO_FILMS[d.slot.id]); if (other) { const o = other.slot.pos; g.p.body = [o[0] + Math.sin(other.slot.yaw) * 1.2, 0, o[2] + Math.cos(other.slot.yaw) * 1.2]; g.p.feet = g.p.body.slice(); g.placeRig(); step(g, 2); grip();
    assert(!g.heroFilm && g.heroScreen.visible, other.slot.id + ' has no film yet: straight to his moves'); }
  delete globalThis.document; console.log('hero films ok', vids.length, 'videos');
}
// (22 Dec, Jordan) heroes not released yet: no pedestal for players; with DEV open, Policebot's and The Rapture's, each with his wall
// screen and (once made) his film; gripping one plays as him; LOCK DEV takes them away
{ const { DOJO } = await import('../js/game/levels/dojo.js'), { HERO_FILMS } = await import('../js/game/game.js'), T = DOJO.testSlots, fwd = s => [s.pos[0] + Math.sin(s.yaw) * -1.6, 0, s.pos[2] + Math.cos(s.yaw) * -1.6];
  assert(!g.devOk && !g.displays.some(D => D.slot.test) && !g.prog.heroOpen('raptor'), 'players: nine pedestals');
  const n0 = g.world.boxes.length; g.devOk = true; await g.testHeroes(); step(g, 5);
  const D = T.map(s => g.displays.find(d => d.slot === s)); assert(g.displays.length === 11 && D.every(d => d && d.c && g.heroScreens.get(d.slot.id)), 'DEV: eleven, each with a hero and a wall screen'); assert(D[1].c.raptor && D[0].lo && D[0].hi, 'the raptor his own body, Policebot light and full'); assert.equal(g.world.boxes.length, n0 + 2, 'both plinths solid');
  for (const s of T) for (const o of DOJO.heroSlots) assert(distXZ(s.pos, o.pos) > 3.5, s.id + ' clear of ' + o.id);
  await g.testHeroes(); assert.equal(g.displays.length, 11, 'asked again: no doubles');
  let film = null; const hf = g.heroFilmStart; g.heroFilmStart = (id) => { film = HERO_FILMS[id]; return true; };
  for (const id of ['policebot', 'raptor']) { const s = T.find(s => s.id === id); film = null; g.p.body = fwd(s); g.p.feet = g.p.body.slice(); g.placeRig(); step(g, 2); g.input.pressedKeys.add('KeyE'); step(g, 1); assert.equal(g.heroId, id, 'E at his pedestal plays as him'); assert.equal(film, HERO_FILMS[id] || null, id + ': film'); assert.equal(g.heroScreenOn, id, 'his own screen'); }
  g.heroFilmStart = hf; assert(HERO_FILMS.raptor && readFileSync(ROOT + '/static/' + HERO_FILMS.raptor).length > 1e6, 'the film is there');
  g.pick({ id: 'devlock' }); step(g, 3); assert(g.displays.length === 9 && !g.heroScreens.has('raptor') && g.heroId !== 'raptor' && !g.prog.heroOpen('raptor'), 'LOCK DEV: gone again'); console.log('test pedestals ok'); }
// (25 Dec, Jordan) the dojo with its light baked in, for everyone; DEV > BAKED LIGHT switches it in place; the live lamps if anything is missing
{ const act = l => (l || []).length > 0 && l.every(o => o.active !== false), W = () => g.dojoWalls;
  g.devOk = false; g.enterDojo(); if (g.bakeLoad) await g.bakeLoad; assert.equal(g.bakeBad, undefined, 'the light file is there and was made for this dojo (else: bash tools/bake_dojo.sh)'); assert(act(W().baked) && !act(W().live), 'players: baked light');
  g.pick({ id: 'baked' }); assert(act(W().live) && W().baked.every(o => o.active === false) && g.opts.baked === false, 'off'); g.pick({ id: 'baked' }); assert(act(W().baked) && !act(W().live), 'and on');
  const { applyBake } = await import('../js/game/bake.js'), r = applyBake(g.dojoGeo, g.bakeBuf); let tris = 0; for (const m of Object.values(r.meshes)) { tris += m.idx.length / 3; assert(m.col.every(v => v >= 0 && v <= 1) && m.idx.every(i => i < m.vertexCount)); } assert(tris < 90000, 'triangles ' + tris);
  const bad = g.bakeBuf.slice(0); new Uint8Array(bad)[5] ^= 1; g.bakeBuf = bad; g.enterDojo(); assert(!W().baked && act(W().live) && g.bakeBad, 'a file for another dojo: the live lamps'); console.log('test baked dojo ok', tris, 'triangles'); }
// every map file carries its baked light (tools/bake_map.py), not all white, not black; its pieces swap to the baked materials
{ const fs = await import('node:fs');
  for (const f of ['jungle', 'dam', 'city', 'city_bld', 'prison', 'prisonpvp', 'futurecity', 'futurecity_near_a', 'futurecity_near_b', 'battlefield', 'cave']) {
    const b = fs.readFileSync(ROOT + '/static/assets/' + f + '.glb'), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), at = 28 + n; let have = 0, all = 0, sum = 0, cnt = 0;
    for (const m of j.meshes) for (const p of m.primitives) { all++; const c = p.attributes.COLOR_0; if (c === undefined) continue; have++; const a = j.accessors[c], o = at + j.bufferViews[a.bufferView].byteOffset; assert.equal(a.count, j.accessors[p.attributes.POSITION].count); for (let i = 0; i < a.count; i += 7) { sum += b[o + i * 4 + 1]; cnt++; } }
    assert(have > all * 0.75, f + ': baked light missing (python3 tools/bake_map.py)'); const mean = sum / cnt / 255; assert(mean > 0.4 && mean < 0.97, f + ' mean light ' + mean.toFixed(2)); }
  g.farMat = { old: 1 }; g.decalMats = new Map(); g.mapLevel = 'x'; g.dropMap(); assert(!g.farMat && !g.decalMats, 'a freed map leaves no material with its textures');
  const N = await import('../js/game/wle/gfx.js'), src = { _index: 7, diffuseTexture: { t: 1 }, diffuseColor: [1, 1, 1, 1], ambientColor: [0, 0, 0, 1], shininess: 5, hasParameter: () => true }, comp = c => ({ material: src, mesh: { attribute: a => (a === 4 && c ? {} : null) } }), a = comp(true), b = comp(false), G = Object.create(Object.getPrototypeOf(g)); assert(N.Gfx);
  Object.assign(G, { opts: { baked: true }, gfx: g.gfx, levelId: 'prison' }); const root = { getComponents: () => [a, b], children: [] }; G.bakeMats(root); assert(a.material !== src && a.material.pipeline === 'Baked Lit Textured' && b.material === src, 'only pieces with baked light swap');
  assert(G.bakedAmb(a.material, [0.4, 0.4, 0.4, 1])[0] > 0.5 && G.bakedAmb(src, [0.4, 0.4, 0.4, 1])[0] === 0.4, 'and get more ambient'); a.material = src; G.opts.baked = false; G.bakeMats(root); assert(a.material === src, 'switched off: as they were'); console.log('test baked maps ok'); }
// (28 Dec) the pieces maps make in code (the Dam's rooms, the PvP walls) have their baked light too, made for the pieces as they are now;
// and those pieces are the same every time and for every player
{ const fs = await import('node:fs'), { LEVELS } = await import('../js/game/levels/index.js'), { World, Heightfield } = await import('../js/game/world.js'), { unpackGeo, geoHash, FIXED } = await import('../js/game/bake.js'); let n = 0;
  for (const [id, LV] of Object.entries(LEVELS)) {
    const hf = new Heightfield(new Uint8Array(fs.readFileSync(ROOT + '/static/' + LV.L.height))), build = s => { const w = new World({ hf }); return { geo: LV.build(w, s).geo, w }; }, A = build(1), area = FIXED(A.geo).reduce((t, k) => t + A.geo[k].count, 0);
    if (!LV.L.geoLight) { assert(area < 400, id + ' draws ' + area + ' points in code without baked light: geoLight + python3 tools/bake_map.py ' + id + '_geo'); continue; }
    for (const s of [1, 2, 77]) assert.equal(geoHash(build(s).geo), geoHash(A.geo), id + ': other pieces with seed ' + s); assert.deepEqual(build(1).w.boxes.map(b => [b.min, b.max]), A.w.boxes.map(b => [b.min, b.max]), id + ': other walls on a second visit');
    const f = fs.readFileSync(ROOT + '/static/' + LV.L.geoLight), buf = new Uint8Array(f).buffer, B = unpackGeo(A.geo, buf); assert(B, id + ': baked for other pieces (python3 tools/bake_map.py ' + id + '_geo)'); let t = 0, sum = 0, c = 0;
    for (const m of Object.values(B)) { t += m.idx.length / 3; assert(m.idx.every(i => i < m.vertexCount) && m.pos.every(Number.isFinite)); for (let i = 1; i < m.col.length; i += 4) { sum += m.col[i]; c++; } } assert(t < 33000 && sum / c > 0.35 && sum / c < 0.95, id + ' ' + t + ' ' + sum / c); n++;
    const bad = buf.slice(0); new Uint8Array(bad)[5] ^= 1; assert.equal(unpackGeo(A.geo, bad), null);
    if (id === 'dam') { const drawn = [], G2 = Object.create(Object.getPrototypeOf(g)); Object.assign(G2, { opts: { baked: true }, mat: g.mat, levelId: id, levelRoot: null, gfx: Object.assign(Object.create(Object.getPrototypeOf(g.gfx)), g.gfx, { draw: (r, m, mt, k) => drawn.push([k, m, mt]) }) });
      const mf = k => g.mat[k === 'loose' ? 'metal' : k]; G2.drawGeo(A.geo, mf, buf); const h = drawn.find(d => d[0] === 'house'), l = drawn.find(d => d[0] === 'lamp'); assert(h[2] !== g.mat.house && h[2].pipeline === 'Baked Lit Textured' && h[2].ambientColor[0] > g.mat.house.ambientColor[0] * 1.5 && h[1] !== A.geo.house, 'the rooms draw their baked light'); assert(l[2] === g.mat.lamp && l[1] === A.geo.lamp, 'lamps as they are');
      drawn.length = 0; G2.opts.baked = false; G2.drawGeo(A.geo, mf, buf); assert(drawn.every(d => d[1] === A.geo[d[0]]), 'switched off: the old light'); }
  } assert.equal(n, 3); console.log('test baked rooms ok'); }
process.exit(0);
