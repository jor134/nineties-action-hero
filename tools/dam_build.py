# Turn the map model (from tools/dam_make.py) into the game's dam assets.
#  - bakes every node transform into world space (metres, +Y up) and merges the meshes into one mesh per material
#  - cuts the doorways and breaches listed in js/game/levels/dam_layout.js out of the walls and fences (texture coordinates kept)
#  - re-encodes the textures (JPEG for opaque ones), keeps only the base colour maps
#  - writes the walkable height field for the play area (0.5 m cells, centimetres, int16): the top surface of the model,
#    walls and fences raised so you can't walk through them, overhead canopies ignored, flat floor inside enterable buildings
# usage: python3 tools/dam_build.py /tmp/dam_src.glb static/assets/dam.glb static/assets/dam_height.bin
import sys, io, json, struct, subprocess, os
import numpy as np
from PIL import Image

src, out_glb, out_h = sys.argv[1:4]
HERE = os.path.dirname(os.path.abspath(__file__))
lay = json.loads(subprocess.check_output(['node', '-e', "import('./js/game/levels/dam_layout.js').then(m => console.log(JSON.stringify({ SHELLS: m.SHELLS, DOORS: m.DOORS, FLOOR: m.FLOOR, BREACHES: m.BREACHES, CREST: m.CREST, TOWERS: m.TOWERS })))"], cwd=os.path.join(HERE, '..')))
SHELLS, DOORS, FLOOR, BREACHES, CREST, TOWERS = lay['SHELLS'], lay['DOORS'], lay['FLOOR'], lay['BREACHES'], lay['CREST'], lay['TOWERS']
DROP = {'SKYBOX'}
NO_GROUND = {'SKYBOX', 'ALPHA', 'Alpha_2', 'material_19', 'water', 'water_far'}       # foliage and water never count as ground
REGION = (-340.0, 330.0, -345.0, 175.0)                           # play area for the height field: x0, x1, z0, z1 (the town, the plant, the dam crest and its towers)
CELL = 0.5

d = open(src, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); off = 20 + jl; BIN = d[off + 8:off + 8 + struct.unpack('<I', d[off:off + 4])[0]]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; sz = np.dtype(dt).itemsize
    st = v.get('byteStride', 0); o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    if st and st != n * sz: return np.frombuffer(BIN, np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n)
    return np.frombuffer(BIN, dt, n * a['count'], o).reshape(-1, n)
def mat4(nd):
    if 'matrix' in nd: return np.array(nd['matrix'], float).reshape(4, 4).T
    t = np.array(nd.get('translation', [0, 0, 0]), float); x, y, z, w = nd.get('rotation', [0, 0, 0, 1]); s = np.array(nd.get('scale', [1, 1, 1]), float)
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M = np.eye(4); M[:3, :3] = R * s; M[:3, 3] = t; return M

