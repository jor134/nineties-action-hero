# Mission 03: THE CITY. Builds the map from Quaternius's "Downtown City MegaKit" (Standard, CC0): its street pieces, sidewalks and
# three buildings (simplified), laid out on a grid of our own, plus a glass tower of our own at the north end (its lobby, one
# floor and the roof come in tools/city_make.py stage 2), street lights, and the height field and colliders for the game.
#   Avenues run north-south at x = -66, 0, 66; streets east-west at z = 132, 66, 0, -66, -132 (x east, z south, y up). Blocks
#   between them are lined with buildings (fronts on the sidewalk) and solid; a row of buildings closes the city on every side.
#   You start at the south end of the middle avenue (z 150) and fight north to the tower plaza.
# Writes:
#   static/assets/city.glb           the map: nodes 'ct-<material>-<chunk>' (66 m chunks, so the headset culls what's behind you);
#                                     'ct-lit-*' are the windows lit at night, 'ct-lamp-*' the street lamps' heads, 'ct-pool-*' the
#                                     pools of light they throw (shown at night only, levels/city.js)
#   static/assets/city_height.bin    the ground: roads 0.15 m below the sidewalks (HFLD, as dam_height.bin)
#   js/game/levels/city_layout.js    colliders and named points for levels/city.js
# usage: python3 tools/city_make.py "<kit folder>/Exports/glTF (Godot)" "<kit folder>/Textures"   (gcc -O2 -o /tmp/qem tools/qem.c -lm)
import sys, io, json, struct, math, os, subprocess, tempfile
from functools import lru_cache
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
KIT, TEXD = sys.argv[1], sys.argv[2]
CLUBKIT = sys.argv[3] if len(sys.argv) > 3 else os.environ.get('CLUBKIT')   # You Can't Hide's assets-src/club-kit.glb (stage 3's night club)
HF_EDITS = []
QEM = os.environ.get('QEM', '/tmp/qem')
rng = np.random.default_rng(20261208)

# ---------------------------------------------------------------- the kit
def q2m(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
@lru_cache(None)
def piece(name, target=None):
    """{material: (P (n,3,3), N (n,3,3), UV (n,3,2))} in the piece's own frame; target: simplify to about that many triangles"""
    J = json.load(open(os.path.join(KIT, name + '.gltf'))); B = open(os.path.join(KIT, J['buffers'][0]['uri']), 'rb').read()
    def acc(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n).astype(np.float64 if dt == np.float32 else np.int64)
    nodes = J['nodes']; par = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}
    def wm(i):
        n = nodes[i]; M = np.eye(4)
        if 'matrix' in n: M = np.array(n['matrix']).reshape(4, 4).T
        else: M[:3, :3] = q2m(n.get('rotation', [0, 0, 0, 1])) * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0])
        return wm(par[i]) @ M if i in par else M
    out = {}
    for ni, n in enumerate(nodes):
        if 'mesh' not in n: continue
        M = wm(ni)
        for p in J['meshes'][n['mesh']]['primitives']:
            mat = J['materials'][p['material']]['name'] if 'material' in p else 'none'; a = p['attributes']
            pos = acc(a['POSITION']) @ M[:3, :3].T + M[:3, 3]; nor = acc(a['NORMAL']) @ np.linalg.inv(M[:3, :3]); nor /= np.linalg.norm(nor, axis=1, keepdims=True) + 1e-9
            uv = acc(a['TEXCOORD_0']) if 'TEXCOORD_0' in a else np.zeros((len(pos), 2)); I = acc(p['indices']).reshape(-1, 3)
            P, N, U = out.get(mat, (np.zeros((0, 3, 3)), np.zeros((0, 3, 3)), np.zeros((0, 3, 2))))
            out[mat] = (np.concatenate([P, pos[I]]), np.concatenate([N, nor[I]]), np.concatenate([U, uv[I]]))
    if target:
        total = sum(len(v[0]) for v in out.values()); k = target / max(1, total)
        out = {m: simplify(*v, max(12, int(len(v[0]) * k))) if len(v[0]) > 400 and k < 0.9 else v for m, v in out.items()}
    return out

def simplify(P, N, U, target):
    """tools/qem.c (keep: points stay on the original ones, so their uv and normal come along)"""
    F = P.reshape(-1, 3); FN = N.reshape(-1, 3); UV = U.reshape(-1, 2)
    key = np.c_[np.round(F / 1e-4), np.round(UV * 1e3)].astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    T = inv.reshape(-1, 3); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    Pv, Nv, Uv = F[first], FN[first], UV[first]
    with tempfile.TemporaryDirectory() as td:
        fi, fo = os.path.join(td, 'i.bin'), os.path.join(td, 'o.bin')
        with open(fi, 'wb') as f: f.write(struct.pack('<ii', len(Pv), len(T))); f.write(Pv.astype(np.float64).tobytes()); f.write(T.astype(np.int32).tobytes())
        subprocess.run([QEM, fi, fo, str(target), 'keep'], check=True, stderr=subprocess.DEVNULL, stdout=subprocess.DEVNULL)
        r = open(fo, 'rb').read(); nv2, nt2 = struct.unpack('<ii', r[:8]); o = 8 + nv2 * 24
        T2 = np.frombuffer(r, np.int32, nt2 * 3, o).astype(np.int64).reshape(-1, 3); orig = np.frombuffer(r, np.int32, nv2, o + nt2 * 12).astype(np.int64)
    return Pv[orig][T2], Nv[orig][T2], Uv[orig][T2]

# ---------------------------------------------------------------- output meshes, by (material, chunk)
CH = 66.0
def chunk_of(x, z): return f'{int(math.floor((x + 33) / CH)) + 3}{int(math.floor((z + 33) / CH)) + 3}'
class Mesh:
    def __init__(self): self.P, self.N, self.U = [], [], []
    def add(self, P, N, U): self.P.append(P); self.N.append(N); self.U.append(U)
MESH = {}
def M(mat, chunk): return MESH.setdefault((mat, chunk), Mesh())
# the kit's materials -> ours ('lit': lit windows, swapped for an unlit copy at night; glass is dropped: the interior pictures
# behind it read better without a second see-through layer)
MATMAP = {'MI_Asphalt': 'asphalt', 'MI_StreetDecals': 'decals', 'MI_Trim_MetalConcrete': 'metalcon', 'MI_RedBrick': 'brick', 'MI_RedBrick_Pale': 'brickpale',
          'MI_InteriorWall': 'brick', 'MI_Trim': 'trim', 'MI_Trim_Dark': 'trimdark', 'MI_Trim_Green': 'trimgreen', 'MI_Concrete': 'concrete', 'MI_Ornaments': 'ornament',
          'MI_InteriorFloor': 'marble', 'MI_InteriorRoof': 'concrete', 'MI_FakeInterior_1': 'lit', 'MI_FakeInterior_2': 'lit', 'MI_FakeInterior_3': 'lit', 'MI_FakeInterior_4': 'dark',
          'MI_FakeInterior': 'lit', 'MI_Glass': None}
LIT_U = {'MI_FakeInterior_1': 0, 'MI_FakeInterior_2': 1, 'MI_FakeInterior_3': 0, 'MI_FakeInterior': 1}   # which picture of the lit strip
def place(name, pos, yaw, target=None, chunk=None):
    """a kit piece at pos (its origin), turned yaw about +Y (0: as modelled)"""
    c, s = math.cos(yaw), math.sin(yaw); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); pos = np.asarray(pos, float)
    ch = chunk or chunk_of(pos[0], pos[2])
    for kmat, (P, N, U) in piece(name, target).items():
        m = MATMAP.get(kmat, 'concrete')
        if m is None: continue
        U = U.copy()
        if m == 'lit': U[..., 0] = (LIT_U.get(kmat, 0) + np.clip(U[..., 0], 0, 1)) / 2   # the two lit pictures side by side
        M(m, ch).add(P @ R.T + pos, N @ R.T, U)
def quad(mat, a, b, c, d, ua, ub, uc, ud, chunk=None):
    P = np.array([[a, b, c], [a, c, d]], float); n = np.cross(np.subtract(b, a), np.subtract(c, a)); n = n / (np.linalg.norm(n) + 1e-9)
    M(mat, chunk or chunk_of(*np.mean([a, c], 0)[[0, 2]])).add(P, np.tile(n, (2, 3, 1)), np.array([[ua, ub, uc], [ua, uc, ud]], float))
