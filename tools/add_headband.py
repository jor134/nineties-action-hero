# Add a karate headband to a rigged hero glb (tools/fbx_import.py / dae_import.py output, before hero_pack): a cloth band round the
# head sitting on the front hairline (hides a hard hairline edge), fitted to the hair and head all the way round, a knot at the back
# and two tails hanging from it. Skinned to the head joint (tails part to the neck so they hang). A colour-only part: hero_pack gives
# it a swatch in the packed texture.
# usage: python3 tools/add_headband.py in.glb out.glb [r,g,b=0.5,0.05,0.04] [height_m=0.042]
import sys, json, struct
import numpy as np

src, dst = sys.argv[1:3]
COL = [float(c) for c in sys.argv[3].split(',')] if len(sys.argv) > 3 else [0.5, 0.05, 0.04]
BH = float(sys.argv[4]) if len(sys.argv) > 4 else 0.042
d = open(src, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); B = bytearray(d[20 + jl + 8:])
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]
    return np.frombuffer(bytes(B), dt, a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n).copy()
skin = J['skins'][0]; jname = [J['nodes'][n]['name'] for n in skin['joints']]
HJ = next(k for k, n in enumerate(jname) if n.endswith(':Head')); NJ = next(k for k, n in enumerate(jname) if n.endswith(':Neck'))

# the head's surface: every vertex mostly on the head joint (hair, scalp, face), glasses left out (the band goes above them)
pts, hair, names = [], [], []
for nd in J['nodes']:
    if 'mesh' not in nd: continue
    nm = nd.get('name', '').lower()
    if 'eyewear' in nm or 'glasses' in nm: continue
    for p in J['meshes'][nd['mesh']]['primitives']:
        a = p['attributes']
        if 'JOINTS_0' not in a: continue
        P = acc(a['POSITION']); Jt = acc(a['JOINTS_0']); W = acc(a['WEIGHTS_0'])
        on = ((Jt == HJ) * W).sum(1) > 0.5
        pts.append(P[on]); names.append(nm)
        if 'hair' in nm: hair.append(P[on])
H = np.concatenate(pts).astype(float); HR = np.concatenate(hair).astype(float) if hair else H
cx = (H[:, 0].min() + H[:, 0].max()) / 2; cz = (H[:, 2].min() + H[:, 2].max()) / 2
# front hairline: where the hair stops covering the skin over the middle of the forehead (a hair shell often runs on under the
# forehead skin, so the lowest hair vertex is not the edge you see). The band is centred on that edge and slopes down to the back.
skin_ = np.concatenate([q for q in pts]) if not hair else np.concatenate([q for q, nm_ in zip(pts, names) if 'hair' not in nm_])
def front_r(P, y):
    s = (np.abs(P[:, 1] - y) < 0.006) & (np.abs(P[:, 0] - cx) < 0.012) & (P[:, 2] > cz)
    return P[s, 2].max() if s.any() else -9
ys = np.arange(HR[:, 1].min(), HR[:, 1].max(), 0.004); cover = [front_r(HR, y) > front_r(skin_, y) + 0.001 for y in ys]
edge = next(y for k, y in enumerate(ys) if sum(cover[k:k + 5]) >= 3)   # mostly covered from here up (skin pokes through here and there)
y_front = edge + 0.002; y_back = y_front - 0.032
print('front hairline at y %.3f; band %.3f (front) to %.3f (back)' % (edge, y_front, y_back))

N_ = 48; ring = []
for k in range(N_):
    ang = 2 * np.pi * k / N_; dx, dz = np.sin(ang), np.cos(ang)
    yc = y_back + (y_front - y_back) * (0.5 + 0.5 * dz)
    rel = H - [cx, 0, cz]; r = rel[:, 0] * dx + rel[:, 2] * dz; side = np.abs(-rel[:, 0] * dz + rel[:, 2] * dx)
    sel = (np.abs(H[:, 1] - yc) < BH * 0.6) & (side < 0.02) & (r > 0)
    ring.append([dx, dz, yc, r[sel].max() if sel.any() else np.nan])
ring = np.array(ring); rr = ring[:, 3]; ok = ~np.isnan(rr); rr[~ok] = np.interp(np.where(~ok)[0], np.where(ok)[0], rr[ok], period=N_)
rr = np.max([np.roll(rr, s) for s in (-1, 0, 1)], 0) + 0.004          # never dip into the hair between samples
rr = (np.roll(rr, -1) + 2 * rr + np.roll(rr, 1)) / 4 + 0.001

V, Nn, T, Jt, Wt = [], [], [], [], []
def vert(p, n, j=HJ, w=1.0, j2=NJ):
    V.append(p); Nn.append(n / (np.linalg.norm(n) + 1e-9)); Jt.append([j, j2, 0, 0]); Wt.append([w, 1 - w, 0, 0]); return len(V) - 1