# ---- gather triangles per material: positions, normals, uvs (as flat per-corner arrays) ----
G = {}
def walk(i, P):
    nd = J['nodes'][i]; M = P @ mat4(nd)
    if 'mesh' in nd:
        for pr in J['meshes'][nd['mesh']]['primitives']:
            name = J['materials'][pr['material']].get('name', '') if 'material' in pr else ''
            if name in DROP: continue
            at = pr['attributes']; p = acc(at['POSITION']).astype(float); p = (M @ np.c_[p, np.ones(len(p))].T).T[:, :3]
            nrm = acc(at['NORMAL']).astype(float) @ np.linalg.inv(M[:3, :3]) if 'NORMAL' in at else np.zeros_like(p)
            nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-12
            uv = acc(at['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in at else np.zeros((len(p), 2))
            idx = (acc(pr['indices']).ravel() if 'indices' in pr else np.arange(len(p))).reshape(-1, 3)
            g = G.setdefault(name, {'mat': pr.get('material'), 'p': [], 'n': [], 't': []})
            g['p'].append(p[idx]); g['n'].append(nrm[idx]); g['t'].append(uv[idx])
    for c in nd.get('children', []): walk(c, M)
for r in J['scenes'][J.get('scene', 0)]['nodes']: walk(r, np.eye(4))
for k, g in G.items():
    g['p'] = np.concatenate(g['p']); g['n'] = np.concatenate(g['n']); g['t'] = np.concatenate(g['t'])
    keep = np.abs(g['p']).max(axis=(1, 2)) < 1500 if k != 'Material__296' else np.ones(len(g['p']), bool)   # stray vertices far above the map
    keep &= ~(g['p'][:, :, 1].max(1) > 300) if k != 'Material__296' else True
    for a in ('p', 'n', 't'): g[a] = g[a][keep]
print('triangles', sum(len(g['p']) for g in G.values()), 'in', len(G), 'materials')

# ---- doorways: clip each wall triangle in a door's plane against the outside of the door rectangle ----
def clip(poly, k, sign, c):   # keep where sign*(coord k - c) >= 0; poly = list of (pos, nrm, uv)
    out = []
    for i in range(len(poly)):
        A, B = poly[i], poly[(i + 1) % len(poly)]; da, db = sign * (A[0][k] - c), sign * (B[0][k] - c)
        if da >= 0: out.append(A)
        if (da >= 0) != (db >= 0):
            t = da / (da - db); out.append(tuple(A[j] + (B[j] - A[j]) * t for j in range(3)))
    return out
cut_n = 0
for door in DOORS:
    ax = 0 if door['axis'] == 'x' else 2; u = 2 if ax == 0 else 0
    for k, g in G.items():
        P, N, T = g['p'], g['n'], g['t']
        fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
        hit = (np.abs(fn[:, ax]) > 0.9) & (np.abs(P[:, :, ax].mean(1) - door['at']) < 0.45) \
            & (P[:, :, u].max(1) > door['a']) & (P[:, :, u].min(1) < door['b']) & (P[:, :, 1].min(1) < door['top']) & (P[:, :, 1].max(1) > FLOOR - 0.5)
        if not hit.any(): continue
        newP, newN, newT = [], [], []
        for i in np.nonzero(hit)[0]:
            tri = [(P[i, j], N[i, j], T[i, j]) for j in range(3)]
            for region in ([(u, -1, door['a'])], [(u, 1, door['b'])], [(u, 1, door['a']), (u, -1, door['b']), (1, 1, door['top'])], [(u, 1, door['a']), (u, -1, door['b']), (1, -1, FLOOR - 0.5)]):
                poly = tri
                for (kk, s, c) in region:
                    poly = clip(poly, kk, s, c)
                    if len(poly) < 3: break
                for j in range(1, len(poly) - 1):
                    q = [poly[0], poly[j], poly[j + 1]]
                    if np.linalg.norm(np.cross(q[1][0] - q[0][0], q[2][0] - q[0][0])) < 1e-6: continue
                    newP.append([v[0] for v in q]); newN.append([v[1] for v in q]); newT.append([v[2] for v in q])
        keep = ~hit; cut_n += int(hit.sum())
        g['p'] = np.concatenate([P[keep]] + ([np.array(newP)] if newP else [])); g['n'] = np.concatenate([N[keep]] + ([np.array(newN)] if newN else [])); g['t'] = np.concatenate([T[keep]] + ([np.array(newT)] if newT else []))
print('doorways: re-cut', cut_n, 'wall triangles for', len(DOORS), 'doors')

# ---- breaches: cut everything in the box out between x0 and x1 (fence panels and kerbs are clipped, not dropped whole) ----
for x0, x1, z0, z1, top in BREACHES:
    n_cut = 0
    for k, g in G.items():
        P, N, T = g['p'], g['n'], g['t']
        hit = (P[:, :, 0].max(1) > x0) & (P[:, :, 0].min(1) < x1) & (P[:, :, 2].max(1) > z0) & (P[:, :, 2].min(1) < z1) & (P[:, :, 1].min(1) < top) & (P[:, :, 1].max(1) > FLOOR - 1.0)
        n_ = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n_ /= np.linalg.norm(n_, axis=1, keepdims=True) + 1e-12
        hit &= (np.abs(n_[:, 1]) < 0.7) | (P[:, :, 1].min(1) > FLOOR + 0.6)   # keep the ground; cut walls, fences, rails, kerbs
        if not hit.any(): continue
        newP, newN, newT = [], [], []
        for i in np.nonzero(hit)[0]:
            tri = [(P[i, j], N[i, j], T[i, j]) for j in range(3)]
            for region in ([(0, -1, x0)], [(0, 1, x1)]):
                poly = tri
                for (kk, s_, c) in region: poly = clip(poly, kk, s_, c)
                for j in range(1, len(poly) - 1):
                    q = [poly[0], poly[j], poly[j + 1]]
                    if np.linalg.norm(np.cross(q[1][0] - q[0][0], q[2][0] - q[0][0])) < 1e-6: continue
                    newP.append([v[0] for v in q]); newN.append([v[1] for v in q]); newT.append([v[2] for v in q])
        keep = ~hit; n_cut += int(hit.sum())
        g['p'] = np.concatenate([P[keep]] + ([np.array(newP)] if newP else [])); g['n'] = np.concatenate([N[keep]] + ([np.array(newN)] if newN else [])); g['t'] = np.concatenate([T[keep]] + ([np.array(newT)] if newT else []))
    print('breach', x0, x1, z0, z1, 'clipped', n_cut, 'triangles')

# ---- height field ----
X0, X1, Z0, Z1 = REGION; NX = int((X1 - X0) / CELL); NZ = int((Z1 - Z0) / CELL)
H = np.full((NZ, NX), -np.inf)
cx = X0 + (np.arange(NX) + 0.5) * CELL; cz = Z0 + (np.arange(NZ) + 0.5) * CELL
walls = []; JJ, II, YY = [], [], []
for k, g in G.items():
    if k in NO_GROUND: continue
    P = g['p']; inr = (P[:, :, 0].max(1) > X0) & (P[:, :, 0].min(1) < X1) & (P[:, :, 2].max(1) > Z0) & (P[:, :, 2].min(1) < Z1)
    for tri in P[inr]:
        fn = np.cross(tri[1] - tri[0], tri[2] - tri[0]); l = np.linalg.norm(fn)
        if l < 1e-9: continue
        if abs(fn[1]) / l < 0.2: walls.append(tri); continue
        i0, i1 = np.searchsorted(cx, [tri[:, 0].min(), tri[:, 0].max()]); j0, j1 = np.searchsorted(cz, [tri[:, 2].min(), tri[:, 2].max()])
        if i1 <= i0 or j1 <= j0: continue
        gx, gz = np.meshgrid(cx[i0:i1], cz[j0:j1]); a, b, c = tri
        v0 = c - a; v1 = b - a; d00 = v0[0] ** 2 + v0[2] ** 2; d01 = v0[0] * v1[0] + v0[2] * v1[2]; d11 = v1[0] ** 2 + v1[2] ** 2; den = d00 * d11 - d01 * d01
        if abs(den) < 1e-12: continue
        w0 = gx - a[0]; w2 = gz - a[2]; d20 = w0 * v0[0] + w2 * v0[2]; d21 = w0 * v1[0] + w2 * v1[2]
        uu = (d11 * d20 - d01 * d21) / den; vv = (d00 * d21 - d01 * d20) / den; ins = (uu >= -1e-6) & (vv >= -1e-6) & (uu + vv <= 1 + 1e-6)
        y = a[1] + uu * v0[1] + vv * v1[1]; JJ.append((gz[ins] - Z0) / CELL); II.append((gx[ins] - X0) / CELL); YY.append(y[ins])
# the floor is the top surface within 2 m of the lowest one: canopies, eaves and wires overhead don't count
JJ = np.concatenate(JJ).astype(int); II = np.concatenate(II).astype(int); YY = np.concatenate(YY)
Lo = np.full((NZ, NX), np.inf); np.minimum.at(Lo, (JJ, II), YY)
ok = YY <= Lo[JJ, II] + 2.0; np.maximum.at(H, (JJ[ok], II[ok]), YY[ok])
# walls and fences: raise the cells along their foot to their top (only where they stand on the ground; wires, eaves don't)
def cell(x, z): return int((z - Z0) / CELL), int((x - X0) / CELL)
for tri in walls:
    lo, hi = tri[:, 1].min(), tri[:, 1].max()
    if hi - lo < 0.5: continue
    base = tri[tri[:, 1] < lo + 0.3]
    if len(base) < 2: base = tri[np.argsort(tri[:, 1])[:2]]
    p0, p1 = base[0], base[-1]; n = max(2, int(np.hypot(p1[0] - p0[0], p1[2] - p0[2]) / 0.2) + 1)
    for t in np.linspace(0, 1, n):
        x = p0[0] + (p1[0] - p0[0]) * t; z = p0[2] + (p1[2] - p0[2]) * t; j, i = cell(x, z)
        if 0 <= i < NX and 0 <= j < NZ and np.isfinite(H[j, i]) and lo < H[j, i] + 1.0: H[j, i] = max(H[j, i], hi)
# the dam crest: its road is the floor (the 'lowest surface' rule above took the dam face far below it), parapets 1.1 m high on both
# sides, open where a tower door meets the north one (the same rule as tools/dam_make.py's parapet pieces)
gx, gz = np.meshgrid(cx, cz); rr = np.hypot(gx - CREST['cx'], gz - CREST['cz']); aa = np.arctan2(gx - CREST['cx'], CREST['cz'] - gz)
on = (np.abs(aa) <= CREST['th'])
H[on & (rr >= CREST['r0']) & (rr <= CREST['r1'])] = CREST['y']
def near_door(x, z):
    out = np.zeros(x.shape, bool)
    for T in TOWERS:
        x0, x1, z0, z1, _ = T['box']; out |= (x > x0 - 0.3) & (x < x1 + 0.3) & (z > z0 - 0.3) & (z < z1 + 0.3); out |= (np.abs(x - T['door']) < 2.2) & (z > z1 - 1.0) & (z < z1 + 2.0)
    return out
H[on & (rr >= CREST['r0'] - 0.1) & (rr <= CREST['r0'] + 0.6)] = CREST['y'] + 1.1   # the parapets are 0.5 m thick (dam_make.py PAR)
H[on & (rr >= CREST['r1'] - 0.6) & (rr <= CREST['r1'] + 0.1) & ~near_door(gx, gz)] = CREST['y'] + 1.1
# flat floor inside the buildings you can enter (the game adds their walls as colliders)
for x0, x1, z0, z1, _ in SHELLS.values():
    H[int((z0 - Z0) / CELL):int(np.ceil((z1 - Z0) / CELL)), int((x0 - X0) / CELL):int(np.ceil((x1 - X0) / CELL))] = FLOOR
Hcm = np.where(np.isfinite(H), np.clip(H * 100, -32000, 32000), -32768).astype(np.int16)
open(out_h, 'wb').write(struct.pack('<4sffffii', b'HFLD', X0, Z0, CELL, 0.01, NX, NZ) + Hcm.tobytes())
print('height field', NX, 'x', NZ, '->', out_h)

# ---- write the model: one mesh per material, base colour textures only ----
images, textures, materials, meshes, nodes, views, accs = [], [], [], [], [], [], []
blob = bytearray()
def add_view(b, target=None):
    while len(blob) % 4: blob.append(0)
    v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b)}
    if target: v['target'] = target
    blob.extend(b); views.append(v); return len(views) - 1
