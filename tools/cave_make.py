# The cave arena (PvP only): "A Hidden Cave Diorama" by AGUNG.IHACKSTUFF (CC BY 4.0), 1.53 M triangles in 1,825 pieces, rebuilt for the headset:
#   his layout at 0.8 scale (230 x 256 m; 22 Dec, Jordan: twice as big as the first one): a rock-walled base at each end opening onto a central field, hills down both sides
#   ground   one height field (rock included: solid up to its top) and a mesh cut into 30 m squares; grass, dirt and bare rock tiled
#            every few metres where his one stretched picture had them
#   rocks    his 24 cliff pieces, the parts buried in each other or the ground dropped, thinned (tools/qem.c), his rock picture tiled
#            what you can see from any of a few hundred spots is kept (tools/ras.c), and every face has a back: no holes
#   plants   the jungle map's own cut-out plants (tools/jungle_make.py, from 00amza's pack, CC BY 4.0) where his trees and palms stood,
#            and boulders for cover, the same on both sides of the field
# Writes static/assets/cave.glb, static/assets/cave_height.bin, js/game/levels/cave_layout.js
# usage: python3 tools/cave_make.py a_hidden_cave_diorama.glb forest_map_low_poly_off_road_jungle.glb   (gcc -O2 -o /tmp/qem tools/qem.c -lm)
import sys, os, subprocess, tempfile
CAVE, PACK = sys.argv[1], sys.argv[2]; HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'jungle_make.py')).read(); sys.argv = [sys.argv[0], PACK]; __file__ = os.path.join(HERE, 'jungle_make.py')
exec(src[:src.index('# ---------------------------------------------------------------- buildings')])   # its textures, mesh builder and plants
rng = np.random.default_rng(20261222); MESH.clear(); TRUNKS.clear(); COL.clear(); PTS.clear()
S, CX, CZ, CELL2 = 0.8, -21.96, -13.35, 0.4
CH = 45.0
import cv2, mapbox_earcut
def outline(inside, bbox, shut, eps):   # the picture's outline as triangles (the jungle's cards are rows of little squares: up close they came apart)
    x0, y0, x1, y1 = bbox; m = (inside[y0:y1, x0:x1] * 255).astype(np.uint8); m = cv2.copyMakeBorder(m, shut, shut, shut, shut, cv2.BORDER_CONSTANT); k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * shut + 1,) * 2); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, k)
    out = []
    for c in cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]:
        if cv2.contourArea(c) < m.size * .01: continue
        q = cv2.approxPolyDP(c, eps, True)[:, 0].astype(np.float32); I = mapbox_earcut.triangulate_float32(q, np.array([len(q)], np.uint32)).reshape(-1, 3); q = (q - shut) / [x1 - x0, y1 - y0]; out.append(q[I])
    return np.concatenate(out)
TREE_T = outline(tree_in, TREE_BB, 14, 10); SPRIG_T = outline(veg_in, SPRIG_BB, 8, 15); TREE_R, SPRIG_R = TREE_T, SPRIG_T; print('outlines: tree', len(TREE_T), 'triangles, sprig', len(SPRIG_T))
def card(mat, chunk, base, yaw, height_, bbox, T, texwh=(1024, 1024), lean=0.0, flip=False):
    x0, y0, x1, y1 = bbox; w_ = height_ * (x1 - x0) / (y1 - y0); d = np.array([math.cos(yaw), 0, math.sin(yaw)]); up = np.array([0, 1, 0.0]); v = T[..., 1:2]; h = v if flip else 1 - v
    P = np.asarray(base, float) + d * ((T[..., :1] - .5) * w_) + up * (h * height_); U = np.stack([(x0 + T[..., 0] * (x1 - x0)) / texwh[0], (y0 + T[..., 1] * (y1 - y0)) / texwh[1]], -1)
    n = np.cross(d, up) * 0 + [0, .55, 0]; f = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); N = f / (np.linalg.norm(f, axis=1, keepdims=True) + 1e-9); N = np.repeat(N[:, None], 3, 1); M(mat, chunk).tri_list(P, N, U); M(mat, chunk).tri_list(P[:, ::-1], -N, U[:, ::-1])
CUR = [None]; chunk_of = lambda z: CUR[0]
sq = lambda x, z: f'{int((x + 140) // CH)}_{int((z + 140) // CH)}'

# ---------------------------------------------------------------- his model, in our metres
cd = open(CAVE, 'rb').read(); cn = struct.unpack('<I', cd[12:16])[0]; CJ = json.loads(cd[20:20 + cn]); CB = cd[28 + cn:]
def cacc(i):
    a = CJ['accessors'][i]; v = CJ['bufferViews'][a['bufferView']]; dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); sz = np.dtype(dt).itemsize * k; st = v.get('byteStride') or sz
    return np.frombuffer(CB, np.uint8, st * (a['count'] - 1) + sz, o)[np.arange(a['count'])[:, None] * st + np.arange(sz)].copy().view(dt).reshape(-1, k)
