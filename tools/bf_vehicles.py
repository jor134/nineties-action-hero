# The future battlefield's vehicles (17 Dec, Jordan: "replace the ones you drew up on the battlefield"; the truck black, like the
# tank): "Cyber Tank (Futuristic/Cyberpunk)" by kraytay and "LPMAC military truck (CC0)" by britdawgmasterfunk (both Sketchfab,
# CC BY 4.0). Each is simplified (tools/qem.c) to a full model (shown within game.js CAR_NEAR, drawn both ways: the models are
# made double-sided) and a light one beyond (each triangle turned the way it's seen, tools/face_out.c). Colours: the tank's
# texture sampled per triangle, the truck's materials repainted black; all in one small palette texture, one material.
# Each is sized to the wreck collider the map gives it (tools/battlefield_make.py: tank 6.8 x 3.4 m, truck 6.8 x 2.6 m),
# its long axis along +z, centred on 0, 0, standing on y = 0.
#   static/assets/models/bf_vehicles.glb      nodes 'tank', 'truck': the full models
#   static/assets/models/bf_vehicles_lo.glb   the same, light
# usage: python3 tools/bf_vehicles.py cyber_tank.glb lpmac_military_truck.glb
import sys, io, json, struct, os, subprocess
import numpy as np, cv2
from PIL import Image
from scipy.spatial import cKDTree

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); TOOLS = os.path.dirname(os.path.abspath(__file__))
TMP = '/tmp/bf_vehicles'; os.makedirs(TMP, exist_ok=True)
for exe, src in (('qem', 'qem.c'), ('face_out', 'face_out.c')):
    if not os.path.exists(TMP + '/' + exe): subprocess.run(['gcc', '-O3', '-o', TMP + '/' + exe, TOOLS + '/' + src, '-lm'], check=True)
HI, LO = 9000, 1400
FIT = {'tank': (6.8, 3.4), 'truck': (6.8, 2.6)}   # length, width of its collider
# the truck repainted black (Jordan): its paints by material name -> linear colour (None: as the model has it)
TRUCK_PAINT = {'green_painted_steel': [0.022, 0.024, 0.026], 'painted_steel': [0.045, 0.047, 0.05], 'ruff_metal': [0.09, 0.09, 0.095], 'Material': [0.06, 0.06, 0.065],
              'clear_glass_lense': [0.05, 0.065, 0.075]}   # (its windows: dark glass, not the model's cream)

