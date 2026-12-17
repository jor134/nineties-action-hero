# Mission 05: FUTURE CITY. The map: "Future City" by golukumar (Sketchfab, Standard licence), scaled up 28 times to a compact
# downtown of ten towers (the tallest 80 m, the curved landmark among them), its streets, plazas, tube bridge and street furniture.
#   Plan: x east, z south, y up, metres; the model's own origin (its plazas run x -97..97, z -83..94).
# Every tower has two levels of detail (game.js lodTick, the level's lodBoxes): its own model within LOD_NEAR metres of its walls
# ('fc-near-<id>-...'), and beyond that a few blocks of the same outline with its facades baked onto them as pictures
# ('fc-far-<id>-...', drawn here from the model: the walls looked at square on, the roofs from above). The model's 1.28 M triangles
# would be far too many to draw at once on the headset; any three towers at a time are fine. The landmark's own model (466 k) is
# simplified (tools/qem.c) to about 130 k; the park benches (26 k each) are replaced; the ground's surface is a baked picture on a
# flat plane, its raised parts (lights, signs, the metro entrances) kept. Every flat colour of the model sits in one small palette
# texture, so a tower is a few draws, not forty.
# Writes:
#   static/assets/futurecity.glb          the map (ground, streets, the towers' far versions, our pavilions, the lift and deck)
#   static/assets/futurecity_near_a.glb, _near_b.glb   the towers' full models (two files: a Worker serves 25 MiB at most)
#   static/assets/futurecity_height.bin   the ground (flat; HFLD, as dam_height.bin)
#   js/game/levels/futurecity_layout.js   colliders (turned boxes along the towers' walls, boxes) and named points
# usage: python3 tools/futurecity_make.py future_city.glb
import sys, io, json, struct, math, os, re, subprocess
import numpy as np
import cv2
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = sys.argv[1]
S = 28.0                     # the model's metres to ours ("compact": 196 m across)
LOD_NEAR = 30.0              # metres from a tower's walls to its full model (Jordan, 17 Dec)
FAR_PXM = 8.0                # the baked facades: pixels per metre
TMP = '/tmp/fc_make'; os.makedirs(TMP, exist_ok=True)
TOOLS = os.path.dirname(os.path.abspath(__file__))
for exe, src in (('qem', 'qem.c'), ('ortho_bake', 'ortho_bake.c')):
    if not os.path.exists(os.path.join(TMP, exe)): subprocess.run(['gcc', '-O2', '-o', os.path.join(TMP, exe), os.path.join(TOOLS, src), '-lm'], check=True)

# ---------------------------------------------------------------- the source: indexed primitives in world space, by top group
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
ROOTN = [i for i, n in enumerate(NODES) if n.get('name') == 'GLTF_SceneRootNode_6'][0]
TOP = {}
def walk(i, t):
    TOP[i] = t
    for c in NODES[i].get('children', []): walk(c, t)
for c in NODES[ROOTN]['children']: walk(c, NODES[c].get('name', '?'))
MATS = J['materials']
class Prim:
    def __init__(s, mat, V, N, I): s.mat, s.V, s.N, s.I = mat, V, N, I
    def tris(s): return s.V[s.I]
SRCG = {}
for i, n in enumerate(NODES):
    if 'mesh' not in n: continue
    M = wm(i); R = M[:3, :3]; Rn = np.linalg.inv(R).T
    for p in J['meshes'][n['mesh']]['primitives']:
        if p.get('mode', 4) != 4 or 'indices' not in p: continue
        V = (acc(p['attributes']['POSITION']).astype(float) @ R.T + M[:3, 3]) * S
        N = acc(p['attributes']['NORMAL']).astype(float) @ Rn.T; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
        I = acc(p['indices']).reshape(-1, 3).astype(np.int64)
        if np.linalg.det(R) < 0: I = I[:, ::-1]
        SRCG.setdefault(TOP.get(i, '?'), []).append(Prim(MATS[p['material']]['name'], V, N, I))

def bid_of(top):
    m = re.match(r'Building_(\d)_', top)
    if m: return 'b' + m.group(1)
    if top.startswith('building_11'): return 'lm'
    if top.startswith(('frame05', 'Object137', 'Object138', 'glass05', 'Cylinder47', 'Box488', 'Line249', 'Line250', 'Line251', 'Line252')): return 'b9'
    return None
GROUND_TOPS = ('Pavements', 'Base_2', 'Arrows', 'Markings', 'markings', 'Object117', 'Object118')
BLDS = {}; GROUND = []; PROPS = []; BENCHES = []
for top, prims in SRCG.items():
    b = bid_of(top)
    if b == 'lm': continue   # (17 Dec, Jordan: the model's curved landmark was glitchy and walk-through: ours stands in its place)
    if b: BLDS.setdefault(b, []).extend(prims)
    elif 'bench' in top: BENCHES.append(np.concatenate([p.tris().reshape(-1, 3) for p in prims]))
    elif top.startswith(GROUND_TOPS): GROUND.extend(prims)
    else: PROPS.append((top, prims))

# ---------------------------------------------------------------- colours: one palette texture for every flat colour
def mat_color(name):
    m = next(x for x in MATS if x['name'] == name); c = np.array(m.get('pbrMetallicRoughness', {}).get('baseColorFactor', [.8, .8, .8, 1])[:3], float)
    e = m.get('emissiveFactor')
    if e and max(e) > 0.05: c = np.maximum(c, np.array(e) * 0.85)      # signs, lamps: their glow as their colour
    if name.startswith('glass'): c = np.maximum(c, [0.05, 0.075, 0.09])  # glass drawn opaque (no blending on the headset)
    return c
PAL_N = 8; PAL_C = 16                    # 8 x 8 cells of 16 px: a 128 px texture
PAL = {}; PAL_IMG = np.zeros((PAL_N * PAL_C, PAL_N * PAL_C, 3), np.uint8)
def mkey(name):
    """which of the map's palette materials a source colour goes in, by how it shines in the model: 'glow-rrggbb' (lights and
    signs: game.js lights them in that colour), 'gloss' (glass, polished white panels: roughness 0.2 or less), 'satin', 'pal' (matte)"""
    m = next(x for x in MATS if x['name'] == name); r = m.get('pbrMetallicRoughness', {}).get('roughnessFactor', 1.0); e = m.get('emissiveFactor')
    if e and max(e) > 0.05: return 'glow-%02x%02x%02x' % tuple(int(round(v * 255)) for v in np.clip(e, 0, 1))
    if name.startswith('glass') or r <= 0.2: return 'gloss'
    return 'satin' if r <= 0.45 else 'pal'
def pal_uv(name):
    if name not in PAL:
        k = len(PAL); assert k < PAL_N * PAL_N; PAL[name] = k
        r, c = divmod(k, PAL_N); PAL_IMG[r * PAL_C:(r + 1) * PAL_C, c * PAL_C:(c + 1) * PAL_C] = np.clip(mat_color(name) ** (1 / 2.2) * 255, 0, 255)
    r, c = divmod(PAL[name], PAL_N); return ((c + 0.5) / PAL_N, (r + 0.5) / PAL_N)
# palette colours are stored as sRGB (the model's factors are linear)

