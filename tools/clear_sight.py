# Take the glass out of a gun's red-dot sight. Wonderland draws the lens panes of the imported models as solid (opaque)
# surfaces, which hid the game's own red dot (Game.reticleTick). Removes every triangle that lies wholly inside the sight
# window's box and faces along the bore (|normal z| > 0.8), so the window is clear like a real holographic sight.
# The box is in the game's gun frame (chars.js: gun = offset + rotY(180) * k * model).
# usage: python3 tools/clear_sight.py in.glb out.glb k ox oy oz x0 x1 y0 y1 z0 z1
#   rifle: python3 tools/clear_sight.py rifle.glb rifle.glb 0.0085 0 0.055 -0.16 -0.02 0.02 0.158 0.199 -0.16 -0.055
import sys, json, struct
import numpy as np
src, dst = sys.argv[1], sys.argv[2]; k, ox, oy, oz, x0, x1, y0, y1, z0, z1 = map(float, sys.argv[3:13])
CT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
d = open(src, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + L]); b0 = 20 + L + 8
B = bytearray(d[b0:b0 + struct.unpack('<I', d[20 + L:24 + L])[0]])
def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; dt = CT[a['componentType']]; n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', 0); isz = np.dtype(dt).itemsize * n
    if stride and stride != isz:
        raw = np.frombuffer(bytes(B), np.uint8, a['count'] * stride, off).reshape(a['count'], stride)[:, :isz]
        return np.frombuffer(raw.tobytes(), dt).reshape(a['count'], n).copy()
    return np.frombuffer(bytes(B), dt, a['count'] * n, off).reshape(a['count'], n).copy()
def add(arr, like, target):
    while len(B) % 4: B.append(0)
    o = len(B); B.extend(arr.tobytes()); j['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': arr.nbytes, 'target': target})
    a = {kk: v for kk, v in like.items() if kk in ('componentType', 'type', 'normalized')}; a.update(bufferView=len(j['bufferViews']) - 1, count=arr.size)
    j['accessors'].append(a); return len(j['accessors']) - 1
def mat(nd):
    if 'matrix' in nd: return np.array(nd['matrix']).reshape(4, 4).T
    t = np.array(nd.get('translation', [0, 0, 0])); x, y, z, w = nd.get('rotation', [0, 0, 0, 1]); s = np.array(nd.get('scale', [1, 1, 1]))
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M = np.eye(4); M[:3, :3] = R * s; M[:3, 3] = t; return M
world = {}
def walk(i, P):
    nd = j['nodes'][i]; M = P @ mat(nd)
    if 'mesh' in nd: world.setdefault(nd['mesh'], M)
    for c in nd.get('children', []): walk(c, M)
for r in j['scenes'][j.get('scene', 0)]['nodes']: walk(r, np.eye(4))
cut = 0
for mi, M in world.items():
    for p in j['meshes'][mi]['primitives']:
        if 'indices' not in p: continue
        P = acc(p['attributes']['POSITION']).astype(float); P = (M @ np.c_[P, np.ones(len(P))].T).T[:, :3]
        G = np.c_[-P[:, 0] * k + ox, P[:, 1] * k + oy, -P[:, 2] * k + oz]
        I = acc(p['indices']).reshape(-1, 3).astype(np.int64); T = G[I]
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1)[:, None], 1e-12)
        inside = ((T[..., 0] > x0) & (T[..., 0] < x1) & (T[..., 1] > y0) & (T[..., 1] < y1) & (T[..., 2] > z0) & (T[..., 2] < z1)).all(1)
        drop = inside & (np.abs(n[:, 2]) > 0.8)
        if not drop.any(): continue
        keep = I[~drop].ravel(); cut += int(drop.sum())
        keep = keep.astype(np.uint16) if len(P) < 65536 else keep.astype(np.uint32)
        p['indices'] = add(keep, {'componentType': 5123 if keep.dtype == np.uint16 else 5125, 'type': 'SCALAR'}, 34963)
while len(B) % 4: B.append(0)
j['buffers'] = [{'byteLength': len(B)}]
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
print(dst, 'lens triangles removed:', cut)