def nmat(q):
    if 'matrix' in q: return np.array(q['matrix']).reshape(4, 4).T
    m = np.eye(4); m[:3, :3] = q2m(q.get('rotation', [0, 0, 0, 1])) * np.array(q.get('scale', [1, 1, 1])); m[:3, 3] = q.get('translation', [0, 0, 0]); return m
PIECES = {}   # material -> [(tris (n,3,3), uv (n,3,2))], one per piece
def walk(i, p):
    q = CJ['nodes'][i]; W = p @ nmat(q)
    if 'mesh' in q:
        for pr in CJ['meshes'][q['mesh']]['primitives']:
            I = cacc(pr['indices']).ravel().astype(int); a = pr['attributes']; v = cacc(a['POSITION']) @ W[:3, :3].T + W[:3, 3]; uv = cacc(a['TEXCOORD_0']) if 'TEXCOORD_0' in a else np.zeros((len(v), 2))
            t = (v - [CX, 0, CZ]) * S; f = np.linalg.det(W[:3, :3]) < 0; t = t[I].reshape(-1, 3, 3); u = uv[I].reshape(-1, 3, 2)
            PIECES.setdefault(pr['material'], []).append((t[:, ::-1] if f else t, u[:, ::-1] if f else u))
    for c in q.get('children', []): walk(c, W)
for r in CJ['scenes'][0]['nodes']: walk(r, np.eye(4))
for k, (t, u) in enumerate(PIECES[0]):   # some of his rocks are mirrored copies, wound inside out: each turned so its top faces up
    f = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); hi = t.mean(1)[:, 1] > np.percentile(t.mean(1)[:, 1], 85)
    if f[hi, 1].sum() < 0: PIECES[0][k] = (t[:, ::-1], u[:, ::-1])
# the two ends are mirror images but for four rocks only the north has, which left it half the room and one narrow gate: out, so the teams are even
MC = [t.reshape(-1, 3).mean(0) for t, _ in PIECES[0]]; PIECES[0] = [pc for pc, c in zip(PIECES[0], MC) if c[2] > 0 or any(math.hypot(c[0] - e[0], c[2] + e[2]) < 1 for e in MC)]; print('rocks kept', len(PIECES[0]), 'of', len(MC))
from scipy.ndimage import distance_transform_edt
def bleed(im, thr=127):   # see-through pixels take the nearest leaf's colour (no black round the cut edges)
    a = np.array(im.convert('RGBA')); i = distance_transform_edt(a[..., 3] <= thr, return_distances=False, return_indices=True); return Image.fromarray(a[i[0], i[1], :3])
