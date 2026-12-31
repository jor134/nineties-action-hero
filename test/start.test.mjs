// A new player's first minutes (30 Dec): what loads before the menu, PLAY NOW, the Jungle without the rest, the offer after a win, the
// opening film after the first mission, the play counts.
import { strict as assert } from 'node:assert'; import { dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url'; import { statSync } from 'node:fs';
import { makeEngine, FakeCanvas } from './mock-wle.mjs'; import { readFileSync } from 'node:fs'; globalThis.OffscreenCanvas = FakeCanvas;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), LS = new Map(), posts = [];
globalThis.localStorage = { getItem: k => LS.has(k) ? LS.get(k) : null, setItem: (k, v) => LS.set(k, String(v)) };
const { Game } = await import('../js/game/game.js'), { Progress } = await import('../js/game/progress.js');
globalThis.fetch = async (u, o) => { if (u === '/api/steps') { posts.push(JSON.parse(o.body)); return { ok: true }; } if (u.startsWith('/')) return { ok: false, status: 404, json: async () => null }; const b = readFileSync(ROOT + '/static/' + u); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
async function boot() { const engine = makeEngine(ROOT), sc = engine.scene, player = sc.addObject(null); player.name = 'Player'; const got = [], lg = engine.loadGLTF.bind(engine); engine.loadGLTF = async (f, ...a) => { got.push(f); return lg(f, ...a); };
  const g = new Game(engine, { player, cam: sc.addObject(player), left: sc.addObject(player), right: sc.addObject(player) }); g.steps.off = () => !g.opts.counts || g.devOk; g.fullGame = () => false; const lr = g.loadRest.bind(g); g.loadRest = () => { g.gotAtMenu = [...got]; return lr(); }; await g.boot(); g.arriveMs = 0; g.got = got; return g; }
const wait = ms => new Promise(q => setTimeout(q, ms)), step = (g, n = 1) => { for (let i = 0; i < n; i++) g.tick(1 / 72); }, item = (g, id) => g.menu.items.find(q => q.id === id); Progress.paid = Progress.bought = () => false;
const g = await boot(), mb = L => [...new Set(L)].reduce((a, f) => a + statSync(ROOT + '/static/' + f).size, 0) / 1e6;
console.log('before the menu: ' + mb(g.gotAtMenu).toFixed(1) + ' MB of models'); assert(mb(g.gotAtMenu) < 8, 'the menu waits for little: ' + g.gotAtMenu); assert.equal(g.mode, 'dojo'); assert.equal(g.heroId, 'rambo'); assert(!g.introOn(), 'no film before the first mission');
for (const o of [g.gunObj.rifle, g.gunObj.pistol]) assert(o.children[0].children.length, 'his guns are there'); assert(g.body, 'and his body');
assert(g.menu.items[0].id === 'go:jungle' && g.menu.items[0].label === 'PLAY NOW', 'PLAY NOW on top'); { const L = g.menu.layout(), e = L.at(-1); assert(e.y + e.h < g.menu.ch - 60 && L.every((r, i) => !i || r.y >= L[i - 1].y + L[i - 1].h + 6 || r.x >= L[i - 1].x + L[i - 1].w + 6) && L.every(r => r.h >= 38), 'every row fits'); }
// pressed at once: the Jungle, without the city's people or the big rifle
g.pick(g.menu.items[0]); for (let k = 0; k < 600 && g.mode !== 'mission'; k++) await wait(10); assert.equal(g.mode, 'mission'); assert.equal(g.levelId, 'jungle'); console.log('before the Jungle: ' + mb(g.got).toFixed(1) + ' MB of models, the map with them');
assert(!g.got.some(f => /civ_|cop_|\/rifle\.glb|sword|deagle/.test(f)), 'nothing it does not need: ' + g.got.filter(f => /civ_|cop_|\/rifle\.glb/.test(f))); assert(g.enemyChars.length && g.hostageChars.length); const n0 = g.got.length; step(g, 60); await wait(500); assert(g.got.length - n0 <= 1, 'nothing downloads behind the mission: ' + g.got.slice(n0));
for (const o of [g.gunObj.rifle, g.gunObj.pistol]) assert(o.children[0].children.length);
// lost: no offer. Won: the offer first, its page and back; he can still play again
g.menuEnd(false, 'TIME IS UP'); assert(!item(g, 'fullgame'), 'nothing sold after a loss'); g.menuEnd(true, 'JUNGLE CLEAR'); assert(g.menu.items[0].id === 'fullgame' && item(g, 'restart') && item(g, 'dojo')); g.pick(item(g, 'fullgame')); assert.equal(g.menu.page, 'fullgame'); g.pick({ id: 'fullback' }); assert(g.menu.page === 'end' && g.menu.title === 'MISSION COMPLETE', 'back to the end screen');
// back to the dojo: the opening film, once
Object.defineProperty(g.input, 'xr', { get: () => true, configurable: true }); let films = 0; g.introPrep = () => { films++; g.intro = null; }; g.progressWin('jungle'); g.pick({ id: 'dojo' }); assert.equal(g.mode, 'dojo'); assert.equal(films, 1, 'the film after the first mission'); g.menu.page = 'end'; g.pick({ id: 'dojo' }); assert.equal(films, 1, 'once'); delete g.input.xr;
assert(!g.playNow().length, 'the free game is done: no PLAY NOW'); assert(item(g, 'fullgame'));
// the rest arrives now; a hero picked before his guns get here has them when they do
g.setHero('cruise'); g.setHero('mcclane'); for (let k = 0; k < 900 && !g.heroesDone; k++) await wait(20); assert(g.heroesDone, 'everything in'); assert(g.prefabs.rifle && g.prefabs.civ_f1 && g.prefabs.lo_neo); assert(g.gunObj.pistol.children[0].children.length, 'his pistol'); assert.equal(g.got.length, new Set(g.got).size, 'nothing loaded twice: ' + g.got.filter((f, i) => g.got.indexOf(f) !== i));
// the counts: each once, only the step's name and new or not; off means off
const ids = posts.map(p => p.s); for (const s of ['launch', 'mission', 'arrive', 'offer', 'full']) assert.equal(ids.filter(x => x === s).length, 1, s + ': ' + ids); assert(posts.every(p => Object.keys(p).join() === 's,n' && p.n === 1)); g.pick({ id: 'settings' }); g.pick({ id: 'counts' }); const c0 = posts.length; g.steps.step('buy'); assert.equal(posts.length, c0, 'off');
// the next launch: an earlier player, nothing told again
LS.set('nah_counts', 'true'); const h = await boot(); assert.equal(posts.length, c0, 'launch counted once per headset'); assert.equal(h.playNow().length, 0); console.log('start ok', ids.join(' ')); process.exit(0);
