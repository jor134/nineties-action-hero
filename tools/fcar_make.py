# Future City's hover cars: "Whaler future cars pack" by Smileyhisart (Sketchfab, CC BY 4.0). The pack is one car (39 k triangles)
# in three paints; we take its shape once, simplify it (tools/qem.c) to a full car of about 5,000 triangles (shown within game.js
# CAR_NEAR of you) and a light one of about 450 (further off), and paint it five ways. Every colour sits in one small palette texture,
# so the light car is one draw; the full one is a few (its paint, its glass, each colour of light: game.js fcShine).
# The pack is made to be drawn double-sided; the headset draws one side, so tools/face_out.c turns each triangle the way it is seen.
#   static/assets/models/fcars.glb      one node per paint ('maroon', 'graphite', 'black', 'pearl', 'teal'), the full car
#   static/assets/models/fcars_lo.glb   the same nodes, the light car
# The car: its nose toward +z, centred on 0, 0; it hovers HOVER m off the ground. LEN m long (the pack's car is scaled to it).
# usage: python3 tools/fcar_make.py whaler_future_cars_pack.glb
import sys, io, json, struct, os, subprocess
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); TOOLS = os.path.dirname(os.path.abspath(__file__))
TMP = '/tmp/fcar_make'; os.makedirs(TMP, exist_ok=True)
if not os.path.exists(TMP + '/qem'): subprocess.run(['gcc', '-O2', '-o', TMP + '/qem', TOOLS + '/qem.c', '-lm'], check=True)
LEN = 3.4; HOVER = 0.35; HI, LO = 11000, 900   # (the full car is drawn both ways: about 22,000 drawn - 17 Dec, Jordan still saw holes)
d = open(sys.argv[1], 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); B = d[20 + jl + 8:]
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
def under(i, name):
    while i in PAR:
        if N[i].get('name') == name: return True
        i = PAR[i]
    return N[i].get('name') == name
CAR = [i for i, n in enumerate(N) if n.get('name') == 'Cube'][0]   # the maroon one: square to the axes
parts = {}
for i, n in enumerate(N):
    if 'mesh' not in n or not under(i, 'Cube'): continue
    M = wm(i)
    for p in J['meshes'][n['mesh']]['primitives']:
        P = acc(p['attributes']['POSITION']).astype(float) @ M[:3, :3].T + M[:3, 3]; I = acc(p['indices']).reshape(-1, 3)
        if np.linalg.det(M[:3, :3]) < 0: I = I[:, ::-1]
        parts.setdefault(J['materials'][p['material']]['name'], []).append(P[I])
allp = np.concatenate([np.concatenate(v).reshape(-1, 3) for v in parts.values()]); mn, mx = allp.min(0), allp.max(0)
k = LEN / (mx[2] - mn[2]); c = (mn + mx) / 2
for m in parts: parts[m] = [(T - [c[0], mn[1], c[2]]) * k + [0, HOVER, 0] for T in parts[m]]
size = (mx - mn) * k; print('car', size.round(2), 'm (w, h, l); triangles', sum(len(t) for v in parts.values() for t in v))
# which way is its nose? the red tail-light bar (Material.002) is at its back
tail = np.concatenate(parts['Material.002']).reshape(-1, 3)[:, 2].mean()
if tail > 0:   # turn it round: nose toward +z
    for m in parts: parts[m] = [T * [-1, 1, -1] for T in parts[m]]
# paints (linear colour) for the body; the rest as the pack has them (glow colours for its lights)
PAINT = {'maroon': [0.05, 0.01, 0.02], 'graphite': [0.27, 0.27, 0.27], 'black': [0.012, 0.012, 0.014], 'pearl': [0.78, 0.78, 0.8], 'teal': [0.0, 0.18, 0.2]}
def mcol(name):
    m = next(x for x in J['materials'] if x['name'] == name); c = np.array(m['pbrMetallicRoughness'].get('baseColorFactor', [.8, .8, .8, 1])[:3])
    e = m.get('emissiveFactor')
    if e and max(e) > 0.05: c = np.maximum(c, np.array(e))
    if name == 'Material.001': c = np.array([0.05, 0.085, 0.11])   # the glass: smoked blue, not the pack's pure black (in the headset it read as a hole)
    return c