for k_, i_, w_ in (('veg', veg_src, 512), ('tree', tree_src, 512), ('palm', palm_src, 1024), ('banana', ban_src, 512)): tex(k_, bleed(i_), (w_, w_))
def cimg(m):
    v = CJ['bufferViews'][CJ['images'][CJ['textures'][CJ['materials'][m]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(CB[o:o + v['byteLength']])).convert('RGB')

# ---------------------------------------------------------------- the ground, cell by cell
allg = np.concatenate([t for m in (1, 3, 4) for t, _ in PIECES[m]]); X0, Z0 = np.floor(allg[:, :, [0, 2]].reshape(-1, 2).min(0) / CELL2) * CELL2 + CELL2; X1, Z1 = np.floor(allg[:, :, [0, 2]].reshape(-1, 2).max(0) / CELL2) * CELL2 - CELL2
nx, nz = int(round((X1 - X0) / CELL2)) // 8 * 8, int(round((Z1 - Z0) / CELL2)) // 8 * 8; X1, Z1 = X0 + nx * CELL2, Z0 + nz * CELL2; print('map', round(X1 - X0), 'x', round(Z1 - Z0), 'm', nx, nz)
def crossings(tris):   # every place a vertical line through a cell's centre meets these triangles: cell index, height, facing up?, triangle, barycentric
    out = []
    x = (tris[:, :, 0] - X0) / CELL2 - .5; z = (tris[:, :, 2] - Z0) / CELL2 - .5; D = (z[:, 1] - z[:, 2]) * (x[:, 0] - x[:, 2]) + (x[:, 2] - x[:, 1]) * (z[:, 0] - z[:, 2])
    i0, i1 = np.maximum(np.ceil(x.min(1)), 0).astype(int), np.minimum(np.floor(x.max(1)), nx - 1).astype(int); j0, j1 = np.maximum(np.ceil(z.min(1)), 0).astype(int), np.minimum(np.floor(z.max(1)), nz - 1).astype(int)
    for t in np.nonzero((np.abs(D) > 1e-9) & (i1 >= i0) & (j1 >= j0))[0]:
        gi, gj = np.meshgrid(np.arange(i0[t], i1[t] + 1), np.arange(j0[t], j1[t] + 1)); a = ((z[t, 1] - z[t, 2]) * (gi - x[t, 2]) + (x[t, 2] - x[t, 1]) * (gj - z[t, 2])) / D[t]; b = ((z[t, 2] - z[t, 0]) * (gi - x[t, 2]) + (x[t, 0] - x[t, 2]) * (gj - z[t, 2])) / D[t]
        k = (a >= 0) & (b >= 0) & (a + b <= 1)
        if k.any(): y = a[k] * tris[t, 0, 1] + b[k] * tris[t, 1, 1] + (1 - a[k] - b[k]) * tris[t, 2, 1]; out.append(np.c_[gj[k] * nx + gi[k], y, np.full(k.sum(), 1 if D[t] > 0 else -1), np.full(k.sum(), t), a[k], b[k]])
    return np.concatenate(out)
G = np.full(nz * nx, -1e9); KIND = np.zeros(nz * nx, int)   # 0 grass, 1 dirt, 2 rock
gi1 = np.asarray(cimg(1).resize((1024, 1024)), float)
for m in (1, 3, 4):
    for t, u in PIECES[m]:
        c = crossings(t); o = np.argsort(c[:, 1]); c = c[o]; idx = c[:, 0].astype(int); top = np.full(nz * nx, -1); top[idx] = np.arange(len(c)); k = np.nonzero(top >= 0)[0]; r = c[top[k]]; up = r[:, 1] > G[k]; k, r = k[up], r[up]; G[k] = r[:, 1]
        if m == 1:
            ti = r[:, 3].astype(int); uv = u[ti, 0] * r[:, 4:5] + u[ti, 1] * r[:, 5:6] + u[ti, 2] * (1 - r[:, 4:5] - r[:, 5:6]); px = gi1[(uv[:, 1] % 1 * 1023).astype(int), (uv[:, 0] % 1 * 1023).astype(int)]; KIND[k] = 0
            du = np.hypot(uv[:, 0] % 1 - .47, uv[:, 1] % 1 - .5); wx, wz = X0 + (k % nx) * CELL2, Z0 + (k // nx) * CELL2; ragged = .022 * np.sin(wx * .28 + 1.3 * np.sin(wz * .16)) + .02 * np.sin(wz * .4 + wx * .12) + .012 * np.sin(wx * .95 + wz * .7); KIND[k] = (du + ragged < .16).astype(int)   # his picture: grass with a round patch of bare earth in it
        else: KIND[k] = 0 if m == 3 else 2
G = G.reshape(nz, nx); KIND = KIND.reshape(nz, nx); assert (G > -1e8).all(), (G < -1e8).sum()
from scipy.ndimage import gaussian_filter
G = gaussian_filter(G, 3.0, mode='nearest')   # his pebbles and sheer little banks smoothed: easier on the feet
# the ground you see is triangles 3.2 m across; the ground you stand on is read off those same triangles (they were up to 2 m apart on steep banks: you sank under the grass)
p = np.pad(G, 1, 'edge'); VH = (p[:-1, :-1] + p[1:, :-1] + p[:-1, 1:] + p[1:, 1:]) / 4; B_ = 8
for j in range(0, nz, B_):
    for i in range(0, nx, B_):
        A, Bq, Cq, Dq = VH[j, i], VH[j + B_, i], VH[j + B_, i + B_], VH[j, i + B_]; v, u = np.meshgrid((np.arange(B_) + .5) / B_, (np.arange(B_) + .5) / B_, indexing='ij')
        G[j:j + B_, i:i + B_] = np.where(u > v, A + (Dq - A) * u + (Cq - Dq) * v, A + (Bq - A) * v + (Cq - Bq) * u) if abs(A - Cq) < abs(Bq - Dq) else np.where(u + v < 1, A + (Dq - A) * u + (Bq - A) * v, Cq + (Bq - Cq) * (1 - u) + (Dq - Cq) * (1 - v))
# the rock: solid where the line from a man's height up to the sky starts inside it (winding: more roofs than undersides above)
cl = crossings(np.concatenate([t for t, _ in PIECES[0]])); ci = cl[:, 0].astype(int); solid = np.zeros(nz * nx, bool); TOP = np.full(nz * nx, -1e9); np.maximum.at(TOP, ci, cl[:, 1])
for h in (.3, 1.0, 1.7): w = np.zeros(nz * nx); above = cl[:, 1] > G.ravel()[ci] + h; np.add.at(w, ci[above], cl[above, 2]); solid |= np.abs(w) > .5
solid = solid.reshape(nz, nx); TOP = TOP.reshape(nz, nx)
def grow(m): p = np.pad(m, 1); return p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
rock0 = solid.copy(); solid = ~grow(~grow(solid))   # slits too thin to stand in closed
H2 = np.where(solid, np.maximum(TOP, G + 2.5), G)
# where you can walk from the middle of the field, by the game's own step rule
from collections import deque
def flood(H, j, i):
    seen = np.zeros(H.shape, bool); seen[j, i] = True; q = deque([(j, i)])
    while q:
        j, i = q.popleft()
        for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            a, b = j + dj, i + di
            if 0 <= a < H.shape[0] and 0 <= b < H.shape[1] and not seen[a, b] and H[a, b] - H[j, i] <= .72 and H[j, i] - H[a, b] <= 1.3: seen[a, b] = True; q.append((a, b))
    return seen
mid = (int((0 - Z0) / CELL2), int((0 - X0) / CELL2)); R = flood(H2, *mid); print('walkable from the middle', round(R.mean() * 100), '% ; rock tops reached', int((R & solid).sum()), 'cells; ground left out', int((~R & ~solid).sum()))
for _ in range(6):   # rock tops you could step onto off a hill, and pockets inside the rock: made higher than a step
    bad = R & solid; pocket = ~R & ~solid
    if not bad.any() and not pocket.any(): break
    near = H2.copy()
    for _k in range(3): p = np.pad(near, 1, 'edge'); near = np.maximum.reduce([near, p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]])
    H2 = np.where(bad, near + 2.0, np.where(pocket, near, H2)); solid |= pocket; R = flood(H2, *mid)
print('  after closing them:', round(R.mean() * 100), '%, rock tops', int((R & solid).sum()))
gx, gz = X0 + (np.arange(nx) + .5) * CELL2, Z0 + (np.arange(nz) + .5) * CELL2
def height(x, z): return float(G[int(np.clip((z - Z0) / CELL2, 0, nz - 1)), int(np.clip((x - X0) / CELL2, 0, nx - 1))])
def free(x, z, r=0.0):
    j, i = int((z - Z0) / CELL2), int((x - X0) / CELL2); k = int(math.ceil(r / CELL2)); return k <= j < nz - k and k <= i < nx - k and not solid[j - k:j + k + 1, i - k:i + k + 1].any()

# ---------------------------------------------------------------- ground mesh
tex('grass', cimg(3), (512, 512)); tex('earth', cimg(4), (512, 512)); tex('cliff', cimg(0), (1024, 1024)); NAMES = ['grass', 'dirt', 'earth']; TILE = [3.0, 4.0, 4.0]
VX, VZ = X0 + np.arange(nx + 1) * CELL2, Z0 + np.arange(nz + 1) * CELL2
gyz, gyx = np.gradient(VH, CELL2); VN = np.stack([-gyx, np.ones_like(VH), -gyz], -1); VN /= np.linalg.norm(VN, axis=-1, keepdims=True); hide = rock0.copy()   # (pockets closed off inside the rock keep their floor: seen from a hill, no holes)
for _ in range(5): hide = ~grow(~hide)   # ground a metre inside the rock isn't drawn
from scipy.ndimage import gaussian_filter
F3 = np.stack([gaussian_filter((KIND == k).astype(float), 3.5, mode='nearest') for k in range(3)]); F3 = np.stack([(lambda q: (q[:-1, :-1] + q[1:, :-1] + q[:-1, 1:] + q[1:, 1:]) / 4)(np.pad(f, 1, 'edge')) for f in F3])   # how much of each at every corner
B_, SUB = 8, 4
for j in range(0, nz - B_ + 1, B_):
    for i in range(0, nx - B_ + 1, B_):
        if hide[j:j + B_, i:i + B_].all(): continue
        c = [(j, i), (j + B_, i), (j + B_, i + B_), (j, i + B_)]; P = np.array([[VX[b], VH[a, b], VZ[a]] for a, b in c]); N = np.array([VN[a, b] for a, b in c]); T = [[0, 1, 2], [0, 2, 3]] if abs(P[0, 1] - P[2, 1]) < abs(P[1, 1] - P[3, 1]) else [[0, 1, 3], [1, 2, 3]]
        W = F3[:, j:j + B_ + 1, i:i + B_ + 1]; am = W.argmax(0); base = int(am[0, 0]) if (am == am[0, 0]).all() else (0 if (am == 0).any() else 1); ch = sq(P[:, 0].mean(), P[:, 2].mean())
        M(NAMES[base], ch).tri_list(P[T] + [0, .012 * (base + 1) if base else 0, 0], N[T], P[:, [0, 2]][T] / TILE[base])   # (as high as the same kind laid on the next square: a step here showed the grass under it as a green line)
        for k in range(3):   # the other kinds laid on it: each little triangle (flat on the big one) cut where that kind takes over
            if k == base or not ((am >= 1) & (base == 0) if k == 1 else (am == k)).any(): continue   # (dirt lies under the bare rock too: no grass showing along their border)
            for t in T:
                A_ = [(P[t[0]] * (SUB - a - b) + P[t[1]] * a + P[t[2]] * b) / SUB for a in range(SUB + 1) for b in range(SUB + 1 - a)]; ix = {ab: q for q, ab in enumerate((a, b) for a in range(SUB + 1) for b in range(SUB + 1 - a))}
                def f(p):
                    x, z = min(max((p[0] - X0) / CELL2, 0), nx - 1e-6), min(max((p[2] - Z0) / CELL2, 0), nz - 1e-6); a, b = int(z), int(x); u, v = x - b, z - a; q = F3[:, a, b] * (1 - u) * (1 - v) + F3[:, a, b + 1] * u * (1 - v) + F3[:, a + 1, b] * (1 - u) * v + F3[:, a + 1, b + 1] * u * v; return max(q[1], q[2]) - q[0] if k == 1 else q[k] - max(q[o] for o in range(3) if o != k)
                V_ = [f(p) for p in A_]; fl = np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]); fl /= np.linalg.norm(fl)
                for a in range(SUB):
                    for b in range(SUB - a):
                        for tri in ([(a, b), (a + 1, b), (a, b + 1)], [(a + 1, b), (a + 1, b + 1), (a, b + 1)]):
                            if any(q not in ix for q in tri): continue
                            I = [ix[q] for q in tri]; poly = []
                            for e in range(3):
                                p0, p1, v0, v1 = A_[I[e]], A_[I[(e + 1) % 3]], V_[I[e]], V_[I[(e + 1) % 3]]
                                if v0 > 0: poly.append(p0)
                                if (v0 > 0) != (v1 > 0): poly.append(p0 + (p1 - p0) * (v0 / (v0 - v1)))
                            for e in range(1, len(poly) - 1): q = np.array([poly[0], poly[e], poly[e + 1]]) + [0, .012 * (k + 1), 0]; M(NAMES[k], ch).tri_list(q[None], np.broadcast_to(fl, (1, 3, 3)).copy(), q[None][:, :, [0, 2]] / TILE[k])

