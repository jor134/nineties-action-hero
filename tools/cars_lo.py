# Far copies of the car pack (static/assets/models/cars.glb, You Can't Hide's): each kind simplified to about 400 triangles
# (tools/qem.c), coloured flat per triangle from its own textures (sampled at the corners) into one shared 32 x 32 palette,
# so a far car is one draw of one material. Same nodes as cars.glb (one per kind, at the kind's own place), so the game puts a far
# car exactly where the full one goes; the city bakes them into its map (tools/city_make.py).
# Writes static/assets/models/cars_lo.glb.   usage: python3 tools/cars_lo.py [triangles=400]   (gcc -O2 -o /tmp/qem tools/qem.c -lm)
import sys, io, json, struct, os, subprocess, tempfile
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(ROOT, 'static/assets/models/cars.glb'); DST = os.path.join(ROOT, 'static/assets/models/cars_lo.glb')
TARGET = int(sys.argv[1]) if len(sys.argv) > 1 else 400
QEM = os.environ.get('QEM', '/tmp/qem')
d = open(SRC, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); B = d[20 + jl + 8:]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    st = v.get('byteStride', 0); sz = np.dtype(dt).itemsize
    if st and st != n * sz: return np.frombuffer(B, np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n).astype(float)
    return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n).astype(float)
