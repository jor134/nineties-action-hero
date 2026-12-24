// helper of tools/gun_lo.py: simplify one mesh with meshoptimizer, keeping its original vertices (so texture coordinates stay right)
// usage: MESHOPT=/path/to/node_modules/meshoptimizer node tools/gun_simplify.mjs in.bin out.bin target   (in: int32 nv, nt; f32 xyz; f32 nrm; f32 uv; u32 tris)
import { readFileSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const { MeshoptSimplifier: S } = await import(pathToFileURL(createRequire(process.env.MESHOPT + '/package.json').resolve('meshoptimizer')).href); await S.ready;
const b = readFileSync(process.argv[2]), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), [nv, nt] = new Int32Array(ab, 0, 2), P = new Float32Array(ab, 8, nv * 3), N = new Float32Array(ab, 8 + nv * 12, nv * 3), U = new Float32Array(ab, 8 + nv * 24, nv * 2), I = new Uint32Array(ab, 8 + nv * 32, nt * 3), T = +process.argv[4] * 3;
const A = new Float32Array(nv * 5); for (let i = 0; i < nv; i++) { A.set(N.subarray(i * 3, i * 3 + 3), i * 5); A.set(U.subarray(i * 2, i * 2 + 2), i * 5 + 3); }
let [R, err] = S.simplifyWithAttributes(I, P, 3, A, 5, [0.3, 0.3, 0.3, 0.5, 0.5], null, T, 0.08, ['Prune']); let how = 'edges';
if (R.length > T * 1.35) { const q = S.simplifyWithAttributes(I, P, 3, A, 5, [0.05, 0.05, 0.05, 0.3, 0.3], null, T, 0.3, ['Prune']); if (q[0].length < R.length) { [R, err] = q; how = 'looser'; } }   // still no smeared texture seams
if (R.length > T * 1.9) { [R, err] = S.simplifyWithAttributes(I, P, 3, A, 5, [0.1, 0.1, 0.1, 0.2, 0.2], null, T, 0.2, ['Prune', 'Permissive']); how = 'permissive'; }
if (R.length > T * 2.2) { [R, err] = S.simplifySloppy(R, P, 3, null, T, 0.1); how = 'sloppy'; }
writeFileSync(process.argv[3], Buffer.from(new Uint32Array(R).buffer)); console.log(nt, '->', R.length / 3, how, 'error', err.toFixed(4));
