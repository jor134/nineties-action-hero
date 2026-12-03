# Build the Dam mission's terrain from the uploaded scan ("Dam" by Scanamatics, CC BY 4.0).
#  - bakes the Sketchfab node transform, turns the dam so its walkway runs along +X and centres it at the origin
#  - simplifies the 800k-triangle scan (tools/qem.c) to a Quest budget
#  - splits it into concrete / ground / water by height and slope and box-maps texture coordinates
#  - generates tiling textures (the scan has none)
#  - writes the walkable height field the game uses for movement and line of sight (0.5 m cells, centimetres, int16)
# usage: python3 tools/dam_build.py dam.glb static/assets/dam.glb static/assets/dam_height.bin [triangles]
#   FULLRES=1: keep every triangle of the scan (no simplifying). The model is then written in pieces of at most ~22 MB
#   (dam.glb, dam_1.glb, ...: Cloudflare serves files up to 25 MB) and their names go into dam_parts.json for the game.
import sys, io, json, struct, subprocess, os, tempfile
import numpy as np
from PIL import Image, ImageFilter

src, out_glb, out_h = sys.argv[1], sys.argv[2], sys.argv[3]; TARGET = int(sys.argv[4]) if len(sys.argv) > 4 else 110000
QEM = os.environ.get('QEM', '/tmp/qem')
AXIS = np.array([-0.61478517, 0.78869462]); CENTRE = np.array([-12.59019289, 24.21426048])   # dam axis in the scan (found from its highest cells)