# ---------------------------------------------------------------- output: indexed meshes by (material, node name)
OUT = {}   # (material, node) -> list of (V, N, U, I)
def emit(mat, node, V, N, U, I): OUT.setdefault((mat, node), []).append((np.asarray(V, np.float32), np.asarray(N, np.float32), np.asarray(U, np.float32), np.asarray(I, np.int64)))
def emit_soup(mat, node, T, U=None, crease=35.0):
    """triangles (n, 3, 3) -> indexed, welded where the faces meet at less than `crease` degrees (smooth there, hard edges kept)"""
    T = np.asarray(T, float); n = len(T)
    if not n: return
    fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); fa = np.linalg.norm(fn, axis=1); ok = fa > 1e-10; T, fn, fa = T[ok], fn[ok], fa[ok]
    fn /= fa[:, None]; n = len(T)
    if U is None: U = np.zeros((n, 3, 2))
    else: U = np.asarray(U, float)[ok]
    P = T.reshape(-1, 3); key = np.round(P / 1e-3).astype(np.int64); _, pid = np.unique(key, axis=0, return_inverse=True); pid = pid.ravel()
    # group corners by position, then by normal (a 64-way direction bucket); smooth within, hard across
    cn = np.repeat(fn, 3, 0); dirk = np.round(cn * 2).astype(np.int64)   # coarse: faces within ~30 degrees share a bucket
    k2 = np.c_[pid, dirk, np.round(U.reshape(-1, 2) * 4096).astype(np.int64)]
    _, vid, inv = np.unique(k2, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    Nacc = np.zeros((len(vid), 3)); np.add.at(Nacc, inv, cn * np.repeat(fa, 3)[:, None]); Nacc /= np.linalg.norm(Nacc, axis=1, keepdims=True) + 1e-12
    emit(mat, node, P[vid], Nacc, U.reshape(-1, 2)[vid], inv.reshape(-1, 3))
def emit_prim(node, p, uv=None):
    U = np.tile(pal_uv(p.mat), (len(p.V), 1)) if uv is None else uv
    emit(mkey(p.mat), node, p.V, p.N, U, p.I)

FACE_OUT = os.path.join(TMP, 'face_out')
if not os.path.exists(FACE_OUT): subprocess.run(['gcc', '-O3', '-o', FACE_OUT, os.path.join(TOOLS, 'face_out.c'), '-lm'], check=True)
def faced(items):
    """items [(source material, triangles)] of one object, turned so the headset (which draws one side) sees what the model meant:
    the model is drawn double-sided on Sketchfab; tools/face_out.c says, per triangle, keep, flip, or draw both ways (thin sheets)"""
    T = np.concatenate([t for _, t in items]).astype(np.float32)
    with open(TMP + '/fo_i.bin', 'wb') as f: f.write(struct.pack('<i', len(T))); f.write(T.tobytes())
    subprocess.run([FACE_OUT, TMP + '/fo_i.bin', TMP + '/fo_o.bin'], check=True)
    fl = np.frombuffer(open(TMP + '/fo_o.bin', 'rb').read(), np.uint8); out = []; k = 0
    for m, t in items:
        f = fl[k:k + len(t)]; k += len(t); t = np.array(t, float)
        t[f == 1] = t[f == 1][:, ::-1]
        out.append((m, np.concatenate([t, t[f == 2][:, ::-1]])))
    FACED[0] += int((fl == 1).sum()); FACED[1] += int((fl == 2).sum())
    return out
FACED = [0, 0]
def emit_obj(node, items, split=False):
    """an object's pieces (source material, triangles) in the palette, faced right"""
    for m, T in faced(items):
        if len(T): (emit_split if split else emit_soup)(mkey(m), node, *pal_soup(m, T))
def qem_soup(T, ratio):
    V, inv = np.unique(np.round(T.reshape(-1, 3), 4), axis=0, return_inverse=True); I = inv.reshape(-1, 3).astype(np.int32)
    I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    if len(I) < 300 or ratio >= 1: return V[I]
    with open(TMP + '/qi.bin', 'wb') as f: f.write(struct.pack('<ii', len(V), len(I))); f.write(V.astype(np.float64).tobytes()); f.write(I.tobytes())
    subprocess.run([TMP + '/qem', TMP + '/qi.bin', TMP + '/qo.bin', str(max(60, int(len(I) * ratio)))], check=True, capture_output=True)
    q = open(TMP + '/qo.bin', 'rb').read(); nv, nt = struct.unpack('<ii', q[:8])
    V2 = np.frombuffer(q, np.float64, nv * 3, 8).reshape(-1, 3); I2 = np.frombuffer(q, np.int32, nt * 3, 8 + nv * 24).reshape(-1, 3)
    return V2[I2]

def bake(T, cols, o, u, v, dd, px, W, H, dmin=-1e9, dmax=1e9):
    """orthographic flat-colour picture of triangles T (tools/ortho_bake.c): RGB image, depth along dd"""
    with open(TMP + '/bi.bin', 'wb') as f:
        f.write(struct.pack('<i', len(T))); f.write(np.asarray(T, np.float32).tobytes()); f.write(np.asarray(cols, np.uint8).tobytes())
        for a in (o, u, v, dd): f.write(np.asarray(a, np.float32).tobytes())
        f.write(struct.pack('<fiiff', px, W, H, dmin, dmax))
    subprocess.run([TMP + '/ortho_bake', TMP + '/bi.bin', TMP + '/bo.bin'], check=True)
    r = open(TMP + '/bo.bin', 'rb').read()
    return np.frombuffer(r, np.uint8, W * H * 3).reshape(H, W, 3).copy(), np.frombuffer(r, np.float32, W * H, W * H * 3).reshape(H, W).copy()
def soup_cols(prims, light=None):
    """every triangle's colour (sRGB bytes); light: shade by a direction (for pictures seen without the engine's light)"""
    T = np.concatenate([p.tris() for p in prims]); C = np.concatenate([np.tile(mat_color(p.mat), (len(p.I), 1)) for p in prims])
    if light is not None:
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        C = C * (0.7 + 0.3 * np.abs(n @ light))[:, None]
    return T, np.clip(C ** (1 / 2.2) * 255, 0, 255).astype(np.uint8)

# ---------------------------------------------------------------- the towers' far versions: stepped blocks, facades baked
CELL = 0.5
def rects(mask):
    """greedy rectangles covering a boolean grid: [(r0, c0, r1, c1)] (end exclusive)"""
    m = mask.copy(); out = []; H, W = m.shape
    for r in range(H):
        c = 0
        while c < W:
            if not m[r, c]: c += 1; continue
            c1 = c
            while c1 < W and m[r, c1]: c1 += 1
            r1 = r + 1
            while r1 < H and m[r1, c:c1].all(): r1 += 1
            m[r:r1, c:c1] = False; out.append((r, c, r1, c1)); c = c1
    return out
def levels_of(h):
    """the heights a tower's blocks step at: its roofs' heights, merged within 2.5 m, at most 9"""
    v = np.round(h).astype(int); cnt = np.bincount(v - v.min()); hs = np.nonzero(cnt >= max(12, 0.01 * len(v)))[0] + v.min()
    hs = sorted(set(hs.tolist()) | {int(round(h.max()))}); L = []
    for x in hs:
        if L and x - L[-1][-1] <= 2.5: L[-1].append(x)
        else: L.append([x])
    lv = [max(g) for g in L if max(g) >= 2.0]
    while len(lv) > 9:   # drop the step that covers the fewest cells
        sc = [(np.sum((h >= a - 1) & (h < (lv[i + 1] if i + 1 < len(lv) else 1e9) - 1)), i) for i, a in enumerate(lv[:-1])]
        lv.pop(min(sc)[1])
    return lv
TILES = []      # pictures for the far atlas: (name, image)
FAR = {}        # bid -> {'walls': [(p0, p1, y0, y1, tile)], 'roofs': [(x0, z0, x1, z1, y, roof tile, image box)], 'box': ...}
COLL_OBB, COLL_BOX = [], []
def far_tower(bid, prims):
    T, C = soup_cols(prims)
    mn, mx = T.reshape(-1, 3).min(0), T.reshape(-1, 3).max(0); x0, z0 = mn[0] - 2, mn[2] - 2; x1, z1 = mx[0] + 2, mx[2] + 2; ytop = mx[1] + 5
    W, H = int(math.ceil((x1 - x0) / CELL)), int(math.ceil((z1 - z0) / CELL))
    _, Z = bake(T, C, (x0, ytop, z0 + H * CELL), (1, 0, 0), (0, 0, -1), (0, -1, 0), CELL, W, H)
    h = np.where(Z > 1e29, -99, ytop - Z)
    cellxz = lambda r, c: (x0 + c * CELL, z0 + r * CELL)            # a cell's corner (row r = z, col c = x)
    bm = h > 1.5
    lv = levels_of(h[bm]); F = {'walls': [], 'roofs': [], 'levels': lv}
    q = np.full(h.shape, -1)
    for k, L in enumerate(lv): q[bm & (h >= L - 1.0)] = k
    q[bm & (q < 0)] = 0
    k_open = np.ones((3, 3), np.uint8)
    masks = []
    for k in range(len(lv)):
        m = (q >= k).astype(np.uint8); m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, k_open), cv2.MORPH_OPEN, k_open); masks.append(m)
    for k, L in enumerate(lv):
        y0 = lv[k - 1] if k else 0.0; m = masks[k]
        cs, _ = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        for c in cs:
            if cv2.contourArea(c) < 6: continue
            a = cv2.approxPolyDP(c, 1.6, True).reshape(-1, 2)
            if len(a) < 3: continue
            pts = [np.array(cellxz(r + 0.5, cc + 0.5)) for cc, r in a]
            for i in range(len(pts)):
                p0, p1 = pts[i], pts[(i + 1) % len(pts)]; e = p1 - p0; Lw = float(np.linalg.norm(e))
                if Lw < 0.3: continue
                dr = e / Lw; nrm = np.array([dr[1], -dr[0]]); mid = (p0 + p1) / 2
                def inside(p):
                    cc = int((p[0] - x0) / CELL); rr = int((p[1] - z0) / CELL)
                    return 0 <= rr < m.shape[0] and 0 <= cc < m.shape[1] and m[rr, cc]
                if inside(mid + nrm * 0.8) and not inside(mid - nrm * 0.8): nrm = -nrm
                # the wall's picture: looking at it square on from 2 m outside, 6 m deep
                Wp, Hp = max(2, int(math.ceil(Lw * FAR_PXM))), max(2, int(math.ceil((L - y0) * FAR_PXM)))
                o = np.array([p0[0] + nrm[0] * 2, y0, p0[1] + nrm[1] * 2]); img, dz = bake(T, C, o, (dr[0], 0, dr[1]), (0, 1, 0), (-nrm[0], 0, -nrm[1]), 1 / FAR_PXM, Wp, Hp, 0, 8)
                hole = dz > 1e29; deep = np.clip((dz - 2.0) / 5.0, 0, 0.45); img = (img * (1 - deep[..., None])).astype(np.uint8)
                img[hole] = (46, 52, 58)
                TILES.append((f'{bid}w{len(TILES)}', img)); F['walls'].append((p0, p1, y0, L, len(TILES) - 1, nrm))
                c_ = mid - nrm * 0.15
                COLL_OBB.append([c_[0], c_[1], Lw / 2 + 0.1, 0.15, math.atan2(dr[1], dr[0]), y0, L, 'wall', False, True, True])
    # roofs: from above, a picture of the whole tower; each step's roof is the cells at that step and no higher
    Wr, Hr = int(math.ceil((x1 - x0) * FAR_PXM)), int(math.ceil((z1 - z0) * FAR_PXM))
    rimg, _ = bake(T, C, (x0, ytop, z0 + Hr / FAR_PXM), (1, 0, 0), (0, 0, -1), (0, -1, 0), 1 / FAR_PXM, Wr, Hr)
    TILES.append((f'{bid}roof', rimg)); rt = len(TILES) - 1
    for k, L in enumerate(lv):
        top = masks[k].astype(bool) & ~(masks[k + 1].astype(bool) if k + 1 < len(lv) else np.zeros(masks[k].shape, bool))
        for r0, c0, r1, c1 in rects(top):
            a = cellxz(r0, c0); b = cellxz(r1, c1)
            F['roofs'].append((a[0], a[1], b[0], b[1], L, rt, (x0, z0, Wr / FAR_PXM, Hr / FAR_PXM)))
            if L <= 16: COLL_BOX.append([a[0], L - 0.5, a[1], b[0], L, b[1], 'roof', True, True, True])
    F['box'] = [float(mn[0]), float(mn[2]), float(mx[0]), float(mx[2])]; F['top'] = float(mx[1])
    FAR[bid] = F
    print(f'  {bid}: levels {lv}, {len(F["walls"])} walls, {len(F["roofs"])} roof pieces', flush=True)

