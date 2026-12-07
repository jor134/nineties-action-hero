# Flat-coloured Sketchfab props (West Pipes' sword and SMG): every mesh with its node transforms applied, its colour (material base
# colour x vertex colour, or a colour given here by material name) baked into a small palette picture, turned into the game's gun frame
# by a 3x3 `R3` (rows: game x, y, z from the model's world axes) and scaled so the length along -Z is `length` m, then the origin moved
# to `grip` (in that scaled frame, before the shift). The file faces +Z like every gun file (gunModel turns guns 180 degrees).
# usage: python3 tools/prop_import.py src.glb dst.glb spec.json   (spec: {"R3": [[...]x3], "length": m, "grip": "auto" | [x,y,z],
#        "colors": {material name: [r,g,b]}, "name": node name}); with no dst: prints the model's world extents and parts.
import sys, json, struct, io
import numpy as np
from PIL import Image
src = sys.argv[1]
d = open(src, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + L]); B = d[20 + L + 8:20 + L + 8 + struct.unpack('<I', d[20 + L:24 + L])[0]]
def M(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    T = np.eye(4); t = n.get('translation', [0, 0, 0]); r = n.get('rotation', [0, 0, 0, 1]); s = n.get('scale', [1, 1, 1])
    x, y, z, w = r; R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    T[:3, :3] = R * s; T[:3, 3] = t; return T
CT = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; dt = CT[a['componentType']]; n = NC[a['type']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or n * np.dtype(dt).itemsize
    raw = np.frombuffer(B, np.uint8, count=st * (a['count'] - 1) + n * np.dtype(dt).itemsize, offset=off)
    out = np.lib.stride_tricks.as_strided(raw.view(dt) if st % np.dtype(dt).itemsize == 0 and off % np.dtype(dt).itemsize == 0 else np.frombuffer(raw.tobytes(), dt), (a['count'], n), (st, np.dtype(dt).itemsize)).astype(float)
    if a.get('normalized'): out /= np.iinfo(dt).max
    return out
spec = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else {}
P_, N_, C_ = [], [], []
def walk(i, T):
    n = J['nodes'][i]; T = T @ M(n)
    if 'mesh' in n:
        for p in J['meshes'][n['mesh']]['primitives']:
            P = acc(p['attributes']['POSITION']); Nn = acc(p['attributes']['NORMAL']) if 'NORMAL' in p['attributes'] else np.zeros_like(P)
            idx = acc(p['indices'])[:, 0].astype(int) if 'indices' in p else np.arange(len(P))
            mt = J['materials'][p.get('material', 0)] if J.get('materials') else {}; nm = mt.get('name', '')
            c = np.array(spec.get('colors', {}).get(nm, mt.get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1, 1])[:3]), float)
            col = np.tile(c, (len(P), 1))
            if 'COLOR_0' in p['attributes'] and nm not in spec.get('colors', {}): col = col * acc(p['attributes']['COLOR_0'])[:, :3]
            W = (T[:3, :3] @ P.T).T + T[:3, 3]; NW = (np.linalg.inv(T[:3, :3]).T @ Nn.T).T
            if np.linalg.det(T[:3, :3]) < 0: idx = idx.reshape(-1, 3)[:, ::-1].ravel()
            P_.append(W[idx]); N_.append(NW[idx]); C_.append(col[idx])
            if len(sys.argv) < 3: print('  part', n.get('name'), nm, len(idx) // 3, 'tris', W.min(0).round(3), W.max(0).round(3), 'colour', np.round(col.mean(0), 3))
    for c in n.get('children', []): walk(c, T)
for r in J['scenes'][J.get('scene', 0)]['nodes']: walk(r, np.eye(4))
P = np.concatenate(P_); Nn = np.concatenate(N_); C = np.concatenate(C_)
if len(sys.argv) < 3: print('world extents', P.min(0).round(3), P.max(0).round(3)); sys.exit()
R3 = np.array(spec['R3'], float); G = (R3 @ P.T).T; Nn = (R3 @ Nn.T).T; Nn /= np.linalg.norm(Nn, axis=1, keepdims=True) + 1e-12
G *= spec['length'] / (G[:, 2].max() - G[:, 2].min())
G -= spec['grip']
F = G * [-1, 1, -1]; FN = Nn * [-1, 1, -1]
# palette: the distinct colours (rounded) in an 8x8 picture, each vertex's UV at the middle of its cell
q = np.clip(np.round(C * 255), 0, 255).astype(int); keys, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.ravel()
S = int(np.ceil(np.sqrt(len(keys)))); S = max(2, S); img = np.zeros((S * 4, S * 4, 3), np.uint8)
for k, cc in enumerate(keys): x, y = k % S, k // S; img[y * 4:(y + 1) * 4, x * 4:(x + 1) * 4] = np.clip(cc, 0, 255)
UV = np.stack([(inv % S + 0.5) / S, (inv // S + 0.5) / S], 1)
bio = io.BytesIO(); Image.fromarray(img).save(bio, 'PNG'); png = bio.getvalue()
# weld: one vertex per point and colour (normals averaged), indexed, so the simplifier sees closed surfaces
key = np.c_[np.round(F / 1e-6), np.round(UV * 1e4)].astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
NW = np.zeros((len(first), 3)); np.add.at(NW, inv, FN); FN = NW / np.maximum(1e-9, np.linalg.norm(NW, axis=1, keepdims=True)); F, UV = F[first], UV[first]
n = len(first); IDX = inv.reshape(-1, 3); IDX = IDX[(IDX[:, 0] != IDX[:, 1]) & (IDX[:, 1] != IDX[:, 2]) & (IDX[:, 0] != IDX[:, 2])].ravel().astype(np.uint32)
if spec.get('ratio'):   # simplify each colour's part on its own (tools/qem.c keep + lock); small parts (a thin blade) are kept whole
    import subprocess, tempfile, os
    QEM = os.environ.get('QEM', '/tmp/qem'); T3 = IDX.reshape(-1, 3).astype(np.int64); col = inv[first][T3[:, 0]] if False else np.round(UV[T3[:, 0]] * 1e4).astype(np.int64) @ np.array([1, 100000])
    nP, nN, nUV, nI = [], [], [], []; base = 0
    for c in np.unique(col):
        t = T3[col == c]; used, li = np.unique(t.ravel(), return_inverse=True); li = li.reshape(-1, 3)
        P_c, N_c, U_c = F[used], FN[used], UV[used]
        if len(t) > 3000:
            with tempfile.TemporaryDirectory() as td:
                fi, fo = os.path.join(td, 'i.bin'), os.path.join(td, 'o.bin')
                with open(fi, 'wb') as f: f.write(struct.pack('<ii', len(P_c), len(li))); f.write(P_c.astype(np.float64).tobytes()); f.write(li.astype(np.int32).tobytes())
                subprocess.run([QEM, fi, fo, str(max(200, int(len(li) * spec['ratio']))), 'keep', 'lock'], check=True, stderr=subprocess.DEVNULL)
                r = open(fo, 'rb').read(); nv2, nt2 = struct.unpack('<ii', r[:8]); o = 8 + nv2 * 24
                li = np.frombuffer(r, np.int32, nt2 * 3, o).astype(np.int64).reshape(-1, 3); orig = np.frombuffer(r, np.int32, nv2, o + nt2 * 12).astype(np.int64)
                P_c, N_c, U_c = P_c[orig], N_c[orig], U_c[orig]
        nP.append(P_c); nN.append(N_c); nUV.append(U_c); nI.append(li + base); base += len(P_c)
    print('simplified', len(IDX) // 3, '->', sum(len(x) for x in nI))
    F, FN, UV = np.vstack(nP), np.vstack(nN), np.vstack(nUV); IDX = np.concatenate(nI).ravel().astype(np.uint32); n = len(F)
bufs = [F.astype(np.float32).tobytes(), FN.astype(np.float32).tobytes(), UV.astype(np.float32).tobytes(), png, IDX.tobytes()]
offs = np.cumsum([0] + [len(b) + (-len(b)) % 4 for b in bufs])
blob = b''.join(b + b'\0' * ((-len(b)) % 4) for b in bufs)
out = {'asset': {'version': '2.0', 'generator': 'tools/prop_import.py', 'extras': J['asset'].get('extras', {})}, 'scene': 0, 'scenes': [{'nodes': [0]}],
       'nodes': [{'name': spec.get('name', 'prop'), 'mesh': 0}],
       'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}],
       'materials': [{'name': spec.get('name', 'prop'), 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.5}}],
       'textures': [{'source': 0, 'sampler': 0}], 'samplers': [{'magFilter': 9728, 'minFilter': 9728}], 'images': [{'bufferView': 3, 'mimeType': 'image/png'}],
       'buffers': [{'byteLength': len(blob)}],
       'bufferViews': [{'buffer': 0, 'byteOffset': int(offs[i]), 'byteLength': len(bufs[i])} for i in range(5)],
       'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': n, 'type': 'VEC3', 'min': F.min(0).tolist(), 'max': F.max(0).tolist()},
                     {'bufferView': 1, 'componentType': 5126, 'count': n, 'type': 'VEC3'}, {'bufferView': 2, 'componentType': 5126, 'count': n, 'type': 'VEC2'},
                     {'bufferView': 4, 'componentType': 5125, 'count': len(IDX), 'type': 'SCALAR'}]}
js = json.dumps(out, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
open(sys.argv[2], 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob)
print(spec.get('name'), len(IDX) // 3, 'tris', len(F), 'vertices', 'extent (game frame)', G.min(0).round(4).tolist(), G.max(0).round(4).tolist(), len(keys), 'colours')
