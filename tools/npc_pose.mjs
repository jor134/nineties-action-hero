// dev tool: dump a mission's hostage (or terrorist) as the game poses it, for tools/hand_render.py (/tmp/pose.json).
// node --import ./test/stub-loader.mjs tools/npc_pose.mjs [hostage|enemy] [index] [freed]   (LEVEL=jungle for the jungle base)
import { readFileSync, writeFileSync } from 'node:fs';
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { makeEngine, FakeCanvas } = await import('../test/mock-wle.mjs');
globalThis.OffscreenCanvas = FakeCanvas;
globalThis.fetch = async (u) => { const b = readFileSync(ROOT + '/static/' + u); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { Game } = await import('../js/game/game.js');
const { RIGS } = await import('../js/game/wle/chars.js');
const engine = makeEngine(ROOT); const s = engine.scene; const player = s.addObject(null); player.name = 'Player';
const g = new Game(engine, { player, cam: s.addObject(player), left: s.addObject(player), right: s.addObject(player) }); await g.boot();
await g.enterMission(5, process.env.LEVEL || 'dam');
const kind = process.argv[2] || 'hostage', i = +(process.argv[3] || 0);
if (process.argv[4] === 'freed') g.mission.hostages[i].freed = true;
for (let k = 0; k < 20; k++) g.tick(1 / 72);
const c = kind === 'hostage' ? g.hostageChars[i] : g.enemyChars[i].c, P = kind === 'hostage' ? g.mission.hostages[i].pos : g.mission.enemies[i].pos;
const d = readFileSync(ROOT + '/static/' + RIGS[c.kind].file), L = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + L).toString()), nodes = {};
const walk = (n, o) => { const w = o.wT(); nodes[n] = { t: w.t, r: w.r, s: w.s }; (j.nodes[n].children || []).forEach((ch, k) => walk(ch, o.children[k])); };
j.scenes[j.scene || 0].nodes.forEach((r, k) => walk(r, c.inst.children[k] || c.inst));
writeFileSync('/tmp/pose.json', JSON.stringify({ hero: { file: RIGS[c.kind].file, nodes }, gun: null, head: P, twoHand: false, gunId: null }));
console.log(kind, i, 'at', P.map(v => v.toFixed(2)).join(','));
