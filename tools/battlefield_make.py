# Mission 06: THE FUTURE BATTLEFIELD (stage 3, 17 Dec: the map). An open wasteland of a war after the end, about 300 m square,
# to take ~25 minutes in any order (Jordan: open sandbox): ash-grey dirt, craters, two zig-zag trench lines with sandbags and
# plank revetments, burnt-out ruins, wrecked tanks and trucks, the "Battlefield Pack" by Blenderust (CC BY 4.0): its textures
# (dirt, rocky ground, plaster, HESCO, planks, sacks, ammo boxes, rust, stone, camo netting) and pieces (the concrete pillbox,
# sandbag rows, HESCO block, ammo boxes, timber and steel hedgehogs, camo net).
#   Four places to take:
#     the radio tower (north-east): a 24 m lattice mast in a HESCO compound          -> blow it up (node 'bf-mast')
#     the ammo depot (east): crates, drums and fuel under camo nets in a HESCO yard   -> blow it up (node 'bf-dump')
#     the POW camp (west): a wire-fenced compound, plank huts, cages, a watchtower    -> free the prisoners of war
#     the bunker (north): concrete, two doorways and two holes in its roof (shafts of sun on the floor) -> GP-T800 (stage 4:
#       he only dies if he can't recharge in the sun: keep him in its shade)
#   You come in from the south; the landing zone is the cleared pad south-west.
# Coordinates: x east, z south, y up, metres; the plain's mean level y 0.
# Writes:
#   static/assets/battlefield.glb         the map: nodes 'bf-<material>-<chunk>' (50 m chunks), 'bf-mast', 'bf-dump'
#   static/assets/battlefield_height.bin  the ground (HFLD, as dam_height.bin): 0.5 m cells (the trenches)
#   js/game/levels/battlefield_layout.js  colliders and named points
# usage: python3 tools/battlefield_make.py battlefield_pack.glb
import sys, io, json, struct, math, os
import numpy as np
from PIL import Image, ImageEnhance

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = sys.argv[1]
RNG = np.random.default_rng(20261217)

# ---------------------------------------------------------------- the pack
d = open(SRC, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); B = d[20 + jl + 8:]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; sz = np.dtype(dt).itemsize
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0)
    if st and st != n * sz: return np.frombuffer(B, np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n)
    return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n).copy()
def q2m(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
NODES = J['nodes']; PAR = {c: i for i, n in enumerate(NODES) for c in n.get('children', [])}
def wm(i):
    n = NODES[i]; M = np.eye(4)
    if 'matrix' in n: M = np.array(n['matrix']).reshape(4, 4).T
    else: M[:3, :3] = q2m(n.get('rotation', [0, 0, 0, 1])) * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0])
    return wm(PAR[i]) @ M if i in PAR else M
def src_image(mat):
    m = next(x for x in J['materials'] if x['name'] == mat); t = m['pbrMetallicRoughness']['baseColorTexture']['index']; im = J['images'][J['textures'][t]['source']]
    v = J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB')
# the pieces we place: node name -> [(our material, P (n,3,3), N, UV)], each centred on x, z with its base at y 0
MATMAP = {'Damaged_plaster': 'pillbox', 'Rust_01_0': 'rust', 'Rust_01': 'rust', 'Burlap_Upholstery_for_Rough_Sacks': 'sack', 'HESCO': 'hesco', 'military_box-min': 'crate',
          'Old_wood': 'wood', 'Old_wood_0': 'wood', 'Camouflage_Netting': 'camo', 'Wood_Planks': 'plank', 'Stone': 'stone'}