def box(mat, mn, mx, t=1.0, skip=(), chunk=None):
    x0, y0, z0 = mn; x1, y1, z1 = mx; ch = chunk or chunk_of((x0 + x1) / 2, (z0 + z1) / 2)
    F = {'px': ([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], (z1, y0), (z0, y0), (z0, y1), (z1, y1)),
         'nx': ([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], (z0, y0), (z1, y0), (z1, y1), (z0, y1)),
         'pz': ([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], (x0, y0), (x1, y0), (x1, y1), (x0, y1)),
         'nz': ([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], (x1, y0), (x0, y0), (x0, y1), (x1, y1)),
         'top': ([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], (x0, z1), (x1, z1), (x1, z0), (x0, z0)),
         'bottom': ([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], (x0, z0), (x1, z0), (x1, z1), (x0, z1))}
    for k, (a, b, c, d, *uv) in F.items():
        if k in skip: continue
        uu = [(u[0] / t, -u[1] / t) for u in uv]; quad(mat, a, b, c, d, *uu, chunk=ch)
def cyl(mat, base, top, r, sides=8, chunk=None):
    base, top = np.asarray(base, float), np.asarray(top, float); ax = top - base; L = np.linalg.norm(ax); ax /= L
    t1 = np.cross(ax, [0, 0, 1] if abs(ax[1]) > 0.9 else [0, 1, 0]); t1 /= np.linalg.norm(t1); t2 = np.cross(ax, t1); ch = chunk or chunk_of(base[0], base[2])
    for k in range(sides):
        a0, a1 = 2 * math.pi * k / sides, 2 * math.pi * (k + 1) / sides; d0 = t1 * math.cos(a0) + t2 * math.sin(a0); d1 = t1 * math.cos(a1) + t2 * math.sin(a1)
        P = np.array([[base + d0 * r, base + d1 * r, top + d1 * r], [base + d0 * r, top + d1 * r, top + d0 * r]]); N = np.array([[d0, d1, d1], [d0, d1, d0]])
        U = np.array([[(k / sides, 0), ((k + 1) / sides, 0), ((k + 1) / sides, L)], [(k / sides, 0), ((k + 1) / sides, L), (k / sides, L)]])
        M(mat, ch).add(P, N, U)

COL = []   # [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot]
def col(mn, mx, tag='wall', walk=True, solid=True, shoot=True): COL.append([*[round(float(v), 3) for v in mn], *[round(float(v), 3) for v in mx], tag, walk, solid, shoot])
PTS = {}

# ---------------------------------------------------------------- the plan
AV = [-66.0, 0.0, 66.0]                    # avenue centre lines (x)
ST = [132.0, 66.0, 0.0, -66.0, -132.0]     # street centre lines (z)
HALF = 9.0                                 # a street's half width, sidewalks included (12 m road + 3 m each side)
X0, X1, Z0, Z1 = AV[0] - HALF, AV[-1] + HALF, ST[-1] - HALF, ST[0] + HALF   # the open streets' outer edges
TOWER = (33.0, -99.0, 26.0)                # the tower: centre x, z and footprint (the plaza block north-east)
SOUTH_END = 162.0                          # the middle avenue runs on south past the last street to the start
ROADS = []                                 # (x0, z0, x1, z1) of road surface (asphalt, 0.15 m down)
def road_rect(x0, z0, x1, z1): ROADS.append((x0, z0, x1, z1))

# ---- streets: intersections, then 6 m segments between them
for x in AV:
    for z in ST:
        edge_w, edge_e, edge_n, edge_s = x == AV[0], x == AV[-1], z == ST[-1], z == ST[0] and x != 0.0
        if sum([edge_w, edge_e, edge_n, edge_s]) == 0: place('Street_4WayIntersection', [x, 0, z], 0)
        else:
            # the T's closed side is its +Z: turn it to face the closed edge (a corner: one of its two closed sides)
            yaw = 0.0 if edge_s else math.pi if edge_n else -math.pi / 2 if edge_w else math.pi / 2
            place('Street_TIntersection', [x, 0, z], yaw)
        road_rect(x - 6, z - 6, x + 6, z + 6)
        for (dx, dz, on) in [(1, 0, not edge_e), (-1, 0, not edge_w), (0, 1, not edge_s), (0, -1, not edge_n)]:
            if on: road_rect(x + min(0, dx * 12.33) - (6 if dz else 0), z + min(0, dz * 12.33) - (6 if dx else 0), x + max(0, dx * 12.33) + (6 if dz else 0), z + max(0, dz * 12.33) + (6 if dx else 0))
for x in AV:   # avenues (north-south): the 4-lane piece runs along X, so turned a quarter
    for za, zb in zip(ST[:-1], ST[1:]):
        for k in range(8): place('Street_4Lane', [x, 0, za - 12 - 6 * k], math.pi / 2)
        road_rect(x - 6, zb, x + 6, za)
for z in ST:
    for xa, xb in zip(AV[:-1], AV[1:]):
        for k in range(8): place('Street_4Lane', [xa + 12 + 6 * k, 0, z], 0)
        road_rect(xa, z - 6, xb, z + 6)
for k in range(5): place('Street_4Lane', [0, 0, ST[0] + 12 + 6 * k], math.pi / 2)   # the middle avenue on to the start
road_rect(-6, ST[0], 6, SOUTH_END)

# ---- buildings: a block's sides lined with the kit's three buildings (front +Z in the kit, x extent below), back to back
BLD = {'L': ('Building_Large_2', -9.32, 11.32, 16.6, 2200), 'M': ('Building_Medium_2_001', -7.53, 7.53, 12.5, 1700), 'S': ('Building_Small_1', -7.23, 5.23, 12.2, 1400)}
def frontage(x0, x1, zf, face, kinds, chunk=None):
    """buildings along a line: their fronts on z = zf (face +1: front looks +Z) from x0 to x1, in the order of kinds"""
    x = x0
    for k in kinds:
        name, a, b, depth, tri = BLD[k]
        if face > 0: building(name, [x - a, 0, zf - 0.32], 0, chunk)
        else: building(name, [x + b, 0, zf + 0.32], math.pi, chunk)
        x += b - a
def frontage_z(z0, z1, xf, face, kinds, chunk=None):
    """the same along x = xf (face +1: front looks +X), from z0 to z1"""
    z = z0
    for k in kinds:
        name, a, b, depth, tri = BLD[k]
        if face > 0: building(name, [xf - 0.32, 0, z + b], math.pi / 2, chunk)
        else: building(name, [xf + 0.32, 0, z - a], -math.pi / 2, chunk)
        z += b - a
SEQ = [['L', 'M', 'S'], ['S', 'L', 'M'], ['M', 'S', 'L']]
# the buildings are picture boxes (tools/city_bake.py: the kit's buildings drawn from each side into one atlas)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from city_bake import bake
DAY, NIGHT, RECTS = bake(piece, MATMAP, TEXD, [v[0] for v in BLD.values()], atlas=1024, night_atlas=512)   # only seen beyond 30 m now: a 2048 atlas didn't fit in the shared texture atlas (they went blank)
HGF = 4.2          # where the picture box splits (a band below, the rest above)
BDONE = set()
BLDS = []          # [kind, x, y, z, yaw, picture node, centre x, centre z]: each building's full 3D model (static/assets/city_bld.glb, one per kind), shown in the
                   # chunks near you instead of that chunk's picture boxes (nodes 'ct-bldg-<chunk>'): levels/city.js