# ---------------------------------------------------------------- rock
QEM = os.environ.get('QEM', '/tmp/qem'); tot = 0
rock_all = [t for t, _ in PIECES[0]]
import ctypes
so = tempfile.mktemp('.so'); subprocess.run(['gcc', '-O3', '-ffast-math', '-shared', '-fPIC', os.path.join(HERE, 'ras.c'), '-o', so, '-lm'], check=True); RAS = ctypes.CDLL(so)
def seen(P, n, seed, k=None):   # which triangles show, and which show their backs, from n places a player can be (standing, and a jump up)
    P = np.ascontiguousarray(P, np.float32); w, h = 512, 360; r_ = np.random.default_rng(seed); ok = np.argwhere(R & ~grow(solid)) if k is None else k; c = ok[r_.choice(len(ok), min(n, len(ok)), False)]; front, back = np.zeros(len(P), int), np.zeros(len(P), int); fp = lambda a: a.ctypes.data_as(ctypes.c_void_p); white = np.full((1, 1, 4), 255, np.uint8); uv = np.zeros((len(P), 3, 2), np.float32); mt = np.zeros(len(P), np.int32); one = np.ones(1, np.int32); no = np.zeros(1, np.int32); fnn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    for q, (j, i) in enumerate(c):
        e = np.array([X0 + (i + .5) * CELL2, H2[j, i] + (1.7 if q % 3 else 2.8), Z0 + (j + .5) * CELL2], np.float32)
        for a in np.arange(4) * np.pi / 2 + r_.random():
            for up_ in (-.1, .55):
                F = np.array([np.cos(a), up_, np.sin(a)]); F /= np.linalg.norm(F); Rr = np.cross(F, [0, 1, 0]); Rr /= np.linalg.norm(Rr); Uu = np.cross(Rr, F); z = np.full((h, w), 1e9, np.float32); ids = np.full((h, w), -1, np.int32); v3 = [x.astype(np.float32) for x in (Rr, Uu, F)]
                RAS.ras(fp(P), fp(uv), fp(mt), len(P), (ctypes.c_void_p * 1)(white.ctypes.data), fp(one), fp(one), fp(no), fp(e), fp(v3[0]), fp(v3[1]), fp(v3[2]), ctypes.c_float(230), 0, w, h, None, fp(z), fp(ids), 0)
                v = ids[ids >= 0]; b_ = ((e - P[v, 0]) * fnn[v]).sum(1) < 0; front += np.bincount(v[~b_], minlength=len(P)); back += np.bincount(v[b_], minlength=len(P))
    return front, back