BODY = 'Material'
def qem(T, tgt):
    V, inv = np.unique(np.round(T.reshape(-1, 3), 5), axis=0, return_inverse=True); I = inv.reshape(-1, 3).astype(np.int32)
    I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    if len(I) <= tgt: return V[I]
    with open(TMP + '/i.bin', 'wb') as f: f.write(struct.pack('<ii', len(V), len(I))); f.write(V.astype(np.float64).tobytes()); f.write(I.tobytes())
    subprocess.run([TMP + '/qem', TMP + '/i.bin', TMP + '/o.bin', str(tgt)], check=True, capture_output=True)
    q = open(TMP + '/o.bin', 'rb').read(); nv, nt = struct.unpack('<ii', q[:8])
    return np.frombuffer(q, np.float64, nv * 3, 8).reshape(-1, 3)[np.frombuffer(q, np.int32, nt * 3, 8 + nv * 24).reshape(-1, 3)]
FACE_OUT = TMP + '/face_out'
if not os.path.exists(FACE_OUT): subprocess.run(['gcc', '-O3', '-o', FACE_OUT, TOOLS + '/face_out.c', '-lm'], check=True)
def faced(S):
    ms = list(S); T = np.concatenate([S[m] for m in ms]).astype(np.float32)
    with open(TMP + '/fo_i.bin', 'wb') as f: f.write(struct.pack('<i', len(T))); f.write(T.tobytes())
    subprocess.run([FACE_OUT, TMP + '/fo_i.bin', TMP + '/fo_o.bin'], check=True)
    fl = np.frombuffer(open(TMP + '/fo_o.bin', 'rb').read(), np.uint8); out = {}; k = 0
    for m in ms:
        t = np.array(S[m], float); f = fl[k:k + len(t)]; k += len(t); t[f == 1] = t[f == 1][:, ::-1]; out[m] = np.concatenate([t, t[f == 2][:, ::-1]])
    print('  faced:', int((fl == 1).sum()), 'turned round,', int((fl == 2).sum()), 'both ways')
    return out
def simplified(total):
    """each material simplified in proportion to its share, small ones kept (the lights)"""
    n_all = sum(len(t) for v in parts.values() for t in v); out = {}
    for m, L in parts.items():
        T = np.concatenate(L); share = max(24, int(total * len(T) / n_all))
        out[m] = T if len(T) < 120 or (m in LIGHTS and total > 2000) else qem(T, share)   # (the full car keeps its head and tail lights whole: they glow)
    out = faced(out)
    return out
def both(S):
    """the full car: every triangle drawn both ways, in its own colour. The pack is a hollow, double-sided shell and no facing guess
    is right for every triangle - the old dark lining showed as a black hole wherever one was guessed wrong"""
    return {m: np.concatenate([np.asarray(T), np.asarray(T)[:, ::-1]]) for m, T in S.items()}
def lined(S):
    """the full car's shell drawn from inside too, dark (seen through its vents and wheel arches: the pack's body is a hollow shell)"""
    out = dict(S); inner = np.asarray(S[BODY])[:, ::-1]   # the body only: the rest are small parts on its outside
    out['Material.006'] = np.concatenate([S.get('Material.006', np.zeros((0, 3, 3))), inner]); return out
