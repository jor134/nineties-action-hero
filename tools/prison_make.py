# Mission 04: THE PRISON. A round Bentham panopticon taken over by Castor Trays (a rogue general until 17 Dec): he planted bombs, opened every cell and
# armed the prisoners. You go in at the ground-floor entrance and fight up floor by floor to the roof, where he waits.
# The building's shell comes from "Panopticon: A Round Prison" by Myles Zhang (Sketchfab, Standard licence): its outer wall (with
# its windows and their bars) and its arcade of cell fronts. The model is an architectural cutaway, half a building: each half is
# turned 180 degrees to make the whole. Everything else is ours: the cells, galleries, stairs, the inspection tower, the roof with
# its walkway and parapet (the boss fight), the yard and its wall, the textures (drawn here: brick, whitewash, slate, iron...).
#   Plan: centre (0, 0); x east, z south, y up, metres. 24 bays of cells round the outside (15 degrees each), centred on 0, 15, 30...
#   degrees (angle from +x toward +z: 90 is south, 270 north). Floors at LV; a gallery round each upper floor; the entrance is the
#   south bay on the ground floor; the stairs alternate north/south bays so every floor is crossed half way round.
# Writes:
#   static/assets/prison.glb           the map: nodes 'pr-<material>-<chunk>' (the quarter it's in, so the headset culls behind you)
#   static/assets/prison_height.bin    the ground (flat; HFLD, as dam_height.bin)
#   js/game/levels/prison_layout.js    colliders (boxes, rings, turned boxes) and named points for levels/prison.js
# usage: python3 tools/prison_make.py panopticon_a_round_prison.glb [--pvp]
import sys, io, json, struct, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFile
ImageFile.LOAD_TRUNCATED_IMAGES = True   # the model's last picture is cut short (we don't use it)

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = sys.argv[1]
# --pvp: the building for PvP (26 Dec, levels/prisonpvp.js): a door at each end, two whole stairwells, the ground floor and three
# galleries (the two above closed off), the same cover seen from either end. Written beside the mission's, which it doesn't touch
PV = '--pvp' in sys.argv; NAME = 'prisonpvp' if PV else 'prison'
rng = np.random.default_rng(20261216)
D2R = math.pi / 180

# ---------------------------------------------------------------- the plan
LV = [0.0, 3.0, 6.0, 9.2, 12.2, 15.4]   # the six floors (the model's)
CEIL = 18.5                              # the top floor's ceiling
DECK = 19.6                              # the roof walkway (on top of the outer wall's cells)
PARA = 0.5                               # its parapet: knee-high, like Downtown's roof (mission.js LEDGE)
R_TOWER = 3.2                            # the inspection tower in the middle
R_RAIL = 9.8                             # the galleries' railing (inner edge)
R_ARCH = 11.95                           # the arcade of cell fronts (the model's)
R_IN = 16.33                             # the outer wall's inside face (the model's)
R_OUT = 17.15                            # and outside
R_STEP = 13.4                            # the roof walkway's inner edge (a low wall up to the slate roof)
BAY = 15.0                               # degrees per bay
N_BAY, S_BAY = 270.0, 90.0               # the stair bays (north, south); the entrance is the south bay on the ground floor
DOOR_W = 2.2                             # the entrance's width (m)
ARCH_OPEN = 12.6                         # each arch's opening, degrees (the model's: 2.6 m at the arcade)
ARCH_H = 2.7                             # its height above the floor
ROT = -7.4                               # turns the model so its bays are centred on 0, 15, 30... degrees
BRIDGES = (0.0, 180.0)                   # bridges from every gallery across the well to the inspection tower (east, west)
BRIDGE_W = 1.5                           # their width (m)
R_TW = 2.92                              # the tower's inside face (its rooms)
TOWER_DOOR = (1.1, 2.2)                  # its doorways: width, height
HATCH_HOLE = (90.0, 15.0, 0.45, 0.5)     # the roof hatch's opening: (bay degrees, radius, radial half, tangential half m)
CONTROL_LV = 3                           # the tower's room on this floor is the control room (levels/prison.js: take it back)
def arcs_without(gaps, a0=0.0, a1=360.0):
    """the arcs of a0..a1 (degrees) outside the gaps [(centre, width)]"""
    cuts = sorted((a0 + (c - w / 2 - a0) % 360, a0 + (c - w / 2 - a0) % 360 + w) for c, w in gaps); out = []; cur = a0
    for g0, g1 in cuts:
        if g0 > cur: out.append((cur, g0))
        cur = max(cur, g1)
    if cur < a1: out.append((cur, a1))
    return out
def stair_bay(i): return N_BAY if i % 2 == 0 else S_BAY   # the stair from floor i up to floor i + 1
FLOORS = 4 if PV else 6                                   # the floors you can be on; above them (PvP) only the shell
DOORS = (90.0, 270.0) if PV else (S_BAY,)
def stairs_from(i): return ((315.0, 135.0) if i < FLOORS - 1 else ()) if PV else ((stair_bay(i),) if i < 5 else ())
STEPS, TREAD = 8, 0.28                   # steps per flight (two flights a floor, a landing between), their depth
R_ST0 = 11.9                             # the stairs start at the arcade
R_LAND = R_ST0 + STEPS * TREAD           # the landing (to the outer wall)
FLIGHT_T = (0.03, 1.38)                  # each flight's sideways extent (m) from the bay's centre line, for the walkers' lines; the steps themselves run on to the bay's walls

def pol(a, r, y=0.0): return [r * math.cos(a * D2R), y, r * math.sin(a * D2R)]
def ang_of(x, z): return (math.degrees(math.atan2(z, x)) + 360) % 360

# ---------------------------------------------------------------- output meshes, by (material, chunk)
class Mesh:
    def __init__(self): self.P, self.N, self.U = [], [], []
    def add(self, P, N, U): self.P.append(np.asarray(P, float).reshape(-1, 3, 3)); self.N.append(np.asarray(N, float).reshape(-1, 3, 3)); self.U.append(np.asarray(U, float).reshape(-1, 3, 2))