gt = np.concatenate([np.concatenate(m.P).reshape(-1, 3, 3) for (k, _), m in MESH.items() if k in NAMES])   # the ground hides rock too
ALLR = np.concatenate(rock_all); f_, b_ = seen(np.concatenate([ALLR, gt]), 700, 1); vis = (f_ + b_)[:len(ALLR)] > 0
near = np.unique(np.round(ALLR[vis].reshape(-1, 3), 2), axis=0); from scipy.spatial import cKDTree
vis |= (cKDTree(near).query(ALLR.reshape(-1, 3), distance_upper_bound=.02)[0].reshape(-1, 3) < .02).any(1)   # and the faces touching them
print('rock faces seen', int(vis.sum()), 'of', len(ALLR)); rk0 = 0; ROCK = []
for t in rock_all:
    keep = vis[rk0:rk0 + len(t)]; rk0 += len(t)
    t = t[keep]; V, I = np.unique(np.round(t.reshape(-1, 3), 3), axis=0, return_inverse=True); I = I.reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; want = int(len(I) * .55)
    if not len(I): continue
    with tempfile.TemporaryDirectory() as td:
        fi, fo = td + '/i', td + '/o'; open(fi, 'wb').write(struct.pack('<ii', len(V), len(I)) + V.astype(np.float64).tobytes() + I.astype(np.int32).tobytes()); subprocess.run([QEM, fi, fo, str(want), 'keep'], check=True, stderr=subprocess.DEVNULL)
        r = open(fo, 'rb').read(); a, b = struct.unpack('<ii', r[:8]); V = np.frombuffer(r, np.float64, a * 3, 8).reshape(-1, 3); I = np.frombuffer(r, np.int32, b * 3, 8 + a * 24).reshape(-1, 3)
    fn = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); VNn = np.zeros_like(V)
    for k in range(3): np.add.at(VNn, I[:, k], fn)
    VNn /= np.linalg.norm(VNn, axis=1, keepdims=True) + 1e-9; fu = fn / (np.linalg.norm(fn, axis=1, keepdims=True) + 1e-9); tot += len(I)
    ROCK.append((V[I], VNn[I], fu))