# palette: 4 x 4 cells of 16 px; the body's cell changes per paint (one texture per file, a node per paint using its own cell)
MATS = [m for m in parts]
CELLS = {m: i for i, m in enumerate(MATS)}; PAINT_CELL = {p: len(MATS) + i for i, p in enumerate(PAINT)}
PN = 4; PC = 16; PAL = np.zeros((PN * PC, PN * PC, 3), np.uint8)
def put(cell, col): r, cc = divmod(cell, PN); PAL[r * PC:(r + 1) * PC, cc * PC:(cc + 1) * PC] = np.clip(np.array(col) ** (1 / 2.2) * 255, 0, 255)
for m, i in CELLS.items(): put(i, mcol(m))
for p, i in PAINT_CELL.items(): put(i, PAINT[p])
def uv(cell): r, cc = divmod(cell, PN); return ((cc + 0.5) / PN, (r + 0.5) / PN)
LIGHTS = {'Material.002': 'ff1a0d', 'Material.003': 'f2f6ff'}   # the tail-light bar (red, at the back) and the headlights (white, at the nose)
# glow round them (17 Dec, Jordan): see-through cards over each light, facing out of the car's back (tail) or nose (head), bent to
# follow the light round the car's corners - three of them, each bigger and fainter, so the light fades out into the dark. Drawn
# with the blended 'Phong Ghost' pipeline in game (game.js fcShine / haloMat: 'fcar-haloN-rrggbb'). (m: margin round the light,
# off: how far out from it)
HALO = [(0.025, 0.01), (0.06, 0.018), (0.12, 0.026)]
def halos(S, layers=(0, 1, 2), full=True):
    """the light's own shape seen from behind (tail) or in front (head), grown by each margin (2 cm cells), laid on its outer face"""
    import cv2
    out = dict(S); R = 0.02
    for m, col in LIGHTS.items():
        T = np.concatenate(parts[m]); P = T.reshape(-1, 3); back = P[:, 2].mean() < 0; sgn = -1 if back else 1
        pad = max(h[0] for h in HALO) + 2 * R; x0, y0 = P[:, 0].min() - pad, P[:, 1].min() - pad
        nx, ny = int((P[:, 0].max() + pad - x0) / R) + 1, int((P[:, 1].max() + pad - y0) / R) + 1
        mask = np.zeros((ny, nx), np.uint8); zmap = np.full((ny, nx), np.nan)
        for t in T:   # fill the light's outline, noting its outermost z in each cell
            pts = np.round((t[:, :2] - [x0, y0]) / R * 8).astype(np.int32)
            cv2.fillConvexPoly(mask, pts, 1, cv2.LINE_8, 3)
            for v in t:
                cx, cy = int((v[0] - x0) / R), int((v[1] - y0) / R); z0 = zmap[cy, cx]
                zmap[cy, cx] = v[2] if np.isnan(z0) else (min(z0, v[2]) if back else max(z0, v[2]))
        # the outer face's z everywhere: from the nearest cell that has one (along the light, it wraps round the corners)
        have = ~np.isnan(zmap); yy, xx = np.nonzero(have)
        _, lab = cv2.distanceTransformWithLabels((~have).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        zl = np.zeros(lab.max() + 1); zl[lab[yy, xx]] = zmap[yy, xx]; zfull = zl[lab]
        for L in layers:
            mg, off = HALO[L]; k = 2 * int(round(mg / R)) + 1
            grown = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
            tri = []
            for r in range(ny):   # one quad per run of cells along a row (split every 10 cells: the face curves)
                c = 0
                while c < nx:
                    if not grown[r, c]: c += 1; continue
                    e = c
                    while e + 1 < nx and grown[r, e + 1] and e - c < 9: e += 1
                    xa, xb, ya, yb = x0 + c * R, x0 + (e + 1) * R, y0 + r * R, y0 + (r + 1) * R
                    za, zb = zfull[r, c] + sgn * off, zfull[r, e] + sgn * off
                    A, B, C, D = [xa, ya, za], [xb, ya, zb], [xb, yb, zb], [xa, yb, za]
                    tri += [[A, B, C], [A, C, D]] if not back else [[A, C, B], [A, D, C]]   # facing out of the car
                    c = e + 1
            out['halo%d:%s' % (L + 1, m)] = np.array(tri, float)
    return out
def mclass(m):
    if m.startswith('halo'): h, base = m.split(':'); return h + '-' + LIGHTS[base]
    """'paint' (the body), 'gloss' (its glass), 'glow-rrggbb' (its lights), 'pal' (the rest)"""
    if m == BODY: return 'paint'
    mm = next(x for x in J['materials'] if x['name'] == m); e = mm.get('emissiveFactor')
    if e and max(e) > 0.05: return 'glow-%02x%02x%02x' % tuple(int(round(v * 255)) for v in np.clip(e, 0, 1))
    return 'gloss' if m == 'Material.001' else 'pal'
def mesh(S, paint, cls=None):
    P, U = [], []
    for m, T in S.items():
        if (mclass(m) != cls) if cls is not None else m.startswith('halo'): continue
        P.append(T); U.append(np.tile(uv(PAINT_CELL[paint] if m == BODY else CELLS[m.split(':')[-1]]), (len(T), 3, 1)))
    T = np.concatenate(P); U = np.concatenate(U)
    fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); fa = np.linalg.norm(fn, axis=1); ok = fa > 1e-12; T, U, fn, fa = T[ok], U[ok], fn[ok] / fa[ok, None], fa[ok]
    Pf = T.reshape(-1, 3); cn = np.repeat(fn, 3, 0)
    key = np.c_[np.round(Pf / 1e-4), np.round(cn * 1.6), np.round(U.reshape(-1, 2) * 64)].astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    Nn = np.zeros((len(first), 3)); np.add.at(Nn, inv, cn * np.repeat(fa, 3)[:, None]); Nn /= np.linalg.norm(Nn, axis=1, keepdims=True) + 1e-12
    return Pf[first].astype(np.float32), Nn.astype(np.float32), U.reshape(-1, 2)[first].astype(np.float32), inv.astype(np.uint16)
