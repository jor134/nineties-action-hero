# Close the gaps that open at a hero's shoulders when his arms come down: sleeve and jacket (or vest and arm) are separate pieces,
# weighted on their own, so where they meet one follows the arm and the other the chest, and a see-through slit opens between
# them. Here the skin weights round each shoulder are averaged over everything within a few centimetres in space (across pieces,
# which the surface smoothing in tools/auto_rig.py can't do), so the pieces bend together. Rewrites the packed hero in place.
# usage: python3 tools/blend_shoulders.py static/assets/models/hero_<id>.glb [radius_m=0.2] [passes=4]
import sys, json, struct
import numpy as np

path = sys.argv[1]; R = float(sys.argv[2]) if len(sys.argv) > 2 else 0.2; PASSES = int(sys.argv[3]) if len(sys.argv) > 3 else 4
d = bytearray(open(path, 'rb').read()); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); B0 = 20 + jl + 8
def view_of(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]
    o = B0 + v.get('byteOffset', 0) + a.get('byteOffset', 0); assert v.get('byteStride', 0) in (0, n * np.dtype(dt).itemsize), 'interleaved'
    return o, dt, n, a['count'], a.get('normalized', False)
def read(i):
    o, dt, n, c, nz = view_of(i); x = np.frombuffer(bytes(d[o:o + c * n * np.dtype(dt).itemsize]), dt).reshape(c, n)
    return x.astype(np.float64) / np.iinfo(dt).max if nz else x.copy()
def write(i, arr):
    o, dt, n, c, nz = view_of(i)
    if nz: arr = np.round(np.clip(arr, 0, 1) * np.iinfo(dt).max)
    b = np.ascontiguousarray(arr.astype(dt)).tobytes(); d[o:o + len(b)] = b
sk = J['skins'][0]; IB = read(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
names = [J['nodes'][j]['name'].split(':')[-1].split('_')[0] for j in sk['joints']]; jpos = np.array([np.linalg.inv(m)[:3, 3] for m in IB])
prim = next(p for m in J['meshes'] for p in m['primitives'] if 'JOINTS_0' in p['attributes'])
P = read(prim['attributes']['POSITION']); JJ = read(prim['attributes']['JOINTS_0']).astype(int); W = read(prim['attributes']['WEIGHTS_0'])
nj = len(names); dense = np.zeros((len(P), nj)); np.add.at(dense, (np.repeat(np.arange(len(P)), 4), JJ.ravel()), W.ravel())
hands = np.array(['Hand' in n for n in names])
changed = 0
for S in ('Left', 'Right'):
    sh = jpos[names.index(S + 'Arm')]
    reg = np.nonzero(np.linalg.norm(P - sh, axis=1) < R)[0]
    reg = reg[dense[reg][:, hands].sum(1) < 0.01]   # never the hands
    if not len(reg): continue
    X = P[reg]; D2 = ((X[:, None, :] - X[None, :, :]) ** 2).sum(2); nb = D2 < 0.035 ** 2
    # how much each vertex blends: fully near the joint, fading out toward the edge of the region (so nothing jumps at the border)
    k = np.clip((R - np.linalg.norm(X - sh, axis=1)) / (R * 0.5), 0, 1)[:, None]
    w = dense[reg].copy()
    for _ in range(PASSES): w = (1 - k) * dense[reg] + k * (nb @ w) / nb.sum(1, keepdims=True)
    dense[reg] = w; changed += len(reg)
top = np.argsort(-dense, 1)[:, :4]; wt = np.take_along_axis(dense, top, 1); wt /= np.maximum(1e-9, wt.sum(1, keepdims=True))
write(prim['attributes']['JOINTS_0'], top); write(prim['attributes']['WEIGHTS_0'], wt)
open(path, 'wb').write(bytes(d)); print(path.split('/')[-1], 'shoulder weights blended on', changed, 'vertices')