def pack(tiles, width=4096, pad=2):
    """shelf packing, tallest first: {index: (x, y)}, height used"""
    order = sorted(range(len(tiles)), key=lambda i: -tiles[i][1].shape[0]); pos = {}; x = y = sh = 0
    for i in order:
        h, w = tiles[i][1].shape[:2]
        if w + pad > width: raise SystemExit(f'tile {tiles[i][0]} too wide ({w})')
        if x + w + pad > width: y += sh + pad; x = 0; sh = 0
        pos[i] = (x, y); x += w + pad; sh = max(sh, h)
    return pos, y + sh

# ---------------------------------------------------------------- build everything
CHUNK = 66.0   # the ground and street furniture in 3 x 3 pieces (the headset skips what's behind you)
def chunk_of(x, z): return f'{int(np.clip((x + 100) // CHUNK, 0, 2))}{int(np.clip((z + 100) // CHUNK, 0, 2))}'
def emit_split(mat, base, T, U=None):
    """a soup cut into the chunks its triangles' centres are in"""
    T = np.asarray(T); c = T.mean(1); ks = np.array([chunk_of(x, z) for x, _, z in c])
    for k in sorted(set(ks)): emit_soup(mat, f'{base}-{k}', T[ks == k], None if U is None else np.asarray(U)[ks == k])
def outward(T, c):
    """triangles turned to face away from point c"""
    T = np.array(T, float); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); f = ((T.mean(1) - c) * n).sum(1) < 0; T[f] = T[f][:, ::-1]; return T
def pal_soup(mat_name, T): return T, np.tile(pal_uv(mat_name), (len(T), 3, 1))

print('towers, far:', flush=True)
for bid in sorted(BLDS): far_tower(bid, BLDS[bid])
pos, AH = pack(TILES); AH = 1 << int(math.ceil(math.log2(max(AH, 64)))); AW = 4096
ATLAS = np.zeros((AH, AW, 3), np.uint8) + 40
for i, (nm, im) in enumerate(TILES):
    x, y = pos[i]; h, w = im.shape[:2]; ATLAS[y:y + h, x:x + w] = im
    ATLAS[y:y + h, max(0, x - 1)] = im[:, 0]; ATLAS[y:y + h, min(AW - 1, x + w)] = im[:, -1]; ATLAS[max(0, y - 1), x:x + w] = im[0]; ATLAS[min(AH - 1, y + h), x:x + w] = im[-1]
def tile_uv(i, fu, fv):
    """fu, fv in 0..1 across tile i (fv 0 at its top row)"""
    x, y = pos[i]; h, w = TILES[i][1].shape[:2]
    return ((x + 0.5 + fu * (w - 1)) / AW, (y + 0.5 + fv * (h - 1)) / AH)
print(f'far atlas {AW} x {AH}', flush=True)
for bid, F in FAR.items():
    T, U = [], []
    for p0, p1, y0, y1, ti, nrm in F['walls']:
        a = [p0[0], y0, p0[1]]; b = [p1[0], y0, p1[1]]; c = [p1[0], y1, p1[1]]; dd = [p0[0], y1, p0[1]]
        ua, ub, uc, ud = tile_uv(ti, 0, 1), tile_uv(ti, 1, 1), tile_uv(ti, 1, 0), tile_uv(ti, 0, 0)
        tw, uw = [[a, c, b], [a, dd, c]], [[ua, uc, ub], [ua, ud, uc]]
        if np.cross(np.subtract(c, a), np.subtract(b, a)) @ [nrm[0], 0, nrm[1]] < 0: tw = [[x, z, y] for x, y, z in tw]; uw = [[x, z, y] for x, y, z in uw]
        T += tw; U += uw
    for xa, za, xb, zb, y, ti, (rx, rz, rw, rh) in F['roofs']:
        f = lambda x, z: tile_uv(ti, (x - rx) / rw, (z - rz) / rh)
        P = [[xa, y, za], [xb, y, za], [xb, y, zb], [xa, y, zb]]; Q = [f(xa, za), f(xb, za), f(xb, zb), f(xa, zb)]
        T += [[P[0], P[2], P[1]], [P[0], P[3], P[2]]]; U += [[Q[0], Q[2], Q[1]], [Q[0], Q[3], Q[2]]]
    T = np.array(T, float); U = np.array(U, float)
    # outward: walls' normals away from the tower's middle line of that wall's level; roofs up
    emit_soup('far', f'fc-far-{bid}', T, U)

print('towers, near:', flush=True)
for bid in sorted(BLDS):
    emit_obj(f'fc-near-{bid}', [(p.mat, p.tris()) for p in BLDS[bid]])
