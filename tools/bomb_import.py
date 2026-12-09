# The city's bombs: "Bomb" by heedongq (Sketchfab, CC BY 4.0). Its one mesh with the node transforms applied, stood up (y up), scaled
# to `length` m along its long axis (turned to run along x), resting on y = 0, centred; its base colour shrunk to 512 px (its emissive
# map, the timer's digits, added on top: our pipelines draw colour only). Prints its top's height and extents (for the wires game.js
# lays over it). usage: python3 tools/bomb_import.py bomb.glb static/assets/models/bomb.glb [length]
import sys, json, struct, io
import numpy as np
from PIL import Image
src, dst = sys.argv[1:3]; LEN = float(sys.argv[3]) if len(sys.argv) > 3 else 0.55
d = open(src, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + L]); B = d[20 + L + 8:]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}[a['componentType']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0); sz = np.dtype(dt).itemsize
    if st and st != n * sz: return np.frombuffer(B, np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n)
    return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n).copy()
def M(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    T = np.eye(4); x, y, z, w = n.get('rotation', [0, 0, 0, 1]); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    T[:3, :3] = R * np.array(n.get('scale', [1, 1, 1])); T[:3, 3] = n.get('translation', [0, 0, 0]); return T
P, N, U, I = [], [], [], []
def walk(i, W):
    n = J['nodes'][i]; W = W @ M(n)
    if 'mesh' in n:
        for p in J['meshes'][n['mesh']]['primitives']:
            x = acc(p['attributes']['POSITION']); nn = acc(p['attributes']['NORMAL']); x = x @ W[:3, :3].T + W[:3, 3]; nn = nn @ np.linalg.inv(W[:3, :3])
            idx = acc(p['indices']).ravel()
            if np.linalg.det(W[:3, :3]) < 0: idx = idx.reshape(-1, 3)[:, ::-1].ravel()
            I.append(idx + sum(len(q) for q in P)); P.append(x); N.append(nn); U.append(acc(p['attributes']['TEXCOORD_0']))
    for c in n.get('children', []): walk(c, W)
for r in J['scenes'][0]['nodes']: walk(r, np.eye(4))
P, N, U, I = np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(I)
ext = P.max(0) - P.min(0); print('raw extents', ext.round(3))
# long axis -> x; then rest on y = 0, centred
ax = int(np.argmax([ext[0], 0, ext[2]]))
if ax == 2: R = np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], float); P = P @ R.T; N = N @ R.T
s = LEN / (P[:, 0].max() - P[:, 0].min()); P = P * s; c = (P.max(0) + P.min(0)) / 2; P[:, 0] -= c[0]; P[:, 2] -= c[2]; P[:, 1] -= P[:, 1].min()
N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
def img(i): v = J['bufferViews'][J['images'][J['textures'][i]['source']]['bufferView']]; return Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB')
mt = J['materials'][0]; base = img(mt['pbrMetallicRoughness']['baseColorTexture']['index']).resize((512, 512), Image.LANCZOS)
if 'emissiveTexture' in mt: em = img(mt['emissiveTexture']['index']).resize((512, 512), Image.LANCZOS); base = Image.fromarray(np.clip(np.asarray(base, np.float32) + np.asarray(em, np.float32), 0, 255).astype(np.uint8))
print('bomb', P.min(0).round(3), P.max(0).round(3), len(I) // 3, 'triangles')
blob = bytearray(); views, accs = [], []
def put(arr, typ, comp=5126, target=34962):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': arr.nbytes, 'target': target}); blob.extend(arr.tobytes())
    a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(arr) if typ != 'SCALAR' else arr.size, 'type': typ}
    if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
prim = {'attributes': {'POSITION': put(P.astype(np.float32), 'VEC3'), 'NORMAL': put(N.astype(np.float32), 'VEC3'), 'TEXCOORD_0': put(U.astype(np.float32), 'VEC2')}, 'indices': put(I.astype(np.uint16 if len(P) < 65536 else np.uint32), 'SCALAR', 5123 if len(P) < 65536 else 5125, 34963), 'material': 0}
b2 = io.BytesIO(); base.save(b2, 'JPEG', quality=85); while_pad = None
while len(blob) % 4: blob.append(0)
views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b2.getvalue())}); blob.extend(b2.getvalue())
G = {'asset': {'version': '2.0', 'extras': {'title': 'Bomb', 'author': 'heedongq (https://sketchfab.com/heedongq)', 'license': 'CC-BY-4.0', 'source': 'https://sketchfab.com/3d-models/bomb-de254bd2521c49db9d4710829cf42868'}},
     'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'bomb', 'mesh': 0}], 'meshes': [{'primitives': [prim]}],
     'materials': [{'name': 'bomb', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.6}}], 'textures': [{'source': 0, 'sampler': 0}],
     'images': [{'bufferView': len(views) - 1, 'mimeType': 'image/jpeg'}], 'samplers': [{}], 'accessors': accs, 'bufferViews': views}
while len(blob) % 4: blob.append(0)
G['buffers'] = [{'byteLength': len(blob)}]; js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print('wrote', dst, len(blob) // 1024, 'KB')
