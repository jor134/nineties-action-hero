# Rambo's machine gun: the Lewis-style diesel gun from "TerminatorLewis-dieselgun" (Vasian-Digital3D, CC BY 4.0), taken out of that
# model (its material 'lewis-dieselgun', skinned to the Terminator's hand), turned straight along its barrel (it sat ~5 degrees off),
# scaled to 1.25 m and baked into this game's gun frame with the grip (the stock's wrist behind the trigger) at the origin, so
# MG.k is 1 and offset 0 in chars.js. Colour texture only, 1024 px. Prints the points for MG in chars.js.
# usage: python3 tools/mg_extract.py terminatorlewis-dieselgun.glb static/assets/models/mg.glb
import sys, io, json, struct
import numpy as np
from PIL import Image

src, out = sys.argv[1:3]
b = open(src, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + jl]); B = b[20 + jl + 8:]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; sz = np.dtype(dt).itemsize
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0)
    if st and st != n * sz: return np.frombuffer(B, np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n)
    return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n).copy()
prim = mat = None
for nd in J['nodes']:
    if 'mesh' not in nd: continue
    for p in J['meshes'][nd['mesh']]['primitives']:
        if J['materials'][p['material']].get('name') == 'lewis-dieselgun': prim, mat = p, J['materials'][p['material']]
assert prim, 'no lewis-dieselgun part'
P = acc(prim['attributes']['POSITION']).astype(float); N = acc(prim['attributes']['NORMAL']).astype(float); UV = acc(prim['attributes']['TEXCOORD_0']).astype(np.float32)
I = acc(prim['indices']).ravel().astype(np.int64)
# straighten: the barrel shroud's long axis onto +Z (the muzzle end), up stays +Y
sh = P[(P[:, 2] > 0.8) & (P[:, 2] < 1.3)]; c = sh.mean(0)
_, _, V = np.linalg.svd((sh - c)[:, [0, 2]]); dxz = V[0] * np.sign(V[0][1]); d = np.array([dxz[0], 0.0, dxz[1]])   # turn only (left-right): the hose and bipod
# hanging under the shroud tilt a full 3D fit; the barrel itself is level
z = d; x = np.cross([0, 1, 0], z); x /= np.linalg.norm(x); y = np.cross(z, x); R = np.stack([x, y, z])   # rows: new axes
P = (P - c) @ R.T; N = N @ R.T
k = 1.25 / (P[:, 2].max() - P[:, 2].min())
def slab(z0, z1, P=P): return P[(P[:, 2] > z0) & (P[:, 2] < z1)]
z0 = P[:, 2].min(); L = P[:, 2].max() - z0; at = lambda f: z0 + f * L
mz_ = slab(at(0.92), at(1.0)); bore_y = (mz_[:, 1].min() + mz_[:, 1].max()) / 2; bore_x = (mz_[:, 0].min() + mz_[:, 0].max()) / 2   # the barrel's middle at the muzzle end
wrist = slab(at(0.24), at(0.27)); grip = np.array([bore_x, wrist[:, 1].min() + 0.035, wrist[:, 2].mean()])   # the hand round the stock's wrist
P = (P - grip) * k   # grip at the origin, metres; muzzle at +Z (gunModel turns the model half round)
f = lambda p: [round(float(-(p[0] - grip[0]) * k), 4), round(float((p[1] - grip[1]) * k), 4), round(float(-(p[2] - grip[2]) * k), 4)]   # model -> gun frame (muzzle -Z)
mz = (P[:, 2].max() / k) + grip[2]
drum = (P[:, 1] / k + grip[1]) > bore_y + 0.08; dr = P[drum] / k + grip
pts = {'muzzle': f([bore_x, bore_y, mz]), 'fore': f([bore_x, bore_y - 0.055, at(0.62)]), 'well': f([dr[:, 0].mean(), dr[:, 1].max(), dr[:, 2].mean()]),
       'rack': f([bore_x + 0.04, bore_y, at(0.33)]), 'light': f([bore_x, bore_y - 0.04, at(0.9)]), 'sight': f([bore_x, bore_y + 0.07, at(0.27)])}
# texture: colour only, at most 1024 px
ti = mat['pbrMetallicRoughness']['baseColorTexture']['index']; im = J['images'][J['textures'][ti]['source']]; v = J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0)
img = Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB'); img.thumbnail((1024, 1024), Image.LANCZOS); bio = io.BytesIO(); img.save(bio, 'JPEG', quality=88)
# weld duplicate vertices (same position and texture coordinate) and write
key = np.c_[np.round(P / 1e-6), np.round(UV / 1e-6)].astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
P, N, UV, I = P[first], N[first], UV[first], inv[I]; N /= np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True))
blob = bytearray(); views, accs = [], []
def view(data, target=None):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
def put(arr, typ, comp=5126, target=34962):
    a = {'bufferView': view(np.ascontiguousarray(arr).tobytes(), target), 'componentType': comp, 'count': len(arr), 'type': typ}
    if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
big = len(P) > 65535
prm = {'attributes': {'POSITION': put(P.astype(np.float32), 'VEC3'), 'NORMAL': put(N.astype(np.float32), 'VEC3'), 'TEXCOORD_0': put(UV, 'VEC2')},
       'indices': put(I.astype(np.uint32 if big else np.uint16), 'SCALAR', 5125 if big else 5123, 34963), 'material': 0}
G = {'asset': {'version': '2.0', 'generator': 'nah mg_extract.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'mg', 'mesh': 0}], 'meshes': [{'name': 'mg', 'primitives': [prm]}],
     'materials': [{'name': 'mg', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.4, 'roughnessFactor': 0.55}}],
     'images': [{'bufferView': view(bio.getvalue()), 'mimeType': 'image/jpeg'}], 'textures': [{'source': 0}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': 0}]}
while len(blob) % 4: blob.append(0)
G['buffers'][0]['byteLength'] = len(blob)
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print('mg', out, round(len(blob) / 1e6, 2), 'MB,', len(I) // 3, 'triangles, scale', round(k, 4))
print('MG points:', json.dumps(pts))