print(f'  faced: {FACED[0]} triangles turned round, {FACED[1]} drawn both ways', flush=True)

print('ground, street furniture:', flush=True)
GX0, GX1, GZ0, GZ1 = -97.0, 97.0, -83.0, 89.0      # the plazas' slab (its edge drops 2.3 m: a railing keeps you on it)
GPXM = 6.0
gT, gC = soup_cols(GROUND)
GW, GH = int((GX1 - GX0) * GPXM), int((GZ1 - GZ0) * GPXM)
gimg, gz = bake(gT, gC, (GX0, 0.4, GZ1), (1, 0, 0), (0, 0, -1), (0, -1, 0), 1 / GPXM, GW, GH, 0, 0.75)
pave = np.median(gimg[gz < 1e29].reshape(-1, 3), 0).astype(np.uint8); gimg[gz > 1e29] = pave    # the sunken channels filled in
GROUND_IMG = gimg
n = 6
for i in range(n):
    for j in range(n):
        xa, xb = GX0 + (GX1 - GX0) * i / n, GX0 + (GX1 - GX0) * (i + 1) / n; za, zb = GZ0 + (GZ1 - GZ0) * j / n, GZ0 + (GZ1 - GZ0) * (j + 1) / n
        uv = lambda x, z: ((x - GX0) / (GX1 - GX0), (z - GZ0) / (GZ1 - GZ0))
        P = [[xa, 0, za], [xb, 0, za], [xb, 0, zb], [xa, 0, zb]]
        emit_soup('ground', f'fc-ground-{chunk_of((xa + xb) / 2, (za + zb) / 2)}', [[P[0], P[2], P[1]], [P[0], P[3], P[2]]], [[uv(xa, za), uv(xb, zb), uv(xb, za)], [uv(xa, za), uv(xa, zb), uv(xb, zb)]])
# the slab's edge: a kerb you see over the drop
GROUND_RAISED = {'9___Defaultds': 0.35, 'conc1': 0.35}
for p in GROUND:
    T = p.tris(); hi = T[:, :, 1].max(1) > 0.35
    if not hi.any(): continue
    T = T[hi]; T = qem_soup(T, GROUND_RAISED.get(p.mat, 1.0)) if p.mat in GROUND_RAISED else T
    emit_obj('fc-street', [(p.mat, T)], split=True)
for top, prims in PROPS:
    r = 0.3 if top.startswith('Canopy') else 1.0
    emit_obj('fc-street', [(p.mat, qem_soup(p.tris(), r) if r < 1 else p.tris()) for p in prims], split=True)
for bp in BENCHES:   # each a long concrete bench (the model's were 26 k triangles each)
    mn, mx = bp.min(0), bp.max(0); cx, cz = (mn[0] + mx[0]) / 2, (mn[2] + mx[2]) / 2; ax = mx[0] - mn[0] >= mx[2] - mn[2]
    hl = ((mx[0] - mn[0]) if ax else (mx[2] - mn[2])) / 2; hw = 0.3
    ex, ez = (hl, hw) if ax else (hw, hl)
    for (y0, y1, sx, sz) in ((0, 0.42, 0.9, 0.7), (0.42, 0.5, 1.0, 1.0)):
        a0, a1, b0, b1 = cx - ex * sx, cx + ex * sx, cz - ez * sz, cz + ez * sz
        V = [[a0, y0, b0], [a1, y0, b0], [a1, y0, b1], [a0, y0, b1], [a0, y1, b0], [a1, y1, b0], [a1, y1, b1], [a0, y1, b1]]
        F = [(4, 6, 5), (4, 7, 6), (0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5), (2, 3, 7), (2, 7, 6), (3, 0, 4), (3, 4, 7)]
        emit_split(mkey('conc1'), 'fc-street', *pal_soup('conc1', outward(np.array([[V[a], V[b], V[c]] for a, b, c in F], float), [cx, (y0 + y1) / 2, cz])))
    COLL_BOX.append([cx - ex, 0, cz - ez, cx + ex, 0.5, cz + ez, 'bench', True, True, True])

# ---------------------------------------------------------------- our own buildings: glass pavilions, the landmark's lift and sky deck
COL3 = lambda a, b, tag='wall', walk=True, solid=True, shoot=True: COLL_BOX.append([min(a[0], b[0]), min(a[1], b[1]), min(a[2], b[2]), max(a[0], b[0]), max(a[1], b[1]), max(a[2], b[2]), tag, walk, solid, shoot])
def pbox(mat, a, b, node='fc-ours', skip=(), col=None):
    """a box in a palette colour (faces out), optionally its collider (col: tag)"""
    x0, y0, z0 = a; x1, y1, z1 = b
    V = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]
    F = {'bottom': [(0, 2, 1), (0, 3, 2)], 'top': [(4, 5, 6), (4, 6, 7)], 'nz': [(0, 1, 5), (0, 5, 4)], 'px': [(1, 2, 6), (1, 6, 5)], 'pz': [(2, 3, 7), (2, 7, 6)], 'nx': [(3, 0, 4), (3, 4, 7)]}
    T = [[V[i], V[j], V[k]] for f, L in F.items() if f not in skip for i, j, k in L]
    if T: emit_split(mkey(mat), node, *pal_soup(mat, outward(T, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2])))
    if col: COL3(a, b, col)
def pane(mat, a, b, node='fc-ours'):
    """a thin vertical panel seen from both sides: a box 6 cm thick"""
    pbox(mat, a, b, node)
