# The tower's lifts: "Elevator" by ART_LOLL (Sketchfab, CC BY 4.0), via You Can't Hide (public/models/lift/elevator.glb). Baked the way
# You Can't Hide places it (js/maps/casino-gfx.js loadLift): its backdrop wall and floor plane dropped, scaled x1 / x0.9 / x0.942,
# turned -90 degrees, so the doorway is at z = 0 facing +z with the car behind it (-z), the floor at y = 0. Its door panels are left
# out (the doors stand open). Textures shrunk to 512 px (the shared texture atlas). One node, one mesh, a primitive per material.
#   python3 tools/lift_import.py elevator.glb static/assets/models/lift.glb [scale]
import sys, json, struct, io, re, math
import numpy as np
from PIL import Image
src, dst = sys.argv[1:3]; K = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
d = open(src, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + L]); B = d[20 + L + 8:]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0); sz = np.dtype(dt).itemsize
    if st and st != n * sz: return np.frombuffer(B, np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n)
    return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n).copy()
def M(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    T = np.eye(4); x, y, z, w = n.get('rotation', [0, 0, 0, 1])
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    T[:3, :3] = R * np.array(n.get('scale', [1, 1, 1])); T[:3, 3] = n.get('translation', [0, 0, 0]); return T
KILL = re.compile(r'^(Wall_|Plane_|(Left|Right)(Outside|Interior)Door)')
c, s_ = math.cos(-math.pi / 2), math.sin(-math.pi / 2)
G = np.eye(4); G[:3, :3] = np.array([[c, 0, s_], [0, 1, 0], [-s_, 0, c]]) @ np.diag([1, 0.9, 0.942]) * K
parts = {}
def walk(i, W):
    n = J['nodes'][i]
    if KILL.match(n.get('name', '')): return
    W = W @ M(n)
    if 'mesh' in n:
        for p in J['meshes'][n['mesh']]['primitives']:
            x = acc(p['attributes']['POSITION']).astype(np.float64); nn = acc(p['attributes']['NORMAL']).astype(np.float64); TW = G @ W
            x = x @ TW[:3, :3].T + TW[:3, 3]; nn = nn @ np.linalg.inv(TW[:3, :3]); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
            uv = acc(p['attributes']['TEXCOORD_0']).astype(np.float64) if 'TEXCOORD_0' in p['attributes'] else np.zeros((len(x), 2))
            idx = acc(p['indices']).ravel().astype(np.int64).reshape(-1, 3)
            if np.linalg.det(TW[:3, :3]) < 0: idx = idx[:, ::-1]
            q = parts.setdefault(p.get('material', 0), [[], [], [], [], 0])
            q[0].append(x); q[1].append(nn); q[2].append(uv); q[3].append(idx + q[4]); q[4] += len(x)
    for ch in n.get('children', []): walk(ch, W)
for r in J['scenes'][J.get('scene', 0)]['nodes']: walk(r, np.eye(4))
allP = np.concatenate([np.concatenate(q[0]) for q in parts.values()]); y0 = allP[:, 1].min()
floor = np.percentile(allP[:, 1], 2)
print('extents', allP.min(0).round(2), allP.max(0).round(2), 'tris', sum(sum(len(i) for i in q[3]) for q in parts.values()))
blob = bytearray(); views, accs, imgs, texs, mats, prims = [], [], [], [], [], []
def put(arr, typ, comp=5126, target=34962):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': arr.nbytes, 'target': target}); blob.extend(arr.tobytes())
    a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': arr.shape[0] if typ != 'SCALAR' else arr.size, 'type': typ}
    if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
texmap = {}
def tex(ti):
    if ti in texmap: return texmap[ti]
    v = J['bufferViews'][J['images'][J['textures'][ti]['source']]['bufferView']]; im = Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB')
    w, h = im.size; k = min(1.0, 512 / max(w, h)); im = im.resize((max(1, int(w * k)), max(1, int(h * k))), Image.LANCZOS); b2 = io.BytesIO(); im.save(b2, 'JPEG', quality=86)
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b2.getvalue())}); blob.extend(b2.getvalue())
    imgs.append({'bufferView': len(views) - 1, 'mimeType': 'image/jpeg'}); texs.append({'source': len(imgs) - 1, 'sampler': 0}); texmap[ti] = len(texs) - 1; return texmap[ti]
for mi, q in parts.items():
    m = J['materials'][mi]; pb = m.get('pbrMetallicRoughness', {}); out = {'name': 'lift-' + m.get('name', str(mi)), 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 0.5}}
    f = list(pb.get('baseColorFactor', [1, 1, 1, 1]))
    if m.get('name') == 'Metal': f = [0.6, 0.63, 0.66, 1]
    if m.get('name') == 'Emission': f = [1, 0.97, 0.9, 1]
    if m.get('name') == 'Mirror': f = [0.55, 0.6, 0.65, 1]
    out['pbrMetallicRoughness']['baseColorFactor'] = f
    if 'baseColorTexture' in pb: out['pbrMetallicRoughness']['baseColorTexture'] = {'index': tex(pb['baseColorTexture']['index'])}
    mats.append(out)
    P = np.concatenate(q[0]); P[:, 1] -= y0 if y0 > -0.05 else 0
    prims.append({'attributes': {'POSITION': put(P.astype(np.float32), 'VEC3'), 'NORMAL': put(np.concatenate(q[1]).astype(np.float32), 'VEC3'), 'TEXCOORD_0': put(np.concatenate(q[2]).astype(np.float32), 'VEC2')},
                  'indices': put(np.concatenate(q[3]).astype(np.uint32).ravel(), 'SCALAR', 5125, 34963), 'material': len(mats) - 1})
G2 = {'asset': {'version': '2.0', 'extras': {'title': 'Elevator', 'author': 'ART_LOLL (https://sketchfab.com/evgenytvidov)', 'license': 'CC-BY-4.0', 'source': 'https://sketchfab.com/3d-models/elevator-221312f2fd7f47af8ba0003f4573f1dd'}},
      'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'lift', 'mesh': 0}], 'meshes': [{'primitives': prims}], 'materials': mats, 'accessors': accs, 'bufferViews': views}
if imgs: G2.update(images=imgs, textures=texs, samplers=[{}])
while len(blob) % 4: blob.append(0)
G2['buffers'] = [{'byteLength': len(blob)}]; js = json.dumps(G2, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print('wrote', dst, len(blob) // 1024, 'KB')