def piece(names):
    out = []; allp = []
    for i, n in enumerate(NODES):
        if n.get('name') not in names or 'mesh' not in n: continue
        M = wm(i)
        for p in J['meshes'][n['mesh']]['primitives']:
            mat = J['materials'][p['material']]['name']
            if mat not in MATMAP: continue
            a = p['attributes']; P = acc(a['POSITION']).astype(float) @ M[:3, :3].T + M[:3, 3]
            Nn = acc(a['NORMAL']).astype(float) @ np.linalg.inv(M[:3, :3]); Nn /= np.linalg.norm(Nn, axis=1, keepdims=True) + 1e-9
            U = acc(a['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in a else np.zeros((len(P), 2))
            I = acc(p['indices']).reshape(-1, 3); out.append([MATMAP[mat], P[I], Nn[I], U[I]]); allp.append(P)
    Q = np.concatenate(allp); c = (Q.min(0) + Q.max(0)) / 2; base = Q[:, 1].min()
    for o in out: o[1] = o[1] - [c[0], base, c[2]]
    return out, (Q.max(0) - Q.min(0))
PILLBOX, PB_SIZE = piece({'Object_38', 'Object_40'})
SANDBAGS, SB_SIZE = piece({'Object_46'})
HESCO1, HE_SIZE = piece({'Object_29'})
BOXES, BX_SIZE = piece({'Object_17'})
HEDGE_W, _ = piece({'Object_11'})            # a timber hedgehog
HEDGE_S, _ = piece({'Object_27'})            # a steel one
NET, NET_SIZE = piece({'Object_15'})

# ---------------------------------------------------------------- textures (the future war's palette: ash over the dirt)
TEX = {}
def tex(name, im, size, ash=0.0, dark=1.0):
    im = im.convert('RGB').resize(size, Image.LANCZOS)
    if ash: im = Image.blend(im, ImageEnhance.Color(im).enhance(0.15), ash)
    if dark != 1.0: im = ImageEnhance.Brightness(im).enhance(dark)
    TEX[name] = im
tex('dirt', src_image('Dirt_Ground_Material'), (512, 512), ash=0.65, dark=0.72)
tex('rocky', src_image('Rocky_ground'), (512, 512), ash=0.5, dark=0.8)
tex('pillbox', src_image('Damaged_plaster'), (512, 512), dark=0.85)
tex('plaster', src_image('Damaged_plaster'), (512, 512), ash=0.3, dark=0.62)
tex('hesco', src_image('HESCO'), (512, 512), ash=0.35, dark=0.85)
tex('plank', src_image('Wood_Planks'), (512, 512), dark=0.8)
tex('wood', src_image('Old_wood'), (256, 256), dark=0.8)
tex('sack', src_image('Burlap_Upholstery_for_Rough_Sacks'), (256, 256), ash=0.3)
tex('crate', src_image('military_box-min'), (512, 256))
tex('rust', src_image('Rust_01'), (512, 512), ash=0.25, dark=0.75)
tex('stone', src_image('Stone'), (512, 512), dark=0.7)
tex('camo', src_image('Camouflage_Netting'), (512, 512))
for k, c in {'iron': (58, 60, 62), 'dark': (18, 18, 20), 'burnt': (34, 30, 28), 'lz': (215, 190, 60), 'wire': (90, 92, 94), 'skyline': (66, 60, 58), 'red': (190, 30, 20)}.items():
    TEX[k] = Image.new('RGB', (8, 8), c)

# ---------------------------------------------------------------- meshes
class Mesh:
    def __init__(s): s.P, s.N, s.U = [], [], []
    def add(s, P, N, U): s.P.append(np.asarray(P, float).reshape(-1, 3, 3)); s.N.append(np.asarray(N, float).reshape(-1, 3, 3)); s.U.append(np.asarray(U, float).reshape(-1, 3, 2))
    def quad(s, a, b, c, dd, ua, ub, uc, ud, both=False):
        a, b, c, dd = map(np.asarray, (a, b, c, dd)); n = np.cross(b - a, dd - a); l = np.linalg.norm(n)
        if l < 1e-9: return
        n = n / l; P = np.array([[a, b, c], [a, c, dd]], float); U = np.array([[ua, ub, uc], [ua, uc, ud]], float); N = np.broadcast_to(n, (2, 3, 3)).copy()
        s.add(P, N, U)
        if both: s.add(P[:, ::-1], -N, U[:, ::-1])
    def finish(s):
        if not s.P: return None
        P, N, U = np.concatenate(s.P).reshape(-1, 3), np.concatenate(s.N).reshape(-1, 3), np.concatenate(s.U).reshape(-1, 2)
        key = np.concatenate([np.round(P / 0.002), np.round(N * 100), np.round(U * 4096)], 1).astype(np.int64)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        return P[first].astype(np.float32), N[first].astype(np.float32), U[first].astype(np.float32), inv.ravel().reshape(-1, 3).astype(np.uint32)
MESH = {}
CH = 50.0
def chunk_of(x, z): return f'{int((x + 150) // CH)}{int((z + 150) // CH)}'
def M(mat, x=0.0, z=0.0, group=None): return MESH.setdefault((mat, group or chunk_of(x, z)), Mesh())
def box(mat, mn, mx, tile=1.0, skip=(), group=None):
    x0, y0, z0 = mn; x1, y1, z1 = mx; m = M(mat, (x0 + x1) / 2, (z0 + z1) / 2, group); t = 1 / tile
    F = {'px': ([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], (z1, y0), (z0, y0), (z0, y1), (z1, y1)),
         'nx': ([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], (z0, y0), (z1, y0), (z1, y1), (z0, y1)),
         'pz': ([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], (x0, y0), (x1, y0), (x1, y1), (x0, y1)),
         'nz': ([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], (x1, y0), (x0, y0), (x0, y1), (x1, y1)),
         'top': ([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], (x0, z1), (x1, z1), (x1, z0), (x0, z0)),
         'bottom': ([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], (x0, z0), (x1, z0), (x1, z1), (x0, z1))}
    for k, (a, b, c, e, ua, ub, uc, ue) in F.items():
        if k in skip: continue
        uu = [((-u[0] if k == 'nx' else u[0]) * t, -u[1] * t) for u in (ua, ub, uc, ue)] if k in ('px', 'nx', 'pz', 'nz') else [(u[0] * t, u[1] * t) for u in (ua, ub, uc, ue)]
        m.quad(a, b, c, e, *uu)
def obox(mat, c, h, ang, y0, y1, tile=1.0, group=None):
    """a box turned in plan: centre c (x, z), half sizes h (along, across), its long axis at ang (radians from +x toward +z)"""
    ca, sa = math.cos(ang), math.sin(ang); ax, az = np.array([ca, sa]), np.array([-sa, ca]); m = M(mat, c[0], c[1], group); t = 1 / tile
    corners = [np.array(c) + ax * sx * h[0] + az * sz * h[1] for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    B_ = [[p[0], y0, p[1]] for p in corners]; T_ = [[p[0], y1, p[1]] for p in corners]
    m.quad(T_[3], T_[2], T_[1], T_[0], (0, 0), (2 * h[0] * t, 0), (2 * h[0] * t, 2 * h[1] * t), (0, 2 * h[1] * t))
    for i in range(4):
        j = (i + 1) % 4; L = np.linalg.norm(corners[j] - corners[i]) * t; hh = (y1 - y0) * t
        m.quad(B_[j], B_[i], T_[i], T_[j], (L, 0), (0, 0), (0, -hh), (L, -hh))
def cyl(mat, base, top, r0, r1, sides=8, group=None):
    base, top = np.asarray(base, float), np.asarray(top, float); ax = top - base; L = np.linalg.norm(ax); ax /= L
    t1 = np.cross(ax, [0, 0, 1] if abs(ax[1]) > 0.9 else [0, 1, 0]); t1 /= np.linalg.norm(t1); t2 = np.cross(ax, t1); m = M(mat, base[0], base[2], group)
    for k in range(sides):
        a0, a1 = 2 * math.pi * k / sides, 2 * math.pi * (k + 1) / sides; d0 = t1 * math.cos(a0) + t2 * math.sin(a0); d1 = t1 * math.cos(a1) + t2 * math.sin(a1)
        P = np.array([[base + d0 * r0, top + d1 * r1, base + d1 * r0], [base + d0 * r0, top + d0 * r1, top + d1 * r1]])
        N = np.array([[d0, d1, d1], [d0, d0, d1]]); U = np.array([[(k / sides, 0), ((k + 1) / sides, -L), ((k + 1) / sides, 0)], [(k / sides, 0), (k / sides, -L), ((k + 1) / sides, -L)]])
        m.add(P, N, U)
def place(pieces, x, z, yaw=0.0, y=None, scale=1.0, group=None):
    yy = height(x, z) if y is None else y; c, s = math.cos(yaw), math.sin(yaw); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    for mat, P, N, U in pieces: M(mat, x, z, group).add(P * scale @ R.T + [x, yy, z], N @ R.T, U)

# ---------------------------------------------------------------- colliders, points
COL, OBBS, PTS = [], [], {}
r3 = lambda v: round(float(v), 3)
def col(mn, mx, tag='wall', walk=True, solid=True, shoot=True): COL.append([*map(r3, mn), *map(r3, mx), tag, walk, solid, shoot])
def obb(c, h, ang, y0, y1, tag='wall', walk=False, solid=True, shoot=True): OBBS.append([r3(c[0]), r3(c[1]), r3(h[0]), r3(h[1]), r3(ang), r3(y0), r3(y1), tag, walk, solid, shoot])

# ---------------------------------------------------------------- the plan
HALF = 150.0
START = (0.0, 136.0); LZ = (-118.0, 122.0)
RADIO = (96.0, -78.0); DEPOT = (104.0, 44.0); POW = (-98.0, -52.0); BUNKER = (0.0, -112.0)
PADS = {'radio': (RADIO, 20, 18), 'depot': (DEPOT, 22, 18), 'pow': (POW, 26, 20), 'bunker': (BUNKER, 22, 16), 'start': (START, 10, 8), 'lz': (LZ, 13, 13)}
# two zig-zag trench lines across the plain (gaps to cross between them), and a communication trench joining them
def zig(z0, x0, x1, amp, n):
    xs = np.linspace(x0, x1, n); return [np.array([x, z0 + (amp if k % 2 else -amp)]) for k, x in enumerate(xs)]
TRENCHES = [zig(62, -130, -16, 5, 9), zig(60, 14, 128, 5, 9), zig(-16, -126, -24, 5, 8), zig(-20, 8, 124, 5, 9), [np.array([60.0, 57]), np.array([56.0, 20]), np.array([62.0, -15])]]
T_DEPTH, T_HALF, T_SLOPE = 1.5, 1.0, 0.6     # deep enough to hide in standing low; 2 m wide at the bottom; the bank rises over 0.6 m
CRATERS = []
for _ in range(400):
    if len(CRATERS) >= 60: break
    x, z = RNG.uniform(-138, 138), RNG.uniform(-138, 138); r = RNG.uniform(3.5, 8)
    if any(abs(x - c[0]) < w + r + 4 and abs(z - c[1]) < h + r + 4 for c, w, h in PADS.values()): continue
    if any(math.hypot(x - c[0], z - c[1]) < r + c[2] + 3 for c in CRATERS): continue
    CRATERS.append((x, z, r, RNG.uniform(0.9, 1.7)))

# ---------------------------------------------------------------- ground (0.5 m height field)
CELL = 0.5; MAPX = (-HALF - 10, HALF + 10); MAPZ = (-HALF - 10, HALF + 10)
gx = np.arange(MAPX[0], MAPX[1] + CELL / 2, CELL); gz = np.arange(MAPZ[0], MAPZ[1] + CELL / 2, CELL); GX, GZ = np.meshgrid(gx, gz)
def seg_dist(px, pz, path):
    p = np.stack([px, pz], -1).reshape(-1, 2); best = np.full(len(p), np.inf)
    for a, b in zip(path[:-1], path[1:]):
        ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); q = a + t[:, None] * ab; best = np.minimum(best, np.linalg.norm(p - q, axis=1))
    return best.reshape(np.shape(px))
HGT = 0.9 * np.sin(GX * 0.031 + 0.7) * np.cos(GZ * 0.027 - 0.4) + 0.5 * np.sin(GZ * 0.061 + GX * 0.021) + 0.25 * np.cos(GX * 0.13 - GZ * 0.11)
for (cx, cz), w, h in PADS.values():   # level ground at the places you fight in
    dx = np.maximum(np.abs(GX - cx) - w, 0); dz = np.maximum(np.abs(GZ - cz) - h, 0); dd = np.hypot(dx, dz); k = np.clip(dd / 12, 0, 1); k = k * k * (3 - 2 * k)
    HGT = HGT * k
for x, z, r, dp in CRATERS:   # a bowl and a raised rim
    dd = np.hypot(GX - x, GZ - z) / r
    HGT += np.where(dd < 1, -dp * np.clip(1 - dd * dd, 0, 1) ** 1.5, 0) + np.where((dd > 0.8) & (dd < 1.5), 0.35 * dp * np.sin((dd - 0.8) / 0.7 * math.pi), 0)
TD = np.full(GX.shape, np.inf)
for path in TRENCHES: TD = np.minimum(TD, seg_dist(GX, GZ, path))
bank = np.clip((TD - T_HALF) / T_SLOPE, 0, 1)
TOP = HGT.copy()   # the ground before the trenches (the parapets stand on it)
HGT = np.where(TD < T_HALF + T_SLOPE, np.minimum(HGT, HGT - T_DEPTH * (1 - bank)), HGT)
# ramps out of the trenches: at each path's ends and every ~30 m, a slope out of the trench (no vertical drop the walker refuses)
RAMPS = []
for path in TRENCHES:
    L = 0; segs = list(zip(path[:-1], path[1:]))
    for a, b in segs:
        l = np.linalg.norm(b - a); n = max(1, int(l // 30))
        for k in range(n): RAMPS.append((a + (b - a) * ((k + 0.5) / n), (b - a) / l))
for p, dvec in RAMPS:   # a 6 m ramp along one bank, out to the side
    nrm = np.array([-dvec[1], dvec[0]]); rel = np.stack([GX - p[0], GZ - p[1]], -1); along = rel @ dvec; across = rel @ nrm
    inr = (np.abs(along) < 1.2) & (across > -T_HALF) & (across < T_HALF + 4.5)
    f = np.clip((across + T_HALF) / (2 * T_HALF + 4.5), 0, 1)
    HGT = np.where(inr, np.maximum(HGT, TOP - T_DEPTH * (1 - f)), HGT)
def height(x, z):
    i = np.clip((np.asarray(x, float) - MAPX[0]) / CELL, 0, len(gx) - 1.001); j = np.clip((np.asarray(z, float) - MAPZ[0]) / CELL, 0, len(gz) - 1.001)
    i0, j0 = np.floor(i).astype(int), np.floor(j).astype(int); fi, fj = i - i0, j - j0
    return HGT[j0, i0] * (1 - fi) * (1 - fj) + HGT[j0, i0 + 1] * fi * (1 - fj) + HGT[j0 + 1, i0] * (1 - fi) * fj + HGT[j0 + 1, i0 + 1] * fi * fj
def top_h(x, z):
    i = int(np.clip(round((x - MAPX[0]) / CELL), 0, len(gx) - 1)); j = int(np.clip(round((z - MAPZ[0]) / CELL), 0, len(gz) - 1)); return float(TOP[j, i])

def terrain():
    """2 m cells over the plain, 0.5 m where the ground bends (trenches, craters, ramps): fewer triangles where it's flat"""
    st = 4   # 2 m in 0.5 m cells
    for j in range(0, len(gz) - st, st):
        for i in range(0, len(gx) - st, st):
            blk = HGT[j:j + st + 1, i:i + st + 1]; near_t = TD[j:j + st + 1, i:i + st + 1].min() < T_HALF + T_SLOPE + 0.6
            sub = 1 if near_t else (st if blk.max() - blk.min() < 0.35 else 2)
            for jj in range(j, j + st, sub):
                for ii in range(i, i + st, sub):
                    x0, x1, z0, z1 = gx[ii], gx[ii + sub], gz[jj], gz[jj + sub]
                    deep = HGT[jj:jj + sub + 1, ii:ii + sub + 1].min() < TOP[jj:jj + sub + 1, ii:ii + sub + 1].min() - 0.4
                    mat = 'rocky' if deep else 'dirt'; tl = 4.0
                    M(mat, x0, z0).quad([x0, HGT[jj, ii], z0], [x0, HGT[jj + sub, ii], z1], [x1, HGT[jj + sub, ii + sub], z1], [x1, HGT[jj, ii + sub], z0], (x0 / tl, z0 / tl), (x0 / tl, z1 / tl), (x1 / tl, z1 / tl), (x1 / tl, z0 / tl))
terrain()

# trench revetments: plank walls down both banks, sandbag rows on the parapets (gaps where the ramps come out)
def near_ramp(q): return any(np.hypot(*(q - p)) < 3.5 for p, _ in RAMPS)
for path in TRENCHES:
    for a, b in zip(path[:-1], path[1:]):
        dvec = (b - a) / np.linalg.norm(b - a); nrm = np.array([-dvec[1], dvec[0]]); l = np.linalg.norm(b - a); n = int(l // 2)
        for k in range(n):
            p0 = a + dvec * (2 * k); p1 = a + dvec * (2 * k + 2); mid = (p0 + p1) / 2
            for sd in (-1, 1):
                q0, q1 = p0 + nrm * sd * T_HALF, p1 + nrm * sd * T_HALF
                if sd == 1 and near_ramp(mid): continue
                yb = min(float(height(*mid)), top_h(*mid) - T_DEPTH) ; yt = top_h(*(mid + nrm * sd * (T_HALF + T_SLOPE)))
                A_, B_ = (q0, q1) if sd == -1 else (q1, q0)
                M('plank', *mid).quad([A_[0], yb, A_[1]], [B_[0], yb, B_[1]], [B_[0], yt, B_[1]], [A_[0], yt, A_[1]], (0, 0), (1, 0), (1, (yt - yb) / 2), (0, (yt - yb) / 2))
                if k % 1 == 0 and not near_ramp(mid) and RNG.random() < 0.85:
                    sp = mid + nrm * sd * (T_HALF + T_SLOPE + 0.5); ang = math.atan2(dvec[1], dvec[0])
                    obox('sack', (sp[0], sp[1]), (1.0, 0.35), ang, top_h(*sp) - 0.1, top_h(*sp) + 0.22, tile=0.6); obox('sack', (sp[0], sp[1]), (0.95, 0.3), ang, top_h(*sp) + 0.22, top_h(*sp) + 0.42, tile=0.6)
                    obb((sp[0], sp[1]), (1.0, 0.35), ang, top_h(*sp) - 0.6, top_h(*sp) + 0.42, 'sandbags')
PTS['trenches'] = [[[r3(p[0]), r3(p[1])] for p in path] for path in TRENCHES]

# ---------------------------------------------------------------- burnt-out ruins: plaster shells, jagged broken tops, holes
def wall_run(x0, z0, x1, z1, y, h, th=0.35, gaps=(), jag=True, mat='plaster'):
    """a straight wall from (x0, z0) to (x1, z1), its base at y, h tall (broken to uneven heights if jag), with gaps [(from, to) m]"""
    L = math.hypot(x1 - x0, z1 - z0); ux, uz = (x1 - x0) / L, (z1 - z0) / L; ang = math.atan2(uz, ux); s = 0.0
    cuts = sorted(gaps); segs = []; cur = 0.0
    for g0, g1 in cuts: segs.append((cur, g0)); cur = g1
    segs.append((cur, L))
    for a, b in segs:
        t = a
        while t < b - 0.05:
            w = min(b - t, RNG.uniform(1.2, 2.6)); hh = h * (RNG.uniform(0.45, 1.0) if jag else 1.0)
            c = (x0 + ux * (t + w / 2), z0 + uz * (t + w / 2)); obox(mat, c, (w / 2, th / 2), ang, y, y + hh, tile=2.0); obb(c, (w / 2, th / 2 + 0.02), ang, y, y + hh)
            t += w
def ruin(cx, cz, w, d, floors=1, door=(0, 2.0)):
    y = float(height(cx, cz)); H = 3.2 * floors
    # level its floor; walls round with a door on the south side, windows as gaps
    box('stone', [cx - w / 2, y - 0.6, cz - d / 2], [cx + w / 2, y + 0.05, cz + d / 2], tile=2.0); col([cx - w / 2, y - 0.6, cz - d / 2], [cx + w / 2, y + 0.05, cz + d / 2], 'floor')
    wins = lambda L: [(g, g + 1.4) for g in np.arange(1.5, L - 2.5, 3.5) if RNG.random() < 0.5]
    wall_run(cx - w / 2, cz + d / 2, cx + w / 2, cz + d / 2, y, H, gaps=[(w / 2 + door[0] - door[1] / 2, w / 2 + door[0] + door[1] / 2)])
    wall_run(cx + w / 2, cz - d / 2, cx - w / 2, cz - d / 2, y, H, gaps=wins(w))
    wall_run(cx - w / 2, cz - d / 2, cx - w / 2, cz + d / 2, y, H, gaps=wins(d))
    wall_run(cx + w / 2, cz + d / 2, cx + w / 2, cz - d / 2, y, H, gaps=wins(d))
    if floors > 1:   # half an upper floor left, the rest fallen in (rubble below); a heap of rubble you can climb to it
        fy = y + 3.2; box('stone', [cx - w / 2 + 0.2, fy - 0.25, cz - d / 2 + 0.2], [cx, fy, cz + d / 2 - 0.2], tile=2.0); col([cx - w / 2 + 0.2, fy - 0.25, cz - d / 2 + 0.2], [cx, fy, cz + d / 2 - 0.2], 'floor')
        box('stone', [cx, y, cz - 1.5], [cx + 0.45, y + 3.2, cz + 1.5], tile=2.0); col([cx, y, cz - 1.5], [cx + 0.45, y + 3.2, cz + 1.5], 'rubble')   # (18 Dec) the gap between the floor's edge and the top step, filled (tools/bf_ramp_fix.py did it in the built map)
        for k in range(6):   # a ramp of rubble up to it: steps 0.55 high
            sx = cx + 0.4 + k * 0.7; box('stone', [sx, y, cz - 1.5], [sx + 0.8, y + 3.2 - k * 0.55, cz + 1.5], tile=2.0); col([sx, y, cz - 1.5], [sx + 0.8, y + 3.2 - k * 0.55, cz + 1.5], 'rubble')
    for _ in range(4):   # rubble heaps inside
        rx, rz = cx + RNG.uniform(-w / 2 + 1.2, -0.5), cz + RNG.uniform(-d / 2 + 1.2, d / 2 - 1.2); rr = RNG.uniform(0.5, 1.0)
        obox('stone', (rx, rz), (rr, rr * 0.7), RNG.uniform(0, 3), y, y + rr * 0.8, tile=2.0); obb((rx, rz), (rr, rr * 0.7), 0, y, y + rr * 0.8, 'rubble')
    PTS.setdefault('ruins', []).append([r3(cx), r3(y), r3(cz), r3(w), r3(d), floors])
RUINS = [(-40, 100, 12, 9, 1), (38, 104, 10, 8, 2), (-62, 20, 14, 10, 2), (22, 22, 12, 10, 1), (-22, 32, 9, 8, 1), (70, 2, 12, 9, 2), (-60, -70, 12, 10, 1),
         (40, -60, 14, 10, 2), (-24, -58, 10, 8, 1), (58, -112, 10, 8, 1), (-58, -118, 12, 9, 2), (118, -18, 10, 8, 1), (-122, 60, 10, 8, 1), (100, 100, 12, 9, 1)]
for r in RUINS: ruin(*r)

# ---------------------------------------------------------------- vehicles: a black cyber tank and a black military truck
# (17 Dec, Jordan: the drawn wrecks replaced by real models, tools/bf_vehicles.py, placed in game as cars - game.js, full model
# within CAR_NEAR). Here only their colliders, sized to the models, and their places (PTS 'vehicles'). The random draws the drawn
# wrecks made stay, so everything placed after keeps its place.
VEH_BOX = {'tank': (2.26, 1.7, 2.1), 'truck': (2.97, 1.3, 2.52)}   # half length, half width, height
VEHICLES = []
def tank(x, z, ang):
    y = float(height(x, z)); RNG.uniform(-1, 1); RNG.uniform(-0.4, 0.1)
    h = VEH_BOX['tank']; obb((x, z), h[:2], ang, y, y + h[2], 'wreck'); VEHICLES.append([r3(x), r3(y), r3(z), r3(math.pi / 2 - ang), 'tank'])
def truck(x, z, ang):
    y = float(height(x, z)); h = VEH_BOX['truck']; obb((x, z), h[:2], ang, y, y + h[2], 'wreck'); VEHICLES.append([r3(x), r3(y), r3(z), r3(math.pi / 2 - ang), 'truck'])
WRECKS = []
for _ in range(600):
    if len(WRECKS) >= 16: break
    x, z = RNG.uniform(-135, 135), RNG.uniform(-135, 135)
    if any(abs(x - c[0]) < w + 8 and abs(z - c[1]) < h + 8 for c, w, h in PADS.values()): continue
    if any(abs(x - r[0]) < r[2] / 2 + 6 and abs(z - r[1]) < r[3] / 2 + 6 for r in RUINS): continue
    if float(np.min([seg_dist(np.array([x]), np.array([z]), p) for p in TRENCHES])) < 6: continue
    if any(math.hypot(x - w_[0], z - w_[1]) < 14 for w_ in WRECKS): continue
    WRECKS.append((x, z, RNG.uniform(0, math.pi)))
for i, (x, z, a) in enumerate(WRECKS): (tank if i % 2 else truck)(x, z, a)
PTS['wrecks'] = [[r3(x), r3(z)] for x, z, a in WRECKS]; PTS['vehicles'] = VEHICLES

# ---------------------------------------------------------------- HESCO walls (compounds)
HE = 1.1   # one HESCO bastion: 1.1 m square, 1.4 m tall (the pack's block, scaled)
def hesco_run(x0, z0, x1, z1, gaps=()):
    L = math.hypot(x1 - x0, z1 - z0); ux, uz = (x1 - x0) / L, (z1 - z0) / L; ang = math.atan2(uz, ux); n = int(L // HE)
    sc = HE / HE_SIZE[0]
    for k in range(n):
        t = (k + 0.5) * L / n
        if any(g0 <= t <= g1 for g0, g1 in gaps): continue
        x, z = x0 + ux * t, z0 + uz * t; y = float(height(x, z)); obox('hesco', (x, z), (L / n / 2, HE / 2), ang, y - 0.1, y + HE_SIZE[1] * sc, tile=HE)
        obb((x, z), (L / n / 2 + 0.02, HE / 2), ang, y - 0.3, y + HE_SIZE[1] * sc, 'hesco')
def compound(c, w, h, gate_side='s', gate=4.0):
    cx, cz = c; x0, x1, z0, z1 = cx - w, cx + w, cz - h, cz + h
    g = [(w - gate / 2, w + gate / 2)]
    hesco_run(x0, z1, x1, z1, g if gate_side == 's' else ()); hesco_run(x1, z0, x0, z0, g if gate_side == 'n' else ())
    hesco_run(x0, z0, x0, z1, [(h - gate / 2, h + gate / 2)] if gate_side == 'w' else ()); hesco_run(x1, z1, x1, z0, [(h - gate / 2, h + gate / 2)] if gate_side == 'e' else ())

# ---------------------------------------------------------------- the radio tower (north-east): blow it up
compound(RADIO, 16, 14, 's')
rx, rz = RADIO; ry = float(height(rx, rz)); MH = 24.0
for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
    cyl('iron', [rx + sx * 2.2, ry, rz + sz * 2.2], [rx + sx * 0.5, ry + MH, rz + sz * 0.5], 0.09, 0.06, 6, group='mast')
for k in range(12):   # cross braces, each bay
    y0, y1 = ry + k * MH / 12, ry + (k + 1) * MH / 12; w0, w1 = 2.2 - 1.7 * k / 12, 2.2 - 1.7 * (k + 1) / 12
    for (ax_, az_), (bx_, bz_) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
        cyl('iron', [rx + ax_ * w0, y0, rz + az_ * w0], [rx + bx_ * w1, y1, rz + bz_ * w1], 0.035, 0.035, 4, group='mast')
for k, yy in enumerate((ry + 15, ry + 20)):   # dishes and the red light
    cyl('wire', [rx + 0.6, yy, rz], [rx + 1.0, yy, rz], 0.9, 0.2, 10, group='mast')
box('red', [rx - 0.15, ry + MH, rz - 0.15], [rx + 0.15, ry + MH + 0.4, rz + 0.15], group='mast')
box('plank', [rx - 6, ry, rz + 3], [rx - 2.5, ry + 2.6, rz + 6.5], tile=2.0); col([rx - 6, ry, rz + 3], [rx - 2.5, ry + 2.6, rz + 6.5], 'shack', walk=False)   # the radio shack
col([rx - 2.4, ry, rz - 2.4], [rx + 2.4, ry + 3, rz + 2.4], 'mast', walk=False)
PTS['mast'] = [r3(rx), r3(ry), r3(rz + 2.6)]; PTS['mastCentre'] = [r3(rx), r3(ry + 8), r3(rz)]

# ---------------------------------------------------------------- the ammo depot (east): blow it up
compound(DEPOT, 18, 14, 'w')
dx_, dz_ = DEPOT; dy = float(height(dx_, dz_))
for k, (ox, oz) in enumerate([(-8, -6), (-8, 0), (-8, 6), (0, -6), (0, 6), (7, -5), (7, 3)]):
    n = 2 + k % 2
    for j in range(n):
        place(BOXES, dx_ + ox + (j % 2) * 1.7, dz_ + oz + (j // 2) * 1.2, yaw=0.0, y=dy, group='dump'); place(BOXES, dx_ + ox + (j % 2) * 1.7, dz_ + oz + (j // 2) * 1.2, yaw=0.0, y=dy + BX_SIZE[1], group='dump')
    col([dx_ + ox - 0.9, dy, dz_ + oz - 0.6], [dx_ + ox + 2.6, dy + 2 * BX_SIZE[1], dz_ + oz + 1.8], 'crates', walk=False)
for k in range(10):   # fuel drums
    fx, fz = dx_ + 12 + (k % 3) * 0.8, dz_ - 6 + (k // 3) * 0.8; cyl('rust', [fx, dy, fz], [fx, dy + 0.9, fz], 0.3, 0.3, 8, group='dump')
col([dx_ + 11.6, dy, dz_ - 6.4], [dx_ + 14.0, dy + 0.9, dz_ - 3.2], 'drums', walk=False)
for ox in (-6, 4):   # camo nets on poles over the stacks
    for sx, sz in ((-5, -8), (5, -8), (5, 8), (-5, 8)): cyl('wood', [dx_ + ox + sx, dy, dz_ + sz], [dx_ + ox + sx, dy + 3.2, dz_ + sz], 0.07, 0.07, 5)
    M('camo', dx_ + ox, dz_).quad([dx_ + ox - 5, dy + 3.2, dz_ + 8], [dx_ + ox + 5, dy + 3.2, dz_ + 8], [dx_ + ox + 5, dy + 3.0, dz_ - 8], [dx_ + ox - 5, dy + 3.0, dz_ - 8], (0, 0), (2.5, 0), (2.5, 4), (0, 4), both=True)
PTS['dump'] = [r3(dx_ - 10), r3(dy), r3(dz_)]; PTS['dumpCentre'] = [r3(dx_), r3(dy + 1.5), r3(dz_)]

# ---------------------------------------------------------------- the POW camp (west): wire fence, huts, cages, a watchtower
px_, pz_ = POW; py = float(height(px_, pz_)); FW, FH = 24, 18
def fence(x0, z0, x1, z1, gaps=()):
    L = math.hypot(x1 - x0, z1 - z0); ux, uz = (x1 - x0) / L, (z1 - z0) / L; n = int(L // 3)
    for k in range(n + 1):
        t = k * L / n; x, z = x0 + ux * t, z0 + uz * t; cyl('wood', [x, py, z], [x, py + 2.6, z], 0.07, 0.06, 5)
    t = 0.0; cuts = sorted(gaps) + [(L, L)]; cur = 0.0
    for g0, g1 in cuts:
        if g0 > cur:
            a = (x0 + ux * cur, z0 + uz * cur); b = (x0 + ux * g0, z0 + uz * g0)
            for hh in (0.4, 1.0, 1.6, 2.2, 2.6): cyl('wire', [a[0], py + hh, a[1]], [b[0], py + hh, b[1]], 0.012, 0.012, 3)
            obb(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), (math.hypot(b[0] - a[0], b[1] - a[1]) / 2, 0.08), math.atan2(uz, ux), py, py + 2.6, 'fence', shoot=False)
        cur = g1
fence(px_ - FW, pz_ + FH, px_ + FW, pz_ + FH, [(FW - 2, FW + 2)]); fence(px_ + FW, pz_ - FH, px_ - FW, pz_ - FH); fence(px_ - FW, pz_ - FH, px_ - FW, pz_ + FH); fence(px_ + FW, pz_ + FH, px_ + FW, pz_ - FH, [(FH - 2, FH + 2)])
def hut(cx, cz, w=6.0, d=4.0):
    H = 2.6
    for (a, b) in (((cx - w / 2, cz - d / 2), (cx + w / 2, cz - d / 2)), ((cx - w / 2, cz - d / 2), (cx - w / 2, cz + d / 2)), ((cx + w / 2, cz - d / 2), (cx + w / 2, cz + d / 2))):
        mn = [min(a[0], b[0]) - 0.08, py, min(a[1], b[1]) - 0.08]; mx = [max(a[0], b[0]) + 0.08, py + H, max(a[1], b[1]) + 0.08]; box('plank', mn, mx, tile=2.0); col(mn, mx, 'hut', walk=False)
    for (a0, a1) in ((cx - w / 2, cx - 0.6), (cx + 0.6, cx + w / 2)):   # the front with a doorway
        mn = [a0 - 0.08, py, cz + d / 2 - 0.08]; mx = [a1 + 0.08, py + H, cz + d / 2 + 0.08]; box('plank', mn, mx, tile=2.0); col(mn, mx, 'hut', walk=False)
    box('rust', [cx - w / 2 - 0.3, py + H, cz - d / 2 - 0.3], [cx + w / 2 + 0.3, py + H + 0.12, cz + d / 2 + 0.3], tile=2.0)
    return [r3(cx), r3(py), r3(cz)]
HUTS = [hut(px_ - 14, pz_ - 10), hut(px_ - 4, pz_ - 10), hut(px_ + 8, pz_ - 10, 8, 4)]
CAGES = []
for k in range(4):   # bamboo... iron cages, 2 x 2 m, door to the south
    cx, cz = px_ - 15 + k * 6, pz_ + 8
    for i in range(9):
        for side in (-1, 1):
            cyl('iron', [cx - 1 + i * 0.25, py, cz + side], [cx - 1 + i * 0.25, py + 2.0, cz + side], 0.025, 0.025, 4)
            cyl('iron', [cx + side, py, cz - 1 + i * 0.25], [cx + side, py + 2.0, cz - 1 + i * 0.25], 0.025, 0.025, 4)
    box('rust', [cx - 1.1, py + 2.0, cz - 1.1], [cx + 1.1, py + 2.08, cz + 1.1])
    for a, b in (((cx - 1, cz - 1), (cx + 1, cz - 1)), ((cx - 1, cz - 1), (cx - 1, cz + 1)), ((cx + 1, cz - 1), (cx + 1, cz + 1))):
        col([min(a[0], b[0]) - 0.05, py, min(a[1], b[1]) - 0.05], [max(a[0], b[0]) + 0.05, py + 2.0, max(a[1], b[1]) + 0.05], 'cage', walk=False, shoot=False)
    CAGES.append([r3(cx), r3(py), r3(cz)])
tw = (px_ + 18, pz_ - 13)   # the watchtower
for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)): cyl('wood', [tw[0] + sx * 1.3, py, tw[1] + sz * 1.3], [tw[0] + sx * 1.3, py + 5.5, tw[1] + sz * 1.3], 0.1, 0.1, 5)
box('plank', [tw[0] - 1.6, py + 4.4, tw[1] - 1.6], [tw[0] + 1.6, py + 4.6, tw[1] + 1.6], tile=2.0); col([tw[0] - 1.6, py + 4.4, tw[1] - 1.6], [tw[0] + 1.6, py + 4.6, tw[1] + 1.6], 'floor')
for sd in ((-1.6, -1.6, 1.6, -1.5), (-1.6, 1.5, 1.6, 1.6), (-1.6, -1.6, -1.5, 1.6), (1.5, -1.6, 1.6, 1.6)):
    box('plank', [tw[0] + sd[0], py + 4.6, tw[1] + sd[1]], [tw[0] + sd[2], py + 5.6, tw[1] + sd[3]], tile=2.0)
box('rust', [tw[0] - 1.9, py + 6.8, tw[1] - 1.9], [tw[0] + 1.9, py + 6.95, tw[1] + 1.9])
PTS['pow'] = {'huts': HUTS, 'cages': CAGES, 'tower': [r3(tw[0]), r3(py + 4.6), r3(tw[1])], 'gate': [r3(px_), r3(py), r3(pz_ + FH + 2)], 'box': [px_ - FW, pz_ - FH, px_ + FW, pz_ + FH]}

# ---------------------------------------------------------------- the bunker (north): GP-T800's (stage 4). Concrete, 26 x 18 m, 3.4 m
# inside; a corridor and three rooms; two doorways (south, east); two holes in the roof - the sun falls on the floor under them
bx_, bz_ = BUNKER; by = float(height(bx_, bz_)); BW, BD, BH, BT = 13.0, 9.0, 3.4, 0.6
def cwall(x0, z0, x1, z1, gaps=()):
    L = math.hypot(x1 - x0, z1 - z0); ux, uz = (x1 - x0) / L, (z1 - z0) / L; ang = math.atan2(uz, ux); cur = 0.0
    for g0, g1 in sorted(gaps) + [(L, L)]:
        if g0 > cur + 0.05:
            c = (x0 + ux * (cur + g0) / 2, z0 + uz * (cur + g0) / 2); obox('stone', c, ((g0 - cur) / 2, BT / 2), ang, by, by + BH, tile=2.0); obb(c, ((g0 - cur) / 2, BT / 2 + 0.02), ang, by, by + BH)
        if g1 < L and g1 > g0:   # a lintel over a doorway
            c = (x0 + ux * (g0 + g1) / 2, z0 + uz * (g0 + g1) / 2); obox('stone', c, ((g1 - g0) / 2, BT / 2), ang, by + 2.3, by + BH, tile=2.0); obb(c, ((g1 - g0) / 2, BT / 2), ang, by + 2.3, by + BH)
        cur = g1
x0b, x1b, z0b, z1b = bx_ - BW, bx_ + BW, bz_ - BD, bz_ + BD
cwall(x0b, z1b, x1b, z1b, [(BW - 1.2, BW + 1.2)])            # south: the main doorway
cwall(x1b, z1b, x1b, z0b, [(BD - 4.0, BD - 2.0)])            # east: a side door
cwall(x1b, z0b, x0b, z0b); cwall(x0b, z0b, x0b, z1b)
# inside: a corridor across (z from bz-1.5 to bz+1.5) with rooms north of it, an open hall south
for xx in (bx_ - 4.5, bx_ + 4.5): cwall(xx, z0b, xx, bz_ - 1.5)
cwall(x0b, bz_ - 1.5, x1b, bz_ - 1.5, [(4.0, 6.0), (BW - 1.0, BW + 1.0), (2 * BW - 6.0, 2 * BW - 4.0)])
# floor and roof, the roof with two holes (3 x 3 m): over the hall's west end and the middle room
HOLES = [(bx_ - 8.0, bz_ + 4.5, 1.5), (bx_, bz_ - 5.0, 1.5)]
box('stone', [x0b, by - 0.3, z0b], [x1b, by + 0.02, z1b], tile=2.0); col([x0b, by - 0.3, z0b], [x1b, by + 0.02, z1b], 'floor')
def roof_cut(xa, xb, za, zb, holes):
    """the roof slab between xa..xb, za..zb split round the holes into boxes"""
    xs = sorted({xa, xb, *[h[0] - h[2] for h in holes], *[h[0] + h[2] for h in holes]}); zs = sorted({za, zb, *[h[1] - h[2] for h in holes], *[h[1] + h[2] for h in holes]})
    for i in range(len(xs) - 1):
        for j in range(len(zs) - 1):
            mx_, mz_ = (xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2
            if any(abs(mx_ - h[0]) < h[2] and abs(mz_ - h[1]) < h[2] for h in holes): continue
            mn, mx = [xs[i], by + BH, zs[j]], [xs[i + 1], by + BH + 0.5, zs[j + 1]]; box('stone', mn, mx, tile=2.0); col(mn, mx, 'roof')
roof_cut(x0b - 0.3, x1b + 0.3, z0b - 0.3, z1b + 0.3, HOLES)
for hx, hz, hr in HOLES:   # broken rebar round each hole
    for k in range(6): cyl('rust', [hx - hr + k * 0.6, by + BH + 0.3, hz - hr], [hx - hr + k * 0.6 + RNG.uniform(-0.3, 0.3), by + BH - 0.3, hz - hr + 0.5], 0.02, 0.02, 3)
# earth banked up against its sides (the bunker half buried): you can climb onto its roof from the north-west
for (xa, za, xb, zb) in ((x0b - 3, z0b - 3, x1b + 3, z0b - 0.3), (x0b - 3, z0b, x0b - 0.3, z1b)):
    box('rocky', [xa, by, za], [xb, by + 2.2, zb], tile=4.0)
PTS['bunker'] = {'box': [r3(x0b), r3(z0b), r3(x1b), r3(z1b)], 'y': r3(by), 'h': BH, 'holes': [[r3(h[0]), r3(h[1]), h[2]] for h in HOLES],
                 'doors': [[r3(bx_), r3(by), r3(z1b + 1.2)], [r3(x1b + 1.2), r3(by), r3(bz_ + 3.0)]],
                 'rooms': [[r3(bx_ - 8.75), r3(by), r3(bz_ - 5.25)], [r3(bx_), r3(by), r3(bz_ - 5.25)], [r3(bx_ + 8.75), r3(by), r3(bz_ - 5.25)]], 'hall': [r3(bx_), r3(by), r3(bz_ + 4.5)]}

# ---------------------------------------------------------------- pillboxes (the pack's), hedgehogs, scattered sandbag posts
PILLS = [(-44.0, 46.0, 0.3), (46.0, 40.0, -0.4), (-36.0, -34.0, 2.9), (30.0, -36.0, 3.3), (-8.0, -80.0, 3.1)]
for x, z, a in PILLS:
    y = float(height(x, z)); place(PILLBOX, x, z, yaw=a, y=y - 0.4); obb((x, z), (PB_SIZE[0] / 2 * 0.85, PB_SIZE[2] / 2 * 0.85), -a, y - 0.4, y + PB_SIZE[1] - 0.4, 'pillbox')
PTS['pillboxes'] = [[r3(x), r3(float(height(x, z))), r3(z)] for x, z, a in PILLS]
HEDGES = []
for _ in range(400):
    if len(HEDGES) >= 40: break
    x, z = RNG.uniform(-135, 135), RNG.uniform(-135, 135)
    if any(abs(x - c[0]) < w + 5 and abs(z - c[1]) < h + 5 for c, w, h in PADS.values()): continue
    if any(abs(x - r[0]) < r[2] / 2 + 3 and abs(z - r[1]) < r[3] / 2 + 3 for r in RUINS): continue
    if float(np.min([seg_dist(np.array([x]), np.array([z]), p) for p in TRENCHES])) < 4: continue
    if any(math.hypot(x - h[0], z - h[1]) < 6 for h in HEDGES) or any(math.hypot(x - w_[0], z - w_[1]) < 6 for w_ in WRECKS): continue
    HEDGES.append((x, z)); a = RNG.uniform(0, 6.28); place(HEDGE_S if len(HEDGES) % 2 else HEDGE_W, x, z, yaw=a); y = float(height(x, z)); col([x - 0.7, y, z - 0.7], [x + 0.7, y + 1.3, z + 0.7], 'hedgehog', walk=False, shoot=False)

# ---------------------------------------------------------------- start and landing zone
lx, lz_ = LZ; ly = float(height(lx, lz_))
for k in range(32):
    a0, a1 = 2 * math.pi * k / 32, 2 * math.pi * (k + 1) / 32
    M('rocky', lx, lz_).quad([lx, ly + 0.03, lz_], [lx + 9 * math.cos(a1), ly + 0.03, lz_ + 9 * math.sin(a1)], [lx + 9 * math.cos(a0), ly + 0.03, lz_ + 9 * math.sin(a0)], [lx, ly + 0.03, lz_], (0.5, 0.5), (0.5 + math.cos(a1), 0.5 + math.sin(a1)), (0.5 + math.cos(a0), 0.5 + math.sin(a0)), (0.5, 0.5))
for mn, mx in [((lx - 1.6, ly + 0.04, lz_ - 2.2), (lx - 1.0, ly + 0.06, lz_ + 2.2)), ((lx + 1.0, ly + 0.04, lz_ - 2.2), (lx + 1.6, ly + 0.06, lz_ + 2.2)), ((lx - 1.0, ly + 0.04, lz_ - 0.3), (lx + 1.0, ly + 0.06, lz_ + 0.3))]: box('lz', mn, mx, skip=('bottom',))
sx_, sz_ = START; sy = float(height(sx_, sz_))
PTS['start'] = [[r3(sx_ - 2), r3(sy), r3(sz_)], [r3(sx_), r3(sy), r3(sz_)], [r3(sx_ + 2), r3(sy), r3(sz_)]]
PTS['lz'] = [r3(lx + 4), r3(ly), r3(lz_)]; PTS['heli'] = [r3(lx), r3(ly + 3.5), r3(lz_)]
PTS['places'] = {k: [r3(v[0][0]), r3(float(height(*v[0]))), r3(v[0][1])] for k, v in PADS.items()}

# ---------------------------------------------------------------- the edge: walls you can't pass (the skyline is painted: see below)
for k in range(56):
    a = 2 * math.pi * k / 56 + RNG.uniform(-0.03, 0.03); R_ = RNG.uniform(300, 380); x, z = R_ * math.cos(a), R_ * math.sin(a)
    w_, d_, h_ = RNG.uniform(14, 30), RNG.uniform(14, 30), RNG.uniform(10, 42)
    # (17 Dec, Jordan: the plain boxes go - a painted, burning skyline on a dome takes their place, tools/battlefield_sky.py and
    # game.js backdrop. The random draws stay, so everything placed after keeps its place.)
    if RNG.random() < 0.6: RNG.uniform(0.2, 0.6); RNG.uniform(3, 12)
# the ground runs on out to the skyline (no edge to see), a little lower
for k in range(24):
    a0, a1 = 2 * math.pi * k / 24, 2 * math.pi * (k + 1) / 24
    for r0, r1 in ((150, 420),):
        M('dirt', group='far').quad([r0 * math.cos(a0), -1.0, r0 * math.sin(a0)], [r0 * math.cos(a1), -1.0, r0 * math.sin(a1)], [r1 * math.cos(a1), -1.5, r1 * math.sin(a1)], [r1 * math.cos(a0), -1.5, r1 * math.sin(a0)], (0, 0), (8, 0), (8, 4), (0, 4))
EDGE = HALF - 2
M('dirt', group='far')   # (the plain's own ground reaches 160 m; between it and the far ring the fog fills in)
for (x0, z0, x1, z1) in ((-EDGE - 3, -EDGE - 3, EDGE + 3, -EDGE), (-EDGE - 3, EDGE, EDGE + 3, EDGE + 3), (-EDGE - 3, -EDGE, -EDGE, EDGE), (EDGE, -EDGE, EDGE + 3, EDGE)):
    col([x0, -10, z0], [x1, 40, z1], 'edge', walk=False, shoot=False)
# the plain's outer ring of ground (150..160 m) slopes up a little into a berm of rubble at the edge
for (a, b) in (((-EDGE, -EDGE), (EDGE, -EDGE)), ((EDGE, -EDGE), (EDGE, EDGE)), ((EDGE, EDGE), (-EDGE, EDGE)), ((-EDGE, EDGE), (-EDGE, -EDGE))):
    L = math.hypot(b[0] - a[0], b[1] - a[1]); ux, uz = (b[0] - a[0]) / L, (b[1] - a[1]) / L
    for t in np.arange(0, L, 6):
        x, z = a[0] + ux * t, a[1] + uz * t; r = RNG.uniform(1.5, 3.2)
        obox('stone', (x, z), (r, r * 0.8), RNG.uniform(0, 3), float(height(x, z)) - 0.5, float(height(x, z)) + r * 0.9, tile=2.0)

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
    b2 = io.BytesIO(); TEX[name].save(b2, 'JPEG', quality=86)
    imgs.append({'bufferView': view(b2.getvalue()), 'mimeType': 'image/jpeg'}); texs.append({'source': len(imgs) - 1, 'sampler': 0})
    mats.append({'name': 'bf-' + name, 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(texs) - 1}, 'metallicFactor': 0, 'roughnessFactor': 1}})
    MATI[name] = len(mats) - 1; return MATI[name]
total = 0; stats = {}; groups = {}
for (mat, ch), m in sorted(MESH.items()):
    f = m.finish()
    if f is None: continue
    P, N, U, I = f
    for s0 in range(0, len(I), 20000):
        Is = I[s0:s0 + 20000]; used, li = np.unique(Is, return_inverse=True)
        prim = {'attributes': {'POSITION': put(P[used], 'VEC3'), 'NORMAL': put(N[used], 'VEC3'), 'TEXCOORD_0': put(U[used], 'VEC2')}, 'indices': put(li.reshape(-1).astype(np.uint16), 'SCALAR', 5123, 34963), 'material': material(mat)}
        meshes.append({'primitives': [prim]}); nm = f'bf-{mat}-{ch}' if ch not in ('mast', 'dump') else f'bf-{ch}-{mat}-{s0}'
        nodes.append({'name': nm, 'mesh': len(meshes) - 1})
        if ch in ('mast', 'dump'): groups.setdefault(ch, []).append(len(nodes) - 1)
    total += len(I); stats[mat] = stats.get(mat, 0) + len(I)
top_nodes = [i for i in range(len(nodes)) if not any(i in v for v in groups.values())]
for g, kids in groups.items(): nodes.append({'name': 'bf-' + g, 'children': kids}); top_nodes.append(len(nodes) - 1)
G = {'asset': {'version': '2.0', 'generator': 'tools/battlefield_make.py', 'extras': {'source': '"Battlefield Pack" by Blenderust, CC BY 4.0 (textures and pieces)'}},
     'scene': 0, 'scenes': [{'nodes': top_nodes}], 'nodes': nodes, 'meshes': meshes, 'materials': mats, 'textures': texs, 'images': imgs, 'samplers': [{}], 'accessors': accs, 'bufferViews': views}
while len(blob) % 4: blob.append(0)
G['buffers'] = [{'byteLength': len(blob)}]
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(os.path.join(ROOT, 'static/assets/battlefield.glb'), 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
texel = sum(TEX[k].size[0] * TEX[k].size[1] for k in MATI)
print('battlefield.glb', len(blob) // 1024, 'KB,', total, 'triangles,', len(meshes), 'meshes; texels', round(texel / 1e6, 2), 'M')
print('  by material', {k: v for k, v in sorted(stats.items(), key=lambda kv: -kv[1])})
hf = np.round(HGT / 0.01).astype(np.int16)
open(os.path.join(ROOT, 'static/assets/battlefield_height.bin'), 'wb').write(b'HFLD' + struct.pack('<ffff', MAPX[0], MAPZ[0], CELL, 0.01) + struct.pack('<ii', len(gx), len(gz)) + hf.tobytes())
def jsv(v):
    if isinstance(v, dict): return '{ ' + ', '.join(f'{k}: {jsv(x)}' for k, x in v.items()) + ' }'
    if isinstance(v, (list, tuple)): return '[' + ', '.join(jsv(x) for x in v) + ']'
    if isinstance(v, (bool, np.bool_)): return 'true' if v else 'false'
    if isinstance(v, (int, np.integer)): return str(int(v))
    if isinstance(v, (float, np.floating)): s = repr(r3(v)); return s[:-2] if s.endswith('.0') else s
    return json.dumps(v)
with open(os.path.join(ROOT, 'js/game/levels/battlefield_layout.js'), 'w') as f:
    f.write('// Generated by tools/battlefield_make.py: do not edit. The future battlefield (metres; x east, z south, y up).\n'
            '//   COLLIDERS [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot]   OBBS [x, z, half along, half across, angle (radians), y0, y1, tag, walk, solid, shoot] (world.js addObb)\n')
    f.write('export const COLLIDERS = [\n' + ',\n'.join('  ' + jsv(c) for c in COL) + '];\n')
    f.write('export const OBBS = [\n' + ',\n'.join('  ' + jsv(c) for c in OBBS) + '];\n')
    f.write('export const P = {\n' + ',\n'.join(f'  {k}: {jsv(v)}' for k, v in PTS.items()) + '};\n')
print('layout:', len(COL), 'boxes,', len(OBBS), 'turned boxes')