OURS = {}   # named points of our buildings
FL_H = 3.6
def pavilion(name, cx, cz, w=18.0, d=12.0, floors=3, open_side='pz', door_sides=('nz', 'pz'), seed=0):
    """a glass pavilion: floors at 0, 3.6, 7.2..., a switchback stair in its west end, glass walls, doors on the ground floor and on
    every upper floor a wide opening onto a balcony on open_side (where a flier gets in); the roof flat (a flier can land there)"""
    rng = np.random.default_rng(seed); x0, x1, z0, z1 = cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2; node = f'fc-ours-{name}'
    FL = [k * FL_H for k in range(floors)]; ROOF = floors * FL_H
    # stair core: two lanes along z in the west end; flight up +z in lane A, landing, back -z in lane B
    LW = 1.2; sa0 = x0 + 0.3; sb0 = sa0 + LW; S0 = z0 + 1.4; STEPS = 9; TR = 0.3; RISE = FL_H / (2 * STEPS); LAND = 1.4
    # the hole in each slab over the stairs: a hair inside them, so the slab meets the top step (17 Dec: a 5 cm gap there was a
    # drop the walker refused, and nobody got past the first floor)
    open_x = (sa0 + 0.02, sb0 + LW - 0.02); open_z = (S0 + 0.02, S0 + STEPS * TR + LAND - 0.02)
    pts = {'floors': FL, 'roof': ROOF, 'box': [x0, z0, x1, z1]}
    for k, y in enumerate(FL + [ROOF]):
        t = 0.3
        if k == 0:
            pbox('conc', [x0, -0.02, z0], [x1, 0.02, z1], node)   # the ground floor's floor
        else:
            # the slab, with a hole over the stairs below (except the roof: closed)
            if k < floors:
                parts = [([x0, z0], [x1, open_z[0]]), ([x0, open_z[1]], [x1, z1]), ([open_x[1], open_z[0]], [x1, open_z[1]]), ([x0, open_z[0]], [open_x[0], open_z[1]])]
            else: parts = [([x0, z0], [x1, z1])]
            for (a, b) in parts:
                if b[0] - a[0] < 0.05 or b[1] - a[1] < 0.05: continue
                pbox('conc' if k < floors else 'conc1', [a[0], y - t, a[1]], [b[0], y, b[1]], node, col='floor')
        if k == floors:   # the roof's parapet: knee high
            for (a, b) in (([x0, z0], [x1, z0 + 0.25]), ([x0, z1 - 0.25], [x1, z1]), ([x0, z0], [x0 + 0.25, z1]), ([x1 - 0.25, z0], [x1, z1])):
                pbox('conc1', [a[0], y, a[1]], [b[0], y + 0.6, b[1]], node, col='parapet')
            continue
        # glass walls of this storey, with the openings
        top = y + FL_H - 0.3
        sides = {'nz': ((x0, z0), (x1, z0)), 'pz': ((x0, z1), (x1, z1)), 'nx': ((x0, z0), (x0, z1)), 'px': ((x1, z0), (x1, z1))}
        for sd, (a, b) in sides.items():
            L = math.hypot(b[0] - a[0], b[1] - a[1]); gaps = []
            if k == 0 and sd in door_sides: gaps = [(L / 2 + 2, 3.0)]
            if k > 0 and sd == open_side: gaps = [(L / 2 + 2, 6.0)]
            cuts = [0.0]
            for c, gw in gaps: cuts += [c - gw / 2, c + gw / 2]
            cuts.append(L); segs = [(cuts[i], cuts[i + 1]) for i in range(0, len(cuts), 2)]
            ax = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
            for s0, s1 in segs:
                if s1 - s0 < 0.1: continue
                p0 = (a[0] + ax[0] * s0, a[1] + ax[1] * s0); p1 = (a[0] + ax[0] * s1, a[1] + ax[1] * s1)
                lo = [min(p0[0], p1[0]) - 0.04, y, min(p0[1], p1[1]) - 0.04]; hi = [max(p0[0], p1[0]) + 0.04, top, max(p0[1], p1[1]) + 0.04]
                pbox('glass_3', lo, hi, node, col='glass')
                for f in np.arange(s0, s1 + 0.01, 3.0):   # mullions
                    q = (a[0] + ax[0] * f, a[1] + ax[1] * f); pbox('metal_chr', [q[0] - 0.08, y, q[1] - 0.08], [q[0] + 0.08, top, q[1] + 0.08], node)
            for c, gw in gaps:   # a header over each opening
                q0 = (a[0] + ax[0] * (c - gw / 2), a[1] + ax[1] * (c - gw / 2)); q1 = (a[0] + ax[0] * (c + gw / 2), a[1] + ax[1] * (c + gw / 2))
                pbox('conc1', [min(q0[0], q1[0]) - 0.1, top - 0.5 if k == 0 else top - 0.3, min(q0[1], q1[1]) - 0.1], [max(q0[0], q1[0]) + 0.1, top + 0.3, max(q0[1], q1[1]) + 0.1], node)
            if k > 0 and sd == open_side:   # the balcony outside the opening: 2 m deep, a rail at 1.1 m
                c, gw = gaps[0]; q0 = np.array(a) + np.array(ax) * (c - gw / 2 - 1); q1 = np.array(a) + np.array(ax) * (c + gw / 2 + 1)
                out = {'nz': (0, -1), 'pz': (0, 1), 'nx': (-1, 0), 'px': (1, 0)}[sd]; o2 = np.array(out) * 2.0
                lo = np.minimum(q0, q1 + o2); hi = np.maximum(q0, q1 + o2)
                pbox('conc1', [lo[0], y - 0.3, lo[1]], [hi[0], y, hi[1]], node, col='floor')
                e0 = q0 + o2; e1 = q1 + o2; lo = np.minimum(e0, e1) - 0.05; hi = np.maximum(e0, e1) + 0.05
                pbox('glass_2', [lo[0], y, lo[1]], [hi[0], y + 1.0, hi[1]], node, col='rail'); pbox('metal_chr', [lo[0], y + 1.0, lo[1]], [hi[0], y + 1.08, hi[1]], node)
                for e in (q0, q1):
                    f0 = np.minimum(e, e + o2) - 0.05; f1 = np.maximum(e, e + o2) + 0.05
                    pbox('glass_2', [f0[0], y, f0[1]], [f1[0], y + 1.0, f1[1]], node, col='rail')
                pts.setdefault('balconies', []).append([float((q0[0] + q1[0]) / 2 + o2[0] / 2), y, float((q0[1] + q1[1]) / 2 + o2[1] / 2)])
        # columns at the corners
        for (qx, qz) in ((x0, z0), (x1, z0), (x0, z1), (x1, z1)): pbox('conc1', [qx - 0.3, y, qz - 0.3], [qx + 0.3, y + FL_H, qz + 0.3], node, col='column')
        # the stairs up from this storey (not from the top one)
        if k < floors - 1:
            for j in range(STEPS):
                ya = y + (j + 1) * RISE
                pbox('Material_010', [sa0, ya - 0.25, S0 + j * TR], [sa0 + LW, ya, S0 + (j + 1) * TR], node, col='stairs')
            pbox('Material_010', [sa0, y + STEPS * RISE - 0.25, S0 + STEPS * TR], [sb0 + LW, y + STEPS * RISE, S0 + STEPS * TR + LAND], node, col='stairs')
            for j in range(STEPS):
                ya = y + STEPS * RISE + (j + 1) * RISE; zz = S0 + STEPS * TR - (j + 1) * TR
                pbox('Material_010', [sb0, ya - 0.25, zz], [sb0 + LW, ya, zz + TR], node, col='stairs')
            pbox('metal_chr', [sb0 - 0.04, y, S0], [sb0 + 0.04, y + FL_H, S0 + STEPS * TR], node, col='rail')   # between the lanes
        # cover: desks and partitions, kept off the stairs, the corridor along the stairs' side (z0), the aisle from the doors and the
        # balcony's opening (the hostages' way out, mission stage 2) and the hostage's spot at the east end
        dx_ = x0 + w / 2 + 2
        for _ in range(6):
            for _try in range(40):
                ox = rng.uniform(open_x[1] + 1.5, x1 - 2.0); oz = rng.uniform(S0 + 1.6, z1 - 1.5)
                if abs(ox - dx_) < 2.6: continue
                if ox > x1 - 4.2 and abs(oz - cz) < 2.0: continue
                break
            else: continue
            if rng.random() < 0.6:
                pbox('Material_008', [ox - 0.8, y, oz - 0.4], [ox + 0.8, y + 0.75, oz + 0.4], node, col='desk')
            else:
                pbox('light_b', [ox - 1.0, y, oz - 0.06], [ox + 1.0, y + 1.5, oz + 0.06], node, col='partition')
    dz_out = 1 if 'pz' in door_sides else -1
    pts['door'] = [x0 + w / 2 + 2, 0, z1 + 1.0] if 'pz' in door_sides else [x0 + w / 2 + 2, 0, z0 - 1.0]
    pts['inside'] = [[x0 + w / 2 + 2, y, cz] for y in FL]
    pts['stairs'] = [sa0 + LW / 2, S0 - 0.5]
    # a hostage's spot on each upper floor (the east end), and his way out: to the corridor, down every flight, out of the door
    xa_, xb_ = sa0 + LW / 2, sb0 + LW / 2; doorx = x0 + w / 2 + 2
    pts['hostage'] = [[x1 - 2.2, y, cz] for y in FL[1:]]
    def way_down(k):
        y = FL[k]; path = [[x1 - 3.4, y, cz], [doorx, y, cz], [doorx, y, S0 - 0.45], [xb_, y, S0 - 0.45]]
        for j in range(k, 0, -1):
            yt, yb = FL[j], FL[j - 1]
            path += [[xb_, yt, S0 + 0.2], [xb_, yb + 1.8, S0 + STEPS * TR + LAND / 2], [xa_, yb + 1.8, S0 + STEPS * TR + LAND / 2], [xa_, yb, S0 - 0.45]]
            if j > 1: path += [[xb_, yb, S0 - 0.45]]
        door_z = z1 if dz_out > 0 else z0
        path += [[doorx, 0, S0 - 0.45], [doorx, 0, door_z - dz_out * 1.0], [doorx, 0, door_z + dz_out * 2.5]]
        return [[round(float(v), 3) for v in q] for q in path]
    pts['down'] = [way_down(k) for k in range(1, floors)]
    OURS[name] = pts
