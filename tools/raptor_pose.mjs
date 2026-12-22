// dev tool: The Rapture as the game poses him, for tools/hand_render.py (/tmp/pose.json).  node --import ./test/stub-loader.mjs tools/raptor_pose.mjs idle|walk|run|bite|dead|own
import { readFileSync, writeFileSync } from 'node:fs';
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, ''), mode = process.argv[2] || 'idle';
const { makeEngine, FakeCanvas } = await import('../test/mock-wle.mjs'); globalThis.OffscreenCanvas = FakeCanvas;
globalThis.fetch = async (u) => { const b = readFileSync(ROOT + '/static/' + u); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { Gfx } = await import('../js/game/wle/gfx.js'), { Raptor } = await import('../js/game/wle/raptor.js'), { qaxis, qmul, addScaled, forward } = await import('../js/game/math.js');
const engine = makeEngine(ROOT), file = 'assets/models/hero_raptor.glb', c = new Raptor(new Gfx(engine), await engine.loadGLTF(file), 'hero_raptor'); await Raptor.ready();
const v = { walk: 1.5, run: 5.2 }[mode] || 0; let z = 0; for (let k = 0; k < 137; k++) { z -= v / 72; if (mode === 'dead') c.downT += 1 / 72; if (mode === 'bite' && k === 120) c.strike(); c.place([0, 0, z], 0); c.animate(1 / 72); }
if (mode === 'own') { c.hideHead(); const s = c.shoulderAhead(), at = z - s - 0.12; c.reach('L', [-0.22, 1.25, at - 0.35], qaxis([1, 0, 0], 0.2)); c.reach('R', [0.22, 1.3, at - 0.4], qaxis([1, 0, 0], 0.2)); }
const d = readFileSync(ROOT + '/static/' + file), L = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + L).toString()), nodes = {};
const walk = (n, o) => { const w = o.wT(); nodes[n] = { t: [w.t[0], w.t[1], w.t[2] - z], r: w.r, s: w.s }; (j.nodes[n].children || []).forEach((ch, k) => walk(ch, o.children[k])); }; j.scenes[0].nodes.forEach((r, k) => walk(r, c.inst.children[k] || c.inst));
writeFileSync('/tmp/pose.json', JSON.stringify({ hero: { file, nodes }, gun: null, head: [0, 0, 0] })); console.log(mode, 'eyes', (-c.shoulderAhead() - 0.12).toFixed(2), 'shoulders', c.shoulderAhead().toFixed(2), 'm ahead');