def building(name, pos, yaw, chunk=None):
    (x0, y0, z0), (x1, y1, z1) = RECTS[name]['box']; R_ = RECTS[name]
    c, s_ = math.cos(yaw), math.sin(yaw); Rm = np.array([[c, 0, s_], [0, 1, 0], [-s_, 0, c]]); pos = np.asarray(pos, float); ch = 'pb%d' % len(BLDS)   # each building's picture box its own node
    T = lambda p: (Rm @ np.asarray(p, float)) + pos
    vg = lambda r: r[1] + (r[3] - r[1]) * (y1 - HGF) / (y1 - y0)   # the atlas v at the ground floor's top
    def face(side, a, b, c_, d, inset):
        """a wall from a (bottom left) to b (bottom right): the picture above the ground floor; below it, set back by inset"""
        r = R_[side]; u0, v0, u1, v1 = r; vm = vg(r); a, b, c_, d = map(np.array, (a, b, c_, d)); y = lambda p, h: np.array([p[0], h, p[2]])
        quad('bldg', T(y(a, HGF)), T(y(b, HGF)), T(c_), T(d), (u0, vm), (u1, vm), (u1, v0), (u0, v0), chunk=ch)
        n = np.cross(b - a, [0, 1, 0]); n = -n / (np.linalg.norm(n) + 1e-9) * inset   # inward
        A, Bp = a + n, b + n
        quad('bldg', T(A), T(Bp), T(y(Bp, HGF)), T(y(A, HGF)), (u0, v1), (u1, v1), (u1, vm), (u0, vm), chunk=ch)
        if inset: quad('bldg', T(y(A, HGF)), T(y(Bp, HGF)), T(y(b, HGF)), T(y(a, HGF)), (u0, vm), (u1, vm), (u1, vm), (u0, vm), chunk=ch)   # the soffit
    face('front', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0.0); face('back', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0.0)
    # the sides: the kit's are mostly bare brick; on a corner they face the street, so they get the front's picture (a little stretched)
    face('front', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 0.0); face('front', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], 0.0)
    u0, v0, u1, v1 = R_['top']; quad('bldg', T([x0, y1, z1]), T([x1, y1, z1]), T([x1, y1, z0]), T([x0, y1, z0]), (u0, v1), (u1, v1), (u1, v0), (u0, v0), chunk=ch)
    # the full 3D building (kept once per kind in static/assets/city_bld.glb; the game puts a copy at each building)
    cen = T([(x0 + x1) / 2, 0, (z0 + z1) / 2]); BLDS.append([name, round(float(pos[0]), 3), round(float(pos[1]), 3), round(float(pos[2]), 3), round(float(yaw), 4), ch, round(float(cen[0]), 2), round(float(cen[2]), 2)])
    if name in BDONE: return
    BDONE.add(name)
    for kmat, (P, N, U) in piece(name).items():
        m = MATMAP.get(kmat, 'concrete')
        if m is None: continue
        U_ = U.copy()
        if m == 'lit': U_[..., 0] = (LIT_U.get(kmat, 0) + np.clip(U_[..., 0], 0, 1)) / 2
        M(m, 'bld-' + name).add(P, N, U_)
def block(x0, z0, x1, z1, i):
    """a 48 m block (sidewalk to sidewalk): three buildings on its north and south sides, one on each end; solid"""
    frontage(x0, x1, z1, +1, SEQ[i % 3]); frontage(x0, x1, z0, -1, SEQ[(i + 1) % 3][::-1])
    frontage_z(z0 + 16.3, z1 - 16.3, x0, -1, ['M']); frontage_z(z0 + 16.3, z1 - 16.3, x1, +1, ['M'])
    box('brick', [x0 + 1.2, 0, z0 + 1.2], [x1 - 1.2, 15, z1 - 1.2], 3, skip=('bottom',))
    box('concrete', [x0, -0.3, z0], [x1, 0, z1], 3, skip=('bottom',))   # the ground under the set-back shop fronts   # behind them: no gaps through to the yard
    col([x0, -1, z0], [x1, 30, z1], 'building')
inner = []
for xa, xb in zip(AV[:-1], AV[1:]):
    for za, zb in zip(ST[1:], ST[:-1]):
        inner.append((xa + HALF, za + HALF, xb - HALF, zb - HALF))
for i, (x0, z0, x1, z1) in enumerate(inner):
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    if abs(cx - TOWER[0]) < 1 and abs(cz - TOWER[1]) < 1: continue   # the tower plaza
    if (abs(cx + 33) < 1 and abs(cz - 33) < 1) or (abs(cx - 33) < 1 and abs(cz - 99) < 1): continue   # the club and the police station (tools/city_sets.py)
    block(x0, z0, x1, z1, i)