PAV = [('nw', -72.0, -64.0, 'pz', 1), ('sw', -66.0, 68.0, 'nz', 2), ('mn', 6.0, -71.0, 'pz', 3), ('ms', 23.0, 68.0, 'nz', 4), ('se', 70.0, 72.0, 'nz', 5)]
for nm, cx, cz, side, sd in PAV: pavilion(nm, cx, cz, open_side=side, seed=sd)
# the landmark: a glass lift up its west face to a sky deck over its top (the boss fight and the chopper)
DECK_Y = 80.6; DECK = (49.5, -31.0, 68.5, -9.0)    # x0, z0, x1, z1
pbox('conc1', [DECK[0], DECK_Y - 0.8, DECK[1]], [DECK[2], DECK_Y, DECK[3]], 'fc-ours-deck', col='floor')
for (a, b) in (([DECK[0], DECK[1]], [DECK[2], DECK[1] + 0.3]), ([DECK[0], DECK[3] - 0.3], [DECK[2], DECK[3]]), ([DECK[0], DECK[1]], [DECK[0] + 0.3, -21.4]), ([DECK[0], -18.6], [DECK[0] + 0.3, DECK[3]]), ([DECK[2] - 0.3, DECK[1]], [DECK[2], DECK[3]])):   # (a gap on the west side: the bridge from the lift)
    pbox('glass_2', [a[0], DECK_Y, a[1]], [b[0], DECK_Y + 0.5, b[1]], 'fc-ours-deck', col='parapet')
# the landmark (17 Dec: ours, in place of the model's): a twisting glass tower, nineteen floors each turned 3 degrees on the one below,
# white slabs between, a cyan light band every fourth; solid to walk and shoot against; the sky deck on its top
TWX, TWZ = (DECK[0] + DECK[2]) / 2, (DECK[1] + DECK[3]) / 2; TW_R = 8.6; TW_FL = 4.2; TW_N = 19
def octo(cx, cz, r, ang):
    return [(cx + r * math.cos(ang + k * math.pi / 4 + math.pi / 8), cz + r * math.sin(ang + k * math.pi / 4 + math.pi / 8)) for k in range(8)]
