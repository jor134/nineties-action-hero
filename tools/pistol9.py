# The sidearm: You Can't Hide's "Pistol 9mm Custom" by ~D-Try~ (CC BY 4.0), from its pistol9.blx pack, baked into this game's
# gun frame at the size the old pistol had (You Can't Hide's sidearm layout, m4.js SIDE: 16.6 cm from the magazine foot to the top
# of the sight, the bore 4 cm over the hand, the middle of the grip 2.2 cm behind the origin), so PISTOL.k is 1 and offset 0.
# Kept: frame, slide, magazine, light, laser block, red dot housing and rail plate. Left off: the suppressor, and the red dot's
# tinted lens (the game draws its own dot; this project's pipelines don't blend glass). Every material opaque, base colour only.
# Prints the points for PISTOL in chars.js (muzzle, light, well, rack, sight window).
# usage: python3 tools/pistol9.py <You Can't Hide checkout>/public/models/pistol/pistol9.blx static/assets/models/pistol.glb
#        python3 tools/pistol9.py <...>/pistol9.blx static/assets/models/pistol_supp.glb supp   (the suppressor alone, in the same
#        frame, to fit on the pistol: Ethan Prey's; prints its tip, the suppressed muzzle)
# (the quest-store branch has pistol9.blx)
import sys, io, json, struct
import numpy as np

src, out = sys.argv[1:3]; SUPP = 'supp' in sys.argv[3:]
b = open(src, 'rb').read(); assert struct.unpack('>I', b[:4])[0] == 0x424C5831, 'not a BLX1 pack'
n = struct.unpack('<I', b[4:8])[0]; s = np.frombuffer(b, np.uint8, n, 8); key = np.empty(n, np.uint8); x = 0x9E3779B9
for i in range(n):   # You Can't Hide's xorshift key stream (store/obf.js)
    x ^= (x << 13) & 0xFFFFFFFF; x ^= x >> 17; x ^= (x << 5) & 0xFFFFFFFF; key[i] = x & 0xFF
g = (s ^ key).tobytes(); jl = struct.unpack('<I', g[12:16])[0]; J = json.loads(g[20:20 + jl]); B = g[20 + jl + 8:]

def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; sz = np.dtype(dt).itemsize
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0)
    if st and st != k * sz: return np.frombuffer(B, np.uint8, st * a['count'], o).reshape(-1, st)[:, :k * sz].copy().view(dt).reshape(-1, k)
    return np.frombuffer(B, dt, a['count'] * k, o).reshape(-1, k).copy()
def node_matrix(nd):
    if 'matrix' in nd: return np.array(nd['matrix'], np.float64).reshape(4, 4).T
    M = np.eye(4); t = nd.get('translation', [0, 0, 0]); r = nd.get('rotation', [0, 0, 0, 1]); sc = nd.get('scale', [1, 1, 1])
    qx, qy, qz, qw = r; R = np.array([[1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - qz * qw), 2 * (qx * qz + qy * qw)], [2 * (qx * qy + qz * qw), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qx * qw)], [2 * (qx * qz - qy * qw), 2 * (qy * qz + qx * qw), 1 - 2 * (qx * qx + qy * qy)]])
    M[:3, :3] = R * np.array(sc); M[:3, 3] = t; return M