d = open(src, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + L]); b0 = 20 + L + 8
def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]
    return np.frombuffer(d, dt, a['count'] * n, b0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
Ps, Is, o = [], [], 0
for m in j['meshes']:
    for p in m['primitives']:
        P = acc(p['attributes']['POSITION']).astype(np.float64); Is.append(acc(p['indices']).reshape(-1, 3).astype(np.int64) + o); o += len(P); Ps.append(P)
P = np.vstack(Ps); I = np.vstack(Is)
P = np.stack([5 * P[:, 0], 5 * P[:, 2], -5 * P[:, 1]], 1)                       # Sketchfab root: scale 5, Z-up to Y-up
ang = -np.arctan2(AXIS[1], AXIS[0]); ca, sa = np.cos(ang), np.sin(ang); X, Z = P[:, 0] - CENTRE[0], P[:, 2] - CENTRE[1]
P = np.stack([X * ca - Z * sa, P[:, 1], X * sa + Z * ca], 1)
# weld duplicate points so the simplifier sees one surface
key = np.round(P / 1e-3).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
P = P[first]; I = inv.ravel()[I]; I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
print('scan', len(P), 'points', len(I), 'triangles')

# ---- height field (before simplifying, so it follows the real surface) ----
CELL = 0.5; X0, Z0 = np.floor(P[:, 0].min()), np.floor(P[:, 2].min()); NX = int((P[:, 0].max() - X0) / CELL) + 2; NZ = int((P[:, 2].max() - Z0) / CELL) + 2
Hf = np.full((NZ, NX), -np.inf); a, b, c = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
for u, v in [(1/3, 1/3), (.8, .1), (.1, .8), (.1, .1), (.5, .5), (.5, 0), (0, .5), (0, 0), (1, 0), (0, 1), (.2, .6), (.6, .2), (.3, .3), (.45, .1), (.1, .45)]:
    q = a + (b - a) * u + (c - a) * v; np.maximum.at(Hf, (((q[:, 2] - Z0) / CELL).astype(int), ((q[:, 0] - X0) / CELL).astype(int)), q[:, 1])
# close pin-holes in the scan (one-cell gaps) from their neighbours
for _ in range(2):
    hole = ~np.isfinite(Hf); pad = np.pad(Hf, 1, constant_values=-np.inf)
    nb = np.stack([pad[1:-1, :-2], pad[1:-1, 2:], pad[:-2, 1:-1], pad[2:, 1:-1]]); nbf = np.where(np.isfinite(nb), nb, np.nan)
    cnt = np.isfinite(nb).sum(0); fill = hole & (cnt >= 3)
    with np.errstate(all='ignore'): Hf[fill] = np.nanmedian(nbf, 0)[fill]
Hcm = np.where(np.isfinite(Hf), np.clip(Hf * 100, -32000, 32000), -32768).astype(np.int16)
os.makedirs(os.path.dirname(out_h), exist_ok=True)
open(out_h, 'wb').write(struct.pack('<4sffffii', b'HFLD', X0, Z0, CELL, 0.01, NX, NZ) + Hcm.tobytes())
print('height field', NX, 'x', NZ, 'origin', X0, Z0, '->', out_h)

# ---- railings: the scan's thin rails are torn (photogrammetry can't capture them). Find the walkway edges from the
# height field, cut the scanned rails away, and export the edge lines so the game builds clean modelled railings. ----
def hat(x, z):
    i, j = int((x - X0) / CELL), int((z - Z0) / CELL)
    return Hf[j, i] if 0 <= i < NX and 0 <= j < NZ else -np.inf
rails = []
for x in np.arange(-86.0, 38.01, 0.5):
    deck = np.median([hat(x, z) for z in (0.0, 0.25, 0.5)])
    if not np.isfinite(deck): continue
    edge = {}
    for side, step in (('n', -0.25), ('s', 0.25)):
        z = 0.25
        while abs(z) < 4:
            h = hat(x, z + step)
            if not np.isfinite(h) or h - deck > 0.3 or h - deck < -0.45: break
            z += step
        edge[side] = z + step / 2
    rails.append([round(float(x), 2), round(float(deck), 3), round(edge['n'], 3), round(edge['s'], 3)])
R_ = np.array(rails)
for c in (2, 3):   # smooth the edge lines (median of 9 samples = 4 m)
    R_[:, c] = [np.median(R_[max(0, k - 4):k + 5, c]) for k in range(len(R_))]
cen0 = P[I].mean(1); tri_y = P[I][:, :, 1]
xi = np.clip(np.round((cen0[:, 0] - R_[0, 0]) / 0.5).astype(int), 0, len(R_) - 1)
in_x = (cen0[:, 0] >= R_[0, 0] - 0.25) & (cen0[:, 0] <= R_[-1, 0] + 0.25)
d_y = cen0[:, 1] - R_[xi, 1]; top = tri_y.max(1) - R_[xi, 1]
near_rail = (np.abs(cen0[:, 2] - R_[xi, 2]) < 0.35) | (np.abs(cen0[:, 2] - R_[xi, 3]) < 0.35)
cut = in_x & near_rail & (d_y > 0.12) & (top < 1.6)
print('railings: cut', int(cut.sum()), 'scan triangles')
I = I[~cut]
json.dump({'x0': float(R_[0, 0]), 'dx': 0.5, 'rows': R_.round(3).tolist(), 'cols': ['x', 'deckY', 'zNorth', 'zSouth']}, open(os.path.join(os.path.dirname(out_h), 'dam_rails.json'), 'w'))

# ---- simplify by region: the walkway and the east-bank yard keep full scan detail (railings, posts, curbs) ----
def qem(P, I, target):
    if target >= len(I): return P, I
    used = np.unique(I); remap = np.full(len(P), -1, np.int64); remap[used] = np.arange(len(used)); P2, I2 = P[used], remap[I]
    with tempfile.TemporaryDirectory() as t:
        fi, fo = os.path.join(t, 'i.bin'), os.path.join(t, 'o.bin')
        with open(fi, 'wb') as f: f.write(struct.pack('<ii', len(P2), len(I2))); f.write(P2.astype(np.float64).tobytes()); f.write(I2.astype(np.int32).tobytes())
        subprocess.run([QEM, fi, fo, str(int(target))], check=True, stderr=subprocess.DEVNULL)
        o_ = open(fo, 'rb').read(); mv, mt = struct.unpack('<ii', o_[:8])
        return np.frombuffer(o_, np.float64, mv * 3, 8).reshape(mv, 3).copy(), np.frombuffer(o_, np.int32, mt * 3, 8 + mv * 24).reshape(mt, 3).astype(np.int64)
cen0 = P[I].mean(1)
deck = (np.abs(cen0[:, 2]) < 4.5) & (cen0[:, 1] > 7.5) & (cen0[:, 0] > -90) & (cen0[:, 0] < 40)
yard = (cen0[:, 0] >= 36) & (cen0[:, 0] < 70) & (np.abs(cen0[:, 2]) < 14) & (cen0[:, 1] > 6)
full = deck | yard
near = ~full & (np.abs(cen0[:, 2]) < 20) & (cen0[:, 0] > -95) & (cen0[:, 0] < 75)
far = ~full & ~near
FULL_T = int(full.sum()); NEAR_T = int(os.environ.get('NEAR', 70000)); FAR_T = max(20000, TARGET - FULL_T - NEAR_T)
FULLRES = os.environ.get('FULLRES') == '1'
parts = [(P, I[full]), (P, I[near]), (P, I[far])] if FULLRES else [qem(P, I[full], FULL_T), qem(P, I[near], NEAR_T), qem(P, I[far], FAR_T)]
print('regions: full', int(full.sum()), '-> kept; near', int(near.sum()), '->', len(parts[1][1]), '; far', int(far.sum()), '->', len(parts[2][1]))
if FULLRES: I = np.vstack([p_[1] for p_ in parts])
else:
    offs = np.cumsum([0] + [len(p_[0]) for p_ in parts])
    P = np.vstack([p_[0] for p_ in parts]); I = np.vstack([p_[1] + offs[k] for k, p_ in enumerate(parts)])
print('simplified to', len(I), 'triangles')

# ---- two-sided near the play area: the scan has single-sheet surfaces (pier faces, the rim of the spillway) that you
# see from either side, and Wonderland culls back faces. Back copies get their own vertices so normals stay correct. ----
cT = P[I].mean(1); dbl = (np.abs(cT[:, 2]) < 20) & (cT[:, 0] > -95) & (cT[:, 0] < 75)
nP = len(P); P = np.vstack([P, P]); I = np.vstack([I, I[dbl][:, [0, 2, 1]] + nP])
print('two-sided near the play area:', int(dbl.sum()), 'back faces added ->', len(I), 'triangles')

# ---- classify ----
a, b, c = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]; n = np.cross(b - a, c - a); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); cen = (a + b + c) / 3
water = (np.abs(n[:, 1]) > 0.97) & (cen[:, 1] < 2.3) & ((np.abs(cen[:, 2]) > 3.5) | (cen[:, 1] < -1.5))
ground = ~water & ((cen[:, 0] > 36) | (cen[:, 0] < -84)) & (np.abs(n[:, 1]) > 0.55)
concrete = ~water & ~ground
groups = {'concrete': concrete, 'ground': ground, 'water': water}
for k, g in groups.items(): print(k, int(g.sum()))