def prism(mat, pts, y0, y1, node):
    """a closed upright prism over a convex outline, faces out"""
    c = np.mean(pts, 0); T = []
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        T += [[[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]]], [[a[0], y0, a[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]]]
        T += [[[c[0], y1, c[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]], [[c[0], y0, c[1]], [a[0], y0, a[1]], [b[0], y0, b[1]]]]
    emit_split(mkey(mat), node, *pal_soup(mat, outward(T, [c[0], (y0 + y1) / 2, c[1]])))
for f in range(TW_N):
    y = f * TW_FL; ang = math.radians(3.0 * f)
    prism('glass_3', octo(TWX, TWZ, TW_R, ang), y + 0.5, y + TW_FL, 'fc-ours-tower')
    prism('light_a1' if f % 4 == 3 else 'conc1', octo(TWX, TWZ, TW_R + 0.7, ang), y, y + 0.5, 'fc-ours-tower')
    for k in range(8):   # mullions at the corners
        q = octo(TWX, TWZ, TW_R + 0.05, ang)[k]; pbox('metal_chr', [q[0] - 0.12, y + 0.5, q[1] - 0.12], [q[0] + 0.12, y + TW_FL, q[1] + 0.12], 'fc-ours-tower')
    for k in range(2):   # its collider: two squares turned 45 degrees apart (the octagon)
        COLL_OBB.append([TWX, TWZ, TW_R + 0.7, TW_R + 0.7, ang + k * math.pi / 4 + math.pi / 8, y, y + TW_FL, 'tower', False, True, True])
pbox('conc1', [TWX - 4, TW_N * TW_FL, TWZ - 4], [TWX + 4, DECK_Y - 0.8, TWZ + 4], 'fc-ours-tower', col='wall')   # the crown under the deck
OURS['tower'] = {'box': [TWX - TW_R - 1, TWZ - TW_R - 1, TWX + TW_R + 1, TWZ + TW_R + 1], 'top': DECK_Y}
HP = ((DECK[0] + DECK[2]) / 2, (DECK[1] + DECK[3]) / 2)   # the helipad's H
for (a, b) in (((-2.5, -3), (-1.7, 3)), ((1.7, -3), (2.5, 3)), ((-1.7, -0.4), (1.7, 0.4))):
    pbox('light_a1', [HP[0] + a[0], DECK_Y, HP[1] + a[1]], [HP[0] + b[0], DECK_Y + 0.02, HP[1] + b[1]], 'fc-ours-deck')
LIFT_X = 46.5; LIFT_Z = -20.0; LW2 = 1.6
for yy in (0.0, DECK_Y - 0.8):   # the car's two stops: a glass shaft between, a lobby box at the bottom
    pass
for (dx, dz) in ((-LW2, -LW2), (LW2, -LW2), (-LW2, LW2), (LW2, LW2)): pbox('metal_chr', [LIFT_X + dx - 0.12, 0, LIFT_Z + dz - 0.12], [LIFT_X + dx + 0.12, DECK_Y + 2.5, LIFT_Z + dz + 0.12], 'fc-ours-lift')
for yy in np.arange(3.0, DECK_Y, 6.0): pbox('metal_chr', [LIFT_X - LW2, yy, LIFT_Z - LW2], [LIFT_X + LW2, yy + 0.15, LIFT_Z + LW2], 'fc-ours-lift', skip=('top', 'bottom'))
pbox('conc1', [LIFT_X - LW2 - 0.3, DECK_Y + 2.5, LIFT_Z - LW2 - 0.3], [LIFT_X + LW2 + 0.3, DECK_Y + 3.0, LIFT_Z + LW2 + 0.3], 'fc-ours-lift')
pbox('conc1', [LIFT_X - LW2, DECK_Y - 0.8, LIFT_Z - 1.4], [DECK[0], DECK_Y, LIFT_Z + 1.4], 'fc-ours-lift', col='floor')   # the car's landing at the top and a bridge to the deck (17 Dec: the car's spot had no floor: you dropped back to the street)
for sd in (-1, 1): pbox('glass_2', [LIFT_X - LW2, DECK_Y, LIFT_Z + sd * 1.4 - 0.05], [DECK[0], DECK_Y + 1.0, LIFT_Z + sd * 1.4 + 0.05], 'fc-ours-lift', col='rail')
pbox('light_a1', [LIFT_X - 1.2, 0.0, LIFT_Z - 1.2], [LIFT_X + 1.2, 0.05, LIFT_Z + 1.2], 'fc-ours-lift')
COL3([LIFT_X - LW2, 0, LIFT_Z + LW2 - 0.1], [LIFT_X + LW2, 2.6, LIFT_Z + LW2 + 0.1], 'liftwall'); COL3([LIFT_X - LW2, 0, LIFT_Z - LW2 - 0.1], [LIFT_X + LW2, 2.6, LIFT_Z - LW2 + 0.1], 'liftwall')
OURS['deck'] = {'y': DECK_Y, 'box': list(DECK), 'pad': [HP[0], DECK_Y, HP[1]]}
OURS['lift'] = {'down': [LIFT_X, 0.0, LIFT_Z], 'up': [LIFT_X, DECK_Y, LIFT_Z], 'half': [1.2, 1.2]}

# ---------------------------------------------------------------- hover cars (tools/fcar_make.py; the game draws them, near and far)
# parked along the avenues' kerbs, a few stopped askew in the lanes (abandoned when it started), a few in the plazas: cover
CAR_W, CAR_L, CAR_H = 3.03, 3.4, 1.39       # the car (its top: 0.35 m hover + 1.04)
PAINTS = ['maroon', 'graphite', 'black', 'pearl', 'teal']
crng = np.random.default_rng(20261217); CARS = []
PROP_BOX = []
for top, prims in PROPS:
    if top.startswith(('Street_l', 'Traffic', 'road_sign', 'Group084', 'Canopy')):
        Q = np.concatenate([p.V for p in prims]); PROP_BOX.append((Q[:, 0].min(), Q[:, 2].min(), Q[:, 0].max(), Q[:, 2].max()))
def car_ok(x, z):
    if any(b[0] - 2.2 < x < b[2] + 2.2 and b[1] - 2.2 < z < b[3] + 2.2 for b in PROP_BOX): return False
    if x < -78 and abs(z) < 10: return False                     # the start
    for o in OURS.values():
        b = o.get('box')
        if b and b[0] - 3 < x < b[2] + 3 and b[1] - 3 < z < b[3] + 3: return False
    if abs(x - OURS['lift']['down'][0]) < 6 and abs(z - OURS['lift']['down'][2]) < 6: return False
    return all((x - c['pos'][0]) ** 2 + (z - c['pos'][2]) ** 2 > 4.6 ** 2 for c in CARS)
def car(x, z, yaw):
    if not car_ok(x, z): return
    CARS.append({'kind': PAINTS[len(CARS) % len(PAINTS)], 'pos': [r3(x), 0.0, r3(z)], 'yaw': r3(yaw)})
    COLL_OBB.append([x, z, CAR_L / 2, CAR_W / 2, math.atan2(math.cos(yaw), math.sin(yaw)), 0, CAR_H, 'car', False, True, True])
r3 = lambda v: round(float(v), 3)
# the east-west avenue (z -2..7): kerb lanes z -0.6 (westbound) and 5.6 (eastbound), skipping the crossings
for x in np.arange(-74, 26, 7.5):
    if -44 < x < -24: continue
    j = crng.random()
    if j < 0.35: car(x + crng.uniform(-1, 1), -0.4, -math.pi / 2 + crng.uniform(-0.08, 0.08))
    elif j < 0.7: car(x + crng.uniform(-1, 1), 5.4, math.pi / 2 + crng.uniform(-0.08, 0.08))
    elif j < 0.85: car(x, 2.5 + crng.uniform(-1, 1), crng.uniform(-math.pi, math.pi))          # stopped askew
# the two north-south avenues (x -38.5..-29 under the tube bridge, x 29..39): kerb lanes
for (xa, xb) in ((-37.0, -30.6), (30.6, 37.6)):
    for z in np.arange(-78, 86, 7.5):
        if -10 < z < 14: continue
        j = crng.random()
        if j < 0.33: car(xa, z + crng.uniform(-1, 1), math.pi + crng.uniform(-0.08, 0.08))
        elif j < 0.66: car(xb, z + crng.uniform(-1, 1), crng.uniform(-0.08, 0.08))
        elif j < 0.8: car((xa + xb) / 2, z, crng.uniform(-math.pi, math.pi))
# in the plazas: by the pavilions' doors, and round the landmark's foot
for nm in ('nw', 'sw', 'mn', 'ms', 'se'):
    dx, _, dz = OURS[nm]['door']; side = 1 if dz > OURS[nm]['box'][3] else -1
    car(dx - 6, dz + side * 5, crng.uniform(-math.pi, math.pi)); car(dx + 7, dz + side * 4, crng.uniform(-math.pi, math.pi))
for (x, z) in ((44, 8), (52, 30), (78, 0), (80, -20), (44, -40)): car(x, z, crng.uniform(-math.pi, math.pi))
print('hover cars:', len(CARS))

# ---------------------------------------------------------------- cover in the plazas and on the avenues (mission stage 2)
# concrete barriers, planters and stacked cases, where the ground is open: not on a building, prop, car, the pavilions' doors and
# balconies, the start or the lift; 7 m apart at least
occT, occC = soup_cols([p for ps in BLDS.values() for p in ps] + [p for _, ps in PROPS for p in ps])
OC = 0.5; OW, OH = int((GX1 - GX0) / OC), int((GZ1 - GZ0) / OC)
_, ozd = bake(occT, occC, (GX0, 120.0, GZ1), (1, 0, 0), (0, 0, -1), (0, -1, 0), OC, OW, OH)
occ = (120.0 - ozd) > 0.4
occ = cv2.dilate(occ.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0     # 1.5 m clear of anything standing
def open_at(x, z):
    c, r = int((x - GX0) / OC), int((z - GZ0) / OC)
    return 0 <= r < OH and 0 <= c < OW and not occ[r, c]
COVER = []
def cover_ok(x, z):
    if not (GX0 + 4 < x < GX1 - 4 and GZ0 + 4 < z < GZ1 - 4) or not open_at(x, z): return False
    if x < -76 and abs(z) < 12: return False
    for o in OURS.values():
        b = o.get('box')
        if b and b[0] - 4 < x < b[2] + 4 and b[1] - 4 < z < b[3] + 4: return False
    if abs(x - OURS['lift']['down'][0]) < 7 and abs(z - OURS['lift']['down'][2]) < 7: return False
    if any((x - c['pos'][0]) ** 2 + (z - c['pos'][2]) ** 2 < 4.5 ** 2 for c in CARS): return False
    return all((x - c[0]) ** 2 + (z - c[1]) ** 2 > 7.0 ** 2 for c in COVER)
vrng = np.random.default_rng(5)
for _ in range(4000):
    if len(COVER) >= 46: break
    x, z = vrng.uniform(GX0, GX1), vrng.uniform(GZ0, GZ1)
    if not cover_ok(x, z): continue
    kind = ('barrier', 'planter', 'cases')[len(COVER) % 3]; a = vrng.uniform(0, math.pi); COVER.append((x, z, kind, a))
for x, z, kind, a in COVER:
    ca, sa = math.cos(a), math.sin(a)
    def turned(mat, hx, hz, y0, y1, col=True):
        V = []
        for (px, pz) in ((-hx, -hz), (hx, -hz), (hx, hz), (-hx, hz)): V.append([x + px * ca - pz * sa, z + px * sa + pz * ca])
        B_ = [[V[0][0], y0, V[0][1]], [V[1][0], y0, V[1][1]], [V[2][0], y0, V[2][1]], [V[3][0], y0, V[3][1]]]; T_ = [[q[0], y1, q[2]] for q in B_]
        F = [[T_[0], T_[1], T_[2]], [T_[0], T_[2], T_[3]]]
        for i in range(4): j = (i + 1) % 4; F += [[B_[i], B_[j], T_[j]], [B_[i], T_[j], T_[i]]]
        emit_split(mkey(mat), 'fc-street', *pal_soup(mat, outward(F, [x, (y0 + y1) / 2, z])))
        if col: COLL_OBB.append([x, z, hx, hz, a, y0, y1, 'cover', False, True, True])
    if kind == 'barrier':     # a jersey barrier: 3 m long, waist high, a cyan stripe
        turned('conc1', 1.5, 0.3, 0, 0.95); turned('Material_009', 1.52, 0.31, 0.62, 0.7, col=False)
    elif kind == 'planter':   # a raised planter with a low hedge
        turned('3___Default', 1.0, 1.0, 0, 0.75); turned('green', 0.85, 0.85, 0.75, 1.2, col=False); COLL_OBB[-1:] = COLL_OBB[-1:]
    else:                     # stacked cases
        turned('1___Default', 0.7, 0.55, 0, 1.0); turned('1___Default', 0.5, 0.45, 1.0, 1.7)
print('cover:', len(COVER))
PTS_COVER = [[r3(x), r3(z), kind] for x, z, kind, a in COVER]

# the slab's edge: a waist-high glass railing all round (and a wall you can't climb or shoot through... you can shoot over it)
RAIL_H = 1.1
for (a, b) in [((GX0, GZ0), (GX1, GZ0)), ((GX1, GZ0), (GX1, GZ1)), ((GX1, GZ1), (GX0, GZ1)), ((GX0, GZ1), (GX0, GZ0))]:
    a, b = np.array(a), np.array(b); e = b - a; L = np.linalg.norm(e); dr = e / L; mid = (a + b) / 2
    P = [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], RAIL_H, b[1]], [a[0], RAIL_H, a[1]]]
    for c in (np.array([mid[0], 0.5, mid[1]]) * 0.9, np.array([mid[0], 0.5, mid[1]]) * 1.1):   # both faces
        emit_split(mkey('glass_2'), 'fc-street', *pal_soup('glass_2', outward([[P[0], P[1], P[2]], [P[0], P[2], P[3]]], c)))
    Q = [[a[0], RAIL_H, a[1]], [b[0], RAIL_H, b[1]], [b[0], RAIL_H + 0.06, b[1]], [a[0], RAIL_H + 0.06, a[1]]]
    for c in (np.array([mid[0], RAIL_H, mid[1]]) * 0.9, np.array([mid[0], RAIL_H, mid[1]]) * 1.1):
        emit_split(mkey('metal_chr'), 'fc-street', *pal_soup('metal_chr', outward([[Q[0], Q[1], Q[2]], [Q[0], Q[2], Q[3]]], c)))
    COLL_OBB.append([mid[0], mid[1], L / 2 + 0.3, 0.15, math.atan2(dr[1], dr[0]), 0, 6, 'edge', False, True, False])

