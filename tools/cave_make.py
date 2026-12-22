# The cave arena (PvP only): "A Hidden Cave Diorama" by AGUNG.IHACKSTUFF (CC BY 4.0), 1.53 M triangles in 1,825 pieces, rebuilt for the headset:
#   his layout at 0.4 scale (117 x 129 m): a rock-walled base at each end opening onto a central field, hills down both sides
#   ground   one height field (rock included: solid up to its top) and a mesh cut into 30 m squares; grass, dirt and bare rock tiled
#            every few metres where his one stretched picture had them
#   rocks    his 24 cliff pieces, the parts buried in each other or the ground dropped, thinned (tools/qem.c), his rock picture tiled
#   plants   the jungle map's own cut-out plants (tools/jungle_make.py, from 00amza's pack, CC BY 4.0) where his trees and palms stood,
#            and boulders for cover, the same on both sides of the field
# Writes static/assets/cave.glb, static/assets/cave_height.bin, js/game/levels/cave_layout.js
# usage: python3 tools/cave_make.py a_hidden_cave_diorama.glb forest_map_low_poly_off_road_jungle.glb   (gcc -O2 -o /tmp/qem tools/qem.c -lm)
import sys, os, subprocess, tempfile
CAVE, PACK = sys.argv[1], sys.argv[2]; HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'jungle_make.py')).read(); sys.argv = [sys.argv[0], PACK]; __file__ = os.path.join(HERE, 'jungle_make.py')
exec(src[:src.index('# ---------------------------------------------------------------- buildings')])   # its textures, mesh builder and plants
rng = np.random.default_rng(20261222); MESH.clear(); TRUNKS.clear(); COL.clear(); PTS.clear()
S, CX, CZ, CELL2 = 0.4, -21.96, -13.35, 0.4
CH = 30.0
TREE_R = card_rects(tree_in, TREE_BB, 30, 52); SPRIG_R = card_rects(veg_in, SPRIG_BB, 18, 18)   # finer outlines than the jungle's: this map is open, its trees stand against the sky
CUR = [None]; chunk_of = lambda z: CUR[0]
sq = lambda x, z: f'{int((x + 75) // CH)}_{int((z + 75) // CH)}'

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
nx, nz = int(round((X1 - X0) / CELL2)), int(round((Z1 - Z0) / CELL2)); print('map', round(X1 - X0), 'x', round(Z1 - Z0), 'm', nx, nz)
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
            du = np.hypot(uv[:, 0] % 1 - .47, uv[:, 1] % 1 - .5); wx, wz = X0 + (k % nx) * CELL2, Z0 + (k // nx) * CELL2; ragged = .022 * np.sin(wx * .55 + 1.3 * np.sin(wz * .31)) + .02 * np.sin(wz * .8 + wx * .23) + .012 * np.sin(wx * 1.9 + wz * 1.4); KIND[k] = (du + ragged < .16).astype(int)   # his picture: grass with a round patch of bare earth in it
        else: KIND[k] = 0 if m == 3 else 2
G = G.reshape(nz, nx); KIND = KIND.reshape(nz, nx); assert (G > -1e8).all(), (G < -1e8).sum()
for _ in range(2): p = np.pad(G, 1, 'edge'); G = G * .5 + .125 * (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:])   # his pebbles smoothed a little: easier on the feet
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
VH = np.zeros((nz + 1, nx + 1)); p = np.pad(G, 1, 'edge'); VH = (p[:-1, :-1] + p[1:, :-1] + p[:-1, 1:] + p[1:, 1:]) / 4; VX, VZ = X0 + np.arange(nx + 1) * CELL2, Z0 + np.arange(nz + 1) * CELL2
gyz, gyx = np.gradient(VH, CELL2); VN = np.stack([-gyx, np.ones_like(VH), -gyz], -1); VN /= np.linalg.norm(VN, axis=-1, keepdims=True); hide = rock0.copy()   # (pockets closed off inside the rock keep their floor: seen from a hill, no holes)
for _ in range(3): hide = ~grow(~hide)   # ground a metre inside the rock isn't drawn
def quadg(j, i, s, k):
    if hide[j:j + s, i:i + s].all(): return
    c = [(j, i), (j + s, i), (j + s, i + s), (j, i + s)]; P = np.array([[VX[b], VH[a, b], VZ[a]] for a, b in c]); N = np.array([VN[a, b] for a, b in c]); U = P[:, [0, 2]] / TILE[k]; T = [[0, 1, 2], [0, 2, 3]] if abs(P[0, 1] - P[2, 1]) < abs(P[1, 1] - P[3, 1]) else [[0, 1, 3], [1, 2, 3]]
    M(NAMES[k], sq(P[:, 0].mean(), P[:, 2].mean())).tri_list(P[T], N[T], U[T])