parts = []   # (name, material, P, N, UV, I) in the model's own frame
for nd in J['nodes']:
    if 'mesh' not in nd: continue
    M = node_matrix(nd)
    for p in J['meshes'][nd['mesh']]['primitives']:
        P = acc(p['attributes']['POSITION']).astype(np.float64) @ M[:3, :3].T + M[:3, 3]
        N = acc(p['attributes']['NORMAL']).astype(np.float64) @ M[:3, :3].T if 'NORMAL' in p['attributes'] else np.tile([0, 1, 0], (len(P), 1))
        UV = acc(p['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in p['attributes'] else np.zeros((len(P), 2), np.float32)
        I = acc(p['indices']).ravel() if 'indices' in p else np.arange(len(P))
        parts.append((nd.get('name', ''), p.get('material', 0), P, N, UV, I))
mname = lambda m: J['materials'][m].get('name', '')
lens = [q for q in parts if q[0] == 'sight' and mname(q[1]) == 'SPOT']                 # the red dot's tinted lens: measured, not kept
keep = [q for q in parts if q[0] != 'supp' and not (q[0] == 'sight' and mname(q[1]) == 'SPOT')]
box = lambda ps: (np.min([q[2].min(0) for q in ps], 0), np.max([q[2].max(0) for q in ps], 0))
lo, hi = box(keep); slB = box([q for q in keep if q[0] == 'slide']); magB = box([q for q in keep if q[0] == 'mag']); liB = box([q for q in keep if q[0] == 'light']); dot = box([q for q in parts if q[0] == 'sight' and J['materials'][q[1]].get('alphaMode') == 'BLEND'] or lens)   # the window: the sight's see-through parts, as You Can't Hide measures it
SIDE_H, BORE, GRIPZ = 0.166, 0.040, 0.022
k = SIDE_H / (hi[1] - lo[1]); boreY = (slB[0][1] + slB[1][1]) / 2; gz = (magB[0][2] + magB[1][2]) / 2
at = lambda p: np.array([(p[0]) * k, (p[1] - boreY) * k + BORE, (p[2] - gz) * k + GRIPZ])   # model -> gun frame (muzzle already -z)
r3 = lambda v: [round(float(c), 4) for c in v]
pts = {'muzzle': at([0, boreY, slB[0][2]]), 'light': at([0, (liB[0][1] + liB[1][1]) / 2, liB[0][2]]), 'well': at([0, lo[1], gz]), 'rack': at([0, boreY, slB[1][2]])}
win = {'y': at([0, (dot[0][1] + dot[1][1]) / 2, 0])[1], 'z': at([0, 0, (dot[0][2] + dot[1][2]) / 2])[2], 'hx': (dot[1][0] - dot[0][0]) * k * 0.5, 'hy': (dot[1][1] - dot[0][1]) * k * 0.4}

# write: gunModel turns the model half a turn about y, so bake the opposite turn in (x, z negated)
blob = bytearray(); views, accs, meshes, nodes, mats, imgs, texs = [], [], [], [], [], [], []
def view(data, target=None):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
def put(arr, typ, comp=5126, target=34962):
    a = {'bufferView': view(arr.tobytes(), target), 'componentType': comp, 'count': len(arr), 'type': typ}
    if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
img_map, mat_map = {}, {}
def image(ti):
    src_i = J['textures'][ti]['source']
    if src_i not in img_map:
        im = J['images'][src_i]; v = J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0)
        imgs.append({'bufferView': view(B[o:o + v['byteLength']]), 'mimeType': im['mimeType']}); texs.append({'source': len(imgs) - 1}); img_map[src_i] = len(texs) - 1
    return img_map[src_i]
def material(m):
    if m not in mat_map:
        M0 = J['materials'][m]; pbr = M0.get('pbrMetallicRoughness', {}); out_p = {'metallicFactor': pbr.get('metallicFactor', 1), 'roughnessFactor': pbr.get('roughnessFactor', 1)}
        if 'baseColorTexture' in pbr: out_p['baseColorTexture'] = {'index': image(pbr['baseColorTexture']['index'])}
        f = pbr.get('baseColorFactor');
        if f: out_p['baseColorFactor'] = [f[0], f[1], f[2], 1]
        mats.append({'name': M0.get('name', 'm'), 'pbrMetallicRoughness': out_p, 'doubleSided': bool(M0.get('doubleSided'))}); mat_map[m] = len(mats) - 1
    return mat_map[m]
for name, m, P, N, UV, I in ([q for q in parts if q[0] == 'supp'] if SUPP else keep):
    G = np.array([at(p) for p in P]) * np.array([-1, 1, -1]); Nn = N * np.array([-1, 1, -1]); Nn /= np.maximum(1e-9, np.linalg.norm(Nn, axis=1, keepdims=True))
    big = len(G) > 65535
    prim = {'attributes': {'POSITION': put(G.astype(np.float32), 'VEC3'), 'NORMAL': put(Nn.astype(np.float32), 'VEC3'), 'TEXCOORD_0': put(UV.astype(np.float32), 'VEC2')},
            'indices': put(I.astype(np.uint32 if big else np.uint16), 'SCALAR', 5125 if big else 5123, 34963), 'material': material(m)}
    meshes.append({'name': name, 'primitives': [prim]}); nodes.append({'name': name, 'mesh': len(meshes) - 1})
G = {'asset': {'version': '2.0', 'generator': 'nah pistol9.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes,
     'materials': mats, 'images': imgs, 'textures': texs, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': 0}]}
while len(blob) % 4: blob.append(0)
G['buffers'][0]['byteLength'] = len(blob)
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print('pistol', out, len(blob) // 1024, 'KB,', len(keep), 'parts, scale', round(k, 5))
if SUPP: sp = box([q for q in parts if q[0] == 'supp']); print('suppressor tip (muzzle):', r3(at([0, boreY, sp[0][2]])), 'length', round(float((sp[1][2] - sp[0][2]) * k), 4))
print("PISTOL points: muzzle %s light %s well %s rack %s win { y: %.4f, hx: %.4f, hy: %.4f, z: %.4f } sight [0, %.4f, 0]" % (r3(pts['muzzle']), r3(pts['light']), r3(pts['well']), r3(pts['rack']), win['y'], win['hx'], win['hy'], win['z'], win['y']))