IMG = {}
def image(ti):
    if ti not in IMG:
        im = J['images'][J['textures'][ti]['source']]; v = J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0)
        IMG[ti] = np.asarray(Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB').resize((128, 128)), np.float32)
    return IMG[ti]
def local(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    M = np.eye(4); x, y, z, w = n.get('rotation', [0, 0, 0, 1])
    M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(n.get('scale', [1, 1, 1]))
    M[:3, 3] = n.get('translation', [0, 0, 0]); return M
def gather(i, M):
    """triangles under node i in the kind node's frame: P (n,3,3), colours (n,3,3)"""
    n = J['nodes'][i]; M = M @ local(n); Ps, Cs = [], []
    if 'mesh' in n:
        for p in J['meshes'][n['mesh']]['primitives']:
            a = p['attributes']; P = acc(a['POSITION']) @ M[:3, :3].T + M[:3, 3]; I = acc(p['indices']).astype(int).reshape(-1, 3)
            mat = J['materials'][p.get('material', 0)]; pb = mat.get('pbrMetallicRoughness', {}); f = np.array(pb.get('baseColorFactor', [1, 1, 1, 1])[:3]) * 255
            if 'baseColorTexture' in pb and 'TEXCOORD_0' in a:
                U = acc(a['TEXCOORD_0']); tx = image(pb['baseColorTexture']['index']); C = tx[((U[:, 1] % 1) * 127).astype(int), ((U[:, 0] % 1) * 127).astype(int)] * f / 255
            else: C = np.tile(f, (len(P), 1))
            Ps.append(P[I]); Cs.append(C[I])
    for c in n.get('children', []): p, c_ = gather(c, M); Ps += p; Cs += c_
    return Ps, Cs
def simplify(P, C, target):
    F = P.reshape(-1, 3); key = np.round(F / 1e-4).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    T = inv.reshape(-1, 3); ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T = T[ok]; Ct = C[ok].mean(1)
    Pv = F[first]
    with tempfile.TemporaryDirectory() as td:
        fi, fo = os.path.join(td, 'i.bin'), os.path.join(td, 'o.bin')
        with open(fi, 'wb') as f: f.write(struct.pack('<ii', len(Pv), len(T))); f.write(Pv.astype(np.float64).tobytes()); f.write(T.astype(np.int32).tobytes())
        subprocess.run([QEM, fi, fo, str(target), 'keep'], check=True, stderr=subprocess.DEVNULL, stdout=subprocess.DEVNULL)
        r = open(fo, 'rb').read(); nv2, nt2 = struct.unpack('<ii', r[:8]); o = 8 + nv2 * 24
        T2 = np.frombuffer(r, np.int32, nt2 * 3, o).astype(np.int64).reshape(-1, 3); orig = np.frombuffer(r, np.int32, nv2, o + nt2 * 12).astype(np.int64)
    # each kept triangle's colour: the nearest original triangle's (by centre)
    P2 = Pv[orig][T2]; c2 = P2.mean(1); c1 = Pv[T].mean(1)
    near = np.array([np.argmin(((c1 - c) ** 2).sum(1)) for c in c2])
    return P2, Ct[near]

kinds = []
for ki in J['scenes'][0]['nodes']:
    n = J['nodes'][ki]; Ps, Cs = gather(ki, np.linalg.inv(local(n)))   # in the kind node's own frame
    P = np.concatenate(Ps); C = np.concatenate(Cs); P2, C2 = simplify(P, C, TARGET)
    kinds.append((n, P2, C2)); print(n['name'], len(P), '->', len(P2))
# palette: k-means-ish quantise every triangle colour to 1024 entries (32 x 32)
allc = np.concatenate([k[2] for k in kinds]); q = np.unique(np.round(allc / 8) * 8, axis=0)
if len(q) > 1024:
    rng = np.random.default_rng(1); cen = q[rng.choice(len(q), 1024, replace=False)]
    for _ in range(8):
        lab = np.argmin(((q[:, None] - cen[None]) ** 2).sum(2), 1)
        for j in range(len(cen)):
            m = lab == j
            if m.any(): cen[j] = q[m].mean(0)
    pal = cen
else: pal = q
pimg = np.zeros((32, 32, 3), np.uint8); pimg.reshape(-1, 3)[:len(pal)] = np.clip(pal, 0, 255)
blob = bytearray(); views, accs, meshes, nodes = [], [], [], []
def view(data, target=None):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
def put(arr, typ, comp=5126, target=34962):
    a = {'bufferView': view(arr.tobytes(), target), 'componentType': comp, 'count': len(arr) if typ != 'SCALAR' else arr.size, 'type': typ}
    if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
top = []
for n, P2, C2 in kinds:
    idx = np.argmin(((C2[:, None] - pal[None]) ** 2).sum(2), 1); uv = np.c_[(idx % 32 + 0.5) / 32, (idx // 32 + 0.5) / 32]
    Nf = np.cross(P2[:, 1] - P2[:, 0], P2[:, 2] - P2[:, 0]); Nf /= np.linalg.norm(Nf, axis=1, keepdims=True) + 1e-12
    P = P2.reshape(-1, 3).astype(np.float32); N = np.repeat(Nf, 3, 0).astype(np.float32); U = np.repeat(uv, 3, 0).astype(np.float32); I = np.arange(len(P), dtype=np.uint16)
    meshes.append({'primitives': [{'attributes': {'POSITION': put(P, 'VEC3'), 'NORMAL': put(N, 'VEC3'), 'TEXCOORD_0': put(U, 'VEC2')}, 'indices': put(I, 'SCALAR', 5123, 34963), 'material': 0}]})
    nodes.append({'name': n['name'] + '-body', 'mesh': len(meshes) - 1})
    kn = {k: v for k, v in n.items() if k in ('name', 'matrix', 'translation', 'rotation', 'scale', 'extras')}; kn['children'] = [len(nodes) - 1]; nodes.append(kn); top.append(len(nodes) - 1)
b2 = io.BytesIO(); Image.fromarray(pimg).save(b2, 'PNG')
G = {'asset': {'version': '2.0', 'generator': 'tools/cars_lo.py', 'extras': {'source': 'far copies of cars.glb: "Generic passenger car pack" by Comrade1280, CC BY 4.0'}},
     'scene': 0, 'scenes': [{'nodes': top}], 'nodes': nodes, 'meshes': meshes, 'materials': [{'name': 'car-lo', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.6}}],
     'textures': [{'source': 0, 'sampler': 0}], 'samplers': [{'magFilter': 9728, 'minFilter': 9728}], 'images': [{'bufferView': view(b2.getvalue()), 'mimeType': 'image/png'}], 'accessors': accs, 'bufferViews': views}
while len(blob) % 4: blob.append(0)
G['buffers'] = [{'byteLength': len(blob)}]
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(DST, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print(DST, len(blob) // 1024, 'KB')