RP, RN, RF = (np.concatenate(x) for x in zip(*ROCK))
RP, RN, RF = np.concatenate([RP, RP[:, ::-1]]), np.concatenate([RN, -RN[:, ::-1]]), np.concatenate([RF, -RF])   # every rock face has a back: his rocks are open shells, and wherever you stood you could find a gap to see through (Jordan, 22 Dec)
tot = len(RP)
for q, nn, f in zip(RP, RN, RF):   # his picture tiled every 6 m from the side the face looks to
    a = np.abs(f); U = q[:, [0, 2]] / 6 if a[1] > .75 else np.c_[(q[:, 2] if a[0] > a[2] else q[:, 0]) / 6, -q[:, 1] / 6]; m = q.mean(0); M('cliff', sq(m[0], m[2])).tri_list(q[None], nn[None], U[None])
print('rock', sum(len(t) for t in rock_all), '->', tot, 'triangles')

# ---------------------------------------------------------------- plants where his stood; boulders for cover
PL = {'n': 0}; mean = lambda m: [t.reshape(-1, 3).mean(0) for t, _ in PIECES[m]]
def put_(fn, x, z, s, r=.5):
    if not free(x, z, r) or not R[int((z - Z0) / CELL2), int((x - X0) / CELL2)]: return False
    CUR[0] = sq(x, z); fn(x, z, s); PL[fn.__name__] = PL.get(fn.__name__, 0) + 1; return True
for t, _ in PIECES[5]:   # his clumps of trees: a big tree or two, undergrowth round them
    q = t.reshape(-1, 3); c = q.mean(0); hx, hz = np.ptp(q[:, 0]) / 2, np.ptp(q[:, 2]) / 2; big = len(t) > 3000
    for k in range(4 if big else 1): put_(jtree, c[0] + rng.uniform(-.7, .7) * hx, c[2] + rng.uniform(-.7, .7) * hz, .85 + .35 * rng.random())
    for k in range(6 if big else 1): put_(bush, c[0] + rng.uniform(-.7, .7) * hx, c[2] + rng.uniform(-.7, .7) * hz, .8 + .4 * rng.random(), .4)
    for k in range(4 if big else 1): put_(shrub, c[0] + rng.uniform(-.7, .7) * hx, c[2] + rng.uniform(-.7, .7) * hz, .9, .4)
trk = []
for c in mean(9):
    if all(math.hypot(c[0] - a, c[2] - b) > 1.5 for a, b in trk): trk.append((c[0], c[2])); put_(palm, c[0], c[2], 1.15)
for k in range(240): x, z = rng.uniform(X0 + 4, X1 - 4), rng.uniform(Z0 + 4, Z1 - 4); put_([fern, fern, shrub][k % 3], x, z, .7 + .3 * rng.random(), .4)
def lump(seed):   # a closed boulder: a ball in 320 faces, pushed in and out, with flat chipped sides
    g = (1 + 5 ** .5) / 2; V = [(-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1)]; V = [np.array(v) / np.linalg.norm(v) for v in V]; F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(2):
        mid_ = {}; G_ = []
        def mp(a, b):
            k = (min(a, b), max(a, b))
            if k not in mid_: v = V[a] + V[b]; V.append(v / np.linalg.norm(v)); mid_[k] = len(V) - 1
            return mid_[k]
        for a, b, c in F: x, y, z = mp(a, b), mp(b, c), mp(c, a); G_ += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        F = G_
    V = np.array(V); r_ = np.random.default_rng(seed); rad = 1 + sum(.09 / (o + 1) * np.sin((V @ r_.normal(0, 1.6 + 1.5 * o, 3)) * 2 + r_.random() * 6.3) for o in range(4))
    for _ in range(9): d = r_.normal(0, 1, 3); d /= np.linalg.norm(d); rad = np.minimum(rad, r_.uniform(.72, .92) / np.maximum(V @ d, 1e-3))   # chips
    return (V * rad[:, None])[np.array(F)]