B_ = 4
for j in range(0, nz - B_ + 1, B_):
    for i in range(0, nx - B_ + 1, B_):
        k = KIND[j:j + B_, i:i + B_]
        if (k == k[0, 0]).all(): quadg(j, i, B_, k[0, 0])
        else:   # the edge of a patch: in 0.8 m pieces. (Coarse and fine squares meet along the same straight line only where the ground is even: a skirt of the coarse one lies just under)
            quadg(j, i, B_, int(np.bincount(k.ravel()).argmax())); lift = .02
            for a in range(0, B_, 2):
                for b in range(0, B_, 2):
                    kk = int(np.bincount(k[a:a + 2, b:b + 2].ravel()).argmax())
                    if kk != np.bincount(k.ravel()).argmax():
                        m = M(NAMES[kk], sq(VX[i], VZ[j])); n0 = len(m.P); 
                        x0, x1, z0, z1 = VX[i + b], VX[i + b + 2], VZ[j + a], VZ[j + a + 2]
                        def yy(x, z, j=j, i=i):   # the height of the coarse square there, so the piece lies on it
                            u, v = (x - VX[i]) / (B_ * CELL2), (z - VZ[j]) / (B_ * CELL2); A, Bq, Cq, Dq = VH[j, i], VH[j + B_, i], VH[j + B_, i + B_], VH[j, i + B_]
                            if abs(A - Cq) < abs(Bq - Dq): return A + (Dq - A) * u + (Cq - Dq) * v if u > v else A + (Bq - A) * v + (Cq - Bq) * u
                            return A + (Dq - A) * u + (Bq - A) * v if u + v < 1 else Cq + (Bq - Cq) * (1 - u) + (Dq - Cq) * (1 - v)
                        q = np.array([[x, yy(x, z) + lift, z] for x, z in ((x0, z0), (x0, z1), (x1, z1), (x1, z0))]); m.tri_list(q[[[0, 1, 2], [0, 2, 3]]], np.array([VN[min(nz, j + a), min(nx, i + b)]] * 6).reshape(2, 3, 3), (q[:, [0, 2]] / TILE[kk])[[[0, 1, 2], [0, 2, 3]]])

# ---------------------------------------------------------------- rock
QEM = os.environ.get('QEM', '/tmp/qem'); tot = 0
rock_all = [t for t, _ in PIECES[0]]
class Grid:   # inside another rock? winding above a point, off the crossings sorted by cell
    def __init__(s): o = np.lexsort((cl[:, 1], ci)); s.c, s.i = cl[o], ci[o]; s.st = np.searchsorted(s.i, np.arange(nx * nz + 1))
    def deep(s, x, y, z):
        i, j = int((x - X0) / CELL2), int((z - Z0) / CELL2)
        if not (0 <= i < nx and 0 <= j < nz): return False
        k = j * nx + i; c = s.c[s.st[k]:s.st[k + 1]]; return abs(c[c[:, 1] > y][:, 2].sum()) > .5
GR = Grid()
for t in rock_all:
    c = t.mean(1); n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; keep = np.ones(len(t), bool)
    for k in range(len(t)):
        q = c[k] + n[k] * .5
        if c[k, 1] < height(c[k, 0], c[k, 2]) - 1.2 or (GR.deep(*q) and GR.deep(*(c[k] + n[k] * .9))): keep[k] = False
    t = t[keep]; V, I = np.unique(np.round(t.reshape(-1, 3), 3), axis=0, return_inverse=True); I = I.reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; want = int(len(I) * .42)
    with tempfile.TemporaryDirectory() as td:
        fi, fo = td + '/i', td + '/o'; open(fi, 'wb').write(struct.pack('<ii', len(V), len(I)) + V.astype(np.float64).tobytes() + I.astype(np.int32).tobytes()); subprocess.run([QEM, fi, fo, str(want), 'keep'], check=True, stderr=subprocess.DEVNULL)
        r = open(fo, 'rb').read(); a, b = struct.unpack('<ii', r[:8]); V = np.frombuffer(r, np.float64, a * 3, 8).reshape(-1, 3); I = np.frombuffer(r, np.int32, b * 3, 8 + a * 24).reshape(-1, 3)
    fn = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); VNn = np.zeros_like(V)
    for k in range(3): np.add.at(VNn, I[:, k], fn)
    VNn /= np.linalg.norm(VNn, axis=1, keepdims=True) + 1e-9; fu = fn / (np.linalg.norm(fn, axis=1, keepdims=True) + 1e-9); tot += len(I)
    for k in range(len(I)):   # his picture tiled every 6 m from the side the face looks to
        q = V[I[k]]; a = np.abs(fu[k]); U = q[:, [0, 2]] / 6 if a[1] > .75 else np.c_[(q[:, 2] if a[0] > a[2] else q[:, 0]) / 6, -q[:, 1] / 6]; m = q.mean(0); M('cliff', sq(m[0], m[2])).tri_list(q[None], VNn[I[k]][None], U[None])