# ---- box-mapped UVs: split vertices by projection axis ----
TILE = {'concrete': 3.0, 'ground': 6.0, 'water': 10.0}
def build(mask, tile):
    tri = I[mask]; nn = n[mask]; axis = np.argmax(np.abs(nn), 1)
    vk = tri * 3 + axis[:, None]; uk, inv2 = np.unique(vk.ravel(), return_inverse=True)
    vi, ax = uk // 3, uk % 3; pos = P[vi]
    uv = np.where(ax[:, None] == 0, pos[:, [2, 1]], np.where(ax[:, None] == 1, pos[:, [0, 2]], pos[:, [0, 1]])) / tile
    vn = np.zeros((len(uk), 3)); np.add.at(vn, inv2.reshape(-1, 3), np.repeat(nn[:, None], 3, 1)); vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-9)
    return pos.astype(np.float32), vn.astype(np.float32), uv.astype(np.float32), inv2.reshape(-1, 3).astype(np.uint32)

# ---- textures ----
rng = np.random.default_rng(3)
def noise(sz, scales):
    acc_ = np.zeros((sz, sz))
    for s, w in scales:
        g = rng.random((sz // s + 1, sz // s + 1)); im = Image.fromarray((g * 255).astype(np.uint8)).resize((sz + s, sz + s), Image.BICUBIC)
        acc_ += np.asarray(im, np.float32)[:sz, :sz] / 255 * w
    return acc_ / sum(w for _, w in scales)
def tileable(img):   # cross-fade the edges so box mapping does not show seams
    a_ = np.asarray(img, np.float32); h_, w_ = a_.shape[:2]; s = np.roll(np.roll(a_, h_ // 2, 0), w_ // 2, 1)
    m = np.minimum.outer(np.minimum(np.arange(h_), h_ - 1 - np.arange(h_)), np.minimum(np.arange(w_), w_ - 1 - np.arange(w_))).astype(np.float32)
    m = np.clip(m / (h_ * 0.18), 0, 1)[..., None]; return Image.fromarray(np.clip(a_ * m + s * (1 - m), 0, 255).astype(np.uint8))
S = 512
nc = noise(S, [(64, 1), (16, .6), (4, .35), (1, .25)])
streak = np.asarray(Image.fromarray((rng.random((S // 8, S)) * 255).astype(np.uint8)).resize((S, S), Image.BICUBIC), np.float32) / 255
conc = np.stack([nc] * 3, -1) * 0.22 + 0.48 - (streak[..., None] ** 3) * 0.10 + np.array([0.01, 0.005, -0.01])
conc[(np.arange(S) % 128 < 2)[:, None] | (np.arange(S) % 256 < 2)[None, :]] *= 0.8                         # formwork joints
ng = noise(S, [(32, 1), (8, .8), (2, .5), (1, .4)])
grnd = np.stack([0.30 + 0.12 * ng, 0.33 + 0.16 * ng, 0.16 + 0.07 * ng], -1); dirt = noise(S, [(96, 1), (24, .4)]) > 0.58
grnd[dirt] = np.stack([0.36 + 0.1 * ng, 0.31 + 0.08 * ng, 0.22 + 0.06 * ng], -1)[dirt]
nw = noise(256, [(32, 1), (8, .6), (2, .3)])
wat = np.stack([0.08 + 0.06 * nw, 0.17 + 0.08 * nw, 0.18 + 0.07 * nw], -1)
texs = {'concrete': tileable(Image.fromarray((np.clip(conc, 0, 1) * 255).astype(np.uint8))),
        'ground': tileable(Image.fromarray((np.clip(grnd, 0, 1) * 255).astype(np.uint8))),
        'water': tileable(Image.fromarray((np.clip(wat, 0, 1) * 255).astype(np.uint8)))}

# ---- write glTF (in pieces along the dam when it is big) ----
ROUGH = {'concrete': 0.95, 'ground': 1.0, 'water': 0.25}
jpgs = {}
for k_, im_ in texs.items(): buf = io.BytesIO(); im_.save(buf, 'JPEG', quality=85); jpgs[k_] = buf.getvalue()
def write(path, sel):
    binb = bytearray(); views = []; accs = []
    def view(arr, target=None):
        while len(binb) % 4: binb.append(0)
        o2 = len(binb); binb.extend(arr.tobytes()); v = {'buffer': 0, 'byteOffset': o2, 'byteLength': arr.nbytes}
        if target: v['target'] = target
        views.append(v); return len(views) - 1
    def addacc(arr, ct, typ, target, mm=False):
        a_ = {'bufferView': view(arr, target), 'componentType': ct, 'count': len(arr) if typ != 'SCALAR' else arr.size, 'type': typ}
        if mm: a_['min'] = arr.min(0).tolist(); a_['max'] = arr.max(0).tolist()
        accs.append(a_); return len(accs) - 1
    G = {'asset': {'version': '2.0', 'generator': 'nineties-action-hero tools/dam_build.py', 'extras': {'title': 'Dam', 'author': 'Scanamatics (https://sketchfab.com/jake.martinez)', 'license': 'CC-BY-4.0'}},
         'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'Dam', 'mesh': 0}], 'meshes': [{'name': 'Dam', 'primitives': []}], 'materials': [], 'textures': [], 'images': [], 'samplers': [{'wrapS': 10497, 'wrapT': 10497}]}
    for k, mask in groups.items():
        mask = mask & sel
        if not mask.any(): continue
        pos, vn, uv, tri = build(mask, TILE[k])
        G['images'].append({'bufferView': view(np.frombuffer(jpgs[k], np.uint8)), 'mimeType': 'image/jpeg'}); G['textures'].append({'sampler': 0, 'source': len(G['images']) - 1})
        G['materials'].append({'name': 'dam_' + k, 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(G['textures']) - 1}, 'metallicFactor': 0, 'roughnessFactor': ROUGH[k]}})
        idx = tri.ravel(); idx = idx.astype(np.uint16) if len(pos) < 65536 else idx
        G['meshes'][0]['primitives'].append({'attributes': {'POSITION': addacc(pos, 5126, 'VEC3', 34962, True), 'NORMAL': addacc(vn, 5126, 'VEC3', 34962), 'TEXCOORD_0': addacc(uv, 5126, 'VEC2', 34962)},
                                             'indices': addacc(idx, 5123 if idx.dtype == np.uint16 else 5125, 'SCALAR', 34963), 'material': len(G['materials']) - 1})
    while len(binb) % 4: binb.append(0)
    G['accessors'] = accs; G['bufferViews'] = views; G['buffers'] = [{'byteLength': len(binb)}]
    js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(binb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + bytes(binb))
    return os.path.getsize(path)
# about 48 bytes a triangle once written: split along the dam's length into pieces of at most ~22 MB
npieces = max(1, int(np.ceil(len(I) * 48 / 22e6)))
cx = cen[:, 0]; cuts = np.quantile(cx, np.linspace(0, 1, npieces + 1)); cuts[0] -= 1; cuts[-1] += 1
names = []; base, ext = os.path.splitext(out_glb)
for k in range(npieces):
    path = out_glb if k == 0 else f'{base}_{k}{ext}'
    sz = write(path, (cx >= cuts[k]) & (cx < cuts[k + 1])); names.append(os.path.basename(path)); print(path, round(sz / 1e6, 2), 'MB')
json.dump(names, open(os.path.join(os.path.dirname(out_glb), 'dam_parts.json'), 'w'))
print('pieces', names)
