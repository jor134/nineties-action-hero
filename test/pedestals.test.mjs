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
  const cur = g.displays.find(d => d.slot.id === g.heroId); B.show(false); at(cur); press();
  assert(B.visible && titles.length && titles.at(-1)[0].startsWith(HEROES[g.heroId].name) && /YOUR MOVES/.test(titles.at(-1)[1]), 'your own hero: his board opens: ' + JSON.stringify(titles.at(-1)));
  const locked = g.displays.find(d => d.slot.id !== g.heroId);   // lock one for the check (this test save has them all open)
  const open0 = g.prog.heroOpen.bind(g.prog), lock0 = g.prog.heroLock.bind(g.prog);
  g.prog.heroOpen = id => id === locked.slot.id ? false : open0(id); g.prog.heroLock = id => id === locked.slot.id ? 'FINISH THE PRISON' : lock0(id);
  if (locked) { B.show(false); const was = g.heroId; at(locked); press();
    assert(B.visible && titles.at(-1)[0].startsWith(HEROES[locked.slot.id].name) && /LOCKED|FULL GAME/.test(titles.at(-1)[1]) && g.heroId === was, 'a locked hero: his board, marked locked, and you stay who you were: ' + JSON.stringify(titles.at(-1)));
    console.log('locked board', titles.at(-1)); }
  g.prog.heroOpen = open0; g.prog.heroLock = lock0; B.set = set0;
}
process.exit(0);