# ---------------------------------------------------------------- write the glb
def write_glb(path, keep=lambda node: True):
    blob = bytearray(); views, accs, meshes, nodes, mats, imgs, texs = [], [], [], [], [], [], []; MATI = {}
    def view(data, target=None):
        while len(blob) % 4: blob.append(0)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
    def put(arr, typ, comp=5126, target=34962):
        a = {'bufferView': view(arr.tobytes(), target), 'componentType': comp, 'count': (len(arr) if typ != 'SCALAR' else arr.size), 'type': typ}
        if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    PICS = {'pal': (Image.fromarray(PAL_IMG), 'PNG'), 'far': (Image.fromarray(ATLAS), 'JPEG'), 'ground': (Image.fromarray(GROUND_IMG), 'JPEG')}
    TEXI = {}
    def texture(key):
        if key not in TEXI:
            im, fmt = PICS[key]; b2 = io.BytesIO(); im.save(b2, fmt, **({'quality': 88} if fmt == 'JPEG' else {}))
            imgs.append({'bufferView': view(b2.getvalue()), 'mimeType': 'image/' + fmt.lower()}); texs.append({'source': len(imgs) - 1, 'sampler': 0}); TEXI[key] = len(texs) - 1
        return TEXI[key]
    def material(name):
        """'fc-<name>': the palette's materials (pal, satin, gloss, glow-rrggbb) share its one texture; game.js fcShine sets their shine"""
        if name in MATI: return MATI[name]
        tk = 'pal' if name in ('pal', 'satin', 'gloss') or name.startswith('glow-') else name
        mats.append({'name': 'fc-' + name, 'pbrMetallicRoughness': {'baseColorTexture': {'index': texture(tk)}, 'metallicFactor': 0, 'roughnessFactor': 0.8}})
        MATI[name] = len(mats) - 1; return MATI[name]
    total = 0; stats = {}
    for (mat, node), parts in sorted(OUT.items()):
        if not keep(node): continue
        off = 0; Vs, Ns, Us, Is = [], [], [], []
        for V, N, U, I in parts: Vs.append(V); Ns.append(N); Us.append(U); Is.append(I + off); off += len(V)
        V = np.concatenate(Vs).astype(np.float32); N = np.concatenate(Ns).astype(np.float32); U = np.concatenate(Us).astype(np.float32); I = np.concatenate(Is)
        if not len(I): continue
        k = 0; TRI = 20000
        for s in range(0, len(I), TRI):
            Is_ = I[s:s + TRI]; used, li = np.unique(Is_, return_inverse=True)
            prim = {'attributes': {'POSITION': put(V[used], 'VEC3'), 'NORMAL': put(N[used], 'VEC3'), 'TEXCOORD_0': put(U[used], 'VEC2')},
                    'indices': put(li.reshape(-1).astype(np.uint16), 'SCALAR', 5123, 34963), 'material': material(mat)}
            meshes.append({'primitives': [prim]}); nodes.append({'name': f'{node}-{mat}-{k}', 'mesh': len(meshes) - 1}); k += 1
        total += len(I); grp = node.split('-')[1] + ('-' + node.split('-')[2] if node.startswith(('fc-near', 'fc-far')) else ''); stats[grp] = stats.get(grp, 0) + len(I)
    G = {'asset': {'version': '2.0', 'generator': 'tools/futurecity_make.py', 'extras': {'source': '"Future City" by golukumar (Sketchfab Standard licence), scaled, simplified and baked in tools/futurecity_make.py'}},
         'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'materials': mats, 'textures': texs, 'images': imgs, 'samplers': [{}], 'accessors': accs, 'bufferViews': views}
    while len(blob) % 4: blob.append(0)
    G['buffers'] = [{'byteLength': len(blob)}]
    js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(os.path.join(ROOT, path), 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
    texel = sum(PICS[k][0].size[0] * PICS[k][0].size[1] for k in TEXI)
    print(path, len(blob) // 1024, 'KB,', total, 'triangles,', len(meshes), 'meshes; texels', round(texel / 1e6, 2), 'M')
    print('  by part', {k: v for k, v in sorted(stats.items())})
# Cloudflare serves files of up to 25 MiB: the towers' full models go in two files of their own, placed by the level as props
NEAR_A = ('b1', 'b6', 'b7', 'b8', 'b9')
is_near = lambda n: n.startswith('fc-near-')
write_glb('static/assets/futurecity.glb', lambda n: not is_near(n))
write_glb('static/assets/futurecity_near_a.glb', lambda n: is_near(n) and n.split('-')[2] in NEAR_A)
write_glb('static/assets/futurecity_near_b.glb', lambda n: is_near(n) and n.split('-')[2] not in NEAR_A)
for f in ('futurecity.glb', 'futurecity_near_a.glb', 'futurecity_near_b.glb'):
    mb = os.path.getsize(os.path.join(ROOT, 'static/assets', f)) / 2 ** 20; assert mb < 24, f'{f}: {mb:.1f} MiB, over the 25 MiB a Worker serves'

# ---------------------------------------------------------------- height field (flat), layout
HCELL = 1.0; HX = (-104.0, 104.0); HZ = (-90.0, 96.0)
hx = np.arange(HX[0], HX[1] + HCELL, HCELL); hz = np.arange(HZ[0], HZ[1] + HCELL, HCELL)
hf = np.zeros((len(hz), len(hx)), np.int16)
open(os.path.join(ROOT, 'static/assets/futurecity_height.bin'), 'wb').write(b'HFLD' + struct.pack('<ffff', HX[0], HZ[0], HCELL, 0.01) + struct.pack('<ii', len(hx), len(hz)) + hf.tobytes())
r3 = lambda v: round(float(v), 3)
def jsv(v):
    if isinstance(v, dict): return '{ ' + ', '.join(f'{k}: {jsv(x)}' for k, x in v.items()) + ' }'
    if isinstance(v, (list, tuple)): return '[' + ', '.join(jsv(x) for x in v) + ']'
    if isinstance(v, (bool, np.bool_)): return 'true' if v else 'false'
    if isinstance(v, (int, np.integer)): return str(int(v))
    if isinstance(v, (float, np.floating)): s = repr(r3(v)); return s[:-2] if s.endswith('.0') else s
    return json.dumps(v)
LAMPS = []   # the night's lights (game.js cityLamps: the four nearest you are real lights): the street lights' heads, the pavilions' floors
for top, prims in PROPS:
    if top.startswith('Street_l'):
        Q = np.concatenate([p.V for p in prims]); LAMPS.append([r3((Q[:, 0].min() + Q[:, 0].max()) / 2), r3(Q[:, 1].max() - 0.4), r3((Q[:, 2].min() + Q[:, 2].max()) / 2)])
INT_LAMPS = [[r3(q[0]), r3(q[1] + 3.0), r3(q[2])] for o in OURS.values() if o.get('floors') for q in o['inside']]
PTS = {'lamps': LAMPS, 'intLamps': INT_LAMPS, 'cars': CARS, 'cover': PTS_COVER, 'ours': OURS, 'slab': [GX0, GZ0, GX1, GZ1], 'lodNear': LOD_NEAR, 'lodBoxes': {b: [r3(x) for x in F['box']] for b, F in sorted(FAR.items())},
       'tops': {b: r3(F['top']) for b, F in sorted(FAR.items())}}
with open(os.path.join(ROOT, 'js/game/levels/futurecity_layout.js'), 'w') as f:
    f.write('// Generated by tools/futurecity_make.py: do not edit. Colliders and named points of the future city (metres; x east, z south, y up).\n'
            '//   COLLIDERS [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot]   OBBS [x, z, half along, half across, angle (radians), y0, y1, tag, walk, solid, shoot] (world.js addObb)\n')
    f.write('export const COLLIDERS = [\n' + ',\n'.join('  ' + jsv([*map(r3, c[:6]), *c[6:]]) for c in COLL_BOX) + '];\n')
    f.write('export const OBBS = [\n' + ',\n'.join('  ' + jsv([*map(r3, c[:7]), *c[7:]]) for c in COLL_OBB) + '];\n')
    f.write('export const P = {\n' + ',\n'.join(f'  {k}: {jsv(v)}' for k, v in PTS.items()) + '};\n')
print('layout:', len(COLL_BOX), 'boxes,', len(COLL_OBB), 'turned boxes')