# band: an outer face plus rolled lips top and bottom (it reads as cloth with a thickness, and no gap shows against the hair)
rows = []
for k in range(N_):
    dx, dz, yc, _ = ring[k]; r = rr[k]; o = np.array([dx, 0, dz])
    c = np.array([cx, yc, cz])
    rows.append([vert(c + o * (r - 0.006) + [0, -BH / 2, 0], np.array([0, -1, 0]) + o * 0.3),
                 vert(c + o * r + [0, -BH / 2 + 0.002, 0], o),
                 vert(c + o * r + [0, BH / 2 - 0.002, 0], o),
                 vert(c + o * (r - 0.006) + [0, BH / 2, 0], np.array([0, 1, 0]) + o * 0.3)])
for k in range(N_):
    a, b = rows[k], rows[(k + 1) % N_]
    for q in range(3): T += [[a[q], b[q], a[q + 1]], [a[q + 1], b[q], b[q + 1]]]
# knot at the back and two tails (their lower ends weighted toward the neck so they hang rather than stick out)
kb = N_ // 2; dx, dz, yc, _ = ring[kb]; o = np.array([dx, 0, dz]); back = np.array([cx, yc, cz]) + o * (rr[kb] + 0.006)
kn = []
for k in range(8):
    a = 2 * np.pi * k / 8; u = np.array([np.cos(a) * 0.016, np.sin(a) * 0.014, 0]); kn.append(vert(back + u, u * [1, 1, 0] + o * 0.6))
tip = vert(back + o * 0.012, o)
for k in range(8): T.append([kn[k], kn[(k + 1) % 8], tip])
for side in (-1, 1):
    L = [0.0, 0.05, 0.10, 0.14]; prev = None
    for q, l in enumerate(L):
        sx = side * (0.006 + 0.014 * l / L[-1]); p = back + [sx, -l, 0] + o * (0.006 + 0.03 * l / L[-1])
        half = 0.011 + 0.003 * l / L[-1]; w = 1 - 0.45 * l / L[-1]
        row = [vert(p + [-half, 0, 0], o, w=w), vert(p + [half, 0, 0], o, w=w)]
        if prev:
            T += [[prev[0], row[0], prev[1]], [prev[1], row[0], row[1]]]       # outside
            T += [[prev[0], prev[1], row[0]], [prev[1], row[1], row[0]]]       # and its back (a tail is a single sheet of cloth)
        prev = row
V = np.array(V, np.float32); Nn = np.array(Nn, np.float32); T = np.array(T, np.uint16).ravel(); Jt = np.array(Jt, np.uint16); Wt = np.array(Wt, np.float32)

def append(arr, target):
    while len(B) % 4: B.append(0)
    J['bufferViews'].append({'buffer': 0, 'byteOffset': len(B), 'byteLength': arr.nbytes, **({'target': target} if target else {})}); B.extend(arr.tobytes()); return len(J['bufferViews']) - 1
def addacc(arr, ct, typ, target, mm=False):
    a = {'bufferView': append(np.ascontiguousarray(arr), target), 'componentType': ct, 'count': len(arr) if typ != 'SCALAR' else arr.size, 'type': typ}
    if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    J['accessors'].append(a); return len(J['accessors']) - 1
J['materials'].append({'name': 'Headband', 'pbrMetallicRoughness': {'baseColorFactor': COL + [1], 'metallicFactor': 0, 'roughnessFactor': 0.9}})
J['meshes'].append({'name': 'Headband', 'primitives': [{'attributes': {'POSITION': addacc(V, 5126, 'VEC3', 34962, True), 'NORMAL': addacc(Nn, 5126, 'VEC3', 34962),
    'TEXCOORD_0': addacc(np.zeros((len(V), 2), np.float32), 5126, 'VEC2', 34962), 'JOINTS_0': addacc(Jt, 5123, 'VEC4', 34962), 'WEIGHTS_0': addacc(Wt, 5126, 'VEC4', 34962)},
    'indices': addacc(T, 5123, 'SCALAR', 34963), 'material': len(J['materials']) - 1}]})
J['nodes'].append({'name': 'Headband', 'mesh': len(J['meshes']) - 1, 'skin': 0})
root = next(i for i, n in enumerate(J['nodes']) if any('mesh' in J['nodes'][c] for c in n.get('children', [])))
J['nodes'][root]['children'].append(len(J['nodes']) - 1)
while len(B) % 4: B.append(0)
J['buffers'][0]['byteLength'] = len(B)
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
print(dst, 'headband', len(T) // 3, 'triangles on joint', jname[HJ])
