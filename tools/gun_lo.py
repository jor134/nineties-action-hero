#!/usr/bin/env python3
# Light copies of the heroes' weapons for a 16-player match (24 Dec, Jordan: "would it help if we reduced the triangles on his gun,
# especially when it's on someone else?"): one node, one draw, in the model's own frame, its texture at 256 px (several materials: a small
# palette, one colour a triangle). Your own weapon keeps the full model. Drawn by game.js arenaGun.
# usage: npm i meshoptimizer somewhere; MESHOPT=<there>/node_modules/meshoptimizer python3 tools/gun_lo.py   (then tools/texel_table.py)
import json, struct, io, os, subprocess, tempfile
import numpy as np
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); M = R + '/static/assets/models/'
GUNS = {'mg': 2500, 'deagle': 3500, 'deagle_silver': 3500, 'sword': 1200, 'pistol': 3000, 'shotgun': 1800, 'smg': 1500, 'rifle_lo': 7000}   # rifle_lo: the terrorists' copy of the rifle (32 draws)
CT = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}
def load(f):
    d = open(f, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); B = d[28 + jl:]
    def acc(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; dt = CT[a['componentType']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0); sz = np.dtype(dt).itemsize * n
        if st and st != sz: return np.frombuffer(B, np.uint8, st * (a['count'] - 1) + sz, o)[np.arange(a['count'])[:, None] * st + np.arange(sz)].copy().view(dt).reshape(-1, n)
        return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n)
    def img(ti): v = J['bufferViews'][J['images'][J['textures'][ti]['source']]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB')
    out = []
    def walk(i, T):
        n = J['nodes'][i]; L = np.eye(4)
        if 'matrix' in n: L = np.array(n['matrix']).reshape(4, 4).T
        else:
            x, y, z, w = n.get('rotation', [0, 0, 0, 1]); Q = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
            L[:3, :3] = Q * np.array(n.get('scale', [1, 1, 1])); L[:3, 3] = n.get('translation', [0, 0, 0])
        T = T @ L
        if 'mesh' in n:
            for p in J['meshes'][n['mesh']]['primitives']:
                a = p['attributes']; P = acc(a['POSITION']).astype(float) @ T[:3, :3].T + T[:3, 3]; N = acc(a['NORMAL']).astype(float) @ np.linalg.inv(T[:3, :3]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
                m = J['materials'][p.get('material', 0)].get('pbrMetallicRoughness', {}); t = m.get('baseColorTexture')
                out.append((P, N, acc(a['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in a else np.zeros((len(P), 2)), acc(p['indices']).astype(np.uint32).reshape(-1, 3), np.array(m.get('baseColorFactor', [1, 1, 1, 1])[:3]), img(t['index']) if t else None, p.get('material', 0)))
        for c in n.get('children', []): walk(c, T)
    for i in J['scenes'][J.get('scene', 0)]['nodes']: walk(i, np.eye(4))
    return J, out
def simplify(P, N, U, I, target):
    with tempfile.TemporaryDirectory() as td:
        open(td + '/i', 'wb').write(struct.pack('<ii', len(P), len(I)) + P.astype('<f4').tobytes() + N.astype('<f4').tobytes() + U.astype('<f4').tobytes() + I.astype('<u4').tobytes())
        print('   ', subprocess.run(['node', R + '/tools/gun_simplify.mjs', td + '/i', td + '/o', str(target)], check=True, capture_output=True, text=True).stdout.strip()); return np.fromfile(td + '/o', '<u4').reshape(-1, 3)
os.makedirs(M + 'arena', exist_ok=True)
for name, target in GUNS.items():
    J, parts = load(M + name + '.glb'); tot = sum(len(p[3]) for p in parts); one = len({p[6] for p in parts}) == 1; print(name, tot, 'triangles,', len(parts), 'pieces'); Ps, Ns, Us, Is, base = [], [], [], [], 0
    pal = []
    for P, N, U, I, f, im, _ in parts:
        T = simplify(P, N, U, I, max(24, int(target * len(I) / tot)))
        if not len(T): continue
        if one: used, inv = np.unique(T, return_inverse=True); p, n, u, t = P[used], N[used], U[used], inv.reshape(-1, 3)
        else:   # one colour a triangle, in a 32 x 32 palette
            tx = np.asarray(im.resize((64, 64), Image.BOX), float) / 255 if im else np.ones((64, 64, 3)); uv = U[T].mean(1) % 1; tone = (tx.reshape(-1, 3).mean(0) * f if not im else tx[(U[I].reshape(-1, 2)[:, 1] % 1 * 63).astype(int), (U[I].reshape(-1, 2)[:, 0] % 1 * 63).astype(int)].mean(0) * f); col = np.round((0.3 * tx[(uv[:, 1] * 63).astype(int), (uv[:, 0] * 63).astype(int)] * f + 0.7 * tone) * 40) / 40   # mostly the piece's own tone: one texel a triangle speckles
            for c in map(tuple, col):
                if c not in pal: pal.append(c)
            k = np.array([pal.index(tuple(c)) for c in col]); p, n = P[T].reshape(-1, 3), N[T].reshape(-1, 3); u = np.repeat(np.c_[(k % 32 + 0.5) / 32, (k // 32 + 0.5) / 32], 3, 0); t = np.arange(len(p)).reshape(-1, 3)
        Ps.append(p); Ns.append(n); Us.append(u); Is.append(t + base); base += len(p)
    P, N, U, I = np.concatenate(Ps).astype('<f4'), np.concatenate(Ns).astype('<f4'), np.concatenate(Us).astype('<f4'), np.concatenate(Is).astype('<u2'); assert base < 65536 and len(pal) <= 1024
    if one: im = parts[0][5]; f = parts[0][4]; im = im.resize((256, 256), Image.LANCZOS) if im and im.width > 256 else im or Image.new('RGB', (8, 8), 'white')
    else: a = np.zeros((1024, 3), np.uint8); a[:len(pal)] = np.clip(np.array(pal) * 255, 0, 255); im = Image.fromarray(a.reshape(32, 32, 3)); f = np.ones(3)
    bio = io.BytesIO(); im.save(bio, 'JPEG', quality=90) if one and im.width > 32 else im.save(bio, 'PNG')
    mat = json.loads(json.dumps(J['materials'][parts[0][6]])) if one else {'name': name, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 0.6}}
    mat = {k: v for k, v in mat.items() if k in ('name', 'doubleSided', 'pbrMetallicRoughness')}; mat['pbrMetallicRoughness'] = {**{k: v for k, v in mat['pbrMetallicRoughness'].items() if 'Texture' not in k}, 'baseColorTexture': {'index': 0}, 'baseColorFactor': [*map(float, f), 1]}
    blob = b''; views = []
    for d in (P.tobytes(), N.tobytes(), U.tobytes(), I.tobytes(), bio.getvalue()): views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(d)}); blob += d + b'\0' * (-len(d) % 4)
    A = lambda v, c, n, t, **k: {'bufferView': v, 'componentType': c, 'count': n, 'type': t, **k}
    G = {'asset': {**J['asset'], 'generator': 'tools/gun_lo.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'gun-lo', 'mesh': 0}], 'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}], 'materials': [mat], 'textures': [{'source': 0, 'sampler': 0}], 'samplers': [{'magFilter': 9729 if one else 9728, 'minFilter': 9729 if one else 9728}],
         'images': [{'bufferView': 4, 'mimeType': 'image/jpeg' if bio.getvalue()[:2] == b'\xff\xd8' else 'image/png'}], 'accessors': [A(0, 5126, len(P), 'VEC3', min=P.min(0).tolist(), max=P.max(0).tolist()), A(1, 5126, len(P), 'VEC3'), A(2, 5126, len(P), 'VEC2'), A(3, 5123, I.size, 'SCALAR')], 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); open(M + 'arena/' + name + '.glb', 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob)
    print('  ->', len(I), 'triangles', im.size, (28 + len(js) + len(blob)) >> 10, 'KB')