def load(path):
    d = open(path, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); B = d[20 + jl + 8:]
    def acc(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; sz = np.dtype(dt).itemsize
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0)
        if st and st != n * sz: return np.frombuffer(B, np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n)
        return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n).copy()
    def q2m(q):
        x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    N = J['nodes']; PAR = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
    def wm(i):
        n = N[i]; M = np.eye(4)
        if 'matrix' in n: M = np.array(n['matrix']).reshape(4, 4).T
        else: M[:3, :3] = q2m(n.get('rotation', [0, 0, 0, 1])) * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0])
        return wm(PAR[i]) @ M if i in PAR else M
    imgs = {}
    def image(ti):
        if ti not in imgs:
            im = J['images'][J['textures'][ti]['source']]; v = J['bufferViews'][im['bufferView']]
            imgs[ti] = np.array(Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB')).astype(np.float32) / 255
        return imgs[ti]
    T, C = [], []
    for i, n in enumerate(N):
        if 'mesh' not in n: continue
        M = wm(i)
        for p in J['meshes'][n['mesh']]['primitives']:
            if p.get('mode', 4) != 4: continue
            P = acc(p['attributes']['POSITION']).astype(float) @ M[:3, :3].T + M[:3, 3]; I = acc(p['indices']).reshape(-1, 3) if 'indices' in p else np.arange(len(P)).reshape(-1, 3)
            if np.linalg.det(M[:3, :3]) < 0: I = I[:, ::-1]
            mt = J['materials'][p['material']] if 'material' in p else {}; pb = mt.get('pbrMetallicRoughness', {}); name = mt.get('name', '').split('.')[0]
            if 'baseColorTexture' in pb and 'TEXCOORD_0' in p['attributes']:   # the texture's colour at each triangle (its middle and corners, averaged)
                U = acc(p['attributes']['TEXCOORD_0']).astype(float)[I]; im = image(pb['baseColorTexture']['index']); h, w = im.shape[:2]
                S = np.concatenate([U, U.mean(1, keepdims=True)], 1)
                px = np.clip((S[..., 0] % 1) * w, 0, w - 1).astype(int); py = np.clip((S[..., 1] % 1) * h, 0, h - 1).astype(int)
                col = im[py, px].mean(1) ** 2.2
            else:
                c = TRUCK_PAINT.get(name) or pb.get('baseColorFactor', [0.5, 0.5, 0.5, 1])[:3]; col = np.tile(np.array(c, float), (len(I), 1))
            T.append(P[I]); C.append(col)
    return np.concatenate(T), np.concatenate(C)

def fit(T, kind):
    P = T.reshape(-1, 3); mn, mx = P.min(0), P.max(0); ext = mx - mn
    if ext[0] > ext[2]: T = T[..., [2, 1, 0]] * [1, 1, -1]   # long axis to z (a quarter turn, not a mirror: winding kept)
    P = T.reshape(-1, 3); mn, mx = P.min(0), P.max(0); ext = mx - mn; L, W_ = FIT[kind]
    k = min(L / ext[2], W_ / ext[0]); c = (mn + mx) / 2
    return (T - [c[0], mn[1], c[2]]) * k

def qem(T, tgt):
    V, inv = np.unique(np.round(T.reshape(-1, 3), 4), axis=0, return_inverse=True); I = inv.reshape(-1, 3).astype(np.int32)
    I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    with open(TMP + '/i.bin', 'wb') as f: f.write(struct.pack('<ii', len(V), len(I))); f.write(V.astype(np.float64).tobytes()); f.write(I.tobytes())
    subprocess.run([TMP + '/qem', TMP + '/i.bin', TMP + '/o.bin', str(tgt)], check=True, capture_output=True)
    q = open(TMP + '/o.bin', 'rb').read(); nv, nt = struct.unpack('<ii', q[:8])
    return np.frombuffer(q, np.float64, nv * 3, 8).reshape(-1, 3)[np.frombuffer(q, np.int32, nt * 3, 8 + nv * 24).reshape(-1, 3)]

def faced(T):
    with open(TMP + '/fo_i.bin', 'wb') as f: f.write(struct.pack('<i', len(T))); f.write(T.astype(np.float32).tobytes())
    subprocess.run([TMP + '/face_out', TMP + '/fo_i.bin', TMP + '/fo_o.bin'], check=True, capture_output=True)
    fl = np.frombuffer(open(TMP + '/fo_o.bin', 'rb').read(), np.uint8); T = T.copy(); T[fl == 1] = T[fl == 1][:, ::-1]
    return np.concatenate([T, T[fl == 2][:, ::-1]])

VEH = {}
for kind, path in (('tank', sys.argv[1]), ('truck', sys.argv[2])):
    T, C = load(path); T = fit(T, kind); tree = cKDTree(T.mean(1)); out = {}
    print(kind, len(T), 'triangles', (T.reshape(-1, 3).max(0) - T.reshape(-1, 3).min(0)).round(2), 'm')
    for lvl, n in (('hi', HI), ('lo', LO)):
        S = qem(T, n); _, near = tree.query(S.mean(1))
        col = C[near]
        if lvl == 'hi': S, col = np.concatenate([S, S[:, ::-1]]), np.concatenate([col, col])   # both ways
        else:
            F = faced(S); _, nn = tree.query(F.mean(1)); S, col = F, C[nn]
        out[lvl] = (S, col)
    VEH[kind] = out
# one palette for both: the triangles' colours clustered to 64, in 8 x 8 cells of 8 px
allc = np.concatenate([VEH[k][l][1] for k in VEH for l in VEH[k]]).astype(np.float32)
_, lab, cent = cv2.kmeans(allc, 64, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 1e-4), 3, cv2.KMEANS_PP_CENTERS)
PN, PC = 8, 8; PAL = np.zeros((PN * PC, PN * PC, 3), np.uint8)
for i, c in enumerate(cent): r, cc = divmod(i, PN); PAL[r * PC:(r + 1) * PC, cc * PC:(cc + 1) * PC] = np.clip(np.clip(c, 0, 1) ** (1 / 2.2) * 255, 0, 255)
tree_c = cKDTree(cent)
def uv(i): r, cc = divmod(int(i), PN); return ((cc + 0.5) / PN, (r + 0.5) / PN)