# the city's edges: rows of buildings facing in (with a gap for the middle avenue to the south)
def row_x(x0, x1, zf, face):
    n = int((x1 - x0) // 48); used = 0
    for k in range(n): frontage(x0 + 48 * k, x0 + 48 * (k + 1), zf, face, SEQ[k % 3]); used += 48
    return x0 + used
def row_z(z0, z1, xf, face, gap=None):
    n = int((z1 - z0) // 48)
    for k in range(n):
        if gap and z0 + 48 * k >= gap[0] - 1 and z0 + 48 * (k + 1) <= gap[1] + 1: continue   # the marina's open waterfront
        frontage_z(z0 + 48 * k, z0 + 48 * (k + 1), xf, face, SEQ[(k + 1) % 3])
# the edge rows face in, onto the outer avenues and streets, standing outside them (they were turned the wrong way: standing on
# the outer avenues and streets, cars parked inside them, walk-through)
row_z(Z0 - 2, Z1 + 2, X0, +1, gap=(-47.0, 49.0)); row_z(Z0 - 2, Z1 + 2, X1, -1)          # west and east
row_x(X0 - 1, X1 + 1, Z0, +1)                                          # north (behind the tower)
row_x(X0 - 1, -HALF, Z1, -1); row_x(HALF, X1 + 1, Z1, -1)             # south, open on the middle avenue
for (a, b, c_, d) in [(X0 - 22, Z0 - 22, X0, Z1 + 22), (X1, Z0 - 22, X1 + 22, Z1 + 22), (X0, Z0 - 22, X1, Z0), (X0, Z1, -HALF, Z1 + 50), (HALF, Z1, X1, Z1 + 50)]: box('concrete', [a, -0.3, b], [c_, 0, d], 3, skip=('bottom',))
col([X0 - 40, -1, Z0 - 40], [X0, 30, -47.0], 'building'); col([X0 - 40, -1, 49.0], [X0, 30, Z1 + 40], 'building');   # (open between: the marina)
col([X1, -1, Z0 - 40], [X1 + 40, 30, Z1 + 40], 'building')
col([X0, -1, Z0 - 40], [X1, 30, Z0], 'building'); col([X0, -1, Z1], [-HALF, 30, Z1 + 40], 'building'); col([HALF, -1, Z1], [X1, 30, Z1 + 40], 'building')
# the south end: the avenue's last stretch, between buildings, closed by a police barricade behind you
frontage_z(Z1, Z1 + 48, -HALF, +1, ['L', 'M', 'S']); frontage_z(Z1, Z1 + 48, HALF, -1, ['S', 'M', 'L'])
col([-HALF - 20, -1, Z1], [-HALF, 30, SOUTH_END + 4], 'building'); col([HALF, -1, Z1], [HALF + 20, 30, SOUTH_END + 4], 'building')
col([-HALF, -1, SOUTH_END], [HALF, 2.5, SOUTH_END + 1], 'barricade')
PTS['start'] = [[-1.5, 0, SOUTH_END - 6], [1.5, 0, SOUTH_END - 6.5], [0, 0, SOUTH_END - 8]]

# ---- the tower (Die Hard): a glass box on the plaza. Inside: the pillared marble lobby (the Matrix lobby shootout), two lifts in the
# core up to the top floor (the boss's offices: open plan, the conference room where hostages are held, his corner office), a stair
# from there to the roof and the helipad where the rescue helicopter lands. Everything between the lobby and the top floor is solid.
#   relative to the tower's centre (tx, tz): core x -5..5, z -7..1 (north is -z); lifts A x -4.6..-0.4 and B x 0.4..4.6, z -3.4..0.6,
#   doors on the core's south face; the stair (top floor only) z -6.6..-3.8 rising +x from the core's west side to the roof hut
tx, tz, tw = TOWER; h2 = tw / 2
TOP, CEIL, ROOF = 118.0, 122.0, 122.6; th = ROOF
R_ = lambda x, z: (tx + x, tz + z)
def tbox(mat, x0, y0, z0, x1, y1, z1, t=2, skip=(), c=True, tag='wall', walk=True, solid=True, shoot=True, draw=True):
    a, b = R_(x0, z0), R_(x1, z1)
    if draw: box(mat, [a[0], y0, a[1]], [b[0], y1, b[1]], t, skip=skip, chunk='tower')
    if c: col([a[0], y0, a[1]], [b[0], y1, b[1]], tag, walk=walk, solid=solid, shoot=shoot)
TEXP = {}
def facade_tex(night):
    """the tower's curtain wall: 2 m x 3 m panes; by night some floors' panes lit. By day (11 Dec: from afar the old flat grey-blue
    panes read as a blank slab): sky-reflecting panes, light at each pane's top and deeper blue below, bold light spandrel bands, dark
    mullions - the same picture patched into static/assets/city.glb directly"""
    if not night:
        W = H = 512; cols = rows = 8; pw, ph = W // cols, H // rows; r = np.random.default_rng(5); a = np.zeros((H, W, 3), np.float32)
        for j in range(rows):
            for i in range(cols):
                x0, y0 = i * pw, j * ph; t = 0.85 + 0.3 * r.random(); yy = np.linspace(0, 1, ph - 16)[:, None]
                col = (np.array([150, 185, 215]) * (1 - yy) + np.array([55, 85, 125]) * yy) * t
                a[y0 + 4:y0 + ph - 12, x0 + 3:x0 + pw - 3] = col[:, None, :]; a[y0 + ph - 12:y0 + ph, x0:x0 + pw] = [205, 208, 212]; a[y0:y0 + 4, x0:x0 + pw] = [205, 208, 212]
        for i in range(cols): a[:, i * pw:i * pw + 3] = [40, 44, 50]; a[:, i * pw + pw - 3:i * pw + pw] = [40, 44, 50]
        return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    W, H = 512, 512; im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im); r = np.random.default_rng(5)
    cols, rows = 8, 8; pw, ph = W / cols, H / rows
    for j in range(rows):
        for i in range(cols):
            x0, y0 = i * pw, j * ph
            if night: c = tuple(int(v) for v in ((230, 205, 140) if r.random() < 0.35 else (18, 22, 34)))
            else: g = int(70 + 30 * r.random()); c = (g - 18, g, g + 22)
            d.rectangle([x0 + 3, y0 + 3, x0 + pw - 3, y0 + ph - 9], fill=c)
            d.rectangle([x0, y0 + ph - 9, x0 + pw, y0 + ph], fill=(150, 154, 160) if not night else (40, 42, 48))
        d.rectangle([0, 0, 2, H], fill=(140, 144, 150) if not night else (35, 36, 40))
    return im
TEXP['facade'] = facade_tex(False); TEXP['facade_night'] = facade_tex(True)
# the curtain wall from outside (one-sided: from inside the top floor you look out through it)
for (a, b) in [((-h2, h2), (h2, h2)), ((h2, h2), (h2, -h2)), ((h2, -h2), (-h2, -h2)), ((-h2, -h2), (-h2, h2))]:
    A, B = R_(*a), R_(*b)
    quad('facade', [A[0], 6.4, A[1]], [B[0], 6.4, B[1]], [B[0], th, B[1]], [A[0], th, A[1]], (0, 0), (tw / 16, 0), (tw / 16, (th - 6.4) / 24), (0, (th - 6.4) / 24), chunk='tower')
PARAPET = 0.5
# parapet (knee-high, 0.5 m: the boss fight ends with him going over it) and the solid middle
for (x0, z0, x1, z1) in [(-h2 - 0.3, -h2 - 0.3, h2 + 0.3, -h2), (-h2 - 0.3, h2, h2 + 0.3, h2 + 0.3), (-h2 - 0.3, -h2, -h2, h2), (h2, -h2, h2 + 0.3, h2)]: tbox('metalcon', x0, ROOF, z0, x1, ROOF + PARAPET, z1, 2)
tbox('metalcon', -h2, 6.0, -h2, h2, 6.4, h2, 4, tag='ceiling')                               # the lobby's ceiling
col([tx - h2, 6.4, tz - h2], [tx + h2, TOP - 0.4, tz + h2], 'building')                       # floors we don't play
# ---- the lobby (0..6): marble, a pillar grid, reception, the lift doors; mullions round the open front
tbox('marble', -h2, -0.2, -h2, h2, 0.02, h2, 4, skip=('bottom',), c=False)   # 2 cm proud of the plaza (no z-fighting)
for x in (-9.5, -3.5, 3.5, 9.5):
    for z in (4.5, 9.5): tbox('marble', x - 0.55, 0, z - 0.55, x + 0.55, 6, z + 0.55, 2, tag='pillar')
for x in (-9.5, 9.5):
    for z in (-3.5, -9.5): tbox('marble', x - 0.55, 0, z - 0.55, x + 0.55, 6, z + 0.55, 2, tag='pillar')
tbox('trimdark', -11.5, 0, -1.2, -6.5, 1.1, 0.4, 1, tag='desk'); tbox('marble', -11.6, 1.1, -1.3, -6.4, 1.2, 0.5, 1, c=False)   # reception
for side, (x0, z0, x1, z1) in {'s': (-h2, h2, h2, h2), 'n': (-h2, -h2, h2, -h2), 'w': (-h2, -h2, -h2, h2), 'e': (h2, -h2, h2, h2)}.items():
    L = abs(x1 - x0) + abs(z1 - z0); n = int(L // 2)
    for k in range(n + 1):
        u = k / n; x, z = x0 + (x1 - x0) * u, z0 + (z1 - z0) * u
        tbox('metalcon', x - 0.08, 0, z - 0.08, x + 0.08, 6, z + 0.08, 1, c=False)
    for y in (2.9, 5.85): tbox('metalcon', min(x0, x1) - 0.06, y, min(z0, z1) - 0.06, max(x0, x1) + 0.06, y + 0.15, max(z0, z1) + 0.06, 1, c=False)
# the lobby's walls (glass: stops you, not bullets... it would shatter; here it lets shots through) with the front doors (south, x -3..3)
VZ0, VZ1, VH = -5.8, -4.8, 0.9      # John Mcellans' vent (only he, crouched, fits: 1 m wide, 0.9 m high; see the vent section below)
for (x0, z0, x1, z1) in [(-h2, h2 - 0.1, -3, h2), (3, h2 - 0.1, h2, h2), (-h2, -h2, h2, -h2 + 0.1), (-h2, -h2, -h2 + 0.1, VZ0), (-h2, VZ1, -h2 + 0.1, h2), (h2 - 0.1, -h2, h2, h2)]:
    tbox('metalcon', x0, 0, z0, x1, 6, z1, draw=False, tag='glass', shoot=False)
tbox('metalcon', -h2, VH + 0.05, VZ0, -h2 + 0.1, 6, VZ1, draw=False, tag='glass', shoot=False)
tbox('metalcon', -3, 2.9, h2 - 0.1, 3, 6, h2, 1, tag='doorhead')
for (x0, z0, x1, z1) in [(-h2, h2 - 0.06, -3, h2 - 0.04), (3, h2 - 0.06, h2, h2 - 0.04), (-h2, -h2 + 0.04, h2, -h2 + 0.06), (-h2 + 0.04, -h2, -h2 + 0.06, VZ0 - 0.05), (-h2 + 0.04, VZ1 + 0.05, -h2 + 0.06, h2), (h2 - 0.06, -h2, h2 - 0.04, h2)]:
    tbox('glassg', x0, 0.0, z0, x1, 5.85, z1, 4, c=False)
tbox('glassg', -h2 + 0.04, VH + 0.1, VZ0 - 0.05, -h2 + 0.06, 5.85, VZ1 + 0.05, 4, c=False)   # the lobby's glass (the game draws 'glassg' see-through)
PLEN = TOP + 2.5      # the top floor's drop ceiling over the boss's office and the corridor beside it: the vent's plenum above it
# ---- the core: lift cars both floors, the stair on the top floor
def core(y0, y1, top):
    # walls: west (with the stair door on the top floor), east, north; the south face with two lift doors
    if top:   # the stair door (z -6.8..-3.6); the vent's way out of the lift shaft into the plenum over the boss's office (z -1.4..-0.4, up high)
        tbox('concrete', -5.2, y0, -7.2, -5.0, y1, -6.8, 2); tbox('concrete', -5.2, y0, -3.6, -5.0, y1, -1.4, 2); tbox('concrete', -5.2, y0, -0.4, -5.0, y1, 1.2, 2)
        tbox('concrete', -5.2, y0, -1.4, -5.0, PLEN, -0.4, 2)
    else:     # the vent comes in low (z -5.8..-4.8, under 0.95)
        tbox('concrete', -5.2, y0, -7.2, -5.0, y1, VZ0, 2); tbox('concrete', -5.2, y0, VZ1, -5.0, y1, 1.2, 2); tbox('concrete', -5.2, VH + 0.05, VZ0, -5.0, y1, VZ1, 2)
    tbox('concrete', 5.0, y0, -7.2, 5.2, y1, 1.2, 2); tbox('concrete', -5.2, y0, -7.2, 5.2, y1, -7.0, 2)
    for (x0, x1) in [(-5.2, -3.5), (-1.5, 1.5), (3.5, 5.2)]: tbox('concrete', x0, y0, 1.0, x1, y1, 1.2, 2)
    tbox('concrete', -5.2, y0 + 2.62, 1.0, 5.2, y1, 1.2, 2, tag='doorhead')
    tbox('metalcon', -0.2, y0, -3.6, 0.2, y1, 1.0, 1)                                      # between the cars
    tbox('metalcon', -5.0, y0, -3.8, 5.0, y1, -3.6, 1)                                     # behind the cars
    # the cars themselves are You Can't Hide's lift model (models/lift.glb, tools/lift_import.py), placed by the game at each door
    # (levels/city.js props): its doorway on the core's face, the car behind; here only its walls to stop you
    for cx in (-2.5, 2.5):
        tbox('metalcon', cx - 1.34, y0, -1.6, cx - 1.2, y0 + 2.6, 1.0, draw=False, tag='liftcar'); tbox('metalcon', cx + 1.2, y0, -1.6, cx + 1.34, y0 + 2.6, 1.0, draw=False, tag='liftcar')
        tbox('metalcon', cx - 1.34, y0, -1.7, cx + 1.34, y0 + 2.6, -1.55, draw=False, tag='liftcar')
    if not top:   # the lobby: solid behind the cars, but for the vent's last stretch to the shaft (it ends at x -2)
        col([tx - 5.0, y0, tz - 7.0], [tx + 5.0, y1, tz + VZ0], 'core'); col([tx - 5.0, y0, tz + VZ1], [tx + 5.0, y1, tz - 3.6], 'core')
        col([tx - 2.0, y0, tz + VZ0], [tx + 5.0, y1, tz + VZ1], 'core'); col([tx - 5.0, VH + 0.05, tz + VZ0], [tx - 2.0, y1, tz + VZ1], 'core')
    for cx in (-2.5, 2.5): tbox('metalcon', cx - 1.34, y0 + 2.6, -1.6, cx + 1.34, y0 + 2.65, 1.0, draw=False, tag='liftroof')   # the cars' roofs (John Mcellans rides one)
core(0.0, 6.0, False); core(TOP, CEIL, True)
PTS['lifts'] = [{'down': [round(R_(x, -0.3)[0], 2), 0.0, round(R_(x, -0.3)[1], 2)], 'up': [round(R_(x, -0.3)[0], 2), TOP, round(R_(x, -0.3)[1], 2)], 'half': [1.15, 1.25]} for x in (-2.5, 2.5)]
PTS['liftDoors'] = [[round(R_(x, 1.2)[0], 2), y, round(R_(x, 1.2)[1], 2)] for x in (-2.5, 2.5) for y in (0.0, TOP)]
# the stair: 18 steps from the core's west door up to the roof hut
STEPS = 18
for k in range(STEPS):
    sw = (4.6 + 4.8) / STEPS; x0 = -4.8 + k * sw; y = TOP + (ROOF - TOP) * (k + 1) / STEPS
    tbox('concrete', x0, TOP, -6.8, x0 + sw, y, -3.8, 1, tag='stair')
# ---- the top floor (118..122)
tbox('marble', -h2, TOP - 0.4, -h2, h2, TOP, h2, 4, skip=('bottom',), tag='floor')
# its ceiling = the roof slab (122..122.6), open over the stair's upper half
for (x0, z0, x1, z1) in [(-h2, -h2, h2, -6.8), (-h2, -3.8, h2, h2), (-h2, -6.8, -1.0, -3.8), (4.6, -6.8, h2, -3.8)]:
    tbox('concrete', x0, CEIL, z0, x1, ROOF, z1, 4, tag='roof')
for (x0, z0, x1, z1) in [(-h2, -h2, h2, -h2 + 0.1), (-h2, h2 - 0.1, h2, h2), (-h2, -h2, -h2 + 0.1, h2), (h2 - 0.1, -h2, h2, h2)]:
    tbox('metalcon', x0, TOP, z0, x1, CEIL, z1, draw=False, tag='glass', shoot=False)   # the curtain wall from inside: you see out
for side, (x0, z0, x1, z1) in {'s': (-h2, h2, h2, h2), 'n': (-h2, -h2, h2, -h2), 'w': (-h2, -h2, -h2, h2), 'e': (h2, -h2, h2, h2)}.items():
    n = int((abs(x1 - x0) + abs(z1 - z0)) // 2)
    for k in range(n + 1):
        u = k / n; x, z = x0 + (x1 - x0) * u, z0 + (z1 - z0) * u; tbox('metalcon', x - 0.07, TOP, z - 0.07, x + 0.07, CEIL, z + 0.07, 1, c=False)
    tbox('metalcon', min(x0, x1) - 0.05, TOP, min(z0, z1) - 0.05, max(x0, x1) + 0.05, TOP + 0.9, max(z0, z1) + 0.05, 1, c=False, tag='sill')
for (x0, z0, x1, z1) in [(-h2, -h2 + 0.1, h2, -h2 + 0.12), (-h2, h2 - 0.12, h2, h2 - 0.1), (-h2 + 0.1, -h2, -h2 + 0.12, h2), (h2 - 0.12, -h2, h2 - 0.1, h2)]:
    tbox('glassg', x0, TOP + 0.9, z0, x1, CEIL, z1, 4, c=False)   # the curtain wall's glass, seen from inside (the facade outside is one-sided)
# the boss's corner office (north-west) and the conference room (north-east): walls with doors on their south side
def room(x0, z0, x1, z1, door, mat, glass, top=CEIL):
    kw = dict(tag='glass' if glass else 'wall', shoot=not glass)
    tbox(mat, x0, TOP, z1 - 0.12, door[0], top, z1, 2, **kw); tbox(mat, door[1], TOP, z1 - 0.12, x1, top, z1, 2, **kw); tbox(mat, door[0], TOP + 2.4, z1 - 0.12, door[1], top, z1, 2, tag='doorhead')
    side = x1 if x0 < 0 else x0
    tbox(mat, side - 0.06, TOP, z0, side + 0.06, top, z1, 2, **kw)
room(-h2, -h2, -7.0, -2.0, (-10.5, -9.0), 'brick', False, PLEN)       # the boss's office (under the drop ceiling)
room(6.0, -h2, h2, -2.0, (7.5, 9.0), 'glassg', True)            # the conference room: glass walls (see-through in the game) with steel frames
for (x0, z0, x1, z1) in [(6.0, -2.12, 6.08, -2.0), (7.42, -2.12, 7.5, -2.0), (9.0, -2.12, 9.08, -2.0), (h2 - 0.08, -2.12, h2, -2.0), (5.94, -h2, 6.06, -h2 + 0.08), (5.94, -2.12, 6.06, -2.0)]:
    tbox('metalcon', x0, TOP, z0, x1, CEIL, z1, 1, c=False)
tbox('metalcon', 6.0, TOP + 2.4, -2.14, h2, TOP + 2.48, -1.98, 1, c=False)
tbox('trimdark', -11.5, TOP, -11.0, -8.0, TOP + 0.78, -9.6, 1, tag='desk')                       # his desk
tbox('trimdark', 7.8, TOP, -10.5, 11.6, TOP + 0.76, -6.5, 1, tag='table')                         # the conference table
# the open-plan floor: rows of desks (cover), south half
for z in (4.0, 8.0):
    for x in (-10.0, -6.0, 6.0, 10.0): tbox('trimdark', x - 1.4, TOP, z - 0.45, x + 1.4, TOP + 0.76, z + 0.45, 1, tag='desk')
for x in (-11.0, 11.0): tbox('trim', x - 0.6, TOP, 0.0, x + 0.6, TOP + 1.5, 1.2, 1, tag='cabinet')
# ceiling lights (and the real lights that follow you at night: levels/city.js)
INT_LAMPS = []
for x in (-8.0, 0.0, 8.0):
    for z in (-9.0, 3.0, 9.0):
        if abs(x) < 6 and -8 < z < 2: continue
        cy = PLEN if (x < -5.2 and z < 0) else CEIL
        tbox('lamp', x - 0.8, cy - 0.06, z - 0.3, x + 0.8, cy, z + 0.3, 1, c=False); INT_LAMPS.append([round(R_(x, z)[0], 2), round(cy - 0.2, 2), round(R_(x, z)[1], 2)])
        tbox('lamp', x - 0.8, 5.94, z - 0.3, x + 0.8, 6.0, z + 0.3, 1, c=False); INT_LAMPS.append([round(R_(x, z)[0], 2), 5.8, round(R_(x, z)[1], 2)])
# ---- John Mcellans' vent (Die Hard): only he fits, crouched (1 m wide, 0.9 m high; standing heroes are 1.7 m). An intake on the plaza by
# the tower's west face; a duct across the back of the lobby into the core; at its end a service ladder up onto lift A's roof (the
# game's link); ride the roof up the shaft to the top floor; out through the shaft wall into the plenum over the boss's office and the
# corridor; a grille in the plenum's floor drops you into the office behind his desk (the guards up there don't know you're there
# until a shot is fired: levels/city.js, mission.js). The ducts are drawn as thin slabs so they read from inside and out.
def duct(x0, x1, z0, z1, y0, h=VH, ends=()):
    for (a, b) in [((x0, y0 - 0.05, z0), (x1, y0, z1)), ((x0, y0 + h, z0), (x1, y0 + h + 0.05, z1))]: tbox('metalcon', a[0], a[1], a[2], b[0], b[1], b[2], 1, tag='duct')
    tbox('metalcon', x0, y0, z0 - 0.05, x1, y0 + h, z0, 1, tag='duct'); tbox('metalcon', x0, y0, z1, x1, y0 + h, z1 + 0.05, 1, tag='duct')
    for x in ends: tbox('metalcon', x - 0.05, y0, z0, x, y0 + h, z1, 1, tag='duct')
duct(-h2 - 2.6, -5.2, VZ0, VZ1, 0.0, ends=(-1.95,))
tbox('metalcon', -5.0, 0.0, VZ0, -2.0, 0.01, VZ1, 1, c=False); duct(-5.0, -2.0, VZ0, VZ1, 0.0, ends=(-1.95,))   # the stretch inside the core
for z in (VZ0 - 0.08, VZ1 + 0.02): tbox('trimdark', -h2 - 2.68, 0.0, z, -h2 - 2.6, VH + 0.08, z + 0.06, 1, c=False)   # the intake's frame on the plaza
for k in range(5): tbox('trimdark', -h2 - 2.66, 0.12 + k * 0.17, VZ0, -h2 - 2.62, 0.16 + k * 0.17, VZ1, 1, c=False)     # its grille (slats: you push past)
for k in range(4): tbox('metalcon', -2.15, 0.2 + k * 0.6, VZ0 + 0.3, -2.05, 0.25 + k * 0.6, VZ1 - 0.3, 1, c=False)      # the ladder's rungs
# the top: a floor from the car's roof to the wall gap, the plenum (floor at PLEN + 0.12, the roof slab above), its grille over the office
tbox('metalcon', -5.2, PLEN + 0.1, -1.4, -3.84, PLEN + 0.15, -0.4, 1, tag='plenum')
tbox('concrete', -h2, PLEN, -h2, -5.2, PLEN + 0.15, -0.1, 3, tag='plenum')               # its floor: the office's and corridor's ceiling underneath
tbox('concrete', -h2, PLEN, -0.1, -5.2, CEIL, 0.0, 2)                                    # its edge over the open plan
HATCH = (-12.0, -12.0)
for k in range(5): tbox('trimdark', HATCH[0] - 0.5, PLEN + 0.15, HATCH[1] - 0.5 + k * 0.24, HATCH[0] + 0.5, PLEN + 0.17, HATCH[1] - 0.44 + k * 0.24, 1, c=False)
for k in range(5): tbox('trimdark', HATCH[0] - 0.5, PLEN - 0.02, HATCH[1] - 0.5 + k * 0.24, HATCH[0] + 0.5, PLEN, HATCH[1] - 0.44 + k * 0.24, 1, c=False)   # (seen from the office)
A_ = lambda x, y, z: [round(R_(x, z)[0], 2), round(y, 2), round(R_(x, z)[1], 2)]
PTS['vent'] = {'intake': A_(-h2 - 2.6, 0, (VZ0 + VZ1) / 2), 'ladder': A_(-2.6, 0, (VZ0 + VZ1) / 2), 'roofDown': A_(-2.5, 2.65, -0.3), 'roofUp': A_(-2.5, TOP + 2.65, -0.3),
               'hatch': A_(HATCH[0], PLEN + 0.15, HATCH[1]), 'office': A_(HATCH[0], TOP, HATCH[1]), 'plen': round(PLEN, 2)}
# ---- the roof: the stair hut (door east), the helipad (south half)
tbox('concrete', -1.2, ROOF, -7.0, 5.8, ROOF + 3.0, -6.8, 2); tbox('concrete', -1.2, ROOF, -3.8, 5.8, ROOF + 3.0, -3.6, 2)
tbox('concrete', -1.2, ROOF, -6.8, -1.0, ROOF + 3.0, -3.8, 2); tbox('concrete', -1.2, ROOF + 3.0, -7.0, 5.8, ROOF + 3.2, -3.6, 2)
tbox('concrete', 5.6, ROOF + 2.4, -6.8, 5.8, ROOF + 3.0, -3.8, 2, tag='doorhead')
pad = R_(0, 6.0); HPAD = [round(pad[0], 2), ROOF, round(pad[1], 2)]
TEXP['helipad'] = None
seg_ = 24; P_, U_ = [], []
for k in range(seg_):
    a0, a1 = 2 * math.pi * k / seg_, 2 * math.pi * (k + 1) / seg_
    P_.append([[pad[0], ROOF + 0.02, pad[1]], [pad[0] + 6 * math.cos(a1), ROOF + 0.02, pad[1] + 6 * math.sin(a1)], [pad[0] + 6 * math.cos(a0), ROOF + 0.02, pad[1] + 6 * math.sin(a0)]])
    U_.append([(0.5, 0.5), (0.5 + 0.5 * math.cos(a1), 0.5 - 0.5 * math.sin(a1)), (0.5 + 0.5 * math.cos(a0), 0.5 - 0.5 * math.sin(a0))])
M('helipad', 'tower').add(np.array(P_), np.tile([0, 1, 0], (seg_, 3, 1)), np.array(U_))
PTS['tower'] = [tx, 0, tz]; PTS['roof'] = [tx, ROOF, tz]; PTS['helipad'] = HPAD; PTS['top'] = TOP; PTS['intLamps'] = INT_LAMPS
# the plaza: paving round the tower
box('concrete', [TOWER[0] - 24, -0.2, TOWER[1] - 24], [TOWER[0] + 24, 0, TOWER[1] + 24], 6, skip=('bottom',), chunk='tower')
# the night materials, on a tiny hidden stand-in (levels/city.js swaps them onto the day nodes at night)
for k, mat in enumerate(('bldg_night', 'facade_night', 'lamp_on')): quad(mat, [k, -50, 0], [k + 0.1, -50, 0], [k + 0.1, -49.9, 0], [k, -49.9, 0], (0, 0), (0.01, 0), (0.01, 0.01), (0, 0.01), chunk='night')

# ---- street lights: a pole on the sidewalk's outer edge every 24 m along every street, the arm over the road
LAMPS = []
def lamp(x, z, ax, az):
    """pole at (x, z), arm reaching (ax, az) towards the road"""
    ch = chunk_of(x, z); h = 7.0
    cyl('pole', [x, 0, z], [x, h, z], 0.09, 8, ch); cyl('pole', [x, h - 0.1, z], [x + ax * 2.2, h + 0.2, z + az * 2.2], 0.06, 6, ch)
    hx, hz = x + ax * 2.3, z + az * 2.3; box('lamp', [hx - 0.32, h - 0.05, hz - 0.18], [hx + 0.32, h + 0.18, hz + 0.18], 1, chunk=ch)
    # the pool of light (night only): a soft disc on the road
    seg = 16; P, U = [], []   # three stacked discs (no texture: the game draws them in one faint see-through colour; stacked, brighter in the middle)
    for r, dy in ((6.0, 0.0), (4.0, 0.01), (2.2, 0.02)):
        for k in range(seg):
            a0, a1 = 2 * math.pi * k / seg, 2 * math.pi * (k + 1) / seg; y = 0.02 - 0.15 + dy
            P.append([[hx, y, hz], [hx + r * math.cos(a1), y, hz + r * math.sin(a1)], [hx + r * math.cos(a0), y, hz + r * math.sin(a0)]])
            U.append([(0.5, 0.5), (0.5, 0.5), (0.5, 0.5)])
    seg = len(P)
    M('pool', ch).add(np.array(P), np.tile([0, 1, 0], (seg, 3, 1)), np.array(U))
    col([x - 0.12, 0, z - 0.12], [x + 0.12, h, z + 0.12], 'pole', walk=False)
    LAMPS.append([round(hx, 2), round(h, 2), round(hz, 2)])
for x in AV:
    for za, zb in zip(ST[:-1], ST[1:]):
        for k in range(4):   # four a block, both sides in turn (every 12 m: the night lit evenly)
            z = za - 15 - 12 * k
            lamp(x - 8.6, z, 1, 0) if (k % 2 == 0) else lamp(x + 8.6, z, -1, 0)
for z in ST:
    for xa, xb in zip(AV[:-1], AV[1:]):
        for k in range(4):
            x = xa + 15 + 12 * k
            lamp(x, z - 8.6, 0, 1) if (k % 2 == 1) else lamp(x, z + 8.6, 0, -1)
for z in (ST[0] + 14, ST[0] + 26): lamp(-8.6 if z < ST[0] + 20 else 8.6, z, 1 if z < ST[0] + 20 else -1, 0)
PTS['lamps'] = LAMPS

# ---- parked cars along the kerbs (the game places You Can't Hide's car pack)
CLEAR = [(4.8, 110.0), (-4.8, 30.0), (30.0, -4.8), (-4.8, -30.0), (45.0, -61.2)]   # kerb gaps where a street hostage's way out crosses (levels/city.js hostageSlots)
clear = lambda x, z: any(math.hypot(x - a, z - b) < 4.2 for a, b in CLEAR)
CARS = []; KINDS = ['compact', 'coupe', 'hatch', 'minivan', 'pickup', 'sedan', 'suv', 'wagon', 'sport']
for x in AV:
    for za, zb in zip(ST[:-1], ST[1:]):
        for side in (-1, 1):
            for k in range(6):
                if rng.random() < 0.45: continue
                z = za - 14 - 7.0 * k; cx = x + side * 4.8
                if clear(cx, z): continue
                CARS.append({'kind': KINDS[int(rng.integers(len(KINDS)))], 'pos': [round(cx, 2), -0.15, round(z, 2)], 'yaw': 0.0 if side > 0 else math.pi})
for z in ST:
    for xa, xb in zip(AV[:-1], AV[1:]):
        for side in (-1, 1):
            for k in range(6):
                if rng.random() < 0.5: continue
                x = xa + 14 + 7.0 * k; cz = z + side * 4.8
                if (z == ST[3] and side < 0 and 18 < x < 50) or clear(x, cz): continue   # the tower plaza's kerb stays clear (the walk to the police line)
                CARS.append({'kind': KINDS[int(rng.integers(len(KINDS)))], 'pos': [round(x, 2), -0.15, round(cz, 2)], 'yaw': math.pi / 2 if side > 0 else -math.pi / 2})
# the far cars (tools/cars_lo.py) baked into the map, a hair smaller than the full ones so a near car's own model hides its far copy
def lo_cars():
    d = open(os.path.join(ROOT, 'static/assets/models/cars_lo.glb'), 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); Bb = d[20 + jl + 8:]
    def acc(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; dt = {5126: np.float32, 5123: np.uint16}[a['componentType']]
        return np.frombuffer(Bb, dt, a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n).astype(float)
    out = {}
    for ki in J['scenes'][0]['nodes']:
        n = J['nodes'][ki]; K = np.array(n['matrix']).reshape(4, 4).T if 'matrix' in n else np.eye(4); ch = J['nodes'][n['children'][0]]; p = J['meshes'][ch['mesh']]['primitives'][0]
        P = acc(p['attributes']['POSITION']) @ K[:3, :3].T + K[:3, 3]; Nn = acc(p['attributes']['NORMAL']) @ K[:3, :3].T; Nn /= np.linalg.norm(Nn, axis=1, keepdims=True) + 1e-9
        I = acc(p['indices']).astype(int).reshape(-1, 3); out[n['name']] = (P[I], Nn[I], acc(p['attributes']['TEXCOORD_0'])[I])
    pd = J['bufferViews'][J['images'][0]['bufferView']]; pal = Image.open(io.BytesIO(Bb[pd.get('byteOffset', 0):pd.get('byteOffset', 0) + pd['byteLength']])).convert('RGB')
    return out, pal
LOCAR, CARPAL = lo_cars()
# (no longer baked: a simplified car bulges out through the full one in places, so the game swaps each car whole: game.js lods)
for c in CARS:   # cars are cover: a box (their own model is drawn by the game)
    x, _, z = c['pos']; along_z = abs(math.sin(c['yaw'])) < 0.5
    hx, hz = (0.95, 2.2) if along_z else (2.2, 0.95); col([x - hx, -0.15, z - hz], [x + hx, 1.35, z + hz], 'car')
PTS['cars'] = CARS

# ---------------------------------------------------------------- textures
TEX = {}
def kt(name, size, tint=None):
    im = Image.open(os.path.join(TEXD, name + '.png')).convert('RGB').resize(size, Image.LANCZOS)
    # our pipelines draw colour only: bake the kit's relief in (its normal map lit from the upper left front, and its ambient occlusion),
    # or its big plain surfaces (the stone trim) read as flat paint
    base = name.replace('_BaseColor', '')
    if os.path.exists(os.path.join(TEXD, base + '_Normal.png')):
        n = np.asarray(Image.open(os.path.join(TEXD, base + '_Normal.png')).convert('RGB').resize(size, Image.LANCZOS), np.float32) / 127.5 - 1
        n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-6; L = np.array([-0.35, 0.45, 0.82]); L /= np.linalg.norm(L)
        sh = (0.62 + 0.38 * np.clip(n @ L, 0, 1)) / (0.62 + 0.38 * L[2])
        if os.path.exists(os.path.join(TEXD, base + '_ORM.png')): sh *= 0.35 + 0.65 * np.asarray(Image.open(os.path.join(TEXD, base + '_ORM.png')).convert('RGB').resize(size, Image.LANCZOS), np.float32)[..., 0] / 255
        im = Image.fromarray(np.clip(np.asarray(im, np.float32) * sh[..., None], 0, 255).astype(np.uint8))
    if tint is not None: im = Image.fromarray(np.clip(np.asarray(im, np.float32) * np.array(tint), 0, 255).astype(np.uint8))
    return im
TEX['asphalt'] = kt('T_Concrete_Asphalt_BaseColor', (1024, 1024)); TEX['metalcon'] = kt('T_MetalConcrete_BaseColor', (512, 512))
TEX['brick'] = kt('T_RedBrick_BaseColor', (512, 512)); TEX['brickpale'] = kt('T_RedBrick_BaseColor', (512, 512), (1.25, 1.18, 1.1))
TEX['trim'] = kt('T_Trim_BaseColor', (512, 512)); TEX['trimdark'] = kt('T_Trim_BaseColor', (256, 256), (0.35, 0.35, 0.37)); TEX['trimgreen'] = kt('T_Trim_BaseColor', (256, 256), (0.45, 0.62, 0.5))
TEX['concrete'] = kt('T_Concrete_BaseColor', (512, 512)); TEX['ornament'] = kt('T_Ornaments_BaseColor', (256, 256)); TEX['marble'] = kt('T_MarbleFloor_BaseColor', (256, 256))
l1, l2 = kt('T_lit_interior_1', (256, 256)), kt('T_lit_interior_2', (256, 256)); strip = Image.new('RGB', (512, 256)); strip.paste(l1, (0, 0)); strip.paste(l2, (256, 0)); TEX['lit'] = strip
TEX['dark'] = kt('T_dark_interior', (128, 128))
dec = Image.open(os.path.join(TEXD, 'T_Street_Decals.png')).convert('RGBA').resize((1024, 1024), Image.LANCZOS)
asp = np.asarray(TEX['asphalt'].resize((1024, 1024)), np.float32); a = np.asarray(dec, np.float32)
TEX['decals'] = dec.convert('RGB')   # painted lines (drawn blended over the road, levels/city.js: their own alpha)
TEX['decals_alpha'] = dec
TEX['carlo'] = CARPAL
hp = Image.new('RGB', (256, 256), (58, 60, 64)); dh = ImageDraw.Draw(hp); dh.ellipse([8, 8, 248, 248], outline=(235, 205, 60), width=10)
dh.rectangle([84, 60, 104, 196], fill=(240, 240, 240)); dh.rectangle([152, 60, 172, 196], fill=(240, 240, 240)); dh.rectangle([104, 118, 152, 138], fill=(240, 240, 240)); TEX['helipad'] = hp
TEX['facade'] = TEXP['facade']; TEX['facade_night'] = TEXP['facade_night']; TEX['bldg'] = DAY; TEX['bldg_night'] = NIGHT
pool = Image.new('RGBA', (128, 128)); pa = np.zeros((128, 128, 4), np.uint8); yy, xx = np.mgrid[0:128, 0:128]; rr = np.hypot(xx - 63.5, yy - 63.5) / 64
pass   # (the pools have no picture: see lamp())
COLOR = {'pole': [0.16, 0.17, 0.18, 1], 'lamp': [0.55, 0.55, 0.52, 1], 'lamp_on': [1, 0.88, 0.6, 1]}
COLOR['pool'] = [1, 0.8, 0.5, 1]; COLOR['glassg'] = [0.55, 0.68, 0.75, 1]   # the pools of light, glass: the game swaps in see-through materials
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'city_sets.py')).read())   # stage 3: the club, the police station, the marina

# ---------------------------------------------------------------- height field: sidewalks at 0, roads 0.15 m down
CELL = 0.5; MX = (X0 - 60, X1 + 4); MZ = (Z0 - 4, SOUTH_END + 4)
gx = np.arange(MX[0], MX[1] + CELL, CELL); gz = np.arange(MZ[0], MZ[1] + CELL, CELL); GX, GZ = np.meshgrid(gx + CELL / 2, gz + CELL / 2)
HGT = np.zeros(GX.shape)
for (x0, z0, x1, z1) in ROADS: HGT[(GX >= x0) & (GX < x1) & (GZ >= z0) & (GZ < z1)] = -0.15
for f in HF_EDITS: f(GX, GZ, HGT)

# ---------------------------------------------------------------- write the glb
def write_glb(path, items, prefix):
    global blob, views, accs, meshes, nodes, mats, imgs, texs, MATI
    blob = bytearray(); views, accs, meshes, nodes, mats, imgs, texs = [], [], [], [], [], [], []; MATI = {}
    def view(data, target=None):
        while len(blob) % 4: blob.append(0)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
    def put(arr, typ, comp=5126, target=34962):
        a = {'bufferView': view(arr.tobytes(), target), 'componentType': comp, 'count': (len(arr) if typ != 'SCALAR' else arr.size), 'type': typ}
        if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    def material(name):
        if name in MATI: return MATI[name]
        if name in COLOR: mats.append({'name': 'ct-' + name, 'pbrMetallicRoughness': {'baseColorFactor': COLOR[name], 'metallicFactor': 0, 'roughnessFactor': 0.6}})
        else:
            im = TEX['decals_alpha'] if name == 'decals' else TEX[name]; b2 = io.BytesIO()
            if im.mode == 'RGBA': im.save(b2, 'PNG'); mime = 'image/png'
            else: im.save(b2, 'JPEG', quality=86); mime = 'image/jpeg'
            imgs.append({'bufferView': view(b2.getvalue()), 'mimeType': mime}); texs.append({'source': len(imgs) - 1, 'sampler': 0})
            m = {'name': 'ct-' + name, 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(texs) - 1}, 'metallicFactor': 0, 'roughnessFactor': 1}}
            if name in ('decals', 'pool'): m['alphaMode'] = 'BLEND'
            mats.append(m)
        MATI[name] = len(mats) - 1; return MATI[name]
    total = 0; stats = {}
    for (mat, ch), m in sorted(items.items(), key=lambda kv: (kv[0][0], str(kv[0][1]))):
        if not m.P: continue
        P = np.concatenate(m.P).reshape(-1, 3).astype(np.float32); N = np.concatenate(m.N).reshape(-1, 3).astype(np.float32); U = np.concatenate(m.U).reshape(-1, 2).astype(np.float32)
        # weld identical corners (smaller buffers)
        key = np.c_[np.round(P / 1e-3), np.round(N * 100), np.round(U * 1e3)].astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        P, N, U = P[first], N[first], U[first]; I = inv.ravel().astype(np.uint32)
        for s in range(0, len(I), 3 * 21000):   # 16-bit indices: split big meshes
            Is = I[s:s + 3 * 21000]; used, li = np.unique(Is, return_inverse=True)
            prim = {'attributes': {'POSITION': put(P[used], 'VEC3'), 'NORMAL': put(N[used], 'VEC3'), 'TEXCOORD_0': put(U[used], 'VEC2')}, 'indices': put(li.astype(np.uint16 if len(used) < 65536 else np.uint32), 'SCALAR', 5123 if len(used) < 65536 else 5125, 34963), 'material': material(mat)}
            meshes.append({'primitives': [prim]}); nodes.append({'name': f'ct-{mat}-{ch}', 'mesh': len(meshes) - 1})
        total += len(I) // 3; stats[mat] = stats.get(mat, 0) + len(I) // 3
    G = {'asset': {'version': '2.0', 'generator': 'tools/city_make.py', 'extras': {'source': 'Downtown City MegaKit (Standard) by Quaternius, CC0'}},
         'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'materials': mats, 'textures': texs, 'images': imgs, 'samplers': [{}], 'accessors': accs, 'bufferViews': views}
    while len(blob) % 4: blob.append(0)
    G['buffers'] = [{'byteLength': len(blob)}]
    js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(os.path.join(ROOT, path), 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
    texel = sum((TEX['decals_alpha'] if k == 'decals' else TEX[k]).size[0] * (TEX['decals_alpha'] if k == 'decals' else TEX[k]).size[1] for k in MATI if k in TEX)
    print(path, len(blob) // 1024, 'KB,', total, 'triangles,', len(meshes), 'meshes; texels', round(texel / 1e6, 2), 'M')
    print('  by material', {k: v for k, v in sorted(stats.items(), key=lambda kv: -kv[1])})
write_glb('static/assets/city.glb', {k: v for k, v in MESH.items() if not str(k[1]).startswith('bld-')}, 'ct')
write_glb('static/assets/city_bld.glb', {k: v for k, v in MESH.items() if str(k[1]).startswith('bld-')}, 'ct')
hf = np.where(np.isnan(HGT), -32768, np.round(np.nan_to_num(HGT) / 0.01)).astype(np.int16)   # NaN: no ground (the water)
open(os.path.join(ROOT, 'static/assets/city_height.bin'), 'wb').write(b'HFLD' + struct.pack('<ffff', MX[0], MZ[0], CELL, 0.01) + struct.pack('<ii', len(gx), len(gz)) + hf.tobytes())
r3 = lambda v: round(float(v), 3)
def jsv(v):
    if isinstance(v, dict): return '{ ' + ', '.join(f'{k}: {jsv(x)}' for k, x in v.items()) + ' }'
    if isinstance(v, (list, tuple)): return '[' + ', '.join(jsv(x) for x in v) + ']'
    if isinstance(v, bool): return 'true' if v else 'false'
    if isinstance(v, (int, np.integer)): return str(int(v))
    if isinstance(v, (float, np.floating)): s = repr(r3(v)); return s[:-2] if s.endswith('.0') else s
    return json.dumps(v)
PTS['buildings'] = BLDS
with open(os.path.join(ROOT, 'js/game/levels/city_layout.js'), 'w') as f:
    f.write('// Generated by tools/city_make.py: do not edit. Colliders [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot] and named points\n// of the city (metres; x east, z south; sidewalks at y 0, roads at -0.15).\n')
    f.write('export const COLLIDERS = [\n' + ',\n'.join('  ' + jsv(c) for c in COL) + '];\n')
    f.write('export const P = {\n' + ',\n'.join(f'  {k}: {jsv(v)}' for k, v in PTS.items()) + '};\n')
print('layout:', len(COL), 'colliders,', len(PTS), 'points,', len(LAMPS), 'lamps,', len(CARS), 'cars')