print('rock', sum(len(t) for t in rock_all), '->', tot, 'triangles')

# ---------------------------------------------------------------- plants where his stood; boulders for cover
PL = {'n': 0}; mean = lambda m: [t.reshape(-1, 3).mean(0) for t, _ in PIECES[m]]
def put_(fn, x, z, s, r=.5):
    if not free(x, z, r) or not R[int((z - Z0) / CELL2), int((x - X0) / CELL2)]: return False
    CUR[0] = sq(x, z); fn(x, z, s); PL[fn.__name__] = PL.get(fn.__name__, 0) + 1; return True
for t, _ in PIECES[5]:   # his clumps of trees: a big tree or two, undergrowth round them
    q = t.reshape(-1, 3); c = q.mean(0); hx, hz = np.ptp(q[:, 0]) / 2, np.ptp(q[:, 2]) / 2; big = len(t) > 3000
    for k in range(2 if big else 1): put_(jtree, c[0] + rng.uniform(-.55, .55) * hx, c[2] + rng.uniform(-.55, .55) * hz, .62 + .2 * rng.random())
    for k in range(4 if big else 1): put_(bush, c[0] + rng.uniform(-.7, .7) * hx, c[2] + rng.uniform(-.7, .7) * hz, .6 + .3 * rng.random(), .4)
    for k in range(2 if big else 1): put_(shrub, c[0] + rng.uniform(-.7, .7) * hx, c[2] + rng.uniform(-.7, .7) * hz, .9, .4)
trk = []
for c in mean(9):
    if all(math.hypot(c[0] - a, c[2] - b) > 1.5 for a, b in trk): trk.append((c[0], c[2])); put_(palm, c[0], c[2], .8)
for k in range(90): x, z = rng.uniform(X0 + 4, X1 - 4), rng.uniform(Z0 + 4, Z1 - 4); put_([fern, fern, shrub][k % 3], x, z, .7 + .3 * rng.random(), .4)
PTr, NTr, UTr = src_mesh('mountain_rocks'); cen = PTr.mean(1); gk = np.floor(cen[:, [0, 2]] / 6).astype(int); grp = {}
for i, k in enumerate(map(tuple, gk)): grp.setdefault(k, []).append(i)
pcs = [np.array(v) for v in grp.values() if 150 < len(v) < 1500][:4]
def boulder(x, z, wide, tall, k, a):
    idx = pcs[k % len(pcs)]; p = PTr[idx]; f = p.reshape(-1, 3); p = p - [(f[:, 0].min() + f[:, 0].max()) / 2, f[:, 1].min(), (f[:, 2].min() + f[:, 2].max()) / 2]; f = p.reshape(-1, 3)
    p = p * [wide / np.ptp(f[:, 0]), tall / np.ptp(f[:, 1]), wide * .75 / np.ptp(f[:, 2])]; cc, ss = math.cos(a), math.sin(a); q = p @ np.array([[cc, 0, ss], [0, 1, 0], [-ss, 0, cc]]).T + [x, height(x, z) - .3, z]
    fn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-9
    for t in range(len(q)): b = np.abs(fn[t]); U = q[t][:, [0, 2]] / 3 if b[1] > .7 else np.c_[(q[t][:, 2] if b[0] > b[2] else q[t][:, 0]) / 3, -q[t][:, 1] / 3]; M('cliff', sq(x, z)).tri_list(q[t][None], np.broadcast_to(fn[t], (1, 3, 3)).copy(), U[None])
    e = np.abs(q.reshape(-1, 3)[:, [0, 2]] - [x, z]); ext = np.percentile(e, 85, axis=0); col([x - ext[0], height(x, z) - 1, z - ext[1]], [x + ext[0], height(x, z) + tall - .4, z + ext[1]], 'rock')
FZ = 1.0; nb = 0   # the middle of the field (mirror line)
for k, (x, dz) in enumerate([(-9, 5), (3, 9), (-20, 10), (13, 4), (-3, 17), (-14, 20)]):
    for sgn in (1, -1):
        z = FZ + sgn * dz
        if free(x, z, 1.6): boulder(x, z, 2.6 + .5 * (k % 3), 1.7 + .25 * (k % 2), k, (k * 1.3 if sgn > 0 else math.pi - k * 1.3)); nb += 1