def boulder(x, z, wide, tall, k, a):
    p = lump(40 + k); f = p.reshape(-1, 3); p = (p - (f.min(0) + f.max(0)) / 2) / np.ptp(f, axis=0) * [wide, tall * 1.5, wide * .8]; cc, ss = math.cos(a), math.sin(a); lowest = min(height(x + wide * .4 * u, z + wide * .4 * v) for u in (-1, 0, 1) for v in (-1, 0, 1)); q = p @ np.array([[cc, 0, ss], [0, 1, 0], [-ss, 0, cc]]).T + [x, height(x, z) + tall * .25, z]
    fn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-9
    for t in range(len(q)): b = np.abs(fn[t]); U = q[t][:, [0, 2]] / 3 if b[1] > .7 else np.c_[(q[t][:, 2] if b[0] > b[2] else q[t][:, 0]) / 3, -q[t][:, 1] / 3]; M('cliff', sq(x, z)).tri_list(q[t][None], np.broadcast_to(fn[t], (1, 3, 3)).copy(), U[None])
    e = np.abs(q.reshape(-1, 3)[:, [0, 2]] - [x, z]); ext = np.percentile(e, 85, axis=0); col([x - ext[0], lowest - 1, z - ext[1]], [x + ext[0], height(x, z) + tall * .95, z + ext[1]], 'rock')
nb = 0   # his layout mirrors about z = 0: so does the cover, on the open field and along the hill routes
for k, (x, dz) in enumerate([(-18, 9), (6, 17), (-40, 20), (26, 7), (-6, 33), (-28, 40), (14, 30), (40, 22), (-8, 5), (-58, 8), (62, 12), (-70, 34), (74, 40), (-22, 26), (30, 42), (-52, 46), (54, 44), (2, 46), (-84, 16), (88, 24)]):
    for sgn in (1, -1):
        z = sgn * dz
        if free(x, z, 2.4): boulder(x, z, 3.4 + 1.1 * (k % 3), 2.0 + .5 * (k % 3), k, (k * 1.3 if sgn > 0 else math.pi - k * 1.3)); nb += 1