def write(path, S, split=True):
    blob = bytearray(); views, accs, meshes, nodes = [], [], [], []
    def view(data, target=None):
        while len(blob) % 4: blob.append(0)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
    def acc_(arr, typ, comp=5126, target=34962):
        a = {'bufferView': view(arr.tobytes(), target), 'componentType': comp, 'count': len(arr) if typ != 'SCALAR' else arr.size, 'type': typ}
        if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    b2 = io.BytesIO(); Image.fromarray(PAL).save(b2, 'PNG'); img = view(b2.getvalue()); tris = 0
    classes = sorted({mclass(m) for m in S}) if split else [None] + sorted({mclass(m) for m in S if m.startswith('halo')}); MAT = {c: i for i, c in enumerate(classes)}
    for p in PAINT:
        prims = []; tris = 0
        for c in classes:
            P, Nn, U, I = mesh(S, p, c); assert len(P) < 65536
            prims.append({'attributes': {'POSITION': acc_(P, 'VEC3'), 'NORMAL': acc_(Nn, 'VEC3'), 'TEXCOORD_0': acc_(U, 'VEC2')}, 'indices': acc_(I, 'SCALAR', 5123, 34963), 'material': MAT[c]}); tris += len(I) // 3
        meshes.append({'primitives': prims}); nodes.append({'name': p, 'mesh': len(meshes) - 1})
    G = {'asset': {'version': '2.0', 'generator': 'tools/fcar_make.py', 'extras': {'source': '"Whaler future cars pack" by Smileyhisart (Sketchfab, CC BY 4.0), simplified'}},
         'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes,
         'materials': [{'name': 'fcar-' + (c or 'paint'), 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.4}} for c in classes],
         'textures': [{'source': 0, 'sampler': 0}], 'images': [{'bufferView': img, 'mimeType': 'image/png'}], 'samplers': [{}], 'accessors': accs, 'bufferViews': views}
    while len(blob) % 4: blob.append(0)
    G['buffers'] = [{'byteLength': len(blob)}]
    js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(os.path.join(ROOT, path), 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
    print(path, len(blob) // 1024, 'KB,', tris, 'triangles a car')
write('static/assets/models/fcars.glb', both(simplified(HI)))   # (17 Dec: the see-through glow layers round the lights came out
# looking bad by day and night - halos() is kept, unused; a real glow needs bloom, which the project has no post-processing for)
write('static/assets/models/fcars_lo.glb', simplified(LO), split=False)   # one draw a car
print('size (w, h, l):', [round(float(x), 2) for x in size], 'hover', HOVER)
