# Mission 02: THE JUNGLE BASE. Builds the map from "Forest Map Low Poly Off Road Jungle" by 00amza (CC BY 4.0): its textures
# (ground, dirt road, palm, banana and fern leaves, a jungle tree, bark, thatch, planks, bamboo, crate wood, rock, the forest
# backdrop) and a few of its models (the jeep, rocks), on a map of our own:
#   a dirt road (about 245 m) from the jeep north through dense jungle to a log-fenced camp of five huts on stilts (a two-floor HQ,
#   barracks, armoury with the ammo dump, mess hut, two-floor radio hut with its mast), two watchtowers, bamboo cages, and a trail
#   out of the north-east gate to the helicopter landing zone.
# This project's pipelines draw no alpha cut-outs, so every leaf is cut out in geometry: palm fronds, banana leaves and ferns are
# strips that follow each leaf picture's own outline row by row; the shrub and the jungle tree are cards cut to their outline on a
# grid (as tools/gp_trees.py does the pines). Both faces are written (Wonderland culls back faces).
# Writes:
#   static/assets/jungle.glb         the map; nodes 'jg-<material>[-<chunk>]' (the plants in 40 m chunks along the road, so the
#                                     headset culls what's behind you), and 'jg-mast' / 'jg-dump' (hidden in game when blown up)
#   static/assets/jungle_height.bin  the ground height field (HFLD, as dam_height.bin)
#   js/game/levels/jungle_layout.js  colliders (walls, floors, stairs, fence, trunks) and named points for levels/jungle.js
# usage: python3 tools/jungle_make.py forest_map_low_poly_off_road_jungle.glb
import sys, io, json, struct, math, os
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = sys.argv[1]
rng = np.random.default_rng(20261205)
TRNG = np.random.default_rng(7)   # the backdrop's treetops (their own stream, so the plants stay where they were)

# ---------------------------------------------------------------- source pack
d = open(SRC, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); B = d[20 + jl + 8:]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; sz = np.dtype(dt).itemsize
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0)
    if st and st != n * sz: return np.frombuffer(B, np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n)
    return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n).copy()
MAT = {m['name']: i for i, m in enumerate(J['materials'])}
def src_image(name):
    m = J['materials'][MAT[name]]; t = m['pbrMetallicRoughness']['baseColorTexture']['index']; im = J['images'][J['textures'][t]['source']]
    v = J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGBA')
def q2m(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
NODES = J['nodes']; PAR = {c: i for i, n in enumerate(NODES) for c in n.get('children', [])}
def wm(i):
    n = NODES[i]; M = np.eye(4)
    if 'matrix' in n: M = np.array(n['matrix']).reshape(4, 4).T
    else: M[:3, :3] = q2m(n.get('rotation', [0, 0, 0, 1])) * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0])
    return wm(PAR[i]) @ M if i in PAR else M
def src_mesh(name):
    """world-space triangles of one source material: P (n,3,3), N (n,3,3), UV (n,3,2)"""
    mi = MAT[name]; Ps, Ns, Us = [], [], []
    for ni, n in enumerate(NODES):
        if 'mesh' not in n: continue
        M = wm(ni)
        for p in J['meshes'][n['mesh']]['primitives']:
            if p.get('material') != mi: continue
            a = p['attributes']; pos = acc(a['POSITION']) @ M[:3, :3].T + M[:3, 3]
            nor = acc(a['NORMAL']) @ np.linalg.inv(M[:3, :3]); nor /= np.linalg.norm(nor, axis=1, keepdims=True) + 1e-9
            uv = acc(a['TEXCOORD_0']) if 'TEXCOORD_0' in a else np.zeros((len(pos), 2), np.float32)
            I = acc(p['indices']).reshape(-1, 3); Ps.append(pos[I]); Ns.append(nor[I]); Us.append(uv[I])
    return np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Us)