print('plants', PL, 'boulders', nb)
# the forest wall round the edge, and a wall you can't pass 1.5 m inside it
E0 = 1.5; Hh = 16
for (ax_, az), (bx, bz) in [((X0, Z0), (X1, Z0)), ((X1, Z0), (X1, Z1)), ((X1, Z1), (X0, Z1)), ((X0, Z1), (X0, Z0))]:
    l = math.hypot(bx - ax_, bz - az); n = int(round(l / 24))
    for k in range(n):
        f0, f1 = k / n, (k + 1) / n; pa, pb = (ax_ + (bx - ax_) * f0, az + (bz - az) * f0), (ax_ + (bx - ax_) * f1, az + (bz - az) * f1); y = min(height(*pa), height(*pb), height((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2)) - 2
        M('forest', 'edge').quad([pa[0], y, pa[1]], [pb[0], y, pb[1]], [pb[0], y + Hh, pb[1]], [pa[0], y + Hh, pa[1]], (0, 0), (1, 0), (1, 1), (0, 1), both=True)
for mn, mx in [((X0 - 5, -20, Z0 - 5), (X0 + E0, 60, Z1 + 5)), ((X1 - E0, -20, Z0 - 5), (X1 + 5, 60, Z1 + 5)), ((X0 - 5, -20, Z0 - 5), (X1 + 5, 60, Z0 + E0)), ((X0 - 5, -20, Z1 - E0), (X1 + 5, 60, Z1 + 5))]: col(mn, mx, 'edge', walk=False, shoot=False)

# ---------------------------------------------------------------- where players come in: 8 in each base, 16 apart from each other for free-for-all
def clear(x, z): return free(x, z, .9) and all(math.hypot(x - a, z - b) > r + .8 for a, b, r in TRUNKS) and not any(c[0] - .6 < x < c[3] + .6 and c[2] - .6 < z < c[5] + .6 for c in COL) and R[int((z - Z0) / CELL2), int((x - X0) / CELL2)] and X0 + 4 < x < X1 - 4 and Z0 + 4 < z < Z1 - 4
def spots(cands, n, first=None):
    out = [first or cands[len(cands) // 2]]
    while len(out) < n: out.append(max(cands, key=lambda c: min(math.hypot(c[0] - o[0], c[1] - o[1]) for o in out)))
    return out
allc = [(x, z) for x in np.arange(X0 + 4, X1 - 4, 1.2) for z in np.arange(Z0 + 4, Z1 - 4, 1.2) if clear(x, z) and max(abs(height(x + a, z + b) - height(x, z)) for a, b in ((.8, 0), (-.8, 0), (0, .8), (0, -.8))) < .7]
rd = lambda c: [round(float(c[0]), 2), round(height(*c), 2), round(float(c[1]), 2)]
PTS['open'] = [rd(c) for c in allc]
np.savez('/tmp/cave_dbg.npz', G=G, H2=H2, solid=solid, KIND=KIND, R=R, X0=X0, Z0=Z0, allc=np.array(allc))
BASE_N = [c for c in allc if -14 < c[0] < 14 and -52 < c[1] < -26]; BASE_S = [c for c in allc if -14 < c[0] < 14 and 32 < c[1] < 58]; print('room: north base', len(BASE_N), 'south', len(BASE_S), 'whole map', len(allc))
PTS['north'] = [rd(c) for c in spots(BASE_N, 8)]; PTS['south'] = [rd(c) for c in spots(BASE_S, 8)]; PTS['ffa'] = [rd(c) for c in spots(allc, 16)]; PTS['points'] = [rd(c) for c in spots(allc, 40, (0.0, 0.0) if clear(0, 0) else None)]; del PTS['open']
PTS['size'] = [round(float(v), 2) for v in (X0, Z0, X1, Z1)]
tail = src[src.index('# ---------------------------------------------------------------- write the glb'):]; HGT, MAPX, MAPZ, CELL = H2, (X0, X1), (Z0, Z1), CELL2; placed = []
tail = tail.replace('jungle.glb', 'cave.glb').replace('jungle_height.bin', 'cave_height.bin').replace('jungle_layout.js', 'cave_layout.js').replace("tools/jungle_make.py", "tools/cave_make.py").replace("'jg-'", "'cv-'").replace('"Forest Map Low Poly Off Road Jungle" by 00amza, CC BY 4.0', '"A Hidden Cave Diorama" by AGUNG.IHACKSTUFF and "Forest Map Low Poly Off Road Jungle" by 00amza, CC BY 4.0').replace('of the jungle base (metres; ground at y 0 in the camp and on the road)', 'of the cave arena (metres)').replace("ch is None else '-' + str(ch)", "ch is None else '-' + str(ch)")
exec(tail)