tex_map = {}
def texture(ti):
    if ti in tex_map: return tex_map[ti]
    im = J['images'][J['textures'][ti]['source']]; v = J['bufferViews'][im['bufferView']]
    img = Image.open(io.BytesIO(BIN[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]))
    alpha = img.mode in ('RGBA', 'LA') or (img.mode == 'P' and 'transparency' in img.info)
    bio = io.BytesIO()
    if alpha: img.convert('RGBA').save(bio, 'PNG', optimize=True); mime = 'image/png'
    else: img.convert('RGB').save(bio, 'JPEG', quality=86, optimize=True); mime = 'image/jpeg'
    images.append({'bufferView': add_view(bio.getvalue()), 'mimeType': mime}); textures.append({'source': len(images) - 1, 'sampler': 0})
    tex_map[ti] = len(textures) - 1; return tex_map[ti]
for k, g in sorted(G.items()):
    if not len(g['p']): continue
    m0 = J['materials'][g['mat']]; pbr = m0.get('pbrMetallicRoughness', {}); mat = {'name': k, 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.85}}
    if 'baseColorTexture' in pbr: mat['pbrMetallicRoughness']['baseColorTexture'] = {'index': texture(pbr['baseColorTexture']['index'])}
    if k in ('ALPHA', 'Alpha_2'): mat['alphaMode'] = 'MASK'; mat['alphaCutoff'] = 0.5; mat['doubleSided'] = True
    materials.append(mat)
    P = g['p'].reshape(-1, 3).astype(np.float32); N = g['n'].reshape(-1, 3).astype(np.float32); T = g['t'].reshape(-1, 2).astype(np.float32)
    # weld identical corners
    key = np.round(np.c_[P * 1000, N * 100, T * 10000]).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    P, N, T = P[first], N[first], T[first]; I = inv.ravel().astype(np.uint32)
    a = len(accs)
    accs.append({'bufferView': add_view(P.tobytes(), 34962), 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()})
    accs.append({'bufferView': add_view(N.tobytes(), 34962), 'componentType': 5126, 'count': len(N), 'type': 'VEC3'})
    accs.append({'bufferView': add_view(T.tobytes(), 34962), 'componentType': 5126, 'count': len(T), 'type': 'VEC2'})
    accs.append({'bufferView': add_view(I.tobytes(), 34963), 'componentType': 5125, 'count': len(I), 'type': 'SCALAR'})
    meshes.append({'name': k, 'primitives': [{'attributes': {'POSITION': a, 'NORMAL': a + 1, 'TEXCOORD_0': a + 2}, 'indices': a + 3, 'material': len(materials) - 1}]})
    nodes.append({'name': 'dam-' + k, 'mesh': len(meshes) - 1})
nodes.append({'name': 'dam', 'children': list(range(len(nodes)))})
while len(blob) % 4: blob.append(0)
G2 = {'asset': {'version': '2.0', 'generator': 'nah dam_build.py'}, 'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': meshes, 'materials': materials,
      'textures': textures, 'images': images, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
js = json.dumps(G2, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob)
open(out_glb, 'wb').write(out); print('model', out_glb, round(len(out) / 1e6, 1), 'MB', len(meshes), 'meshes')