print('plants', PL, 'boulders', nb)
# the forest wall round the edge, and a wall you can't pass 1.5 m inside it
E0 = 2; Hh = 22
for (ax_, az), (bx, bz) in [((X0, Z0), (X1, Z0)), ((X1, Z0), (X1, Z1)), ((X1, Z1), (X0, Z1)), ((X0, Z1), (X0, Z0))]:
    l = math.hypot(bx - ax_, bz - az); n = int(round(l / 24))
    for k in range(n):
        f0, f1 = k / n, (k + 1) / n; pa, pb = (ax_ + (bx - ax_) * f0, az + (bz - az) * f0), (ax_ + (bx - ax_) * f1, az + (bz - az) * f1); y = min(height(*pa), height(*pb), height((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2)) - 2
        M('forest', 'edge').quad([pa[0], y, pa[1]], [pb[0], y, pb[1]], [pb[0], y + Hh, pb[1]], [pa[0], y + Hh, pa[1]], (0, 0), (1, 0), (1, 1), (0, 1), both=True)
TR2 = np.random.default_rng(7); lx_, lz_ = X1 - X0, Z1 - Z0   # treetops along the wall's flat top, as round the jungle
for q in np.arange(0, 2 * (lx_ + lz_), 2.4):
    x, z, ux, uz = (X0 + q, Z0, 1, 0) if q < lx_ else (X1, Z0 + q - lx_, 0, 1) if q < lx_ + lz_ else (X1 - (q - lx_ - lz_), Z1, -1, 0) if q < 2 * lx_ + lz_ else (X0, Z1 - (q - 2 * lx_ - lz_), 0, -1); f0 = (q % 24) / 24; yb = height(x, z) - 3 + Hh; h_ = TR2.uniform(6, 12); w_ = h_ * TR2.uniform(.32, .45); u0 = TR2.uniform(.05, .9)
    for tier in range(3):
        y0, y1, hw = yb - 1.5 + h_ * tier * .28, yb + h_ * min(1, .5 + tier * .25), w_ * (1 - tier * .3) / 2; P_ = np.array([[[x - ux * hw, y0, z - uz * hw], [x + ux * hw, y0, z + uz * hw], [x, y1, z]]], float); n_ = np.cross(P_[0, 1] - P_[0, 0], P_[0, 2] - P_[0, 0]); n_ /= np.linalg.norm(n_); U_ = np.array([[(u0, .22), (u0 + .08, .22), (u0 + .04, .12)]]); Nn = np.broadcast_to(n_, (1, 3, 3)).copy(); M('forest', 'edge').tri_list(P_, Nn, U_); M('forest', 'edge').tri_list(P_[:, ::-1], -Nn, U_[:, ::-1])
for mn, mx in [((X0 - 5, -20, Z0 - 5), (X0 + E0, 60, Z1 + 5)), ((X1 - E0, -20, Z0 - 5), (X1 + 5, 60, Z1 + 5)), ((X0 - 5, -20, Z0 - 5), (X1 + 5, 60, Z0 + E0)), ((X0 - 5, -20, Z1 - E0), (X1 + 5, 60, Z1 + 5))]: col(mn, mx, 'edge', walk=False, shoot=False)

# ---------------------------------------------------------------- where players come in: 8 in each base, 16 apart from each other for free-for-all
TIGHT = grow(grow(solid)); e_ = int(E0 / CELL2) + 1; TIGHT[:e_] = TIGHT[-e_:] = True; TIGHT[:, :e_] = TIGHT[:, -e_:] = True   # where a body fits, not just a point
for c in COL:
    if c[6] == 'rock': TIGHT[int((c[2] - Z0) / CELL2 - 1):int((c[5] - Z0) / CELL2 + 2), int((c[0] - X0) / CELL2 - 1):int((c[3] - X0) / CELL2 + 2)] = True
ROOM = flood(np.where(TIGHT, H2 + 50, H2), *mid); print('room for a body: ', round(ROOM.mean() * 100), '%')
def clear(x, z): return ROOM[int((z - Z0) / CELL2), int((x - X0) / CELL2)] and free(x, z, .9) and all(math.hypot(x - a, z - b) > r + .8 for a, b, r in TRUNKS) and not any(c[0] - .6 < x < c[3] + .6 and c[2] - .6 < z < c[5] + .6 for c in COL) and R[int((z - Z0) / CELL2), int((x - X0) / CELL2)] and X0 + 4 < x < X1 - 4 and Z0 + 4 < z < Z1 - 4
def spots(cands, n, first=None):
    out = [first or cands[len(cands) // 2]]
    while len(out) < n: out.append(max(cands, key=lambda c: min(math.hypot(c[0] - o[0], c[1] - o[1]) for o in out)))
    return out
allc = [(x, z) for x in np.arange(X0 + 6, X1 - 6, 2) for z in np.arange(Z0 + 6, Z1 - 6, 2) if clear(x, z) and max(abs(height(x + a, z + b) - height(x, z)) for a, b in ((.8, 0), (-.8, 0), (0, .8), (0, -.8))) < .7]
rd = lambda c: [round(float(c[0]), 2), round(height(*c), 2), round(float(c[1]), 2)]
PTS['open'] = [rd(c) for c in allc]
np.savez('/tmp/cave_dbg.npz', G=G, H2=H2, solid=solid, KIND=KIND, R=R, X0=X0, Z0=Z0, allc=np.array(allc))
BASE_N, BASE_S = ([c for c in allc if -28 < c[0] < 30 and 62 < sg * c[1] < 112] for sg in (-1, 1))
def sees(a, b):   # one start to another, at head height
    ya, yb = height(*a) + 1.7, height(*b) + 1.7; t = np.linspace(.01, .99, 400); x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t; return bool((H2[((z - Z0) / CELL2).astype(int), ((x - X0) / CELL2).astype(int)] < ya + (yb - ya) * t).all())
BASE_N, BASE_S = BASE_N[::3], BASE_S[::3]; VIS = np.array([[sees(a, b) for b in BASE_S] for a in BASE_N])
while VIS.any():   # spots that can see into the other base: out, the worst first
    q, w = VIS.sum(1), VIS.sum(0)
    if q.max() / VIS.shape[1] >= w.max() / VIS.shape[0]: BASE_N.pop(int(q.argmax())); VIS = np.delete(VIS, q.argmax(), 0)
    else: BASE_S.pop(int(w.argmax())); VIS = np.delete(VIS, w.argmax(), 1)
print('room: north base', len(BASE_N), 'south', len(BASE_S), 'whole map', len(allc))
PTS['north'] = [rd(c) for c in spots(BASE_N, 8)]; PTS['south'] = [rd(c) for c in spots(BASE_S, 8)]; PTS['ffa'] = [rd(c) for c in spots(allc, 16)]; PTS['points'] = [rd(c) for c in spots(allc, 80, (0.0, 0.0) if clear(0, 0) else None)]; del PTS['open']
PTS['size'] = [round(float(v), 2) for v in (X0, Z0, X1, Z1)]
tail = src[src.index('# ---------------------------------------------------------------- write the glb'):]; HGT, MAPX, MAPZ, CELL = H2, (X0, X1), (Z0, Z1), CELL2; placed = []
tail = tail.replace('jungle.glb', 'cave.glb').replace('jungle_height.bin', 'cave_height.bin').replace('jungle_layout.js', 'cave_layout.js').replace("tools/jungle_make.py", "tools/cave_make.py").replace("'jg-'", "'cv-'").replace('"Forest Map Low Poly Off Road Jungle" by 00amza, CC BY 4.0', '"A Hidden Cave Diorama" by AGUNG.IHACKSTUFF and "Forest Map Low Poly Off Road Jungle" by 00amza, CC BY 4.0').replace('of the jungle base (metres; ground at y 0 in the camp and on the road)', 'of the cave arena (metres)').replace("ch is None else '-' + str(ch)", "ch is None else '-' + str(ch)")
exec(tail)