def mesh(T, col):
    _, li = tree_c.query(col.astype(np.float32)); U = np.array([uv(i) for i in range(64)])[li]; U = np.repeat(U[:, None], 3, 1)
    fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); fa = np.linalg.norm(fn, axis=1); ok = fa > 1e-12; T, U, fn, fa = T[ok], U[ok], fn[ok] / fa[ok, None], fa[ok]
    Pf = T.reshape(-1, 3); cn = np.repeat(fn, 3, 0)
    key = np.c_[np.round(Pf / 1e-4), np.round(cn * 1.6), np.round(U.reshape(-1, 2) * 64)].astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    Nn = np.zeros((len(first), 3)); np.add.at(Nn, inv, cn * np.repeat(fa, 3)[:, None]); Nn /= np.linalg.norm(Nn, axis=1, keepdims=True) + 1e-12
    big = len(first) >= 65536
    return Pf[first].astype(np.float32), Nn.astype(np.float32), U.reshape(-1, 2)[first].astype(np.float32), inv.astype(np.uint32 if big else np.uint16)

def write(path, lvl):
    blob = bytearray(); views, accs, meshes, nodes = [], [], [], []
    def view(data, target=None):
        while len(blob) % 4: blob.append(0)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
    def acc_(arr, typ, comp=5126, target=34962):
        a = {'bufferView': view(arr.tobytes(), target), 'componentType': comp, 'count': len(arr) if typ != 'SCALAR' else arr.size, 'type': typ}
        if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    b2 = io.BytesIO(); Image.fromarray(PAL).save(b2, 'PNG'); img = view(b2.getvalue())
    for kind in ('tank', 'truck'):
        P, Nn, U, I = mesh(*VEH[kind][lvl])
        meshes.append({'primitives': [{'attributes': {'POSITION': acc_(P, 'VEC3'), 'NORMAL': acc_(Nn, 'VEC3'), 'TEXCOORD_0': acc_(U, 'VEC2')}, 'indices': acc_(I, 'SCALAR', 5125 if I.dtype == np.uint32 else 5123, 34963), 'material': 0}]})
        nodes.append({'name': kind, 'mesh': len(meshes) - 1}); print(' ', path, kind, len(I) // 3, 'triangles', len(P), 'vertices')
    G = {'asset': {'version': '2.0', 'generator': 'tools/bf_vehicles.py', 'extras': {'source': '"Cyber Tank (Futuristic/Cyberpunk)" by kraytay, "LPMAC military truck (CC0)" by britdawgmasterfunk (Sketchfab, CC BY 4.0), simplified, the truck repainted'}},
         'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes,
         'materials': [{'name': 'bfv-pal', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.5}}],
         'textures': [{'source': 0, 'sampler': 0}], 'images': [{'bufferView': img, 'mimeType': 'image/png'}], 'samplers': [{}], 'accessors': accs, 'bufferViews': views}
    while len(blob) % 4: blob.append(0)
    G['buffers'] = [{'byteLength': len(blob)}]
    js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(os.path.join(ROOT, path), 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
    print(path, len(blob) // 1024, 'KB')
write('static/assets/models/bf_vehicles.glb', 'hi'); write('static/assets/models/bf_vehicles_lo.glb', 'lo')