def fill_clear(im, thr=127):
    """colour of see-through pixels: spread from the opaque ones (no dark or magenta fringe on cut edges)"""
    a = np.array(im.convert('RGBA')).astype(np.float32); inside = a[..., 3] > thr; rgb = a[..., :3].copy(); rgb[~inside] = 0; w = inside.astype(np.float32)
    acc_rgb, acc_w = rgb.copy(), w.copy()
    for r in (2, 4, 8, 16, 32, 64):
        br = np.array(Image.fromarray(np.clip(acc_rgb / np.maximum(acc_w, 1e-6)[..., None], 0, 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(r))).astype(np.float32)
        bw = np.array(Image.fromarray((np.clip(acc_w, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(r))).astype(np.float32) / 255
        hole = acc_w < 0.5; acc_rgb[hole] = br[hole] * np.minimum(1, bw[hole] * 4)[..., None] + 0; acc_w[hole] = np.minimum(1, bw[hole] * 4)
        acc_rgb[hole] = br[hole]; acc_w[hole] = (bw[hole] > 0.01)
    out = np.where(inside[..., None], a[..., :3], acc_rgb)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)), inside

# ---------------------------------------------------------------- textures (name -> RGB image, size)
TEX = {}
def tex(name, im, size):
    TEX[name] = im.convert('RGB').resize(size, Image.LANCZOS)
palm_src = src_image('Palm_Hamza'); palm_rgb, palm_in = fill_clear(palm_src); tex('palm', palm_rgb, (1024, 1024))
ban_src = src_image('banana_tree'); ban_rgb, ban_in = fill_clear(ban_src); tex('banana', ban_rgb, (512, 512))
veg_src = src_image('vegetation'); veg_rgb, veg_in = fill_clear(veg_src); tex('veg', veg_rgb, (512, 512))
tree_src = src_image('PNG_Tree'); tree_rgb, tree_in = fill_clear(tree_src); tex('tree', tree_rgb, (512, 512))
tex('ground', src_image('Ground'), (512, 512))
road = src_image('road'); ra = np.array(road)[..., 3]; rows = np.nonzero((ra > 250).mean(1) > 0.98)[0]
tex('road', road.crop((0, rows.min(), road.width, rows.max())), (512, 256))                        # the dirt road, its opaque middle
tex('dirt', road.crop((0, (rows.min() * 2 + rows.max()) // 3, road.width, (rows.min() + rows.max() * 2) // 3)), (256, 256))   # plain dirt for the yard
sh = src_image('sheds'); W_, H_ = sh.size
tex('plank', sh.crop((0, 0, W_, H_ // 3)), (512, 256)); tex('thatch', sh.crop((0, H_ // 3, W_, 2 * H_ // 3)), (512, 256)); tex('bamboo', sh.crop((0, 2 * H_ // 3, W_, H_)), (512, 256))
wp = src_image('Wood_Pile_Mat'); tex('bark', wp.crop((0, 0, wp.width * 3 // 4, wp.height)), (256, 512))
tex('crate', src_image('Mat_007'), (256, 256)); tex('rock', src_image('mountain_rocks'), (512, 512))
tex('forest', src_image('sky_dome'), (1024, 512))
TEX['metal'] = Image.new('RGB', (8, 8), (92, 96, 90)); TEX['red'] = Image.new('RGB', (8, 8), (200, 30, 20)); TEX['canvas'] = Image.new('RGB', (8, 8), (96, 104, 70))
TEX['drum'] = Image.new('RGB', (8, 8), (70, 86, 52)); TEX['lz'] = Image.new('RGB', (8, 8), (225, 200, 60))
TEX['jeep'] = None; TEX['glass'] = None   # the jeep's own (colour-only) materials

# ---------------------------------------------------------------- mesh builder
class Mesh:
    def __init__(s): s.P, s.N, s.U, s.I = [], [], [], []; s.n = 0
    def tri_list(s, P, N, U):   # P (k,3,3)
        k = len(P)
        if not k: return
        s.P.append(P.reshape(-1, 3)); s.N.append(N.reshape(-1, 3)); s.U.append(U.reshape(-1, 2)); s.I.append(np.arange(s.n, s.n + 3 * k).reshape(-1, 3)); s.n += 3 * k
    def quad(s, a, b, c, dd, ua, ub, uc, ud, both=False):
        a, b, c, dd = map(np.asarray, (a, b, c, dd)); n = np.cross(b - a, dd - a); l = np.linalg.norm(n)
        if l < 1e-9: return
        n = n / l; P = np.array([[a, b, c], [a, c, dd]]); U = np.array([[ua, ub, uc], [ua, uc, ud]]); N = np.broadcast_to(n, (2, 3, 3)).copy()
        s.tri_list(P, N, U)
        if both: s.tri_list(P[:, ::-1], -N, U[:, ::-1])
    def finish(s):
        if not s.n: return None
        P, N, U, I = np.concatenate(s.P), np.concatenate(s.N), np.concatenate(s.U), np.concatenate(s.I)
        # weld identical corners (position, normal, texture coordinate): the file holds each vertex once
        key = np.concatenate([np.round(P / 0.002), np.round(N * 100), np.round(U * 4096)], 1).astype(np.int64)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        return P[first].astype(np.float32), N[first].astype(np.float32), U[first].astype(np.float32), inv.ravel()[I].astype(np.uint32)
MESH = {}   # (material, chunk) -> Mesh
def M(mat, chunk=None): return MESH.setdefault((mat, chunk), Mesh())
def chunk_of(z): return int(math.floor((z + 160) / 40))

def box(mat, mn, mx, tile=1.0, skip=(), chunk=None):
    """an axis-aligned box with texture coordinates in metres / tile (as js/game/geo.js); skip: faces left out"""
    x0, y0, z0 = mn; x1, y1, z1 = mx; m = M(mat, chunk); t = 1 / tile
    F = {'px': ([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], (z1, y0), (z0, y0), (z0, y1), (z1, y1)),
         'nx': ([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], (z0, y0), (z1, y0), (z1, y1), (z0, y1)),
         'pz': ([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], (x0, y0), (x1, y0), (x1, y1), (x0, y1)),
         'nz': ([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], (x1, y0), (x0, y0), (x0, y1), (x1, y1)),
         'top': ([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], (x0, z1), (x1, z1), (x1, z0), (x0, z0)),
         'bottom': ([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], (x0, z0), (x1, z0), (x1, z1), (x0, z1))}
    for k, (a, b, c, e, ua, ub, uc, ue) in F.items():
        if k in skip: continue
        if k in ('px', 'nx'): uu = [(-u[0] * t if k == 'nx' else u[0] * t, -u[1] * t) for u in (ua, ub, uc, ue)]
        elif k in ('pz', 'nz'): uu = [(u[0] * t, -u[1] * t) for u in (ua, ub, uc, ue)]
        else: uu = [(u[0] * t, u[1] * t) for u in (ua, ub, uc, ue)]
        m.quad(a, b, c, e, *uu)

def cyl(mat, base, top, r0, r1, sides=6, chunk=None, vtile=1.0, cap=False):
    """a tapered cylinder from base to top (bark wrapped once round, v in metres / vtile)"""
    base, top = np.asarray(base, float), np.asarray(top, float); ax = top - base; L = np.linalg.norm(ax); ax /= L
    t1 = np.cross(ax, [0, 0, 1] if abs(ax[1]) > 0.9 else [0, 1, 0]); t1 /= np.linalg.norm(t1); t2 = np.cross(ax, t1); m = M(mat, chunk)
    ang = np.linspace(0, 2 * np.pi, sides + 1)
    for k in range(sides):
        a0, a1 = ang[k], ang[k + 1]; d0 = t1 * np.cos(a0) + t2 * np.sin(a0); d1 = t1 * np.cos(a1) + t2 * np.sin(a1)
        P = np.array([[base + d0 * r0, base + d1 * r0, top + d1 * r1], [base + d0 * r0, top + d1 * r1, top + d0 * r1]])
        N = np.array([[d0, d1, d1], [d0, d1, d0]]); u0, u1 = k / sides, (k + 1) / sides
        U = np.array([[(u0, 0), (u1, 0), (u1, -L / vtile)], [(u0, 0), (u1, -L / vtile), (u0, -L / vtile)]])
        m.tri_list(P, N, U)

# ---------------------------------------------------------------- colliders and named points (for the game)
COL = []    # [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot]
def col(mn, mx, tag='wall', walk=True, solid=True, shoot=True): COL.append([*map(lambda v: round(float(v), 3), mn), *map(lambda v: round(float(v), 3), mx), tag, walk, solid, shoot])
def solid_box(mat, mn, mx, tile=1.0, skip=(), tag='wall', **kw): box(mat, mn, mx, tile, skip); col(mn, mx, tag, **kw)
PTS = {}
TRUNKS = []   # [x, z, r]

# ---------------------------------------------------------------- the map's plan (metres; x east, z south, ground y 0)
ROAD = np.array([(0, 212), (6, 190), (11, 162), (9, 138), (-3, 112), (-9, 86), (-5, 58), (3, 32), (5, 8), (0, -14), (0, -30)], float)
def catmull(pts, n=12):
    out = []
    P = np.vstack([pts[0], pts, pts[-1]])
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(pts[-1]); return np.array(out)
ROADP = catmull(ROAD)
CAMP = (-34, -100, 34, -28)               # x0 z0 x1 z1 of the fence
GATE_S = (-3.2, 3.2)                       # gap in the south fence (x)
GATE_N = (10.8, 15.2)                      # gap in the north fence (x), the trail to the landing zone
# crawl holes under the palisade (side, span along it): the logs there start 0.9 m up, on a cross-bar - only John Mcellans,
# crouched, gets under
CRAWL = (('w', (-64.6, -63.4)), ('e', (-81.6, -80.4)))
CRAWL_TOP = 0.9
LZ = (24.0, -142.0)
TRAIL = catmull(np.array([(13, -100), (14, -112), (20, -126), LZ], float), 8)
MAPX = (-58, 58); MAPZ = (-170, 222)
# the playable area: a corridor round the road, wider round the camp and the landing zone. Walled by the forest picture.
BOUND = [(-30, 219), (32, 219), (32, -16), (50, -16), (50, -164), (-50, -164), (-50, -16), (-30, -16)]
def bound_dist(px, pz):
    """signed distance to the boundary (positive inside); the boundary's sides are all axis aligned"""
    px, pz = np.asarray(px, float), np.asarray(pz, float); d = np.full(np.shape(px), np.inf); inside = np.zeros(np.shape(px), bool)
    for (ax_, az), (bx, bz) in zip(BOUND, BOUND[1:] + BOUND[:1]):
        if az == bz:
            t = np.clip(px, min(ax_, bx), max(ax_, bx)); d = np.minimum(d, np.hypot(px - t, pz - az))
        else:
            t = np.clip(pz, min(az, bz), max(az, bz)); d = np.minimum(d, np.hypot(px - ax_, pz - t))
            inside ^= (pz >= min(az, bz)) & (pz < max(az, bz)) & (px < ax_)
    return np.where(inside, d, -d)

def seg_dist(px, pz, path):
    """distance from points to a polyline (vectorised over points)"""
    p = np.stack([px, pz], -1).reshape(-1, 2); best = np.full(len(p), np.inf)
    for a, b in zip(path[:-1], path[1:]):
        ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); q = a + t[:, None] * ab; best = np.minimum(best, np.linalg.norm(p - q, axis=1))
    return best.reshape(np.shape(px))
def camp_dist(px, pz):
    x0, z0, x1, z1 = CAMP; dx = np.maximum(np.maximum(x0 - px, px - x1), 0); dz = np.maximum(np.maximum(z0 - pz, pz - z1), 0); return np.hypot(dx, dz)
def clear_dist(px, pz):
    """distance to anywhere that must stay walkable and flat: the road, the camp, the trail, the landing zone"""
    return np.minimum.reduce([seg_dist(px, pz, ROADP) - 2.5, camp_dist(px, pz), seg_dist(px, pz, TRAIL) - 1.5, np.hypot(px - LZ[0], pz - LZ[1]) - 11])

# ---------------------------------------------------------------- ground
CELL = 1.0
gx = np.arange(MAPX[0], MAPX[1] + CELL, CELL); gz = np.arange(MAPZ[0], MAPZ[1] + CELL, CELL); GX, GZ = np.meshgrid(gx, gz)
def hills(x, z):
    return 1.1 * np.sin(x * 0.11 + 1.3) * np.cos(z * 0.07) + 0.7 * np.sin(z * 0.13 + x * 0.05) + 0.45 * np.cos(x * 0.31 - z * 0.23)
cd = clear_dist(GX, GZ)
w = np.clip((cd - 2) / 10, 0, 1); w = w * w * (3 - 2 * w)
edge = 10 - bound_dist(GX, GZ)
HGT = (hills(GX, GZ) + 1.0) * w * 0.9 + np.clip(edge, 0, None) * 0.5
def height(x, z):
    i = np.clip((np.asarray(x) - MAPX[0]) / CELL, 0, len(gx) - 1.001); j = np.clip((np.asarray(z) - MAPZ[0]) / CELL, 0, len(gz) - 1.001)
    i0, j0 = np.floor(i).astype(int), np.floor(j).astype(int); fi, fj = i - i0, j - j0
    return (HGT[j0, i0] * (1 - fi) * (1 - fj) + HGT[j0, i0 + 1] * fi * (1 - fj) + HGT[j0 + 1, i0] * (1 - fi) * fj + HGT[j0 + 1, i0 + 1] * fi * fj)

def terrain():
    st = 2   # mesh every 2 m
    for j in range(0, len(gz) - st, st):
        for i in range(0, len(gx) - st, st):
            x0, x1, z0, z1 = gx[i], gx[i + st], gz[j], gz[j + st]
            a = [x0, HGT[j, i], z0]; b = [x0, HGT[j + st, i], z1]; c = [x1, HGT[j + st, i + st], z1]; e = [x1, HGT[j, i + st], z0]
            M('ground', chunk_of(z0)).quad(a, b, c, e, (x0 / 4, z0 / 4), (x0 / 4, z1 / 4), (x1 / 4, z1 / 4), (x1 / 4, z0 / 4))
    # the road and the trail: strips a few cm over the ground, texture along their length
    for path, half, mat, rep in [(ROADP, 2.6, 'road', 6.0), (TRAIL, 1.3, 'road', 4.0)]:
        L = 0
        for a, b in zip(path[:-1], path[1:]):
            dvec = b - a; l = np.linalg.norm(dvec); n = np.array([-dvec[1], dvec[0]]) / l
            for k in range(int(math.ceil(l / 2))):
                p0 = a + dvec * (k / math.ceil(l / 2)); p1 = a + dvec * ((k + 1) / math.ceil(l / 2)); l0 = L + l * k / math.ceil(l / 2); l1 = L + l * (k + 1) / math.ceil(l / 2)
                q = [p0 - n * half, p0 + n * half, p1 + n * half, p1 - n * half]
                Y = [height(pp[0], pp[1]) + 0.04 for pp in q]
                M(mat, chunk_of(p0[1])).quad([q[0][0], Y[0], q[0][1]], [q[1][0], Y[1], q[1][1]], [q[2][0], Y[2], q[2][1]], [q[3][0], Y[3], q[3][1]], (l0 / rep, 0), (l0 / rep, 1), (l1 / rep, 1), (l1 / rep, 0))
            L += l
    # the camp yard: bare dirt
    x0, z0, x1, z1 = CAMP
    for z in np.arange(z0, z1, 4):
        for x in np.arange(x0, x1, 4):
            M('dirt').quad([x, 0.03, z + 4], [x + 4, 0.03, z + 4], [x + 4, 0.03, z], [x, 0.03, z], (x / 6, (z + 4) / 6), ((x + 4) / 6, (z + 4) / 6), ((x + 4) / 6, z / 6), (x / 6, z / 6))
    # the landing zone: a cleared pad with a yellow H
    lx, lz = LZ
    for k in range(32):
        a0, a1 = 2 * np.pi * k / 32, 2 * np.pi * (k + 1) / 32
        M('dirt').quad([lx, 0.03, lz], [lx + 9 * np.cos(a0), 0.03, lz + 9 * np.sin(a0)], [lx + 9 * np.cos(a1), 0.03, lz + 9 * np.sin(a1)], [lx, 0.03, lz], (0.5, 0.5), (0.5 + np.cos(a0), 0.5 + np.sin(a0)), (0.5 + np.cos(a1), 0.5 + np.sin(a1)), (0.5, 0.5))
    for mn, mx in [((lx - 1.6, 0.04, lz - 2.2), (lx - 1.0, 0.06, lz + 2.2)), ((lx + 1.0, 0.04, lz - 2.2), (lx + 1.6, 0.06, lz + 2.2)), ((lx - 1.0, 0.04, lz - 0.3), (lx + 1.0, 0.06, lz + 0.3))]: box('lz', mn, mx, skip=('bottom',))
    # the forest wall round the map's edge (the pack's backdrop picture), and invisible walls just inside it
    Hh = 24; pts = BOUND + BOUND[:1]
    for (ax_, az), (bx, bz) in zip(pts[:-1], pts[1:]):
        l = math.hypot(bx - ax_, bz - az); n = max(1, int(round(l / 30)))
        for k in range(n):
            pa = (ax_ + (bx - ax_) * k / n, az + (bz - az) * k / n); pb = (ax_ + (bx - ax_) * (k + 1) / n, az + (bz - az) * (k + 1) / n)
            ya, yb = float(height(*pa)) - 1.5, float(height(*pb)) - 1.5
            M('forest').quad([pa[0], ya, pa[1]], [pb[0], yb, pb[1]], [pb[0], yb + Hh, pb[1]], [pa[0], ya + Hh, pa[1]], (0, 0), (1, 0), (1, 1), (0, 1), both=True)   # the pack's picture is stored upside down
            # the treetops above the picture (it is cut off at the canopy): spruce silhouettes in geometry, three tiers each, textured
            # with the picture's dark canopy, overlapping along the top edge so the wall ends in tips against the sky
            seg_l = math.hypot(pb[0] - pa[0], pb[1] - pa[1]); m_ = int(seg_l / 1.6)
            for t_ in range(m_):
                f = (t_ + 0.5 + TRNG.uniform(-0.3, 0.3)) / m_; cx_, cz_ = pa[0] + (pb[0] - pa[0]) * f, pa[1] + (pb[1] - pa[1]) * f
                ux, uz = (pb[0] - pa[0]) / seg_l, (pb[1] - pa[1]) / seg_l; base_y = ya + (yb - ya) * f + Hh - 0.6
                h_ = TRNG.uniform(4, 10); w_ = h_ * TRNG.uniform(0.3, 0.42); u0 = TRNG.uniform(0.05, 0.9)
                for tier in range(3):
                    y0 = base_y + h_ * tier * 0.28; y1 = base_y + h_ * (0.5 + tier * 0.25); hw = w_ * (1 - tier * 0.3) / 2
                    A = [cx_ - ux * hw, y0, cz_ - uz * hw]; Bp = [cx_ + ux * hw, y0, cz_ + uz * hw]; Cp = [cx_, min(y1, base_y + h_), cz_]
                    P_ = np.array([[A, Bp, Cp]], float); n_ = np.cross(P_[0, 1] - P_[0, 0], P_[0, 2] - P_[0, 0]); n_ /= np.linalg.norm(n_)
                    U_ = np.array([[(u0, 0.22), (u0 + 0.08, 0.22), (u0 + 0.04, 0.12)]])
                    M('forest').tri_list(P_, np.broadcast_to(n_, (1, 3, 3)).copy(), U_); M('forest').tri_list(P_[:, ::-1], -np.broadcast_to(n_, (1, 3, 3)).copy(), U_[:, ::-1])
        # a wall you can't walk or see through, 4 m inside the picture (the hill rises toward it)
        o = 4.0
        if az == bz: col((min(ax_, bx) - o, -5, az - o), (max(ax_, bx) + o, 40, az + o), 'edge', walk=False, shoot=False)
        else: col((ax_ - o, -5, min(az, bz) - o), (ax_ + o, 40, max(az, bz) + o), 'edge', walk=False, shoot=False)

# ---------------------------------------------------------------- plants (geometry cut-outs)
def leaf_profile(inside, bbox, stem_top=True, n=8):
    """a leaf picture's outline: n+1 rows from the stem end to the tip, each (v, u_left, u_right) in texture space (0..1)"""
    x0, y0, x1, y1 = bbox; Hh, Ww = inside.shape; sub = inside[y0:y1, x0:x1]; rows = []
    ys = np.linspace(0, sub.shape[0] - 1, n + 1).astype(int)
    if not stem_top: ys = ys[::-1]
    for y in ys:
        band = sub[max(0, y - 6):y + 7].any(0); xs = np.nonzero(band)[0]
        if len(xs) == 0: xs = np.array([sub.shape[1] // 2 - 1, sub.shape[1] // 2 + 1])
        rows.append(((y0 + y + 0.5) / Hh, (x0 + xs.min()) / Ww, (x0 + xs.max() + 1) / Ww))
    return rows
def leaf(mat, chunk, base, out, up, length, prof, droop=0.35, lift=0.25, flat=None, curl=0.0):
    """a leaf strip from base outward along `out` (unit, horizontal-ish), arching up by `lift` then down by `droop` (x length),
    width following the picture; both faces"""
    out = np.asarray(out, float); out /= np.linalg.norm(out); up = np.asarray(up, float)
    side = np.cross(up, out); side /= np.linalg.norm(side); n = len(prof) - 1; m = M(mat, chunk)
    uc = np.mean([(r[1] + r[2]) / 2 for r in prof]); pts = []
    for k, (v, ul, ur) in enumerate(prof):
        t = k / n; p = np.asarray(base, float) + out * length * t + up * length * (lift * math.sin(t * math.pi * 0.9) - droop * t * t)
        pts.append((p, v, ul, ur))
    wscale = length / ((prof[-1][0] - prof[0][0]) * TEXH[mat] / TEXW[mat] or 1)
    for k in range(n):
        (pa, va, la, ra), (pb, vb, lb, rb) = pts[k], pts[k + 1]
        ha_l, ha_r = (uc - la) * wscale, (ra - uc) * wscale; hb_l, hb_r = (uc - lb) * wscale, (rb - uc) * wscale
        sa = side * (1 + curl * 0); A = pa - sa * ha_l; Bq = pa + sa * ha_r; C = pb + sa * hb_r; D = pb - sa * hb_l
        m.quad(A, Bq, C, D, (la, va), (ra, va), (rb, vb), (lb, vb), both=True)
TEXW = {'palm': 1024, 'banana': 1024, 'veg': 1024, 'tree': 1024}; TEXH = dict(TEXW)

PALM_FRONDS = [leaf_profile(palm_in, (180, 144, 457, 1021), True, 6), leaf_profile(palm_in, (522, 144, 799, 1021), True, 6)]
BAN_LEAVES = [leaf_profile(ban_in, b, True, 4) for b in [(263, 10, 495, 502), (582, 492, 785, 1011), (273, 563, 531, 1005), (24, 596, 247, 1007)]]
FERN = leaf_profile(veg_in, (688, 80, 962, 896), False, 3)

def card_rects(inside, bbox, gw, gh):
    x0, y0, x1, y1 = bbox; sub = inside[y0:y1, x0:x1]
    m = np.array(Image.fromarray((sub * 255).astype(np.uint8)).resize((gw, gh), Image.BOX)) > 110
    out, open_ = [], {}
    for y in range(gh + 1):
        runs, row, x = [], (m[y] if y < gh else []), 0
        while x < len(row):
            if row[x]:
                s0 = x
                while x < len(row) and row[x]: x += 1
                runs.append((s0, x))
            else: x += 1
        new = {r: open_.get(r, y) for r in runs}
        for r, yy in open_.items():
            if r not in new: out.append((r[0], r[1], yy, y))
        open_ = new
    return out, m.shape
TREE_BB = (268, 100, 756, 968); TREE_R = card_rects(tree_in, TREE_BB, 20, 36)
SPRIG_BB = (45, 99, 653, 751); SPRIG_R = card_rects(veg_in, SPRIG_BB, 10, 10)
def card(mat, chunk, base, yaw, height_, bbox, rects, texwh=(1024, 1024), lean=0.0, flip=False):   # flip: the picture is stored upside down
    (R, (gh, gw)) = rects; x0, y0, x1, y1 = bbox; w_ = height_ * (x1 - x0) / (y1 - y0); m = M(mat, chunk)
    d = np.array([math.cos(yaw), 0, math.sin(yaw)]); up = np.array([0, 1, 0.0]) + np.array([-d[2], 0, d[0]]) * lean; base = np.asarray(base, float)
    for (a, b, ya, yb) in R:
        ua, ub = (x0 + (x1 - x0) * a / gw) / texwh[0], (x0 + (x1 - x0) * b / gw) / texwh[0]; va, vb = (y0 + (y1 - y0) * ya / gh) / texwh[1], (y0 + (y1 - y0) * yb / gh) / texwh[1]
        pa, pb = -w_ / 2 + w_ * a / gw, -w_ / 2 + w_ * b / gw; ha, hb = (height_ * ya / gh, height_ * yb / gh) if flip else (height_ * (1 - ya / gh), height_ * (1 - yb / gh))
        m.quad(base + d * pa + up * hb, base + d * pb + up * hb, base + d * pb + up * ha, base + d * pa + up * ha, (ua, vb), (ub, vb), (ub, va), (ua, va), both=True)

def palm(x, z, s=1.0):
    ch = chunk_of(z); y = height(x, z) - 0.1; H = (6.5 + 4 * rng.random()) * s; lean = rng.normal(0, 0.06, 2)
    top = np.array([x + lean[0] * H, y + H, z + lean[1] * H]); mid = (np.array([x, y, z]) + top) / 2 + np.array([lean[0], 0, lean[1]]) * 0.6
    cyl('bark', [x, y, z], mid, 0.24 * s, 0.19 * s, 6, ch, 1.2); cyl('bark', mid, top, 0.19 * s, 0.15 * s, 6, ch, 1.2)
    nf = 8; a0 = rng.random() * 6.3
    for k in range(nf):
        a = a0 + 2 * np.pi * k / nf + rng.normal(0, 0.15); out = [math.cos(a), rng.normal(0.1, 0.12), math.sin(a)]
        leaf('palm', ch, top, out, [0, 1, 0], (3.2 + rng.random()) * s, PALM_FRONDS[k % 2], droop=0.55 + 0.25 * rng.random(), lift=0.28)
    TRUNKS.append([round(x, 2), round(z, 2), round(0.26 * s, 2)])
def banana(x, z, s=1.0):
    ch = chunk_of(z); y = height(x, z) - 0.05; H = (1.8 + 1.4 * rng.random()) * s; top = [x, y + H, z]
    cyl('banana_stem', [x, y, z], top, 0.16 * s, 0.11 * s, 5, ch, 2.0)
    for k in range(6):
        a = rng.random() * 6.3; out = [math.cos(a), 0.55 + 0.3 * rng.random(), math.sin(a)]
        leaf('banana', ch, np.array(top) - [0, 0.15 * k, 0], out, [0, 1, 0], (1.5 + 0.7 * rng.random()) * s, BAN_LEAVES[k % 4], droop=0.5, lift=0.12)
    TRUNKS.append([round(x, 2), round(z, 2), 0.16])
def fern(x, z, s=1.0):
    ch = chunk_of(z); y = height(x, z) + 0.02; n = 7; a0 = rng.random() * 6.3
    for k in range(n):
        a = a0 + 2 * np.pi * k / n + rng.normal(0, 0.2); out = [math.cos(a), 1.3 + 0.6 * rng.random(), math.sin(a)]
        leaf('veg', ch, [x, y, z], out, [0, 1, 0], (1.5 + 0.8 * rng.random()) * s, FERN, droop=0.75, lift=0.05)
def bush(x, z, s=1.0):
    """a thick clump of big leaves from the ground (banana leaves, no stem): the undergrowth you can't see through"""
    ch = chunk_of(z); y = height(x, z) - 0.05; n = 9; a0 = rng.random() * 6.3
    for k in range(n):
        a = a0 + 2 * np.pi * k / n + rng.normal(0, 0.25); out = [math.cos(a), 1.6 + 1.6 * rng.random(), math.sin(a)]
        leaf('banana', ch, [x + rng.normal(0, 0.2), y, z + rng.normal(0, 0.2)], out, [0, 1, 0], (1.6 + 0.9 * rng.random()) * s, BAN_LEAVES[k % 4], droop=0.45, lift=0.1)
def shrub(x, z, s=1.0):
    ch = chunk_of(z); y = height(x, z) - 0.1; h = (1.9 + 1.2 * rng.random()) * s; a = rng.random() * 3.14
    for k in range(2): card('veg', ch, [x, y, z], a + k * 1.57, h, SPRIG_BB, SPRIG_R)
def jtree(x, z, s=1.0):
    ch = chunk_of(z); y = height(x, z) - 0.2; h = (11 + 6 * rng.random()) * s; a = rng.random() * 3.14
    for k in range(2): card('tree', ch, [x, y, z], a + k * 1.57, h, TREE_BB, TREE_R, flip=True)   # PNG_Tree is stored trunk-up
    TRUNKS.append([round(x, 2), round(z, 2), 0.3])

def plants():
    """scatter by distance from the clear ground: ferns and shrubs close in, banana plants, palms and big trees further out"""
    placed = []
    def ok(x, z, r):
        if bound_dist(x, z) < 1.0: return False
        for (px, pz, pr) in placed[-400:]:
            if (px - x) ** 2 + (pz - z) ** 2 < (pr + r) ** 2: return False
        return True
    # candidates on a jittered grid, thinned by distance from the road / camp
    for gzv in np.arange(MAPZ[0] + 4, MAPZ[1] - 2, 1.9):
        for gxv in np.arange(MAPX[0] + 4, MAPX[1] - 4, 1.9):
            if bound_dist(gxv, gzv) < 0.5: continue
            x, z = gxv + rng.uniform(-1, 1), gzv + rng.uniform(-1, 1); c = float(clear_dist(np.array(x), np.array(z)))
            if c < 0.8: continue
            r = rng.random()
            near = c < 14   # the band you see from the road and the camp: dense
            if near:
                if c > 3.5 and r < 0.10: kind = 'palm'
                elif c > 2.5 and r < 0.18: kind = 'banana'
                elif c > 10 and r < 0.22: kind = 'jtree'
                elif r < 0.44: kind = 'bush'
                elif r < 0.62: kind = 'fern'
                elif r < 0.70: kind = 'shrub'
                else: continue
            else:
                if c > 40: continue
                if r < 0.07: kind = 'palm'
                elif r < 0.11: kind = 'jtree'
                elif r < 0.14: kind = 'banana'
                elif r < 0.19: kind = 'shrub'
                elif r < 0.25: kind = 'bush'
                else: continue
            rr = {'palm': 2.2, 'banana': 1.4, 'jtree': 3.0, 'fern': 0.8, 'shrub': 0.9, 'bush': 1.1}[kind]
            if not ok(x, z, rr): continue
            placed.append((x, z, rr)); {'palm': palm, 'banana': banana, 'fern': fern, 'shrub': shrub, 'jtree': jtree, 'bush': bush}[kind](x, z, 0.85 + 0.35 * rng.random())
    return placed

# ---------------------------------------------------------------- buildings
FLOOR = 1.4; STORY = 2.9; WALL = 2.5; TH = 0.12
def stairs_down(x0, x1, z_edge, dirz, top, mat='plank', axis='z'):
    """steps from a porch edge down to the ground (rise <= 0.24), along z (dirz +1 / -1) or x"""
    n = int(math.ceil(top / 0.24)); r = top / n; run = 0.34
    for k in range(n):
        h = top - r * (k + 1) + r; a = z_edge + dirz * run * k; b = a + dirz * run
        lo, hi = min(a, b), max(a, b)
        if axis == 'z': solid_box(mat, [x0, -0.2, lo], [x1, h, hi], 1.0, tag='stair')
        else: solid_box(mat, [lo, -0.2, x0], [hi, h, x1], 1.0, tag='stair')
    return n * run
def wall(axis, at, a, b, y0, y1, gaps=(), mat='plank', th=TH):
    """a wall along the plane x = at (axis 'x') or z = at with openings: gaps (a, b, bottom, top)"""
    def seg(u0, u1, v0, v1):
        if u1 - u0 < 0.01 or v1 - v0 < 0.01: return
        mn = [at - th / 2, v0, u0] if axis == 'x' else [u0, v0, at - th / 2]; mx = [at + th / 2, v1, u1] if axis == 'x' else [u1, v1, at + th / 2]
        solid_box(mat, mn, mx, 1.2)
    u = a
    for (ga, gb, gbot, gtop) in sorted(gaps):
        seg(u, ga, y0, y1); seg(ga, gb, gtop, y1); seg(ga, gb, y0, gbot); u = gb
    seg(u, b, y0, y1)
def roof(x0, z0, x1, z1, y, along='x', rise=1.6, over=0.5):
    """thatched gable roof over the box, ridge along the long side; a flat ceiling collider under it"""
    m = M('thatch'); X0, X1, Z0, Z1 = x0 - over, x1 + over, z0 - over, z1 + over
    if along == 'x':
        zc = (Z0 + Z1) / 2; r = y + rise; s = math.hypot(rise, zc - Z0)
        m.quad([X0, y - 0.2, Z0], [X0, r, zc], [X1, r, zc], [X1, y - 0.2, Z0], (0, 0), (0, s / 2), (X1 - X0, s / 2), (X1 - X0, 0) and (( X1 - X0) / 2, 0), both=True)
        m.quad([X1, y - 0.2, Z1], [X1, r, zc], [X0, r, zc], [X0, y - 0.2, Z1], (0, 0), (0, s / 2), ((X1 - X0) / 2, s / 2), ((X1 - X0) / 2, 0), both=True)
        for X in (x0, x1): M('plank').quad([X, y, z0], [X, y, z1], [X, r - (rise * (over / (zc - Z0))), zc], [X, r - (rise * (over / (zc - Z0))), zc], (0, 0), ((z1 - z0) / 1.2, 0), ((z1 - z0) / 2.4, -rise / 1.2), ((z1 - z0) / 2.4, -rise / 1.2), both=True)
    else:
        xc = (X0 + X1) / 2; r = y + rise; s = math.hypot(rise, xc - X0)
        m.quad([X0, y - 0.2, Z1], [xc, r, Z1], [xc, r, Z0], [X0, y - 0.2, Z0], (0, 0), (0, s / 2), ((Z1 - Z0) / 2, s / 2), ((Z1 - Z0) / 2, 0), both=True)
        m.quad([X1, y - 0.2, Z0], [xc, r, Z0], [xc, r, Z1], [X1, y - 0.2, Z1], (0, 0), (0, s / 2), ((Z1 - Z0) / 2, s / 2), ((Z1 - Z0) / 2, 0), both=True)
        for Z in (z0, z1): M('plank').quad([x0, y, Z], [x1, y, Z], [xc, r - (rise * (over / (xc - X0))), Z], [xc, r - (rise * (over / (xc - X0))), Z], (0, 0), ((x1 - x0) / 1.2, 0), ((x1 - x0) / 2.4, -rise / 1.2), ((x1 - x0) / 2.4, -rise / 1.2), both=True)
    col([x0, y, z0], [x1, y + 0.15, z1], 'roof', walk=False)
def stilts(x0, z0, x1, z1, top):
    nx = max(2, int(math.ceil((x1 - x0) / 3)) + 1); nz = max(2, int(math.ceil((z1 - z0) / 3)) + 1)
    for i in range(nx):
        for k in range(nz):
            if 0 < i < nx - 1 and 0 < k < nz - 1: continue
            x = x0 + 0.15 + (x1 - x0 - 0.3) * i / (nx - 1); z = z0 + 0.15 + (z1 - z0 - 0.3) * k / (nz - 1)
            cyl('bark', [x, -0.3, z], [x, top, z], 0.13, 0.12, 6, None, 1.5)
def hut(name, x0, z0, x1, z1, floors=1, door=('s', None), windows='nsew', inner_stair=None, rooms=()):
    """a hut on stilts: floor at FLOOR, a porch and steps at the door, plank walls with a door and windows, thatch roof.
    door: (side, centre along that side). Two floors: a second floor slab with an inside stair (inner_stair: (x0, x1, z_start, dir))."""
    side, dc = door; dc = dc if dc is not None else ((x0 + x1) / 2 if side in 'ns' else (z0 + z1) / 2)
    # porch in front of the door
    pd = 1.6; px0, px1 = dc - 1.6, dc + 1.6
    if side == 's': porch = ([px0, z1], [px1, z1 + pd])
    elif side == 'n': porch = ([px0, z0 - pd], [px1, z0])
    elif side == 'e': porch = ([x1, px0], [x1 + pd, px1])
    else: porch = ([x0 - pd, px0], [x0, px1])
    allx0 = min(x0, porch[0][0]); allx1 = max(x1, porch[1][0]); allz0 = min(z0, porch[0][1]); allz1 = max(z1, porch[1][1])
    stilts(x0, z0, x1, z1, FLOOR - 0.15); stilts(porch[0][0], porch[0][1], porch[1][0], porch[1][1], FLOOR - 0.15)
    for (a, b) in [((x0, z0), (x1, z1)), porch]:
        box('bamboo', [a[0], FLOOR - 0.15, a[1]], [b[0], FLOOR, b[1]], 1.5, skip=('px', 'nx', 'pz', 'nz', 'bottom'))
        box('plank', [a[0], FLOOR - 0.15, a[1]], [b[0], FLOOR, b[1]], 1.2, skip=('top',))
        col([a[0], FLOOR - 0.15, a[1]], [b[0], FLOOR, b[1]], 'floor')
    # porch rail (low, on its two open sides) and the steps down
    if side == 's': run = stairs_down(dc - 0.7, dc + 0.7, z1 + pd, 1, FLOOR); PTS[name + '_foot'] = [dc, 0, z1 + pd + run + 0.6]; PTS[name + '_porch'] = [dc, FLOOR, z1 + 0.9]
    elif side == 'n': run = stairs_down(dc - 0.7, dc + 0.7, z0 - pd, -1, FLOOR); PTS[name + '_foot'] = [dc, 0, z0 - pd - run - 0.6]; PTS[name + '_porch'] = [dc, FLOOR, z0 - 0.9]
    elif side == 'e': run = stairs_down(dc - 0.7, dc + 0.7, x1 + pd, 1, FLOOR, axis='x'); PTS[name + '_foot'] = [x1 + pd + run + 0.6, 0, dc]; PTS[name + '_porch'] = [x1 + 0.9, FLOOR, dc]
    else: run = stairs_down(dc - 0.7, dc + 0.7, x0 - pd, -1, FLOOR, axis='x'); PTS[name + '_foot'] = [x0 - pd - run - 0.6, 0, dc]; PTS[name + '_porch'] = [x0 - 0.9, FLOOR, dc]
    PTS[name + '_in'] = [dc if side in 'ns' else (x1 - 1.0 if side == 'e' else x0 + 1.0), FLOOR, (z1 - 1.0 if side == 's' else z0 + 1.0) if side in 'ns' else dc]
    for f in range(floors):
        y0 = FLOOR + f * STORY; y1 = y0 + WALL + (0.4 if f < floors - 1 else 0)
        def gaps_for(sd, a, b):
            g = []
            if f == 0 and sd == side: g.append((dc - 0.55, dc + 0.55, y0, y0 + 2.05))
            if sd in windows:
                L = b - a; nwin = max(1, int(L / 4))
                for k in range(nwin):
                    c = a + L * (k + 0.5) / nwin
                    if f == 0 and sd == side and abs(c - dc) < 1.6: continue
                    g.append((c - 0.45, c + 0.45, y0 + 1.0, y0 + 1.8))
            return g
        wall('z', z0 + TH / 2, x0, x1, y0, y1, gaps_for('n', x0, x1)); wall('z', z1 - TH / 2, x0, x1, y0, y1, gaps_for('s', x0, x1))
        wall('x', x0 + TH / 2, z0 + TH, z1 - TH, y0, y1, gaps_for('w', z0, z1)); wall('x', x1 - TH / 2, z0 + TH, z1 - TH, y0, y1, gaps_for('e', z0, z1))
        if f > 0:   # the upper floor, with a hole over the inside stair
            sx0, sx1, sz, sdir, n = inner_stair; zl, zh = (sz, sz + sdir * 0.3 * n) if sdir > 0 else (sz + sdir * 0.3 * n, sz)
            zl, zh = min(zl, zh), max(zl, zh)
            for (a, b) in [((x0, z0), (x1, zl)), ((x0, zh), (x1, z1)), ((x0, zl), (sx0, zh)), ((sx1, zl), (x1, zh))]:
                if b[0] - a[0] < 0.05 or b[1] - a[1] < 0.05: continue
                box('bamboo', [a[0], y0 - 0.15, a[1]], [b[0], y0, b[1]], 1.5, skip=('bottom',)); box('plank', [a[0], y0 - 0.15, a[1]], [b[0], y0, b[1]], 1.2, skip=('top', 'px', 'nx', 'pz', 'nz'))
                col([a[0], y0 - 0.15, a[1]], [b[0], y0, b[1]], 'floor')
            r = STORY / n
            for k in range(n):
                a = sz + sdir * 0.3 * k; b = a + sdir * 0.3; solid_box('plank', [sx0, FLOOR, min(a, b)], [sx1, FLOOR + r * (k + 1), max(a, b)], 1.0, tag='stair')
            PTS[name + '_up'] = [(sx0 + sx1) / 2, FLOOR + STORY, zh + 0.7 if sdir > 0 else zl - 0.7]
            PTS[name + '_stair'] = [(sx0 + sx1) / 2, FLOOR, sz - sdir * 0.6]
    roof(x0, z0, x1, z1, FLOOR + floors * STORY - (STORY - WALL) + (0.0), 'x' if x1 - x0 >= z1 - z0 else 'z')

def camp():
    x0, z0, x1, z1 = CAMP
    # log palisade with the two gates
    def logs(ax_, az, bx, bz, gap=None, crawl=None):
        l = math.hypot(bx - ax_, bz - az); n = int(l / 0.34)
        for k in range(n + 1):
            t = k / n; x = ax_ + (bx - ax_) * t; z = az + (bz - az) * t
            if gap and gap[0] <= (x if az == bz else z) <= gap[1]: continue
            low = crawl and crawl[0] - 0.1 <= (x if az == bz else z) <= crawl[1] + 0.1
            h = 2.3 + 0.25 * rng.random(); cyl('bark', [x, CRAWL_TOP if low else -0.2, z], [x, h, z], 0.16, 0.14, 5, None, 1.4); M('bark').tri_list(np.array([[[x - 0.14, h, z], [x + 0.14, h, z], [x, h + 0.35, z]]]), np.array([[[0, 0, 1]] * 3]), np.array([[[0, 0], [1, 0], [0.5, 0.3]]]))
        if crawl:   # the cross-bar the short logs hang from, and the colliders: open under it
            a, b = crawl; cyl('bark', [ax_, CRAWL_TOP, a - 0.3], [ax_, CRAWL_TOP, b + 0.3], 0.12, 0.12, 5, None, 1.4)
            col([ax_ - 0.18, -0.5, min(az, bz)], [ax_ + 0.18, 2.6, a], 'fence'); col([ax_ - 0.18, CRAWL_TOP, a], [ax_ + 0.18, 2.6, b], 'fence'); col([ax_ - 0.18, -0.5, b], [ax_ + 0.18, 2.6, max(az, bz)], 'fence')
            return
        # colliders, leaving the gate open
        if gap:
            if az == bz: col([ax_, -0.5, az - 0.18], [gap[0], 2.6, az + 0.18], 'fence'); col([gap[1], -0.5, az - 0.18], [bx, 2.6, az + 0.18], 'fence')
        elif az == bz: col([min(ax_, bx), -0.5, az - 0.18], [max(ax_, bx), 2.6, az + 0.18], 'fence')
        else: col([ax_ - 0.18, -0.5, min(az, bz)], [ax_ + 0.18, 2.6, max(az, bz)], 'fence')
    cr = dict(CRAWL); logs(x0, z1, x1, z1, GATE_S); logs(x0, z0, x1, z0, GATE_N); logs(x0, z0, x0, z1, crawl=cr.get('w')); logs(x1, z0, x1, z1, crawl=cr.get('e'))
    for side, (a, b) in CRAWL: PTS['crawl_' + side] = [x0 if side == 'w' else x1, 0, (a + b) / 2]
    for gx_ in GATE_S: cyl('bark', [gx_, -0.2, z1], [gx_, 3.6, z1], 0.22, 0.2, 6, None, 1.4)
    box('bark', [GATE_S[0] - 0.3, 3.3, z1 - 0.2], [GATE_S[1] + 0.3, 3.65, z1 + 0.2], 1.0)
    PTS['gateS'] = [0, 0, z1 + 1.5]; PTS['gateSin'] = [0, 0, z1 - 2]; PTS['gateN'] = [(GATE_N[0] + GATE_N[1]) / 2, 0, z0 - 1.5]; PTS['gateNin'] = [(GATE_N[0] + GATE_N[1]) / 2, 0, z0 + 2]
    # the five huts
    hut('hq', -7, -84, 7, -75, floors=2, door=('s', 0.0), inner_stair=(-6.7, -5.5, -76.2, -1, 10))      # HQ: two floors, stair up along the west wall
    hut('bar', -27, -72, -17, -65, floors=1, door=('e', -68.5))                                          # barracks
    hut('arm', 17, -74, 24, -67, floors=1, door=('w', -70.5))                                            # armoury
    hut('mess', -24, -50, -16, -44, floors=1, door=('n', -20.0))                                         # mess hut
    hut('radio', 14, -52, 20, -46, floors=2, door=('w', -49.0), inner_stair=(18.7, 19.8, -47.0, -1, 10))  # radio hut, two floors
    # an inside wall in the HQ: offices east, the main room west (both floors)
    for f in range(2):
        y0 = FLOOR + f * STORY; wall('x', 2.5, -84 + TH, -75 - TH, y0, y0 + WALL, [(-80.5, -79.5, y0, y0 + 2.05)], th=0.1)
    PTS['hq_off1'] = [4.8, FLOOR, -79.5]; PTS['hq_off2'] = [4.8, FLOOR + STORY, -79.5]; PTS['hq_door1'] = [1.6, FLOOR, -80]; PTS['hq_door2'] = [1.6, FLOOR + STORY, -80]; PTS['hq_main2'] = [-2, FLOOR + STORY, -80]
    PTS['bar_room'] = [-22, FLOOR, -68.5]; PTS['radio_room2'] = [16, FLOOR + STORY, -49]
    # furniture: tables and crates (kept low)
    for (a, b, h) in [((-4, -82.5), (-1.5, -81.5), 0.8), ((4, -83.6), (6.5, -82.6), 0.8), ((-25, -71.6), (-18, -70.8), 0.5), ((-25, -66), (-18, -65.4), 0.5), ((-23, -48.5), (-17, -47.5), 0.8), ((15, -51.5), (16.5, -50.5), 0.9)]:
        solid_box('plank', [a[0], FLOOR, a[1]], [b[0], FLOOR + h, b[1]], 1.0)
    solid_box('metal', [14.5, FLOOR + STORY, -51.6], [16.8, FLOOR + STORY + 1.0, -51.0], 1.0)   # the radio set upstairs
    # watchtowers at the south corners: 4.5 m platforms (terrorists up there; no way up for you)
    for (tx, tz) in [(-30, -33), (30, -33), (-30, -95)]:
        for dx in (-1.1, 1.1):
            for dz in (-1.1, 1.1): cyl('bark', [tx + dx, -0.3, tz + dz], [tx + dx * 0.85, 4.5, tz + dz * 0.85], 0.12, 0.1, 5, None, 1.5)
        solid_box('bamboo', [tx - 1.3, 4.35, tz - 1.3], [tx + 1.3, 4.5, tz + 1.3], 1.5, tag='floor')
        for (mn, mx) in [((tx - 1.3, 4.5, tz - 1.3), (tx + 1.3, 5.4, tz - 1.2)), ((tx - 1.3, 4.5, tz + 1.2), (tx + 1.3, 5.4, tz + 1.3)), ((tx - 1.3, 4.5, tz - 1.2), (tx - 1.2, 5.4, tz + 1.2)), ((tx + 1.2, 4.5, tz - 1.2), (tx + 1.3, 5.4, tz + 1.2))]: solid_box('plank', mn, mx, 1.0)
        for dx in (-1.25, 1.25):
            for dz in (-1.25, 1.25): cyl('bark', [tx + dx, 4.5, tz + dz], [tx + dx, 6.6, tz + dz], 0.06, 0.06, 4, None, 1.5)
        roof(tx - 1.3, tz - 1.3, tx + 1.3, tz + 1.3, 6.6, 'x', 0.9, 0.35)
        col([tx - 1.4, -0.3, tz - 1.4], [tx + 1.4, 4.35, tz + 1.4], 'tower', walk=False, shoot=False)   # can't walk under the legs
        for k in range(14): box('bark', [tx - 0.4, 0.3 * k, tz + 1.35], [tx + 0.4, 0.3 * k + 0.05, tz + 1.42], 1.0)   # ladder rungs
        PTS.setdefault('towers', []).append([tx, 4.5, tz])
    # bamboo cages in the yard, doors toward the HQ path
    cages = [(-11.5, -58.0), (-7.0, -58.0), (-2.5, -58.0)]
    for (cx, cz) in cages:
        h = 1.9; r = 1.0
        for dx, dz in [(-r, -r), (r, -r), (r, r), (-r, r)]: cyl('bamboo', [cx + dx, -0.1, cz + dz], [cx + dx, h + 0.1, cz + dz], 0.06, 0.06, 5, None, 0.8)
        for side in range(4):
            for k in range(1, 12):
                t = -r + 2 * r * k / 12
                if side == 0: p = (cx + t, cz - r)
                elif side == 1: p = (cx + r, cz + t)
                elif side == 2: p = (cx + t, cz + r)
                else: p = (cx - r, cz + t)
                cyl('bamboo', [p[0], -0.05, p[1]], [p[0], h, p[1]], 0.025, 0.025, 4, None, 0.8)
        for k in range(9): box('bamboo', [cx - r, h, cz - r + 2 * r * k / 9], [cx + r, h + 0.06, cz - r + 2 * r * k / 9 + 0.12], 0.8)
        # bars: solid all round but the door side (south) is only bamboo you can reach through; bullets pass through bars
        col([cx - r - 0.05, -0.2, cz - r - 0.05], [cx + r + 0.05, h, cz - r + 0.05], 'cage', shoot=False); col([cx - r - 0.05, -0.2, cz - r], [cx - r + 0.05, h, cz + r], 'cage', shoot=False)
        col([cx + r - 0.05, -0.2, cz - r], [cx + r + 0.05, h, cz + r], 'cage', shoot=False)   # the south side (the door) is left open: a freed hostage walks out
        col([cx - r, h, cz - r], [cx + r, h + 0.06, cz + r], 'cage', walk=False, shoot=False)
        PTS.setdefault('cages', []).append([cx, 0, cz])
    # ammo dump: crates and fuel drums under a canvas lean-to by the armoury (its own node: hidden when it blows)
    dmp = (19.5, -61.0)
    for (ox, oz, sx, sz, sy) in [(-2.2, -1.0, 1.2, 0.9, 0.8), (-0.9, -1.0, 1.2, 0.9, 0.8), (-2.2, -1.0, 1.2, 0.9, 1.6), (0.4, -1.1, 1.0, 1.0, 1.0), (-1.6, 0.2, 1.1, 0.8, 0.7), (1.6, -0.9, 1.0, 1.0, 0.8)]:
        box('crate', [dmp[0] + ox, 0, dmp[1] + oz], [dmp[0] + ox + sx, sy, dmp[1] + oz + sz], 1.0, chunk='dump')
    for (ox, oz) in [(2.7, 0.3), (3.4, 0.3), (2.7, -0.4), (3.4, -0.4)]: cyl('drum', [dmp[0] + ox, 0, dmp[1] + oz], [dmp[0] + ox, 0.9, dmp[1] + oz], 0.29, 0.29, 8, 'dump')
    for dx in (-2.8, 4.0):
        for dz in (-1.6, 1.4): cyl('bark', [dmp[0] + dx, -0.2, dmp[1] + dz], [dmp[0] + dx, 2.6 if dz < 0 else 2.0, dmp[1] + dz], 0.09, 0.08, 5, 'dump', 1.5)
    M('canvas', 'dump').quad([dmp[0] - 2.9, 2.0, dmp[1] + 1.5], [dmp[0] + 4.1, 2.0, dmp[1] + 1.5], [dmp[0] + 4.1, 2.65, dmp[1] - 1.7], [dmp[0] - 2.9, 2.65, dmp[1] - 1.7], (0, 0), (7, 0), (7, 3.3), (0, 3.3), both=True)
    col([dmp[0] - 2.3, -0.2, dmp[1] - 1.1], [dmp[0] + 2.6, 1.0, dmp[1] - 0.1], 'crate'); col([dmp[0] - 1.7, -0.2, dmp[1] + 0.1], [dmp[0] - 0.5, 0.7, dmp[1] + 1.0], 'crate'); col([dmp[0] + 2.4, -0.2, dmp[1] - 0.7], [dmp[0] + 3.7, 0.9, dmp[1] + 0.6], 'drums')
    PTS['dump'] = [dmp[0] - 0.2, 1.0, dmp[1] + 0.05]; PTS['dumpFront'] = [dmp[0] - 0.4, 0, dmp[1] + 1.8]; PTS['dumpCentre'] = [dmp[0], 0, dmp[1]]
    # radio mast: a 16 m lattice by the radio hut (its own node: hidden when it blows)
    mx_, mz_ = 23.5, -43.0; Hm = 16
    def leg(a, b): cyl('metal', a, b, 0.05, 0.04, 4, 'mast')
    base = [(-0.9, -0.9), (0.9, -0.9), (0.9, 0.9), (-0.9, 0.9)]
    for (dx, dz) in base: leg([mx_ + dx, 0, mz_ + dz], [mx_ + dx * 0.2, Hm, mz_ + dz * 0.2])
    for k in range(8):
        y0, y1 = Hm * k / 8, Hm * (k + 1) / 8; s0, s1 = 1 - 0.8 * k / 8, 1 - 0.8 * (k + 1) / 8
        for i in range(4):
            (ax_, az), (bx, bz) = base[i], base[(i + 1) % 4]
            leg([mx_ + ax_ * s0, y0, mz_ + az * s0], [mx_ + bx * s1, y1, mz_ + bz * s1]); leg([mx_ + ax_ * s0, y0, mz_ + az * s0], [mx_ + bx * s0, y0, mz_ + bz * s0])
    leg([mx_, Hm, mz_], [mx_, Hm + 3, mz_]); box('red', [mx_ - 0.12, Hm + 3, mz_ - 0.12], [mx_ + 0.12, Hm + 3.25, mz_ + 0.12], 1.0, chunk='mast')
    box('metal', [mx_ - 0.5, 0, mz_ + 1.0], [mx_ + 0.5, 1.1, mz_ + 1.5], 1.0, chunk='mast')   # the transmitter box at its foot
    col([mx_ - 1.0, -0.2, mz_ - 1.0], [mx_ + 1.0, 2.0, mz_ + 1.0], 'mast', shoot=False); col([mx_ - 0.5, -0.2, mz_ + 1.0], [mx_ + 0.5, 1.1, mz_ + 1.5], 'mast')
    PTS['mast'] = [mx_, 0.75, mz_ + 1.55]; PTS['mastFront'] = [mx_, 0, mz_ + 2.6]; PTS['mastCentre'] = [mx_, 0, mz_]
    # sandbags at the south gate (cover)
    for (cx, cz, l, alongx) in [(-6.5, -25.0, 3.0, True), (6.5, -25.0, 3.0, True), (-10, -40, 2.4, False), (-27, -58, 3.0, True), (-14, -88, 3.0, True)]:
        for k in range(int(l / 0.55)):
            for row in range(3):
                off = -l / 2 + k * 0.55 + (0.27 if row % 2 else 0)
                if off > l / 2 - 0.5: continue
                p0 = (cx + off, cz) if alongx else (cx, cz + off)
                box('canvas', [p0[0] - 0.02, row * 0.3, p0[1] - 0.3] if alongx else [p0[0] - 0.3, row * 0.3, p0[1] - 0.02], [p0[0] + 0.55, row * 0.3 + 0.3, p0[1] + 0.3] if alongx else [p0[0] + 0.3, row * 0.3 + 0.3, p0[1] + 0.55], 0.6)
        col([cx - l / 2, -0.2, cz - 0.3] if alongx else [cx - 0.3, -0.2, cz - l / 2], [cx + l / 2, 0.9, cz + 0.3] if alongx else [cx + 0.3, 0.9, cz + l / 2], 'sandbags')

# ---------------------------------------------------------------- props from the pack: the jeep, rocks
def jeep(at, yaw):
    """the pack's second jeep (it stands along z, nose to -z, ground at y = -23.25), moved to `at` and turned by yaw"""
    c, s = math.cos(yaw), math.sin(yaw); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    for name, mat in [('jeep', 'jeep'), ('glass', 'glass')]:
        P, N, U = src_mesh(name); cen = P.mean(1); m = (cen[:, 0] > -16) & (cen[:, 0] < -8.5) & (cen[:, 2] > 7.5) & (cen[:, 2] < 15.5)
        P, N, U = P[m], N[m], U[m]; P = (P - [-11.1, -23.25, 10.2]) @ R.T + at; N = N @ R.T
        M(mat, 'jeep').tri_list(P, N, U)
    col([at[0] - 1.1, 0, at[2] - 2.2], [at[0] + 1.1, 1.6, at[2] + 2.2], 'car')
def rocks():
    P, N, U = src_mesh('mountain_rocks')
    # the pack's rocks, one at a time (welded triangles grouped by position)
    cen = P.mean(1); key = np.floor(cen[:, [0, 2]] / 6).astype(int); groups = {}
    for i, k in enumerate(map(tuple, key)): groups.setdefault(k, []).append(i)
    pieces = [np.array(v) for v in groups.values() if 150 < len(v) < 1500][:4]
    spots = [(-9, 150, 0.6), (13, 120, 0.5), (-13, 62, 0.7), (9, 20, 0.5), (-8, 2, 0.6), (27, -110, 0.5), (-40, -60, 0.8), (10, 180, 0.5)]
    for k, (x, z, sc) in enumerate(spots):
        idx = pieces[k % len(pieces)]; p = P[idx]; c0 = p.reshape(-1, 3).mean(0); lo = p.reshape(-1, 3)[:, 1].min()
        a = rng.random() * 6.3; cc, ss = math.cos(a), math.sin(a); R = np.array([[cc, 0, ss], [0, 1, 0], [-ss, 0, cc]])
        q = ((p - [c0[0], lo, c0[2]]) * sc) @ R.T + [x, height(x, z) - 0.25, z]; M('rock', chunk_of(z)).tri_list(q, N[idx] @ R.T, U[idx])
        ext = (np.abs(q.reshape(-1, 3)[:, [0, 2]] - [x, z]).max(0)) * 0.75; top = q.reshape(-1, 3)[:, 1].max()
        col([x - ext[0], -1, z - ext[1]], [x + ext[0], top, z + ext[1]], 'rock')

# ---------------------------------------------------------------- build
terrain(); camp(); rocks()
JEEP = (2.0, 0.0, 206.0)
jeep(np.array(JEEP), math.pi * 0.06)
PTS['start'] = [[-1.2, 0, 201.5], [1.2, 0, 201.0], [3.2, 0, 199.5]]; PTS['lz'] = [LZ[0], 0, LZ[1]]
placed = plants()
# the road's checkpoint (a log barrier and sandbags) and a hut-less outpost on the way
for (cx, cz) in [(float(ROADP[60][0]), float(ROADP[60][1]))]:
    box('bark', [cx - 2.6, 0.7, cz - 0.15], [cx + 2.6, 0.95, cz + 0.15], 1.0); cyl('bark', [cx - 2.6, 0, cz], [cx - 2.6, 1.0, cz], 0.12, 0.12, 6); cyl('bark', [cx + 2.6, 0, cz], [cx + 2.6, 1.0, cz], 0.12, 0.12, 6)
    PTS['checkpoint'] = [cx, 0, cz]
PTS['road'] = [[round(float(p[0]), 2), 0, round(float(p[1]), 2)] for p in ROADP[::6]]
PTS['trail'] = [[round(float(p[0]), 2), 0, round(float(p[1]), 2)] for p in TRAIL]

# ---------------------------------------------------------------- write the glb
blob = bytearray(); views, accs, meshes, nodes, mats, imgs, texs = [], [], [], [], [], [], []
def view(data, target=None):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
def put(arr, typ, comp=5126, target=34962):
    a = {'bufferView': view(arr.tobytes(), target), 'componentType': comp, 'count': (len(arr) if typ != 'SCALAR' else arr.size), 'type': typ}
    if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
MATI = {}
def material(name):
    if name in MATI: return MATI[name]
    if name in ('jeep', 'glass'):
        f = J['materials'][MAT[name]]['pbrMetallicRoughness'].get('baseColorFactor', [0.3, 0.33, 0.25, 1]) if name == 'glass' else [0.32, 0.36, 0.24, 1]
        mats.append({'name': 'jg-' + name, 'pbrMetallicRoughness': {'baseColorFactor': f, 'metallicFactor': 0, 'roughnessFactor': 0.6}})
    else:
        im = TEX['banana'] if name == 'banana_stem' else TEX[name]; b2 = io.BytesIO(); im.save(b2, 'JPEG', quality=86)
        imgs.append({'bufferView': view(b2.getvalue()), 'mimeType': 'image/jpeg'}); texs.append({'source': len(imgs) - 1, 'sampler': 0})
        mats.append({'name': 'jg-' + name, 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(texs) - 1}, 'metallicFactor': 0, 'roughnessFactor': 1}})
    MATI[name] = len(mats) - 1; return MATI[name]
# the banana stem uses the stem strip of the banana picture: remap its 0..1 u / metre v into that strip
if ('banana_stem', None) in MESH or any(k[0] == 'banana_stem' for k in MESH):
    for k, m in MESH.items():
        if k[0] != 'banana_stem': continue
        for U in m.U: U[:, 0] = (3 + U[:, 0] * 150) / 1024; U[:, 1] = (40 + (U[:, 1] % 1.0) * 400) / 1024
# the same picture for the stem and leaves: one material
for k in [k for k in MESH if k[0] == 'banana_stem']:
    m = MESH.pop(k); tgt = M('banana', k[1])
    for P, N, U in zip(m.P, m.N, m.U): tgt.tri_list(P.reshape(-1, 3, 3), N.reshape(-1, 3, 3), U.reshape(-1, 3, 2))
total = 0; stats = {}
for (mat, ch), m in sorted(MESH.items(), key=lambda kv: (kv[0][0], str(kv[0][1]))):
    f = m.finish()
    if f is None: continue
    P, N, U, I = f; total += len(I); stats[mat] = stats.get(mat, 0) + len(I)
    big = len(P) > 65535
    prim = {'attributes': {'POSITION': put(P, 'VEC3'), 'NORMAL': put(N, 'VEC3'), 'TEXCOORD_0': put(U, 'VEC2')}, 'indices': put(I.ravel() if big else I.ravel().astype(np.uint16), 'SCALAR', 5125 if big else 5123, 34963), 'material': material(mat)}
    meshes.append({'primitives': [prim]})
    nm = 'jg-' + mat + ('' if ch is None else '-' + str(ch)) if ch not in ('dump', 'mast', 'jeep') else 'jg-' + ch + '-' + mat
    nodes.append({'name': nm, 'mesh': len(meshes) - 1})
# group the blow-up-able parts under one node each
groups = {}
for i, n in enumerate(nodes):
    for g in ('dump', 'mast'):
        if n['name'].startswith('jg-' + g + '-'): groups.setdefault(g, []).append(i)
top_nodes = [i for i, n in enumerate(nodes) if not any(i in v for v in groups.values())]
for g, kids in groups.items(): nodes.append({'name': 'jg-' + g, 'children': kids}); top_nodes.append(len(nodes) - 1)
G = {'asset': {'version': '2.0', 'generator': 'tools/jungle_make.py', 'extras': {'source': '"Forest Map Low Poly Off Road Jungle" by 00amza, CC BY 4.0'}},
     'scene': 0, 'scenes': [{'nodes': top_nodes}], 'nodes': nodes, 'meshes': meshes, 'materials': mats, 'textures': texs, 'images': imgs, 'samplers': [{}], 'accessors': accs, 'bufferViews': views}
while len(blob) % 4: blob.append(0)
G['buffers'] = [{'byteLength': len(blob)}]
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
out = os.path.join(ROOT, 'static/assets/jungle.glb')
open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
texel = sum(im.size[0] * im.size[1] for k, im in TEX.items() if im is not None and k in MATI)
print('jungle.glb', len(blob) // 1024, 'KB,', total, 'triangles,', len(meshes), 'meshes; texels', round(texel / 1e6, 2), 'M')
print('  by material', {k: v for k, v in sorted(stats.items(), key=lambda kv: -kv[1])})
print('  plants', {k: sum(1 for p in placed if p[2] == r) for k, r in [('palm', 2.2), ('banana', 1.4), ('jtree', 3.0), ('fern', 0.8), ('shrub', 0.9), ('bush', 1.1)]})

# height field: HFLD x0 z0 cell scale, nx nz, int16 heights in cm
hf = np.round(HGT / 0.01).astype(np.int16)
open(os.path.join(ROOT, 'static/assets/jungle_height.bin'), 'wb').write(b'HFLD' + struct.pack('<ffff', MAPX[0], MAPZ[0], CELL, 0.01) + struct.pack('<ii', len(gx), len(gz)) + hf.tobytes())
# layout for the game
r3 = lambda v: round(float(v), 3)
def jsv(v):
    if isinstance(v, (list, tuple)): return '[' + ', '.join(jsv(x) for x in v) + ']'
    if isinstance(v, bool): return 'true' if v else 'false'
    if isinstance(v, (int, float, np.floating, np.integer)): return repr(r3(v)).rstrip('0').rstrip('.') if isinstance(v, (float, np.floating)) else str(v)
    return json.dumps(v)
with open(os.path.join(ROOT, 'js/game/levels/jungle_layout.js'), 'w') as f:
    f.write('// Generated by tools/jungle_make.py: do not edit. Colliders [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot],\n// tree trunks [x, z, r], and named points [x, y, z] of the jungle base (metres; ground at y 0 in the camp and on the road).\n')
    f.write('export const COLLIDERS = [\n' + ',\n'.join('  ' + jsv(c) for c in COL) + '];\n')
    f.write('export const TRUNKS = ' + jsv(TRUNKS) + ';\n')
    f.write('export const P = {\n' + ',\n'.join(f'  {k}: {jsv(v)}' for k, v in PTS.items()) + '};\n')
print('layout:', len(COL), 'colliders,', len(TRUNKS), 'trunks,', len(PTS), 'points')
