# Hair for a bald character (Jean-Claude Dam's beach model): a shell grown out of the scalp, made from the body mesh's own head
# triangles, pushed out along their normals - most on the crown, nothing at the hairline, so it melts into the skin rather than
# showing an edge. The hairline is set by the angle round the head (front high, over the ears lower, the nape low) and a parting.
# Coloured with strands of its own (a new material, its own small texture), combed back. Adds the shell as a mesh beside the body.
#   python3 tools/add_hair.py in.glb out.glb [mesh-name] [front side back thickness (cm, the model's units)]
import sys, json, struct, io, math
import numpy as np
from PIL import Image, ImageDraw
src, dst = sys.argv[1:3]; MESH = sys.argv[3] if len(sys.argv) > 3 else 'hunk_Body_0'
FRONT, SIDE, BACK, THICK = [float(v) for v in sys.argv[4:8]] if len(sys.argv) > 7 else (173.6, 169.6, 163.0, 1.3)
d = open(src, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + L]); B = bytearray(d[20 + L + 8:])
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0); sz = np.dtype(dt).itemsize
    if st and st != n * sz: return np.frombuffer(bytes(B), np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n)
    return np.frombuffer(bytes(B), dt, a['count'] * n, o).reshape(-1, n).copy()
node = next(n for n in J['nodes'] if n.get('name') == MESH); prim = J['meshes'][node['mesh']]['primitives'][0]
P = acc(prim['attributes']['POSITION']).astype(np.float64); N = acc(prim['attributes']['NORMAL']).astype(np.float64); I = acc(prim['indices']).ravel().reshape(-1, 3)
top = P[:, 1].max(); head = P[P[:, 1] > top - 18]; cx, cz = np.median(head[:, 0]), np.median(head[:, 2])
th = np.arctan2(P[:, 0] - cx, P[:, 2] - cz)                       # 0: the face (+z)
c = np.cos(th); cf = np.clip(c / 0.55, 0, 1); cf = cf * cf * (3 - 2 * cf)
line = np.where(c > 0, SIDE + (FRONT - SIDE) * cf, SIDE + (SIDE - BACK) * c)   # level across the forehead, down at the temples, over the ears, the nape
# the ears stay out: below the top of the ears, anything wider than the head (EAR: half-width cm, top of the ears)
EAR_W, EAR_TOP = 7.85, 169.0
ear = (np.abs(P[:, 0] - cx) > EAR_W) & (P[:, 1] < EAR_TOP + 0.3)
u = np.where(ear, -5.0, P[:, 1] - line)                            # height above the hairline (ears: always below)
# the head's triangles cut along the hairline itself (not stepped triangle by triangle): keep the part with u >= 0
crown_k = lambda y: np.clip((y - (top - 9)) / 9, 0, 1)
PP, NN, TH, UU = [], [], [], []
def vert(p, n, t, uu): PP.append(p); NN.append(n); TH.append(t); UU.append(uu); return len(PP) - 1
cache = {}
def keep(i): 
    if ('v', i) not in cache: cache[('v', i)] = vert(P[i], N[i], th[i], u[i])
    return cache[('v', i)]
def cut(i, j):
    key = ('e', min(i, j), max(i, j))
    if key not in cache:
        t = u[i] / (u[i] - u[j]); tt = th[i] + (np.angle(np.exp(1j * (th[j] - th[i])))) * t
        cache[key] = vert(P[i] + (P[j] - P[i]) * t, N[i] + (N[j] - N[i]) * t, tt, 0.0)
    return cache[key]
TRI = []
for (a0, b0, c0) in I:
    ins = [u[a0] >= 0, u[b0] >= 0, u[c0] >= 0]; n_in = sum(ins)
    if P[a0, 1] < top - 25 or n_in == 0: continue
    if n_in == 3: TRI.append((keep(a0), keep(b0), keep(c0))); continue
    v = [a0, b0, c0]; k0 = ins.index(n_in == 1) if n_in == 1 else ins.index(False)
    a1, b1, c1 = v[k0], v[(k0 + 1) % 3], v[(k0 + 2) % 3]   # a1: the odd one out
    if n_in == 1: TRI.append((keep(a1), cut(a1, b1), cut(a1, c1)))
    else: x, y = cut(a1, b1), cut(a1, c1); TRI.append((x, keep(b1), keep(c1))); TRI.append((x, keep(c1), y))
PP, NN, TH, UU = np.array(PP), np.array(NN), np.array(TH), np.array(UU); Ih = np.array(TRI, np.int64)
k = np.clip(UU / 2.5, 0, 1); k = k * k * (3 - 2 * k)               # 0 at the hairline, full 2.5 cm above it
off = THICK * k * (0.7 + 0.6 * crown_k(PP[:, 1]))
Nn = NN / (np.linalg.norm(NN, axis=1, keepdims=True) + 1e-9); Ph = PP + Nn * off[:, None]; Nh = Nn
Uh = np.stack([(PP[:, 0] - cx) / 7.0, ((top - PP[:, 1]) + (cz + 10 - PP[:, 2]) * 0.6) / 9.0], 1)   # strands run front to back (combed back); no seam round the head
# the texture: dark brown with lighter and darker strands
W, H = 256, 256; rr = np.random.default_rng(3); img = np.zeros((H, W, 3), np.float32) + [46, 32, 22]
for _ in range(900):
    x = rr.integers(0, W); g = rr.normal(0, 7); w = rr.integers(1, 3); img[:, max(0, x - w):x + w] += g
img += rr.normal(0, 4, (H, W, 1)); img = np.clip(img, 8, 120).astype(np.uint8)
buf = io.BytesIO(); Image.fromarray(img).save(buf, 'PNG'); png = buf.getvalue()
def put(arr, typ, comp=5126, target=34962):
    while len(B) % 4: B.append(0)
    J['bufferViews'].append({'buffer': 0, 'byteOffset': len(B), 'byteLength': arr.nbytes, 'target': target}); B.extend(arr.tobytes())
    a = {'bufferView': len(J['bufferViews']) - 1, 'componentType': comp, 'count': arr.shape[0] if typ != 'SCALAR' else arr.size, 'type': typ}
    if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    J['accessors'].append(a); return len(J['accessors']) - 1
while len(B) % 4: B.append(0)
J['bufferViews'].append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(png)}); B.extend(png)
J['images'].append({'bufferView': len(J['bufferViews']) - 1, 'mimeType': 'image/png'}); J['textures'].append({'source': len(J['images']) - 1})
J['materials'].append({'name': 'Hair', 'doubleSided': False, 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(J['textures']) - 1}, 'metallicFactor': 0, 'roughnessFactor': 0.8}})
hp = {'attributes': {'POSITION': put(Ph.astype(np.float32), 'VEC3'), 'NORMAL': put(Nh.astype(np.float32), 'VEC3'), 'TEXCOORD_0': put(Uh.astype(np.float32), 'VEC2')},
      'indices': put(Ih.astype(np.uint32).ravel(), 'SCALAR', 5125, 34963), 'material': len(J['materials']) - 1}
J['meshes'].append({'name': 'hair', 'primitives': [hp]}); J['nodes'].append({'name': 'hunk_Hair_0', 'mesh': len(J['meshes']) - 1})
parent = next(n for n in J['nodes'] if MESH in [J['nodes'][c].get('name') for c in n.get('children', [])]); parent['children'].append(len(J['nodes']) - 1)
while len(B) % 4: B.append(0)
J['buffers'] = [{'byteLength': len(B)}]; js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
print('hair:', len(Ih), 'triangles; head centre', round(cx, 1), round(cz, 1), 'top', round(top, 1))