MESH = {}
def chunk_of(x, z):
    if x * x + z * z > 30 * 30: return 'yard' + str(int(ang_of(x, z) // 90))
    return 'q' + str(int(ang_of(x, z) // 90))
def M(mat, ch): return MESH.setdefault((mat, ch), Mesh())
def tri_add(mat, P, U, N=None, ch=None):
    P = np.asarray(P, float).reshape(-1, 3, 3); U = np.asarray(U, float).reshape(-1, 3, 2)
    if N is None:
        n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; N = np.repeat(n[:, None], 3, 1)
    if ch is not None: M(mat, ch).add(P, N, U); return
    c = P.mean(1)
    for k in set(chunk_of(x, z) for x, _, z in c):
        s = np.array([chunk_of(x, z) == k for x, _, z in c]); M(mat, k).add(P[s], np.asarray(N)[s], U[s])
def quad(mat, a, b, c, d, ua, ub, uc, ud, ch=None):
    tri_add(mat, [[a, b, c], [a, c, d]], [[ua, ub, uc], [ua, uc, ud]], ch=ch)
def box(mat, mn, mx, t=1.0, skip=(), ch=None):
    x0, y0, z0 = mn; x1, y1, z1 = mx
    F = {'px': ([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], (z1, y0), (z0, y0), (z0, y1), (z1, y1)),
         'nx': ([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], (z0, y0), (z1, y0), (z1, y1), (z0, y1)),
         'pz': ([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], (x0, y0), (x1, y0), (x1, y1), (x0, y1)),
         'nz': ([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], (x1, y0), (x0, y0), (x0, y1), (x1, y1)),
         'top': ([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], (x0, z1), (x1, z1), (x1, z0), (x0, z0)),
         'bottom': ([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], (x0, z0), (x1, z0), (x1, z1), (x0, z1))}
    for k, (a, b, c, d, *uv) in F.items():
        if k in skip: continue
        quad(mat, a, b, c, d, *[(u[0] / t, -u[1] / t) for u in uv], ch=ch)
GRID = 1.1   # m: walls are cut this fine (the baked light has one value per corner: big or fan-shaped triangles smear it into streaks)
def obox(mat, c, h, ang, y0, y1, t=1.0, skip=(), ch=None, grid=False, v0=0.0):
    """a box turned in plan: centre c (x, z), half sizes h (along its axis, across), its axis at ang degrees (as world.js addObb)"""
    cs, sn = math.cos(ang * D2R), math.sin(ang * D2R); ex = np.array([cs, 0, sn]); ez = np.array([-sn, 0, cs]); o = np.array([c[0], 0, c[1]])
    W = lambda lx, y, lz: list(o + ex * lx + ez * lz + np.array([0, y, 0]))
    hx, hz = h; L = [(-hx, -hz), (hx, -hz), (hx, hz), (-hx, hz)]
    sides = {'nz': (L[1], L[0]), 'px': (L[2], L[1]), 'pz': (L[3], L[2]), 'nx': (L[0], L[3])}
    for k, (p, q) in sides.items():
        if k in skip: continue
        lw = math.hypot(p[0] - q[0], p[1] - q[1])
        nu, nv = (max(1, math.ceil(lw / GRID)), max(1, math.ceil((y1 - y0) / GRID))) if grid else (1, 1); X = lambda f: (p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f)
        for iu in range(nu):
            for iv in range(nv):
                f0, f1, a0, a1 = iu / nu, (iu + 1) / nu, y0 + (y1 - y0) * iv / nv, y0 + (y1 - y0) * (iv + 1) / nv; A, B = X(f0), X(f1)
                quad(mat, W(A[0], a0, A[1]), W(B[0], a0, B[1]), W(B[0], a1, B[1]), W(A[0], a1, A[1]), (f0 * lw / t, -(a0 - v0) / t), (f1 * lw / t, -(a0 - v0) / t), (f1 * lw / t, -(a1 - v0) / t), (f0 * lw / t, -(a1 - v0) / t), ch=ch)
    if 'top' not in skip:
        P = [W(lx, y1, lz) for lx, lz in L]; quad(mat, P[3], P[2], P[1], P[0], *[((p[0]) / t, (p[2]) / t) for p in (P[3], P[2], P[1], P[0])], ch=ch)
    if 'bottom' not in skip:
        P = [W(lx, y0, lz) for lx, lz in L]; quad(mat, P[0], P[1], P[2], P[3], *[((p[0]) / t, (p[2]) / t) for p in P], ch=ch)
def cylwall(mat, r, y0, y1, a0, a1, inward=False, t=2.0, seg_deg=3.0, vfix=None):
    """a curved wall: radius r, from angle a0 to a1 (degrees), its face out (or in); u along the arc, v up (t m a repeat)"""
    if mat == 'cell' and y1 - y0 > 1.5 * GRID:
        m = math.ceil((y1 - y0) / GRID); return [cylwall(mat, r, y0 + (y1 - y0) * j / m, y0 + (y1 - y0) * (j + 1) / m, a0, a1, inward, t, seg_deg, vfix) for j in range(m)]
    n = max(1, int(math.ceil((a1 - a0) / seg_deg)))
    for k in range(n):
        b0, b1 = a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n
        p0, p1 = pol(b0, r), pol(b1, r); u0, u1 = r * b0 * D2R / t, r * b1 * D2R / t
        v0, v1 = (vfix(y0), vfix(y1)) if vfix else (-y0 / t, -y1 / t)
        A, B, C, D = [p0[0], y0, p0[2]], [p1[0], y0, p1[2]], [p1[0], y1, p1[2]], [p0[0], y1, p0[2]]
        n0, n1 = np.array(pol(b0, 1)), np.array(pol(b1, 1))
        if inward: A, B, C, D = B, A, D, C; u0, u1 = u1, u0; n0, n1 = -n1, -n0
        tri_add(mat, [[A, B, C], [A, C, D]], [[(u0, v0), (u1, v0), (u1, v1)], [(u0, v0), (u1, v1), (u0, v1)]], N=[[n0, n1, n1], [n0, n1, n0]])
def annulus(mat, r0, r1, y, a0, a1, up=True, t=2.0, seg_deg=3.0):
    """a flat ring (floor if up, ceiling if not) between radii r0 and r1, angles a0..a1 (degrees); u, v from x, z (t m a repeat)"""
    if r1 - r0 > 3 and r0 > 5 and mat in ('cell', 'stone'):
        m = math.ceil((r1 - r0) / 1.5); return [annulus(mat, r0 + (r1 - r0) * j / m, r0 + (r1 - r0) * (j + 1) / m, y, a0, a1, up, t, seg_deg) for j in range(m)]
    n = max(1, int(math.ceil((a1 - a0) / seg_deg)))
    for k in range(n):
        b0, b1 = a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n
        P = [pol(b0, r0, y), pol(b1, r0, y), pol(b1, r1, y), pol(b0, r1, y)]
        if r0 < 1e-6: P = [P[0], P[2], P[3]]
        U = [(p[0] / t, p[2] / t) for p in P]
        tris = [[P[0], P[2], P[1]], [P[0], P[3], P[2]]] if len(P) == 4 else [[P[0], P[2], P[1]]]
        uvs = [[U[0], U[2], U[1]], [U[0], U[3], U[2]]] if len(P) == 4 else [[U[0], U[2], U[1]]]
        # its normal says which side is seen: write_glb turns each triangle to match (17 Dec: these were wound the wrong way, so
        # every gallery floor was drawn only from below and you saw the ceilings under them)
        ny = 1.0 if up else -1.0; tri_add(mat, tris, uvs, N=[[[0, ny, 0]] * 3] * len(tris))
def cone(mat, r0, y0, r1, y1, a0=0, a1=360, t=2.0, seg_deg=3.0, out=True):
    """a sloped roof ring from (r0, y0) to (r1, y1); its face up-and-out (out) or down-and-in"""
    n = max(1, int(math.ceil((a1 - a0) / seg_deg)))
    for k in range(n):
        b0, b1 = a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n
        A, B, C, D = pol(b0, r0, y0), pol(b1, r0, y0), pol(b1, r1, y1), pol(b0, r1, y1)
        s = math.hypot(r1 - r0, y1 - y0)
        U = [(r0 * b0 * D2R / t, 0), (r0 * b1 * D2R / t, 0), (r1 * b1 * D2R / t, -s / t), (r1 * b0 * D2R / t, -s / t)]
        tris, uvs = [[A, C, B], [A, D, C]], [[U[0], U[2], U[1]], [U[0], U[3], U[2]]]
        n_ = np.cross(np.subtract(C, A), np.subtract(B, A))
        if (n_[1] < 0) == out: tris = [[a, c, b] for a, b, c in tris]; uvs = [[a, c, b] for a, b, c in uvs]
        tri_add(mat, tris, uvs)

# ---------------------------------------------------------------- colliders and points
COL, RINGS, OBBS = [], [], []
r3 = lambda v: round(float(v), 3)
def col(mn, mx, tag='wall', walk=True, solid=True, shoot=True): COL.append([*map(r3, mn), *map(r3, mx), tag, walk, solid, shoot])
def annulus_holed(mat, r0, r1, y, up=True, t=2.0):
    """the full ring, less the roof hatch's hole (HATCH_HOLE: centre degrees, radius, radial half, tangential half m) - a real
    opening: from the top floor you look up through it at the sky (17 Dec, Jordan)"""
    a, rc, hr, ht = HATCH_HOLE; w = math.degrees(ht / rc)
    annulus(mat, r0, r1, y, a + w, a - w + 360, up=up, t=t)
    for q0, q1 in ((r0, rc - hr), (rc + hr, r1)):
        if q1 > q0 + 1e-3: annulus(mat, q0, q1, y, a - w, a + w, up=up, t=t, seg_deg=w)
def ring(r0, r1, y0, y1, gaps=None, tag='wall', walk=True, solid=True, shoot=True):
    """gaps: [(centre degrees, width degrees)]: stored as [start radians, width radians] (world.js addRing)"""
    g = [[r3(((c - w / 2) % 360) * D2R), r3(w * D2R)] for c, w in (gaps or [])]
    RINGS.append([r3(r0), r3(r1), r3(y0), r3(y1), g, tag, walk, solid, shoot])
def obb(c, h, ang, y0, y1, tag='wall', walk=True, solid=True, shoot=True): OBBS.append([r3(c[0]), r3(c[1]), r3(h[0]), r3(h[1]), r3(ang * D2R), r3(y0), r3(y1), tag, walk, solid, shoot])
PTS = {}
INT_LAMPS = []   # lamps indoors: the hall's, round the galleries, in the tower (lit at night: levels/prison.js intLamps)

# ---------------------------------------------------------------- textures (drawn here)
TEX = {}
def noise(n, scale, seed, octaves=4):
    r = np.random.default_rng(seed); out = np.zeros((n, n))
    for o in range(octaves):
        s = max(2, int(scale * 2 ** o)); g = r.random((s, s))
        out += np.array(Image.fromarray((g * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC)) / 255 / 2 ** o
    out -= out.min(); return out / (out.max() + 1e-9)
def tile_noise(n, scale, seed, octaves=4):   # wraps at the edges (sums of wrapped low-res grids)
    r = np.random.default_rng(seed); out = np.zeros((n, n))
    for o in range(octaves):
        s = max(2, int(scale * 2 ** o)); g = r.random((s, s)); g = np.pad(g, ((0, 1), (0, 1)), mode='wrap')
        big = np.array(Image.fromarray((g * 255).astype(np.uint8)).resize((n + n // s, n + n // s), Image.BICUBIC)) / 255
        out += big[:n, :n] / 2 ** o
    out -= out.min(); return out / (out.max() + 1e-9)
def to_img(a): return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def brick_tex(n=1024, base=(150, 120, 92), courses=24, per_row=8, seed=1, wash=0.0):
    """London stock brick: courses rows of per_row bricks, a 1 cm joint; soot toward the top; wash: whitewashed (0..1)"""
    r = np.random.default_rng(seed); img = np.zeros((n, n, 3)); ch = n / courses; bw = n / per_row
    nz = tile_noise(n, 16, seed + 1); nz2 = tile_noise(n, 64, seed + 2, 2)
    yy, xx = np.mgrid[0:n, 0:n]; row = (yy / ch).astype(int); off = (row % 2) * bw / 2; col_ = ((xx + off) / bw).astype(int) % per_row
    cell = row * per_row + col_; tint = r.normal(0, 1, (courses * per_row + 1, 1)) * np.array([[17, 14, 12]]) + r.normal(0, 1, (courses * per_row + 1, 1)) * np.array([[5, 1, -4]])
    img[:] = np.array(base)[None, None] + tint[cell] + (nz[..., None] - 0.5) * 30 + (nz2[..., None] - 0.5) * 26
    jy = (yy % ch) < max(2, ch * 0.13); jx = ((xx + off) % bw) < max(2, bw * 0.045)
    img[jy | jx] = np.array([168, 162, 150]) + (nz[jy | jx][:, None] - 0.5) * 24
    if wash: img = img * (1 - wash) + (np.array([224, 222, 212]) + (nz2[..., None] - 0.5) * 18) * wash
    return to_img(img)
def plaster_tex(n=512, seed=3):
    """a cell's walls: whitewashed brick, the lower metre and a bit painted prison green (3 m tall: one floor)"""
    b = np.array(brick_tex(n, seed=seed, courses=40, per_row=12, wash=0.86)).astype(float)
    yy = np.mgrid[0:n, 0:n][0]; low = yy > n * (1 - 1.25 / 3.0)
    green = np.array([86, 112, 92]) + (noise(n, 8, seed + 5)[..., None] - 0.5) * 22
    b[low] = b[low] * 0.25 + green[low] * 0.75
    line = np.abs(yy - n * (1 - 1.25 / 3.0)) < 3; b[line] = [52, 66, 56]
    grime = noise(n, 6, seed + 6); b *= (0.86 + 0.14 * grime)[..., None]
    return to_img(b)
def slabs_tex(n=1024, seed=7, size=6, base=(128, 126, 120)):
    """stone flags: size x size slabs, each its own shade, worn"""
    r = np.random.default_rng(seed); s = n / size; yy, xx = np.mgrid[0:n, 0:n]; i, j = (yy / s).astype(int), (xx / s).astype(int)
    shade = r.normal(0, 10, (size + 1, size + 1, 1)); nz = tile_noise(n, 24, seed + 1); nz2 = tile_noise(n, 96, seed + 2, 2)
    img = np.array(base)[None, None] + shade[i, j] + (nz[..., None] - 0.5) * 26 + (nz2[..., None] - 0.5) * 20
    edge = ((yy % s) < 3) | ((xx % s) < 3); img[edge] = img[edge] * 0.55
    return to_img(img)
def flat_tex(n, base, var, seed, scale=24):
    nz = tile_noise(n, scale, seed); nz2 = tile_noise(n, scale * 4, seed + 1, 2)
    return to_img(np.array(base)[None, None] + (nz[..., None] - 0.5) * var + (nz2[..., None] - 0.5) * var * 0.6)
def slate_tex(n=512, seed=11):
    r = np.random.default_rng(seed); rows = 16; ch = n / rows; yy, xx = np.mgrid[0:n, 0:n]; row = (yy / ch).astype(int); w = n / 10
    off = (row % 2) * w / 2; c = ((xx + off) / w).astype(int); shade = r.normal(0, 7, (rows + 1, 12, 1))
    nz = tile_noise(n, 32, seed + 1)
    img = np.array([70, 74, 82])[None, None] + shade[row, c % 11] + (nz[..., None] - 0.5) * 16
    img[(yy % ch) < 3] *= 0.5; img[((xx + off) % w) < 2] *= 0.7
    return to_img(img)
def glass_tex(n=256):
    img = np.zeros((n, n, 3)) + np.array([150, 172, 182]); yy, xx = np.mgrid[0:n, 0:n]
    img += (yy / n)[..., None] * np.array([30, 30, 26]); img[(xx % (n // 2)) < 6] = [44, 48, 50]; img[(yy % (n // 2)) < 6] = [44, 48, 50]
    return to_img(img)
def wood_tex(n=256, seed=21):
    nz = noise(n, 4, seed); yy, xx = np.mgrid[0:n, 0:n]; g = np.sin((xx / n * 40 + nz * 6)) * 0.5 + 0.5
    img = np.array([96, 70, 46])[None, None] + (g[..., None] - 0.5) * 28 + (noise(n, 20, seed + 1)[..., None] - 0.5) * 16
    img[(yy % (n // 4)) < 2] *= 0.6
    return to_img(img)
def gravel_tex(n=512, seed=31):
    r = np.random.default_rng(seed); img = np.zeros((n, n, 3)) + np.array([118, 112, 102]); nz = tile_noise(n, 16, seed + 1)
    img += (nz[..., None] - 0.5) * 30; pts = r.integers(0, n, (9000, 2)); sh = r.normal(0, 26, 9000)
    for (y, x), s in zip(pts, sh): img[y:y + 3, x:x + 3] += s
    return to_img(img)
def sign_tex():
    im = Image.new('RGB', (1024, 128), (24, 32, 44)); d = ImageDraw.Draw(im)
    try:
        from PIL import ImageFont
        sz = 80
        while True:
            f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', sz)
            if d.textbbox((0, 0), 'BENTHAM STATE PENITENTIARY', font=f)[2] < 960 or sz < 20: break
            sz -= 4
    except Exception: f = None
    d.rectangle([6, 6, 1017, 121], outline=(210, 200, 170), width=5)
    d.text((512, 66), 'BENTHAM STATE PENITENTIARY', fill=(232, 222, 190), font=f, anchor='mm')
    return im

TEX['brick'] = brick_tex()                                   # the outer wall, the tower, the yard wall's piers
TEX['cell'] = plaster_tex()                                  # cells and the arcade
TEX['stone'] = slabs_tex()                                   # galleries, the hall, the cells' floors
TEX['iron'] = flat_tex(256, (54, 60, 58), 22, 41, 8)          # railings, bars, stairs
TEX['slate'] = slate_tex()                                   # the roof
TEX['lead'] = flat_tex(512, (92, 94, 96), 26, 51, 12)        # the roof walkway
TEX['gravel'] = gravel_tex()                                 # the yard
TEX['concrete'] = flat_tex(512, (150, 146, 138), 30, 61, 16) # the yard wall, the tower's top
TEX['glass'] = glass_tex()                                   # the lantern
TEX['wood'] = wood_tex()                                     # bunks, tables, the gate
TEX['sign'] = sign_tex()
# plain colours (no texture)
COLOR = {'screen': [0.2, 0.55, 0.36, 1], 'dark': [0.05, 0.05, 0.06, 1], 'wire': [0.32, 0.33, 0.35, 1], 'blanket': [0.32, 0.34, 0.26, 1], 'lamp': [1.0, 0.92, 0.7, 1]}

# ---------------------------------------------------------------- the model's shell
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
    n = NODES[i]; Mx = np.eye(4)
    if 'matrix' in n: Mx = np.array(n['matrix']).reshape(4, 4).T
    else: Mx[:3, :3] = q2m(n.get('rotation', [0, 0, 0, 1])) * np.array(n.get('scale', [1, 1, 1])); Mx[:3, 3] = n.get('translation', [0, 0, 0])
    return wm(PAR[i]) @ Mx if i in PAR else Mx
def src_tris(mats):
    out = []
    for ni, n in enumerate(NODES):
        if 'mesh' not in n: continue
        Mx = wm(ni)
        for p in J['meshes'][n['mesh']]['primitives']:
            if p.get('mode', 4) != 4 or 'indices' not in p or p.get('material') not in mats: continue
            P = acc(p['attributes']['POSITION']).astype(float) @ Mx[:3, :3].T + Mx[:3, 3]; out.append(P[acc(p['indices']).reshape(-1, 3)])
    return np.concatenate(out)
def turn(P, deg):
    c, s = math.cos(deg * D2R), math.sin(deg * D2R); Q = P.copy(); Q[..., 0] = P[..., 0] * c - P[..., 2] * s; Q[..., 2] = P[..., 0] * s + P[..., 2] * c; return Q
REF_BAY = 300.0   # a whole bay of the model's half (after ROT), copied round all 24 (the model's cut edges leave slivers missing)
def whole(P):
    """the whole round building from the model's half: one bay of it, cut out exactly at its party lines, turned 24 times"""
    H = turn(P, ROT); a0, a1 = (REF_BAY - BAY / 2) * D2R, (REF_BAY + BAY / 2) * D2R
    # keep the wedge a0..a1: n.p <= 0 for both bounding planes (through the centre)
    W = []
    for t in H:
        poly = clip(clip([t[0], t[1], t[2]], np.array([math.sin(a0), 0, -math.cos(a0)]), 0.0), np.array([-math.sin(a1), 0, math.cos(a1)]), 0.0)
        if len(poly) >= 3: W += [[poly[0], poly[j], poly[j + 1]] for j in range(1, len(poly) - 1)]
    W = drop_degenerate(np.array(W, float).reshape(-1, 3, 3))
    return np.concatenate([turn(W, k * BAY) for k in range(24)])
def clip(poly, n, dd):
    """Sutherland-Hodgman: the part of convex polygon poly (list of points) with n.p <= dd"""
    out = []
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]; fa, fb = np.dot(n, a) - dd, np.dot(n, b) - dd
        if fa <= 0: out.append(a)
        if (fa <= 0) != (fb <= 0): t = fa / (fa - fb); out.append(a + (b - a) * t)
    return out
def cut_out(P, planes):
    """remove the convex region where every plane n.p <= d holds from triangles P: what's left, as triangles"""
    res = []
    for t in P:
        rest = [t[0], t[1], t[2]]
        for k, (n, dd) in enumerate(planes):
            outside = clip(rest, -np.asarray(n), -dd)          # this piece is outside plane k: kept
            if len(outside) >= 3: res += [[outside[0], outside[j], outside[j + 1]] for j in range(1, len(outside) - 1)]
            rest = clip(rest, np.asarray(n), dd)
            if len(rest) < 3: break
    return np.array(res, float).reshape(-1, 3, 3)
def drop_degenerate(P):
    a = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1); return P[a > 1e-6]

def wall_uv(P, t=1.8):
    """brick on the outer wall: u round the wall (or along a reveal), v up; tops and sills from x, z"""
    c = P.mean(1); n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    U = np.zeros(P.shape[:2] + (2,)); rad = c[:, [0, 2]] / (np.linalg.norm(c[:, [0, 2]], axis=1, keepdims=True) + 1e-9)
    radial = np.abs(n[:, 0] * rad[:, 0] + n[:, 2] * rad[:, 1]); flat = np.abs(n[:, 1]) > 0.7
    a = np.arctan2(P[..., 2], P[..., 0]); a0 = np.arctan2(c[:, 2], c[:, 0])[:, None]; da = (a - a0 + np.pi) % (2 * np.pi) - np.pi   # unwrapped round each triangle
    r = np.linalg.norm(P[..., [0, 2]], axis=2)
    U[..., 0] = np.where(radial[:, None] > 0.5, (a0 + da) * 16.8 / t, r / t); U[..., 1] = -P[..., 1] / t
    U[flat, :, 0] = P[flat, :, 0] / t; U[flat, :, 1] = P[flat, :, 2] / t
    return U
def smooth_normals(P):
    """curved faces of the outer wall: the round wall's own normal at each corner (no facets); reveals and sills keep theirs"""
    n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    N = np.repeat(n[:, None], 3, 1).copy(); c = P.mean(1); rad = c[:, [0, 2]] / (np.linalg.norm(c[:, [0, 2]], axis=1, keepdims=True) + 1e-9)
    rd = n[:, 0] * rad[:, 0] + n[:, 2] * rad[:, 1]; curved = np.abs(rd) > 0.97
    v = P[curved][..., [0, 2]]; v = v / (np.linalg.norm(v, axis=2, keepdims=True) + 1e-9) * np.sign(rd[curved])[:, None, None]
    N[curved, :, 0] = v[..., 0]; N[curved, :, 1] = 0; N[curved, :, 2] = v[..., 1]
    return N

# the outer wall (both faces, the windows' reveals; the model's top cornice band is ours instead)
OUT = whole(src_tris({17}))
c = OUT.mean(1); OUT = OUT[(np.linalg.norm(c[:, [0, 2]], axis=1) > 16.0) & (c[:, 1] < 19.55)]
BARS = whole(src_tris({18})); c = BARS.mean(1); BARS = BARS[(np.linalg.norm(c[:, [0, 2]], axis=1) > 16.5) & (c[:, 1] < 19.3)]
# the entrance: cut a doorway 2.6 m high through the wall in the south bay (and its bars)
DOOR_A = math.degrees(DOOR_W / 2 / R_OUT)
def door_planes(top=2.6, bay=S_BAY):
    a0, a1 = (bay - DOOR_A) * D2R, (bay + DOOR_A) * D2R
    return [(np.array([0, 1, 0.]), top), (np.array([math.sin(a0), 0, -math.cos(a0)]), 0.0), (np.array([-math.sin(a1), 0, math.cos(a1)]), 0.0), (np.array([0, 0, -1. if bay == S_BAY else 1.]), -12.0)]
for _b in DOORS: OUT = drop_degenerate(cut_out(OUT, door_planes(bay=_b))); BARS = drop_degenerate(cut_out(BARS, door_planes(bay=_b)))
def arc_uv(P):
    a = np.arctan2(P[..., 2], P[..., 0]); c = P.mean(1); a0 = np.arctan2(c[:, 2], c[:, 0])[:, None]; da = (a - a0 + np.pi) % (2 * np.pi) - np.pi
    lv = np.array([max([l for l in LV if l <= y + 0.01] or [0]) for y in c[:, 1]])[:, None]
    return np.stack([(a0 + da) * R_ARCH / 3.0, -(P[..., 1] - lv) / 3.0], -1)
tri_add('brick', OUT, wall_uv(OUT), N=smooth_normals(OUT))
# the model's wall has only its outside face (seen from a cell: nothing, the yard straight through). Its inside face is ours, a flat
# wall per bay like the model's, whitewashed like the cells, exactly where the windows' brick sides end (z 16.327 from the centre) and
# with exactly their openings (26 Dec, Jordan: "still holes between the windows and the walls": it was the outside face pulled in towards
# the centre, which narrowed the openings and left 2 to 6 cm of daylight round every one)
WIN_X = ((-1.517, -0.488), (0.546, 1.575)); WIN_Y = [(0.686, 2.229), (3.771, 5.314), (6.857, 8.4), (9.943, 11.486), (13.021, 14.564), (16.107, 17.65)]; Z_IN = 16.327
def inner_wall():
    WX, WY = ([(p + 0.004, q - 0.004) for p, q in W] for W in (WIN_X, WIN_Y))   # the wall laps the reveals by 4 mm: no hairline of light
    half = Z_IN * math.tan(BAY / 2 * D2R); dw = Z_IN * math.tan(DOOR_A * D2R)
    def cuts(must, lo, hi):
        v = sorted({round(q, 4) for q in (*must, lo, hi) if lo <= q <= hi}); out = [v[0]]
        for q in v[1:]: n = max(1, math.ceil((q - out[-1]) / GRID)); b = out[-1]; out += [b + (q - b) * e / n for e in range(1, n + 1)]
        return out
    for k in range(24):
        a = k * BAY; door = a in DOORS; ax, sd = np.array(pol(a, 1)), np.array(pol(a + 90, 1)); xs = cuts([x for w in WX for x in w] + ([-dw, dw] if door else []), -half, half); ys = cuts([y for w in WY for y in w] + LV + ([2.6] if door else []), 0.0, CEIL)
        P, U, N = [], [], []
        for x0, x1 in zip(xs, xs[1:]):
            for y0, y1 in zip(ys, ys[1:]):
                mx, my = (x0 + x1) / 2, (y0 + y1) / 2
                if PV and my > LV[FLOORS]: continue   # above: blinds (below)
                if any(p < mx < q for p, q in WX) and any(p < my < q for p, q in WY): continue
                if door and abs(mx) < dw and my < 2.6: continue
                lv = max(l for l in LV if l <= my); W = lambda x, y: list(ax * Z_IN + sd * x + np.array([0, y, 0])); V = lambda x, y: ((a * D2R * R_ARCH + x) / 3.0, -(y - lv) / 3.0)
                A, B_, C, D = (x0, y0), (x1, y0), (x1, y1), (x0, y1)
                for t in ((A, B_, C), (A, C, D)): P.append([W(*q) for q in t]); U.append([V(*q) for q in t]); N.append([list(-ax)] * 3)
        tri_add('cell', P, U, N=N)
        # the outer 18 cm of every window's sill and head: the model has none (you looked into the wall)
        for x0, x1 in WIN_X:
            for y0, y1 in WIN_Y:
                if door and y0 < 2.6 and abs((x0 + x1) / 2) < dw: continue
                for y, ny in ((y0, 1.0), (y1, -1.0)):
                    K = [list(ax * z + sd * x + np.array([0, y, 0])) for z, x in ((16.8, x0), (16.8, x1), (17.005, x1), (17.005, x0))]; V = [(q[0] / 1.8, q[2] / 1.8) for q in K]
                    tri_add('brick', [[K[0], K[1], K[2]], [K[0], K[2], K[3]]], [[V[0], V[1], V[2]], [V[0], V[2], V[3]]], N=[[[0, ny, 0]] * 3] * 2)
inner_wall()
# the window bars: the model's are one-sided too: both sides
tri_add('iron', BARS, wall_uv(BARS, 0.5)); BB = BARS[:, ::-1].copy(); tri_add('iron', BB, wall_uv(BB, 0.5))
# the doorway's reveals and lintel (the cut faces), a heavy stone frame
for D_ in DOORS:
    for s in (-1, 1):
        a = D_ + s * DOOR_A; p0, p1 = pol(a, R_IN - 0.05), pol(a, R_OUT + 0.05)
        obox('concrete', [(p0[0] + p1[0]) / 2, (p0[2] + p1[2]) / 2], [(R_OUT - R_IN) / 2 + 0.12, 0.22], a, 0, 2.75, t=1.0)
    p0, p1 = pol(D_, R_IN - 0.05), pol(D_, R_OUT + 0.05)
    obox('concrete', [(p0[0] + p1[0]) / 2, (p0[2] + p1[2]) / 2], [(R_OUT - R_IN) / 2 + 0.12, DOOR_W / 2 + 0.22], D_, 2.6, 2.95, t=1.0)
if PV: cylwall('dark', Z_IN - 0.05, LV[FLOORS], CEIL, 0, 360, t=1.0)   # the closed floors' windows: dark behind their bars
# the arcade of cell fronts (whitewashed; both faces: the model's is one-sided)
ARC = whole(src_tris({16})); c = ARC.mean(1); ARC = ARC[(c[:, 1] < (LV[FLOORS] if PV else CEIL + 0.05)) & (np.linalg.norm(c[:, [0, 2]], axis=1) < 12.3)]
tri_add('cell', ARC, arc_uv(ARC))
ARC2 = ARC[:, ::-1].copy(); tri_add('cell', ARC2, arc_uv(ARC2))
print('shell from the model:', len(OUT), 'wall,', len(BARS), 'bars,', len(ARC) * 2, 'arcade triangles')

# ---------------------------------------------------------------- the outside of the building: plinth, cornice, the parapet
_dw = math.degrees(DOOR_W / 2 / R_OUT)   # (17 Dec, Jordan: "a band on the ground at the front entrance": the plinth ran across the doorway, and the
for _a, _b in (((90 + _dw, 270 - _dw), (270 + _dw, 450 - _dw)) if PV else ((S_BAY + _dw, S_BAY - _dw + 360),)): cylwall('concrete', R_OUT + 0.06, 0, 0.45, _a, _b, t=1.0)   # floor stopped at the wall's inner face) - a stone plinth, open at the door
for D_ in DOORS: annulus('stone', R_IN - 0.05, R_OUT + 0.1, 0.0, D_ - math.degrees(DOOR_W / 2 / R_IN), D_ + math.degrees(DOOR_W / 2 / R_IN), t=3.0, seg_deg=1.0)   # the doorway's threshold
annulus('concrete', R_OUT, R_OUT + 0.06, 0.45, 0, 360, t=1.0)
cylwall('brick', R_OUT, 19.5, DECK + PARA, 0, 360, t=1.8)            # the parapet's outside
cylwall('brick', R_OUT - 0.42, DECK, DECK + PARA, 0, 360, inward=True, t=1.8)   # and inside
annulus('concrete', R_OUT - 0.42, R_OUT + 0.1, DECK + PARA, 0, 360, t=1.0)       # its coping
cylwall('concrete', R_OUT + 0.1, DECK + PARA - 0.12, DECK + PARA, 0, 360, t=1.0)
cylwall('concrete', R_OUT + 0.12, 19.3, 19.55, 0, 360, t=1.0)        # a cornice band below it
annulus('concrete', R_OUT, R_OUT + 0.12, 19.55, 0, 360, t=1.0)
annulus('concrete', R_OUT, R_OUT + 0.12, 19.3, 0, 360, up=False, t=1.0)
# the sign over the entrance
for D_ in DOORS:
    sp = pol(D_, R_OUT + 0.14); sa = D_ + 90
    obox('sign', [sp[0], sp[2]], [2.6, 0.04], sa, 3.25, 3.9, t=1.0, skip=('top', 'bottom'))
# fix the sign's UVs to the whole picture (its two big faces)
# (17 Dec: its two triangles can land in different chunks - the other kept the 1 m repeat and showed the name five times over)
for m in [M_ for k_, M_ in MESH.items() if k_[0] == 'sign']:
  for i in range(len(m.U)):
      P_ = m.P[i]; D_ = 270.0 if P_[..., 2].mean() < 0 else 90.0; sp = pol(D_, R_OUT + 0.14); sa = D_ + 90; cs, sn = math.cos(sa * D2R), math.sin(sa * D2R); lx = (P_[..., 0] - sp[0]) * cs + (P_[..., 2] - sp[2]) * sn
      m.U[i] = np.stack([(2.6 - lx) / 5.2, -(P_[..., 1] - 3.25) / 0.65 + 1], -1)

# ---------------------------------------------------------------- inside: floors, galleries, cells, stairs
def gaps_for(level):
    """this floor's open bays (stairwells from below): (centre, width) degrees"""
    if level == 0: return []
    return [(b, BAY - 0.6) for b in stairs_from(level - 1)]
def arch_gaps(level):
    return [(a, ARCH_OPEN) for a in range(0, 360, int(BAY))]
def in_gap(a, gaps): return any(abs((a - c + 180) % 360 - 180) < w / 2 for c, w in gaps)

if PV:   # the closed floors: a ceiling over the top gallery and its cells, the well's wall on up to the roof
    y = LV[FLOORS]; annulus('cell', R_RAIL - 0.08, R_IN + 0.06, y - 0.25, 0, 360, up=False, t=3.0); ring(R_RAIL - 0.08, R_IN + 0.1, y - 0.25, y, tag='ceiling'); ring(R_RAIL - 0.08, R_RAIL + 0.22, y, CEIL, tag='wall', walk=False)
    cylwall('cell', R_RAIL - 0.08, y - 0.25, CEIL, 0, 360, inward=True, t=3.0)
for i, y in enumerate(LV[:FLOORS]):
    top = LV[i + 1] if i + 1 < len(LV) else CEIL
    g = gaps_for(i)
    # the cells' floor (the outer ring), and the gallery (upper floors) or the hall (ground floor)
    for k in range(24):
        a = k * BAY
        if in_gap(a, g): continue
        annulus('stone', R_ARCH - 0.04, R_IN + 0.06, y, a - BAY / 2, a + BAY / 2, t=3.0)
        if i: annulus('cell', R_ARCH - 0.04, R_IN + 0.06, y - 0.25, a - BAY / 2, a + BAY / 2, up=False, t=3.0)
    if i:
        annulus('stone', R_RAIL - 0.08, R_ARCH, y, 0, 360, t=3.0)
        annulus('cell', R_RAIL - 0.08, R_ARCH, y - 0.25, 0, 360, up=False, t=3.0)
        cylwall('cell', R_RAIL - 0.08, y - 0.25, y, 0, 360, inward=True, t=3.0)          # the gallery's edge
        # its edge at the stairwell (26 Dec, Jordan: "I can look between the floors" from the landing, whose eye height is the slab's: the
        # slab had no side there and the party walls stopped under it)
        for c, w in g: cylwall('stone', R_ARCH + 0.05, y - 0.25, y - 0.002, c - BAY / 2, c + BAY / 2, t=1.0); annulus('stone', R_ARCH - 0.05, R_ARCH + 0.055, y - 0.25, c - BAY / 2, c + BAY / 2, up=False, t=1.0)
        ring(R_RAIL - 0.08, R_ARCH + 0.02, y - 0.25, y, tag='floor')
        ring(R_ARCH - 0.04, R_IN + 0.1, y - 0.25, y, gaps=g, tag='floor')
        # the gallery's wall on the well side, floor to ceiling (16 Dec, Jordan: was an iron railing, and every prisoner on every floor
        # shot you from across the well the moment you walked in): you fight only the floor you're on. A doorway onto each bridge
        bg = [(b, math.degrees(BRIDGE_W / R_RAIL)) for b in BRIDGES]; wt = (LV[i + 1] - 0.25) if i + 1 < len(LV) else CEIL; dh = y + 2.3
        RW0, RW1 = R_RAIL - 0.08, R_RAIL + 0.22; vf = lambda yy, y=y: -(yy - y) / 3.0   # 30 cm thick (17 Dec: was 15 and looked like a sheet)
        for a0, a1 in arcs_without(bg, -90, 270):
            cylwall('cell', RW0, y, dh, a0, a1, inward=True, t=3.0, vfix=vf); cylwall('cell', RW1, y, dh, a0, a1, t=3.0, vfix=vf)
        cylwall('cell', RW0, dh, wt, 0, 360, inward=True, t=3.0, vfix=vf); cylwall('cell', RW1, dh, wt, 0, 360, t=3.0, vfix=vf)
        for c, w in bg:   # the doorways' sides and head
            for sd in (-1, 1):
                q = pol(c + sd * w / 2, (RW0 + RW1) / 2); obox('concrete', [q[0], q[2]], [(RW1 - RW0) / 2 + 0.02, 0.04], c + sd * w / 2, y, dh, t=1.0)
            q = pol(c, (RW0 + RW1) / 2); obox('concrete', [q[0], q[2]], [(RW1 - RW0) / 2 + 0.02, BRIDGE_W / 2 + 0.04], c, dh - 0.05, dh + 0.1, t=1.0)
        ring(RW0, RW1, y, dh, gaps=bg, tag='wall', walk=False)
        ring(RW0, RW1, dh, wt, tag='wall', walk=False)
        # the bridges across the well to the tower: stone slab, iron railings both sides
        for b in BRIDGES:
            r0, r1 = R_TOWER + 0.02, R_RAIL + 0.05; c_ = pol(b, (r0 + r1) / 2)
            obox('stone', [c_[0], c_[2]], [(r1 - r0) / 2, BRIDGE_W / 2], b, y - 0.25, y, t=1.5)
            obb([c_[0], c_[2]], [(r1 - r0) / 2, BRIDGE_W / 2], b, y - 0.25, y, tag='bridge')
            for sd in (-1, 1):
                q = np.array(pol(b, (r0 + r1) / 2)) + np.array(pol(b + 90, sd * (BRIDGE_W / 2 - 0.03)))
                obox('iron', [q[0], q[2]], [(r1 - r0) / 2, 0.025], b, y + 0.98, y + 1.06, t=0.5); obox('iron', [q[0], q[2]], [(r1 - r0) / 2, 0.02], b, y + 0.5, y + 0.54, t=0.5)
                obb([q[0], q[2]], [(r1 - r0) / 2, 0.05], b, y, y + 1.06, tag='rail', walk=False, shoot=False)
                for rr in np.arange(r0 + 0.1, r1, 0.6):
                    pp = np.array(pol(b, rr)) + np.array(pol(b + 90, sd * (BRIDGE_W / 2 - 0.03))); box('iron', [pp[0] - 0.02, y, pp[2] - 0.02], [pp[0] + 0.02, y + 0.98, pp[2] + 0.02], t=0.5, skip=('top', 'bottom'))
        # lamps under the floor above round the gallery (lit at night)
        for k in range(8):
            q = pol(k * 45 + 22.5, 10.9); ly = (LV[i + 1] if i + 1 < len(LV) else CEIL) - 0.25
            box('lamp', [q[0] - 0.15, ly - 0.14, q[2] - 0.15], [q[0] + 0.15, ly, q[2] + 0.15], t=1.0)
            INT_LAMPS.append([r3(q[0]), r3(ly), r3(q[2])])
    else:
        ring(R_ARCH - 0.04, R_IN + 0.1, -0.3, 0.0, tag='floor')   # the ground floor stands on the height field; this is its cells' floor
    # the arcade's colliders: its piers (the openings left free) up to the arches, the band above them
    ring(R_ARCH - 0.07, R_ARCH + 0.07, y, y + ARCH_H, gaps=arch_gaps(i), tag='wall', walk=False)
    ring(R_ARCH - 0.07, R_ARCH + 0.07, y + ARCH_H, top - 0.25 if i + 1 < len(LV) else CEIL, tag='wall', walk=False)
    # the cells' party walls (whitewashed, painted green below), radial, every bay
    for k in range(24):
        a = k * BAY + BAY / 2; r0, r1 = R_ARCH + 0.06, R_IN + 0.02; c_ = pol(a, (r0 + r1) / 2)
        obox('cell', [c_[0], c_[2]], [(r1 - r0) / 2, 0.12], a, y, top, t=3.0, skip=('bottom', 'top'), grid=True, v0=y)   # through the slab above: no slot between the floors
        obb([c_[0], c_[2]], [(r1 - r0) / 2, 0.12], a, y, top, walk=False)
    # the cells' ceilings (the floor above's underside is drawn with it); the top floor's
    if i + 1 == len(LV):
        annulus_holed('cell', R_RAIL - 0.08, R_IN + 0.06, CEIL, up=False, t=3.0)
        ring(R_RAIL - 0.08, R_IN + 0.1, CEIL, CEIL + 0.3, tag='ceiling', walk=False)
    # the outer wall's inside, whitewashed up to the next floor (the model's face is brick: ours covers the cells' end walls)
    # (the cells' back wall is the model's inner face: textured brick, that's right for a prison)
    # each cell: a bunk against its west wall and a slop bucket; the gates stand open (Castor let them all out)
    for k in range(24):
        a = k * BAY
        if in_gap(a, g) or (i == 0 and a in DOORS) or a in stairs_from(i): continue
        bp = pol(a - BAY / 2 + 2.6, 14.4); obox('wood', [bp[0], bp[2]], [1.0, 0.38], a, y + 0.42, y + 0.5, t=1.0)
        obox('blanket', [bp[0], bp[2]], [0.95, 0.34], a, y + 0.5, y + 0.58, t=1.0, skip=('bottom',))
        for e in (-0.9, 0.9):
            lp = pol(a - BAY / 2 + 2.6, 14.4 + e); box('iron', [lp[0] - 0.03, y, lp[2] - 0.03], [lp[0] + 0.03, y + 0.42, lp[2] + 0.03], t=0.5, skip=('top', 'bottom'))
        # the gate: an iron grille swung open against the party wall
        gp = pol(a + ARCH_OPEN / 2 - 0.2, R_ARCH + 0.65); ga = a + 90 + BAY / 2
        for j in range(7):
            q = pol(a + ARCH_OPEN / 2 - 0.3, R_ARCH + 0.12 + j * 0.2)
            box('iron', [q[0] - 0.018, y + 0.05, q[2] - 0.018], [q[0] + 0.018, y + 2.3, q[2] + 0.018], t=0.5, skip=('top', 'bottom'))
        for hy in (0.1, 1.15, 2.25):
            q0, q1 = pol(a + ARCH_OPEN / 2 - 0.3, R_ARCH + 0.1), pol(a + ARCH_OPEN / 2 - 0.3, R_ARCH + 1.35)
            obox('iron', [(q0[0] + q1[0]) / 2, (q0[2] + q1[2]) / 2], [0.63, 0.025], a + ARCH_OPEN / 2 - 0.3, y + hy, y + hy + 0.05, t=0.5)

# the hall's floor (the ground floor, inside the arcade): stone flags
annulus('stone', R_TOWER, R_ARCH, 0.0, 0, 360, t=3.0)   # (the tower's ground-floor room: with the tower)

# the stairs: two flights a floor in its stair bay (up and out on one side, a landing at the outer wall, back in on the other side)
STAIRS = []
for i, a in [(i, a) for i in range(FLOORS - 1) for a in stairs_from(i)]:
    y0, y1 = LV[i], LV[i + 1]; h = (y1 - y0) / (2 * STEPS); ax = np.array(pol(a, 1)); sd = np.array(pol(a + 90, 1))
    pts = []
    def at(r, t, y): p = ax * r + sd * t; return [float(p[0]), y, float(p[2])]
    tm = (FLIGHT_T[0] + FLIGHT_T[1]) / 2; tw = (FLIGHT_T[1] - FLIGHT_T[0]) / 2; TB = math.tan(BAY / 2 * D2R)
    # each step reaches from the balustrade to the middle of the party wall, the landing from wall to wall: no gap to look down through
    def step(rc, side, y0_, top, cy0):
        t1 = (rc - TREAD / 2) * TB; c_ = at(rc, side * (FLIGHT_T[0] + t1) / 2, 0); hw = (t1 - FLIGHT_T[0]) / 2
        obox('stone', [c_[0], c_[2]], [TREAD / 2, hw], a, y0_, top, t=1.0); obb([c_[0], c_[2]], [TREAD / 2, hw], a, cy0, top, tag='stair')
    for j in range(STEPS):   # up and out, on the -side
        step(R_ST0 + (j + 0.5) * TREAD, -1, y0 if j == 0 else y0 + j * h - 0.25, y0 + (j + 1) * h, y0 + j * h - 0.25 if PV and i else y0 - 0.02)   # (PvP's flights stand one over another: solid only as thick as they look)
    pts += [at(R_ST0 - 0.4, -tm, y0), at(R_LAND + 0.6, -tm, y0 + STEPS * h)]
    lt = y0 + STEPS * h; r1 = R_IN + 0.02; NL = 4
    for q in range(NL):   # the landing: a wedge from party wall to party wall
        f0, f1 = -1 + 2 * q / NL, -1 + 2 * (q + 1) / NL; A, B_, C, D = [lambda y, r_=r_, f=f: at(r_, f * r_ * TB, y) for r_, f in ((R_LAND, f0), (R_LAND, f1), (r1, f1), (r1, f0))]
        for yy, ny in ((lt, 1.0), (lt - 0.25, -1.0)):
            K = [A(yy), B_(yy), C(yy), D(yy)]; tri_add('stone', [[K[0], K[1], K[2]], [K[0], K[2], K[3]]], [[(p[0], p[2]) for p in (K[0], K[1], K[2])], [(p[0], p[2]) for p in (K[0], K[2], K[3])]], N=[[[0, ny, 0]] * 3] * 2)
        K = [A(lt - 0.25), B_(lt - 0.25), B_(lt), A(lt)]; w0, w1 = f0 * R_LAND * TB, f1 * R_LAND * TB; tri_add('stone', [[K[0], K[1], K[2]], [K[0], K[2], K[3]]], [[(w0, 0), (w1, 0), (w1, -.25)], [(w0, 0), (w1, -.25), (w0, -.25)]], N=[[list(-ax)] * 3] * 2)
    lc = at((R_LAND + R_IN) / 2, 0, 0); obb([lc[0], lc[2]], [(R_IN - R_LAND) / 2 + 0.02, R_LAND * TB], a, lt - 0.25, lt, tag='stair')
    for j in range(STEPS):   # back in, on the +side, up to the next floor's gallery
        top = lt + (j + 1) * h; step(R_LAND - (j + 0.5) * TREAD, 1, top - 0.25 - (0.3 if j == STEPS - 1 else 0), top, top - 0.3)
    # the arrival: a step onto the gallery's edge (bridges the arcade's thickness)
    aw = R_ST0 * TB / 2; c_ = at(R_ARCH - 0.02, aw, 0); obox('stone', [c_[0], c_[2]], [0.12, aw], a, y1 - 0.25, y1, t=1.0); obb([c_[0], c_[2]], [0.14, aw], a, y1 - 0.3, y1, tag='stair')
    pts += [at(R_LAND + 0.6, tm, lt), at(R_ST0 - 0.4, tm, y1)]
    # iron balustrades: between the flights, and along the open side of the arrival (the drop down the stairwell)
    mid = at((R_ST0 + R_LAND) / 2, 0, 0)
    obox('iron', [mid[0], mid[2]], [(R_LAND - R_ST0) / 2, 0.03], a, y0, y0 + STEPS * h + 1.0, t=0.5)
    obb([mid[0], mid[2]], [(R_LAND - R_ST0) / 2, 0.05], a, y0, y0 + STEPS * h + 1.0, tag='rail', walk=False, shoot=False)
    rl = at(R_ARCH + 0.3, -aw, 0); top_ = a not in stairs_from(i + 1)   # (PvP: the next flight starts there)
    if top_: obox('iron', [rl[0], rl[2]], [0.03, aw], a, y1, y1 + 1.0, t=0.5)
    if top_: obb([rl[0], rl[2]], [0.05, aw], a, y1, y1 + 1.0, tag='rail', walk=False, shoot=False)
    STAIRS.append([[r3(v) for v in p] for p in pts])
PTS['stairs'] = STAIRS

# the roof hatch: a ladder from the top floor's south bay up through the roof walkway (levels/prison.js: a link)
HATCH_R = 15.0
lb, lt_ = pol(S_BAY, HATCH_R - 0.55, LV[5]), pol(S_BAY, HATCH_R - 0.55, DECK)
if not PV:
  for s in (-0.25, 0.25):
      q = np.array(pol(S_BAY, HATCH_R - 0.1)) + np.array(pol(S_BAY + 90, s)); box('iron', [q[0] - 0.025, LV[5], q[2] - 0.025], [q[0] + 0.025, DECK + 0.9, q[2] + 0.025], t=0.5, skip=('top', 'bottom'))
  for k in range(1, 15):
      q = pol(S_BAY, HATCH_R - 0.1); obox('iron', [q[0], q[2]], [0.02, 0.25], S_BAY, LV[5] + k * 0.3, LV[5] + k * 0.3 + 0.03, t=0.5)
PTS['hatch'] = {'down': [r3(v) for v in lb], 'up': [r3(v) for v in pol(S_BAY, HATCH_R - 0.9, DECK)], 'ladder': [r3(v) for v in pol(S_BAY, HATCH_R - 0.1)], 'y0': LV[5], 'y1': DECK}   # ladder: its rungs' line (x, z)

# ---------------------------------------------------------------- the inspection tower (the middle): brick, slit windows each floor.
# Hollow: a round room on every floor, doors onto the bridges (the ground floor's door faces the entrance); the control room on
# floor CONTROL_LV (desks of switch panels round the wall, the master panel on the north side: levels/prison.js's objective)
def tower_doors(i): return [(S_BAY, math.degrees(TOWER_DOOR[0] / R_TOWER))] if i == 0 and not PV else [(b, math.degrees(TOWER_DOOR[0] / R_TOWER)) for b in BRIDGES]
TOWER_TOP = 20.6
if PV: y = LV[FLOORS]; annulus('cell', 0, R_TW, y - 0.25, 0, 360, up=False, t=3.0, seg_deg=10); ring(0, R_TOWER + 0.06, y - 0.25, CEIL, tag='wall', walk=False); cylwall('brick', R_TOWER, y, CEIL, 0, 360, t=1.8)
for i, y in enumerate(LV[:FLOORS]):
    top = LV[i + 1] if i + 1 < len(LV) else CEIL; dg = tower_doors(i); dh = y + TOWER_DOOR[1]
    for a0, a1 in arcs_without(dg, -90, 270):
        cylwall('brick', R_TOWER, y, dh, a0, a1, t=1.8); cylwall('cell', R_TW, y, dh, a0, a1, inward=True, t=3.0, vfix=lambda yy, y=y: -(yy - y) / 3.0)
    cylwall('brick', R_TOWER, dh, top, 0, 360, t=1.8); cylwall('cell', R_TW, dh, top - (0.25 if i + 1 < len(LV) else 0), 0, 360, inward=True, t=3.0, vfix=lambda yy, y=y: -(yy - y) / 3.0)
    for c, w in dg:   # the doorways' reveals and lintel
        for sd in (-1, 1):
            q = pol(c + sd * w / 2, (R_TOWER + R_TW) / 2); obox('concrete', [q[0], q[2]], [(R_TOWER - R_TW) / 2 + 0.03, 0.04], c + sd * w / 2, y, dh, t=1.0)
        q = pol(c, (R_TOWER + R_TW) / 2); obox('concrete', [q[0], q[2]], [(R_TOWER - R_TW) / 2 + 0.03, TOWER_DOOR[0] / 2 + 0.04], c, dh - 0.05, dh + 0.12, t=1.0)
    for k in range(12):
        a = k * 30 + 15; p = pol(a, R_TOWER + 0.02)
        obox('dark', [p[0], p[2]], [0.02, 0.22], a, y + 1.3, y + 2.3, t=1.0, skip=('bottom', 'top'))
    cylwall('concrete', R_TOWER + 0.06, y + 2.6, y + 2.8, 0, 360, t=1.0)
    annulus('concrete', R_TOWER, R_TOWER + 0.06, y + 2.8, 0, 360, t=1.0)
    ring(R_TW - 0.02, R_TOWER + 0.06, y, dh, gaps=dg, tag='wall', walk=False)
    ring(R_TW - 0.02, R_TOWER + 0.06, dh, top, tag='wall', walk=False)
    # the room's floor (the ground floor's is the hall's) and ceiling
    annulus('stone', 0, R_TW, y, 0, 360, t=2.0, seg_deg=10)
    if i: ring(0, R_TOWER + 0.06, y - 0.25, y, tag='floor'); annulus('cell', 0, R_TW, y - 0.25, 0, 360, up=False, t=3.0, seg_deg=10)
    # a lamp in the middle of the ceiling
    box('lamp', [-0.2, top - 0.4, -0.2], [0.2, top - (0.25 if i + 1 < len(LV) else 0), 0.2], t=1.0); INT_LAMPS.append([0.0, r3(top - 0.3), 0.0])
    if i == CONTROL_LV:
        # the control room: switch-panel desks round the wall between the doors, screens above them, the master panel north
        for a0, a1 in ((20, 160), (200, 340)):
            for k in range(int((a1 - a0) // 20)):
                a = a0 + 10 + k * 20; q = pol(a, R_TW - 0.38)
                obox('iron', [q[0], q[2]], [0.3, 0.42], a, y, y + 0.85, t=0.5); obox('screen', [q[0], q[2]], [0.22, 0.38], a, y + 0.85, y + 0.88, t=0.5, skip=('bottom',))
                s_ = pol(a, R_TW - 0.06); obox('screen', [s_[0], s_[2]], [0.03, 0.34], a, y + 1.25, y + 1.75, t=0.5); obox('dark', [s_[0], s_[2]], [0.035, 0.38], a, y + 1.2, y + 1.8, t=0.5, skip=('px',))
                obb([q[0], q[2]], [0.3, 0.42], a, y, y + 0.85, tag='desk', walk=False)
        PTS['control'] = {'pos': [r3(v) for v in pol(N_BAY, R_TW - 0.55, y + 1.0)], 'yaw': r3(math.atan2(-math.cos(N_BAY * D2R), -math.sin(N_BAY * D2R))), 'stand': [r3(v) for v in pol(N_BAY, 1.4, y)]}
        PTS['controlLv'] = CONTROL_LV
    else:
        # a guard's desk and a chair
        q = pol(270, 1.9); obox('wood', [q[0], q[2]], [0.35, 0.7], 270, y + 0.72, y + 0.78, t=1.0); obb([q[0], q[2]], [0.35, 0.7], 270, y, y + 0.78, tag='desk', walk=False)
        for e in (-0.55, 0.55):
            lq = np.array(q) + np.array(pol(0, e)); box('iron', [lq[0] - 0.03, y, lq[2] - 0.03], [lq[0] + 0.03, y + 0.72, lq[2] + 0.03], t=0.5, skip=('top', 'bottom'))
cylwall('brick', R_TOWER, CEIL, TOWER_TOP, 0, 360, t=1.8)
ring(0, R_TOWER + 0.06, CEIL, TOWER_TOP, tag='wall', walk=False)

# ---------------------------------------------------------------- the roof: walkway, the low wall up to the slate, slate, the lantern
(annulus if PV else annulus_holed)('lead', R_STEP, R_OUT - 0.42, DECK, **({'a0': 0, 'a1': 360} if PV else {}), t=2.0)
ring(R_STEP - 0.1, R_OUT + 0.15, 18.8, DECK, gaps=[] if PV else [(S_BAY, math.degrees(0.9 / HATCH_R))], tag='roof')
if not PV:
  # the hatch's hole: the walkway each side of it, the frame and the open lid
  for r0, r1 in ((R_STEP - 0.1, HATCH_R - 0.45), (HATCH_R + 0.45, R_OUT + 0.15)):
      cc = pol(S_BAY, (r0 + r1) / 2); obb([cc[0], cc[2]], [(r1 - r0) / 2, 0.5], S_BAY, 18.8, DECK, tag='roof')
  hc = pol(S_BAY, HATCH_R); obox('iron', [hc[0], hc[2]], [0.5, 0.55], S_BAY, DECK, DECK + 0.12, t=0.5, skip=('top', 'bottom'))   # the frame: a rim round the hole
  # the shaft through the roof, from the top floor's ceiling up to the walkway: four walls lining the hole
  _rd, _tg = np.array(pol(S_BAY, 1.0)), np.array(pol(S_BAY + 90, 1.0))
  for _c, _h in ((np.array(hc) + _tg * 0.53, [0.48, 0.03]), (np.array(hc) - _tg * 0.53, [0.48, 0.03]), (np.array(hc) + _rd * 0.48, [0.03, 0.53]), (np.array(hc) - _rd * 0.48, [0.03, 0.53])):
      obox('concrete', [_c[0], _c[2]], _h, S_BAY, CEIL, DECK, t=1.0, skip=('top', 'bottom'))
  lid = pol(S_BAY, HATCH_R - 0.52); obox('iron', [lid[0], lid[2]], [0.03, 0.45], S_BAY, DECK + 0.12, DECK + 1.0, t=0.5)
ring(R_OUT - 0.42, R_OUT + 0.15, DECK, DECK + PARA, tag='parapet', walk=False)
ring(R_STEP - 0.2, R_STEP, DECK, DECK + 1.8, tag='wall', walk=False)
SLOPE_Y = DECK + 1.6   # where the slate starts, on the low wall
cylwall('brick', R_STEP, DECK, SLOPE_Y, 0, 360, t=1.8)
annulus('concrete', R_STEP - 0.15, R_STEP, SLOPE_Y, 0, 360, t=1.0)
RIDGE = (9.0, 23.3); VALLEY = (4.3, 20.6)
cone('slate', R_STEP - 0.15, SLOPE_Y, RIDGE[0], RIDGE[1], t=2.0)
# the inner slope: slate, with twelve open skylights (daylight down into the hall)
for k in range(12):
    a = k * 30; cone('slate', RIDGE[0], RIDGE[1], VALLEY[0], VALLEY[1], a, a + 9, t=2.0)
    cone('slate', RIDGE[0], RIDGE[1], 7.5, 22.6, a + 9, a + 30, t=2.0); cone('slate', 5.6, 21.2, VALLEY[0], VALLEY[1], a + 9, a + 30, t=2.0)
    for f in (7.5, 5.6):   # the skylights' iron frames
        rr = f; yy = RIDGE[1] + (VALLEY[1] - RIDGE[1]) * (RIDGE[0] - rr) / (RIDGE[0] - VALLEY[0])
        for b_ in np.arange(a + 9, a + 30, 3.5):
            p = pol(b_, rr, yy); box('iron', [p[0] - 0.03, yy - 0.03, p[2] - 0.03], [p[0] + 0.03, yy + 0.03, p[2] + 0.03], t=0.5)
# the roof's underside (seen from the galleries): plain whitewash
cone('cell', R_STEP - 0.15, CEIL, RIDGE[0], RIDGE[1] - 0.3, t=3.0, out=False)
for k in range(12):
    a = k * 30; cone('cell', RIDGE[0], RIDGE[1] - 0.3, VALLEY[0], VALLEY[1] - 0.3, a, a + 9, t=3.0, out=False)
    cone('cell', RIDGE[0], RIDGE[1] - 0.3, 7.5, 22.3, a + 9, a + 30, t=3.0, out=False); cone('cell', 5.6, 20.9, VALLEY[0], VALLEY[1] - 0.3, a + 9, a + 30, t=3.0, out=False)
annulus('concrete', R_TOWER, VALLEY[0], VALLEY[1], 0, 360, t=1.0)       # the gutter round the tower's top
annulus('concrete', R_TOWER, VALLEY[0], VALLEY[1] - 0.3, 0, 360, up=False, t=1.0)
# the lantern: glass in an iron frame over the tower, a ball on top
cone('glass', R_TOWER + 0.3, VALLEY[1], 1.0, 24.9, t=1.0, seg_deg=15)
cone('glass', 1.0, 24.9, 0.01, 25.4, t=1.0, seg_deg=15)
cylwall('glass', R_TOWER + 0.3, 20.6, VALLEY[1] + 0.01, 0, 360, t=1.0, seg_deg=15)
annulus('concrete', 0, R_TOWER, 20.6, 0, 360, up=False, t=1.0)
box('iron', [-0.12, 25.35, -0.12], [0.12, 25.6, 0.12], t=0.5)

# ---------------------------------------------------------------- the yard: gravel, a wall all round with a gate, watchtowers, lamps
YARD = 34.0     # the wall's inside, each way from the centre
annulus('gravel', R_OUT, 60, 0.0, 0, 360, t=4.0, seg_deg=6)
# outside the wall: ground to the horizon's fog
quad('gravel', [-80, -0.02, -80], [-80, -0.02, 80], [80, -0.02, 80], [80, -0.02, -80], (-20, -20), (-20, 20), (20, 20), (20, -20), ch='yard-far')
WALL_H = 5.5
def ywall(x0, z0, x1, z1):
    box('concrete', [x0, 0, z0], [x1, WALL_H, z1], t=2.5); col([x0, 0, z0], [x1, WALL_H, z1], 'wall')
    # coils of razor wire along the top
    L = max(x1 - x0, z1 - z0); n = int(L / 0.5)
    for k in range(n):
        f = (k + 0.5) / n; x = x0 + (x1 - x0) * f if x1 - x0 > z1 - z0 else (x0 + x1) / 2; z = z0 + (z1 - z0) * f if z1 - z0 >= x1 - x0 else (z0 + z1) / 2
        box('wire', [x - 0.2, WALL_H, z - 0.2], [x + 0.2, WALL_H + 0.35, z + 0.2], skip=('bottom',))
T = 0.6; GATE = 3.5
ywall(-YARD - T, -YARD - T, YARD + T, -YARD); ywall(-YARD - T, -YARD, -YARD, YARD + T); ywall(YARD, -YARD, YARD + T, YARD + T)
ywall(-YARD - T, YARD, -GATE, YARD + T); ywall(GATE, YARD, YARD + T, YARD + T)
# the main gate: two iron leaves, one ajar (how you got in), in a brick arch
for s in (-1, 1): box('brick', [s * GATE - 0.5 if s > 0 else -GATE - 0.5, 0, YARD - 0.3], [s * GATE + 0.5 if s > 0 else -GATE + 0.5, WALL_H + 1.2, YARD + T + 0.3], t=1.8)
box('brick', [-GATE - 0.5, WALL_H, YARD - 0.3], [GATE + 0.5, WALL_H + 1.2, YARD + T + 0.3], t=1.8)
obox('iron', [-GATE / 2, YARD + 0.3], [GATE / 2, 0.05], 0, 0, WALL_H - 0.3, t=0.5)
col([-GATE, 0, YARD + 0.2], [0, WALL_H, YARD + 0.4], 'gate')
if PV: obox('iron', [GATE / 2, YARD + 0.3], [GATE / 2, 0.05], 0, 0, WALL_H - 0.3, t=0.5); col([0, 0, YARD + 0.2], [GATE, WALL_H, YARD + 0.4], 'gate')
else: gl = [GATE * 0.55, YARD - 1.2]; obox('iron', gl, [GATE / 2, 0.05], -70, 0, WALL_H - 0.3, t=0.5); obb(gl, [GATE / 2, 0.08], -70, 0, WALL_H - 0.3, tag='gate', walk=False)
# watchtowers in the four corners: legs, a cabin
for sx in (-1, 1):
    for sz in (-1, 1):
        cx, cz = sx * (YARD - 2.5), sz * (YARD - 2.5)
        for lx in (-1.2, 1.2):
            for lz in (-1.2, 1.2): box('iron', [cx + lx - 0.1, 0, cz + lz - 0.1], [cx + lx + 0.1, 7.5, cz + lz + 0.1], t=0.5)
        box('concrete', [cx - 1.6, 7.5, cz - 1.6], [cx + 1.6, 7.8, cz + 1.6], t=1.0)
        box('wood', [cx - 1.6, 7.8, cz - 1.6], [cx + 1.6, 8.8, cz + 1.6], t=1.0, skip=('bottom',))
        box('dark', [cx - 1.62, 8.8, cz - 1.62], [cx + 1.62, 9.8, cz + 1.62], t=1.0, skip=('bottom', 'top'))
        box('slate', [cx - 1.9, 9.8, cz - 1.9], [cx + 1.9, 10.1, cz + 1.9], t=1.0)
        col([cx - 1.4, 0, cz - 1.4], [cx + 1.4, 7.5, cz + 1.4], 'tower', walk=False, shoot=False)
# flood lights on poles round the building, aimed at it
LAMPS = []
for k in range(8):
    a = k * 45 + 22.5; p = pol(a, 26)
    box('iron', [p[0] - 0.1, 0, p[2] - 0.1], [p[0] + 0.1, 8, p[2] + 0.1], t=0.5)
    q = pol(a, 25.6); box('dark', [q[0] - 0.35, 7.7, q[2] - 0.35], [q[0] + 0.35, 8.3, q[2] + 0.35], t=0.5)
    qq = pol(a, 25.2); box('lamp', [qq[0] - 0.28, 7.75, qq[2] - 0.28], [qq[0] + 0.28, 8.25, qq[2] + 0.28], t=0.5)   # its lens
    col([p[0] - 0.12, 0, p[2] - 0.12], [p[0] + 0.12, 8, p[2] + 0.12], 'pole', walk=False)
    LAMPS.append([r3(q[0]), 8.0, r3(q[2])])
# cover in the yard: a burned-out prison bus, crates, the exercise yard's benches
def crate(x, z, s=1.1, y=0.0, a=0):
    obox('wood', [x, z], [s / 2, s / 2], a, y, y + s, t=1.0); obb([x, z], [s / 2, s / 2], a, y, y + s, tag='crate')
for (x, z, a) in [(-9, 24, 10), (-7.8, 24.4, -5), (9.5, 23, 30), (-24, 6, 0), (-23.5, 7.2, 20), (23, -8, 45), (14, -25, 0), (-15, -24, 15), (24, 12, 0)] if not PV else [(k * x, k * z, a) for k in (1, -1) for x, z, a in ((-8, 24, 10), (-6.8, 24.4, -5), (4.6, 21.8, 30), (5.8, 22.2, 12), (-2.2, 27, 20), (9.5, 27.5, 0), (-15.5, 21, 40), (-23.5, 9, 20), (-22.6, 10.2, 5), (24, 5, 0), (25.2, 5.3, 25), (-26, 0.8, 15), (21.4, 10.6, 50))]:
    crate(x, z, a=a)
for k in ((1, -1) if PV else (1,)): crate(*((-7.4 * k, 24.2 * k) if PV else (-8.4, 24.1)), 0.8, 1.1, 20)
for bus_c, bus_a in (([17.5, 19.0], -35), ([-17.5, -19.0], -35))[:2 if PV else 1]:
 obox('dark', bus_c, [5.5, 1.25], bus_a, 0.3, 3.0, t=2.0); obox('iron', bus_c, [5.6, 1.3], bus_a, 3.0, 3.15, t=1.0)
 obb(bus_c, [5.5, 1.25], bus_a, 0, 3.0, tag='car', walk=False)
 for e in (-3.5, 3.5):
     for s in (-1, 1):
         wp = np.array(bus_c) + np.array([math.cos(bus_a * D2R), math.sin(bus_a * D2R)]) * e + np.array([-math.sin(bus_a * D2R), math.cos(bus_a * D2R)]) * s * 1.2
         box('dark', [wp[0] - 0.45, 0, wp[1] - 0.45], [wp[0] + 0.45, 0.9, wp[1] + 0.45], t=1.0)
# the hall's cover: overturned mess tables and benches, a sandbagged guard post by the tower door
for (a, r, rot) in [(60, 7.0, 20), (120, 7.0, -30), (200, 7.2, 10), (240, 6.5, 60), (330, 7.0, -10), (20, 7.0, 80), (160, 7.0, 40), (300, 7.0, 5)] if not PV else [(a + k, r_, q) for k in (0, 180) for a, r_, q in ((62, 7.2, 20), (118, 7.2, -20), (90, 8.6, 90), (22, 6.4, 70), (158, 6.4, 20))]:   # inside r 8.5: the way round the hall (r 10.4) left clear
    p = pol(a, r); obox('wood', [p[0], p[2]], [1.2, 0.08], a + rot, 0, 0.95, t=1.0); obb([p[0], p[2]], [1.2, 0.1], a + rot, 0, 0.95, tag='table', walk=False, shoot=True)
    q = pol(a + 4, r + 0.8); obox('wood', [q[0], q[2]], [1.1, 0.18], a + rot, 0, 0.45, t=1.0)
for D_ in DOORS: gp_ = pol(D_, R_TOWER + 1.6); obox('concrete', [gp_[0], gp_[2]], [0.3, 1.4], D_, 0, 1.1, t=1.0); obb([gp_[0], gp_[2]], [0.3, 1.4], D_, 0, 1.1, tag='sandbags', walk=False)
# cover on the galleries: laundry carts and mattresses the prisoners dragged out
for i in range(1, FLOORS):
    for (a, r) in [(40 + i * 37, 10.4), (150 + i * 23, 10.4), (220 + i * 41, 10.4), (320 - i * 17, 10.4)] if not PV else [(a_ + i * 9 + k, 10.4) for k in (0, 180) for a_ in (22, 62, 92)]:   # against the wall: the gallery left free behind
        if in_gap(a, [(b, 20) for b in ((315, 135) if PV else (S_BAY, N_BAY))] + [(0, 18), (180, 18)]): a += 25
        p = pol(a, r); obox('blanket', [p[0], p[2]], [0.15, 0.6], a, LV[i], LV[i] + 1.0, t=1.0); obb([p[0], p[2]], [0.18, 0.6], a, LV[i], LV[i] + 1.0, tag='cover', walk=False)
# hanging lamps in the hall (lit at night: dark bulbs by day)
for k in range(8):
    p = pol(k * 45, 8.0); box('lamp', [p[0] - 0.18, 17.2, p[2] - 0.18], [p[0] + 0.18, 17.5, p[2] + 0.18], t=1.0); INT_LAMPS.append([r3(p[0]), 17.2, r3(p[2])])
    box('iron', [p[0] - 0.01, 17.5, p[2] - 0.01], [p[0] + 0.01, 21.5, p[2] + 0.01], t=1.0, skip=('top', 'bottom'))

# the building's outer wall: colliders (the doorway left open on the ground floor)
if PV:   # in PvP you shoot through the windows of the floors in use (the mission's outer wall stops everything): bars stop only you
    _dg = [(D_, math.degrees(DOOR_W / R_IN)) for D_ in DOORS]; _ww = math.degrees(1.029 / 16.7); _wg = [(k * BAY + math.degrees(math.atan2((p + q) / 2, 16.7)), _ww) for k in range(24) for p, q in WIN_X]
    _ys = [0.0] + [y for w in WIN_Y[:4] for y in w]
    for y0_, y1_ in zip(_ys, _ys[1:] + [DECK - 0.8]):
        win = any(abs(y0_ - w[0]) < 1e-6 for w in WIN_Y)
        for a_, b_ in ([(y0_, 2.6), (2.6, y1_)] if y0_ < 2.6 < y1_ else [(y0_, y1_)]): ring(R_IN - 0.02, R_OUT + 0.08, a_, b_, gaps=(_dg if b_ <= 2.6 else []) + (_wg if win else []), tag='wall', walk=False)
        if win: ring(R_IN - 0.02, R_OUT + 0.08, y0_, y1_, gaps=_dg if y1_ <= 2.6 else [], tag='bars', walk=False, shoot=False)
else: ring(R_IN - 0.02, R_OUT + 0.08, 0, 2.6, gaps=[(D_, math.degrees(DOOR_W / R_IN)) for D_ in DOORS], tag='wall', walk=False)
if not PV: ring(R_IN - 0.02, R_OUT + 0.08, 2.6, DECK - 0.8, tag='wall', walk=False)
ring(R_OUT, R_OUT + 0.08, DECK - 0.8, DECK + PARA, tag='wall', walk=False)

# ---------------------------------------------------------------- named points
PTS['levels'] = LV; PTS['ceil'] = CEIL; PTS['deck'] = DECK; PTS['parapet'] = DECK + PARA
PTS['r'] = {'tower': R_TOWER, 'rail': R_RAIL, 'arch': R_ARCH, 'inner': R_IN, 'outer': R_OUT, 'step': R_STEP, 'gallery': 10.9}
PTS['bays'] = {'north': N_BAY, 'south': S_BAY}
PTS['start'] = [[r3(x), 0, r3(z)] for x, z in ((-1.4, 21.5), (0.0, 22.6), (1.4, 21.5))]
PTS['lz'] = [r3(v) for v in pol(S_BAY - 14, 15.3, DECK)]
PTS['heli'] = [r3(v) for v in pol(S_BAY - 14, 24.0, DECK + 1.2)]
PTS['lamps'] = LAMPS; PTS['intLamps'] = INT_LAMPS
PTS['yard'] = YARD

# ---------------------------------------------------------------- height field: flat ground, the cells' floor too (y 0)
CELL = 0.5; MX = (-82.0, 82.0); MZ = (-82.0, 82.0)
gx = np.arange(MX[0], MX[1] + CELL, CELL); gz = np.arange(MZ[0], MZ[1] + CELL, CELL)
hf = np.zeros((len(gz), len(gx)), np.int16)

# ---------------------------------------------------------------- write the glb
def write_glb(path, items):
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
        if name in COLOR: mats.append({'name': 'pr-' + name, 'pbrMetallicRoughness': {'baseColorFactor': COLOR[name], 'metallicFactor': 0, 'roughnessFactor': 0.7}})
        else:
            b2 = io.BytesIO(); TEX[name].save(b2, 'JPEG', quality=88); imgs.append({'bufferView': view(b2.getvalue()), 'mimeType': 'image/jpeg'}); texs.append({'source': len(imgs) - 1, 'sampler': 0})
            mats.append({'name': 'pr-' + name, 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(texs) - 1}, 'metallicFactor': 0, 'roughnessFactor': 1}})
        MATI[name] = len(mats) - 1; return MATI[name]
    total = 0; stats = {}
    for (mat, ch), m in sorted(items.items()):
        if not m.P: continue
        P3 = np.concatenate(m.P); N3 = np.concatenate(m.N); U3 = np.concatenate(m.U)
        # every triangle wound to face where its normal points (the headset draws front faces only: a triangle wound the other way
        # can't be seen from the side it was meant to be seen from - see-through walls, 16 Dec)
        wn = np.cross(P3[:, 1] - P3[:, 0], P3[:, 2] - P3[:, 0]); flip = (wn * N3.mean(1)).sum(1) < 0
        P3[flip] = P3[flip][:, ::-1]; N3[flip] = N3[flip][:, ::-1]; U3[flip] = U3[flip][:, ::-1]
        P = P3.reshape(-1, 3).astype(np.float32); N = N3.reshape(-1, 3).astype(np.float32); U = U3.reshape(-1, 2).astype(np.float32)
        key = np.c_[np.round(P / 1e-3), np.round(N * 100), np.round(U * 1e3)].astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        P, N, U = P[first], N[first], U[first]; I = inv.ravel().astype(np.uint32)
        for s in range(0, len(I), 3 * 21000):
            Is = I[s:s + 3 * 21000]; used, li = np.unique(Is, return_inverse=True)
            prim = {'attributes': {'POSITION': put(P[used], 'VEC3'), 'NORMAL': put(N[used], 'VEC3'), 'TEXCOORD_0': put(U[used], 'VEC2')}, 'indices': put(li.astype(np.uint16), 'SCALAR', 5123, 34963), 'material': material(mat)}
            meshes.append({'primitives': [prim]}); nodes.append({'name': f'pr-{mat}-{ch}', 'mesh': len(meshes) - 1})
        total += len(I) // 3; stats[mat] = stats.get(mat, 0) + len(I) // 3
    G = {'asset': {'version': '2.0', 'generator': 'tools/prison_make.py', 'extras': {'source': 'Shell from "Panopticon: A Round Prison" by Myles Zhang (Sketchfab Standard licence); the rest made in tools/prison_make.py'}},
         'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'materials': mats, 'textures': texs, 'images': imgs, 'samplers': [{}], 'accessors': accs, 'bufferViews': views}
    while len(blob) % 4: blob.append(0)
    G['buffers'] = [{'byteLength': len(blob)}]
    js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(os.path.join(ROOT, path), 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
    texel = sum(TEX[k].size[0] * TEX[k].size[1] for k in MATI if k in TEX)
    print(path, len(blob) // 1024, 'KB,', total, 'triangles,', len(meshes), 'meshes; texels', round(texel / 1e6, 2), 'M')
    print('  by material', {k: v for k, v in sorted(stats.items(), key=lambda kv: -kv[1])})
write_glb(f'static/assets/{NAME}.glb', MESH)
if not PV: open(os.path.join(ROOT, 'static/assets/prison_height.bin'), 'wb').write(b'HFLD' + struct.pack('<ffff', MX[0], MZ[0], CELL, 0.01) + struct.pack('<ii', len(gx), len(gz)) + hf.tobytes())
def jsv(v):
    if isinstance(v, dict): return '{ ' + ', '.join(f'{k}: {jsv(x)}' for k, x in v.items()) + ' }'
    if isinstance(v, (list, tuple)): return '[' + ', '.join(jsv(x) for x in v) + ']'
    if isinstance(v, bool): return 'true' if v else 'false'
    if isinstance(v, (int, np.integer)): return str(int(v))
    if isinstance(v, (float, np.floating)): s = repr(r3(v)); return s[:-2] if s.endswith('.0') else s
    return json.dumps(v)
with open(os.path.join(ROOT, f'js/game/levels/{NAME}_layout.js'), 'w') as f:
    f.write('// Generated by tools/prison_make.py: do not edit. Colliders and named points of the prison (metres; x east, z south, y up; the\n'
            '// building\'s centre at 0, 0; angles from +x toward +z).\n'
            '//   COLLIDERS [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot]   RINGS [r0, r1, y0, y1, gaps [[start, width] radians], tag, walk, solid, shoot]\n'
            '//   (round the centre: world.js addRing)   OBBS [x, z, half along, half across, angle (radians), y0, y1, tag, walk, solid, shoot] (world.js addObb)\n')
    f.write('export const COLLIDERS = [\n' + ',\n'.join('  ' + jsv(c) for c in COL) + '];\n')
    f.write('export const RINGS = [\n' + ',\n'.join('  ' + jsv(c) for c in RINGS) + '];\n')
    f.write('export const OBBS = [\n' + ',\n'.join('  ' + jsv(c) for c in OBBS) + '];\n')
    f.write('export const P = {\n' + ',\n'.join(f'  {k}: {jsv(v)}' for k, v in PTS.items()) + '};\n')
print('layout:', len(COL), 'boxes,', len(RINGS), 'rings,', len(OBBS), 'turned boxes')
