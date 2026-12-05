# Past the wrist, only the hand and its fingers: the skin smoothing in tools/auto_rig.py let forearm weight leak along the surface
# into the fingers and thumb (McClane's thumb tip was 18% forearm), so turning the hand dragged them out into long spikes. Every
# vertex more than 2.5 cm past the wrist (and near the hand's line) loses its weights on bones outside that hand. Rewrites in place.
# usage: python3 tools/fix_hand_weights.py static/assets/models/hero_<id>.glb
import sys, json, struct
import numpy as np

path = sys.argv[1]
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
cx = (jpos[names.index('LeftArm')][0] + jpos[names.index('RightArm')][0]) / 2; fixed = 0
for S in ('Left', 'Right'):
    h, fa = jpos[names.index(S + 'Hand')], jpos[names.index(S + 'ForeArm')]; a = (h - fa) / np.linalg.norm(h - fa)
    rel = P - h; al = rel @ a; off = np.linalg.norm(rel - np.outer(al, a), axis=1)
    past = (al > 0.025) & (al < 0.3) & (off < 0.12) & (np.abs(P[:, 0] - cx) > 0.24)
    mine = np.array([n == S + 'Hand' or n.startswith(S + 'Hand') for n in names])
    bad = past & (dense[:, ~mine].sum(1) > 1e-4); fixed += int(bad.sum())
    dense[np.ix_(bad, ~mine)] = 0
    none = bad & (dense.sum(1) < 1e-6); dense[none, names.index(S + 'Hand')] = 1
dense /= np.maximum(1e-9, dense.sum(1, keepdims=True))
top = np.argsort(-dense, 1)[:, :4]; wt = np.take_along_axis(dense, top, 1); wt /= np.maximum(1e-9, wt.sum(1, keepdims=True))
write(prim['attributes']['JOINTS_0'], top); write(prim['attributes']['WEIGHTS_0'], wt)
open(path, 'wb').write(bytes(d)); print(path.split('/')[-1], 'hand vertices cleaned of arm weights:', fixed)
