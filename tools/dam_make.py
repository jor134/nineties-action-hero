# Build the Dam mission's map model from scratch: an original low-poly, flat-coloured power plant above a canyon dam.
# Laid out on js/game/levels/dam_layout.js (building shells, doorways, breaches) so the interiors, routes and objective
# slots in levels/dam.js fit it. Textures are generated here too. Output feeds tools/dam_build.py:
#   python3 tools/dam_make.py /tmp/dam_src.glb && python3 tools/dam_build.py /tmp/dam_src.glb static/assets/dam.glb static/assets/dam_height.bin
# World: metres, +Y up. The town plateau is at y = 40; the road runs along +X in a cutting (y 38.15, z 13.5..25) and crosses the
# canyon (x -95..305) on a bridge; the dam spans the canyon to the north, the reservoir behind it.
import sys, io, json, struct, subprocess, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

out = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
lay = json.loads(subprocess.check_output(['node', '-e', "import('./js/game/levels/dam_layout.js').then(m => console.log(JSON.stringify({ PLANT0: m.PLANT0, PLANT_DZ: m.PLANT_DZ, FLOOR: m.FLOOR, CREST: m.CREST, TOWERS: m.TOWERS })))"], cwd=os.path.join(HERE, '..')))
SH, F, CREST, TOWERS, PLANT_DZ = lay['PLANT0'], lay['FLOOR'], lay['CREST'], lay['TOWERS'], lay['PLANT_DZ']   # SH: the plant as designed (moved PLANT_DZ north below)
R = np.random.default_rng(42)
ROAD_Y, ROAD_Z0, ROAD_Z1 = 38.15, 13.5, 25.0
RIM_W, RIM_E, RIVER = -95.0, 305.0, -100.0
FAR = 1400.0

# ---------------- textures (512 px, tiling) ----------------
def noise(sz, scale, amp, seed):
    r = np.random.default_rng(seed); n = np.zeros((sz, sz))
    for s in scale:
        g = r.random((sz // s + 1, sz // s + 1)); g[-1, :] = g[0, :]; g[:, -1] = g[:, 0]
        n += np.array(Image.fromarray((g * 255).astype(np.uint8)).resize((sz + s, sz + s), Image.BICUBIC))[:sz, :sz] / 255.0 / len(scale)
    return (n - 0.5) * amp
def tex(base, amp=18, scale=(64, 16, 4), seed=1, extra=None):
    sz = 512; img = np.zeros((sz, sz, 3)); img[:] = base; img += noise(sz, scale, amp, seed)[:, :, None]
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    if extra: extra(ImageDraw.Draw(im), im)
    return im
def ribs(d, im):        # corrugated industrial cladding: vertical ribs, a seam every panel
    for x in range(0, 512, 32): d.rectangle([x, 0, x + 4, 512], fill=(118, 46, 34)); d.line([x + 5, 0, x + 5, 512], fill=(178, 82, 62))
    d.line([0, 255, 512, 255], fill=(105, 40, 30), width=3)
def panels(d, im):
    for x in range(0, 512, 128): d.line([x, 0, x, 512], fill=(150, 145, 135), width=2)
    for y in range(0, 512, 128): d.line([0, y, 512, y], fill=(150, 145, 135), width=2)
def windows(d, im):
    d.rectangle([0, 0, 512, 512], fill=(38, 52, 66))
    for x in range(0, 512, 128): d.rectangle([x, 0, x + 8, 512], fill=(70, 74, 80))
    for x in range(8, 512, 128): d.polygon([(x + 20, 0), (x + 60, 0), (x + 10, 512), (x - 30, 512)], fill=(55, 72, 90))
def strata(d, im):
    for y in range(0, 512, 37): d.line([0, y, 512, y + 6], fill=(120, 92, 72), width=5)
def fence(d, im):
    for x in range(0, 512, 128): d.rectangle([x, 0, x + 10, 512], fill=(30, 80, 72))
    d.rectangle([0, 0, 512, 14], fill=(30, 80, 72))
    for x in range(0, 512, 16): d.line([x, 14, x, 512], fill=(48, 128, 116))
def ripples(d, im):
    r = np.random.default_rng(3)
    for _ in range(120): x, y = r.integers(0, 512, 2); d.line([x, y, x + r.integers(10, 40), y], fill=(110, 165, 205), width=2)
def dam_face(d, im):
    for x in range(0, 512, 64): d.line([x, 0, x, 512], fill=(160, 155, 145), width=2)
    for y in range(0, 512, 96): d.line([0, y, 512, y], fill=(170, 165, 155), width=1)
def lines(d, im):
    d.rectangle([0, 0, 512, 512], fill=(70, 70, 74))
def markings(d, im): pass
sys.path.insert(0, HERE); from dam_textures import make as make_textures
TEX = make_textures()   # name: (image, metres per repeat)

# ---------------- mesh building ----------------
MESH = {k: [] for k in TEX}   # per material: list of triangles [(p0,p1,p2)]
def tri(m, a, b, c): MESH[m].append((np.array(a, float), np.array(b, float), np.array(c, float)))
def quad(m, a, b, c, d): tri(m, a, b, c); tri(m, a, c, d)
def box(m, mn, mx, faces='tbxXzZ', top=None, side=None):
    """axis-aligned box; faces: t top, b bottom, x -X, X +X, z -Z, Z +Z. top/side: material overrides"""
    x0, y0, z0 = mn; x1, y1, z1 = mx; T = top or m; S = side or m
    if 't' in faces: quad(T, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0])
    if 'b' in faces: quad(m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1])
    if 'Z' in faces: quad(S, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1])
    if 'z' in faces: quad(S, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0])
    if 'X' in faces: quad(S, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1])
    if 'x' in faces: quad(S, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0])
def obox(m, c, sz, yaw):
    cs, sn = math.cos(yaw), math.sin(yaw); hx, hy, hz = sz[0] / 2, sz[1] / 2, sz[2] / 2
    P = lambda x, y, z: [c[0] + x * cs + z * sn, c[1] + y, c[2] - x * sn + z * cs]
    v = [P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz), P(hx, -hy, -hz), P(-hx, -hy, -hz), P(-hx, hy, -hz), P(hx, hy, -hz)]
    for f in ((0, 1, 2, 3), (4, 5, 6, 7), (1, 4, 7, 2), (5, 0, 3, 6), (3, 2, 7, 6)): quad(m, *[v[i] for i in f])
def cyl(m, c, r, y0, y1, n=12, top=None, cap=True):
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        p0 = [c[0] + r * math.cos(a0), c[1] + r * math.sin(a0)]; p1 = [c[0] + r * math.cos(a1), c[1] + r * math.sin(a1)]
        quad(m, [p1[0], y0, p1[1]], [p0[0], y0, p0[1]], [p0[0], y1, p0[1]], [p1[0], y1, p1[1]])
        if cap: tri(top or m, [c[0], y1, c[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]])
def cone(m, c, r, y0, y1, n=8):
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        tri(m, [c[0] + r * math.cos(a1), y0, c[1] + r * math.sin(a1)], [c[0] + r * math.cos(a0), y0, c[1] + r * math.sin(a0)], [c[0], y1, c[1]])
        tri(m, [c[0], y0, c[1]], [c[0] + r * math.cos(a0), y0, c[1] + r * math.sin(a0)], [c[0] + r * math.cos(a1), y0, c[1] + r * math.sin(a1)])
def quad_out(m, a, b, c, d, out):   # a quad wound to face along `out`
    n = np.cross(np.subtract(b, a), np.subtract(c, a))
    if np.dot(n, out) < 0: a, b, c, d = d, c, b, a
    quad(m, a, b, c, d)
def strip(m, L, Rr, y):   # a flat band (facing up) between two polylines of (x, z) points, left and right edges
    for (l0, l1, r0_, r1_) in zip(L, L[1:], Rr, Rr[1:]):
        quad_out(m, [l0[0], y, l0[1]], [r0_[0], y, r0_[1]], [r1_[0], y, r1_[1]], [l1[0], y, l1[1]], (0, 1, 0))
def ground(m, x0, x1, z0, z1, y): quad(m, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0])
def wall_x(m, x, z0, z1, y0, y1, out):   # a wall in the plane x, facing out (+1 / -1)
    if out > 0: quad(m, [x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1])
    else: quad(m, [x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0])
def wall_z(m, z, x0, x1, y0, y1, out):
    if out > 0: quad(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z])
    else: quad(m, [x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z])
def fence_run(p0, p1, h=2.2, post=3.0, y=F):
    """solid teal fence panels on posts between two ground points (x, z), both faces"""
    a, b = np.array(p0, float), np.array(p1, float); L = np.linalg.norm(b - a); d = (b - a) / L; n = np.array([-d[1], d[0]])
    quad('fence', [a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]])
    quad('fence', [b[0], y, b[1]], [a[0], y, a[1]], [a[0], y + h, a[1]], [b[0], y + h, b[1]])
    for t in np.arange(0, L + 0.01, post):
        q = a + d * t; box('metal', [q[0] - 0.06, y, q[1] - 0.06], [q[0] + 0.06, y + h + 0.15, q[1] + 0.06], 'xXzZt')

# windows: dark strips just proud of a wall (inset by 'pad' from the ends), in bands
def window_bands_x(x, z0, z1, out, ys, h=1.4, pad=2.0, every=None):
    for y in ys:
        if every:
            z = z0 + pad
            while z + every[0] <= z1 - pad + 0.01: wall_x('window', x + out * 0.03, z, z + every[0], y, y + h, out); z += every[0] + every[1]
        else: wall_x('window', x + out * 0.03, z0 + pad, z1 - pad, y, y + h, out)
def window_bands_z(z, x0, x1, out, ys, h=1.4, pad=2.0, every=None):
    for y in ys:
        if every:
            x = x0 + pad
            while x + every[0] <= x1 - pad + 0.01: wall_z('window', z + out * 0.03, x, x + every[0], y, y + h, out); x += every[0] + every[1]
        else: wall_z('window', z + out * 0.03, x0 + pad, x1 - pad, y, y + h, out)
def parapet(x0, x1, z0, z1, y, h=0.9, t=0.4):
    box('trim', [x0 - 0.1, y, z0 - 0.1], [x1 + 0.1, y + h, z0 + t], 'tbxXzZ'); box('trim', [x0 - 0.1, y, z1 - t], [x1 + 0.1, y + h, z1 + 0.1], 'tbxXzZ')
    box('trim', [x0 - 0.1, y, z0 + t], [x0 + t, y + h, z1 - t], 'tbxXzZ'); box('trim', [x1 - t, y, z0 + t], [x1 + 0.1, y + h, z1 - t], 'tbxXzZ')
def building(x0, x1, z0, z1, top, faces='xXzZ', bands=True, roofm='roof'):
    """a closed shell: walls on the given sides (others are shared), roof, parapet, a trim band at the base, window bands"""
    for f in faces:
        if f == 'x': wall_x('wall', x0, z0, z1, F, top, -1)
        if f == 'X': wall_x('wall', x1, z0, z1, F, top, 1)
        if f == 'z': wall_z('wall', z0, x0, x1, F, top, -1)
        if f == 'Z': wall_z('wall', z1, x0, x1, F, top, 1)
    ground(roofm, x0, x1, z0, z1, top); parapet(x0, x1, z0, z1, top)
    if bands:
        ys = [F + 4.2 + 4.5 * k for k in range(int((top - F - 6) / 4.5))]
        if 'x' in faces: window_bands_x(x0, z0, z1, -1, ys, every=(3.0, 1.6))
        if 'X' in faces: window_bands_x(x1, z0, z1, 1, ys, every=(3.0, 1.6))
        if 'z' in faces: window_bands_z(z0, x0, x1, -1, ys, every=(3.0, 1.6))
        if 'Z' in faces: window_bands_z(z1, x0, x1, 1, ys, every=(3.0, 1.6))
def upper_walls(x0, x1, z0, z1, ybase, top, faces):   # walls of a taller block above a lower neighbour's roof
    for f in faces:
        if f == 'x': wall_x('wall', x0, z0, z1, ybase, top, -1)
        if f == 'X': wall_x('wall', x1, z0, z1, ybase, top, 1)
        if f == 'z': wall_z('wall', z0, x0, x1, ybase, top, -1)
        if f == 'Z': wall_z('wall', z1, x0, x1, ybase, top, 1)

# ================= terrain =================
# plateau west of the canyon (grass), with the road strip and the site pavements on top; east plateau; canyon; river
ground('grass', -FAR, RIM_W, -FAR, ROAD_Z0, F); ground('grass', -FAR, RIM_W, ROAD_Z1, FAR, F)
ground('grass', RIM_E, FAR, -FAR, ROAD_Z0, F); ground('grass', RIM_E, FAR, ROAD_Z1, FAR, F)
# the road and its cutting: asphalt at ROAD_Y between retaining walls, both plateaus and over the bridge
for x0, x1 in ((-FAR, RIM_W), (RIM_E, FAR)):
    ground('asphalt', x0, x1, ROAD_Z0, ROAD_Z1, ROAD_Y)
    wall_z('concrete', ROAD_Z0 - 0.01, x0, x1, ROAD_Y, F, 1); wall_z('concrete', ROAD_Z1 + 0.01, x0, x1, ROAD_Y, F, -1)   # just on the high side of the height-field cell edges
    for xs in np.arange(x0, x1, 12.0):   # dashed centre line, edge lines
        ground('paint', xs, xs + 6, 19.1, 19.4, ROAD_Y + 0.02)
    ground('paint', x0, x1, ROAD_Z0 + 0.4, ROAD_Z0 + 0.55, ROAD_Y + 0.02); ground('paint', x0, x1, ROAD_Z1 - 0.55, ROAD_Z1 - 0.4, ROAD_Y + 0.02)
# kerb barrier along the north side of the road (jersey barrier on the plateau edge), the plant's perimeter fence to the south
for x0, x1 in ((-FAR, RIM_W),):
    box('concrete', [x0, F, 0.6], [x1, F + 0.35, 1.4], 'tzZ'); box('concrete', [x0, F + 0.35, 0.85], [x1, F + 0.95, 1.15], 'tzZ')
fence_run((-FAR, 28.8), (RIM_W - 2, 28.8), h=2.4)
# canyon: stepped rock walls down to the river on both sides, the river between
for rim, sgn in ((RIM_W, 1), (RIM_E, -1)):
    offs, ys = [0, 6, 14, 24, 34], [F, 10.0, -30.0, -70.0, RIVER]
    for k in range(4):
        x = rim + sgn * offs[k]
        if k == 0:   # the top cliff leaves a notch where the road deck runs onto the bridge
            wall_x('rock', x, -FAR, FAR, ys[1], ROAD_Y - 1.4, sgn)
            wall_x('rock', x, -FAR, ROAD_Z0 - 1.0, ROAD_Y - 1.4, F, sgn); wall_x('rock', x, ROAD_Z1 + 1.0, FAR, ROAD_Y - 1.4, F, sgn)
        else: wall_x('rock', x, -FAR, FAR, ys[k + 1], ys[k], sgn)
        xa, xb = sorted((x, rim + sgn * offs[k + 1]))
        ground('rock', xa, xb, -FAR, FAR, ys[k + 1])
ground('rock', RIM_W + 34, RIM_E - 34, -FAR, FAR, RIVER)

# ================= the bridge (road deck over the canyon, a steel arch under it) =================
box('concrete', [RIM_W, ROAD_Y - 1.4, ROAD_Z0 - 1.0], [RIM_E, ROAD_Y, ROAD_Z1 + 1.0], 'tbzZ', top='asphalt')
for xs in np.arange(RIM_W, RIM_E, 12.0): ground('paint', xs, xs + 6, 19.1, 19.4, ROAD_Y + 0.02)
for zr in (ROAD_Z0 - 0.9, ROAD_Z1 + 0.6):
    box('metal', [RIM_W, ROAD_Y, zr], [RIM_E, ROAD_Y + 1.1, zr + 0.3], 'tzZ')
span, mid = RIM_E - RIM_W, (RIM_W + RIM_E) / 2
for zr in (ROAD_Z0 + 1.0, ROAD_Z1 - 1.5):
    pts = [(RIM_W + 10 + (span - 20) * t, -20 + (ROAD_Y - 3 + 20) * math.sin(math.pi * t)) for t in np.linspace(0, 1, 25)]
    for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
        quad('teal', [xa, ya, zr], [xb, yb, zr], [xb, yb + 2.2, zr], [xa, ya + 2.2, zr]); quad('teal', [xb, yb, zr + 0.5], [xa, ya, zr + 0.5], [xa, ya + 2.2, zr + 0.5], [xb, yb + 2.2, zr + 0.5])
        quad('teal', [xa, ya + 2.2, zr], [xb, yb + 2.2, zr], [xb, yb + 2.2, zr + 0.5], [xa, ya + 2.2, zr + 0.5])
    for t in np.linspace(0.08, 0.92, 12):
        x = RIM_W + 10 + (span - 20) * t; y = -20 + (ROAD_Y - 3 + 20) * math.sin(math.pi * t)
        if ROAD_Y - 1.4 - (y + 2.2) > 0.5: box('teal', [x - 0.3, y + 2.2, zr], [x + 0.3, ROAD_Y - 1.4, zr + 0.5], 'xXzZ')

# ================= the dam, the reservoir =================
cz, R0 = CREST['cz'], CREST['r0']      # arch centre (downstream, south) and crest radius: the dam bows north into the reservoir (dam_layout.js CREST)
TH = CREST['th']; assert abs(mid - CREST['cx']) < 1e-6
def arc_pt(t, r): a = (t - 0.5) * 2 * TH; return mid + r * math.sin(a), cz - r * math.cos(a)
N = 32; crest = CREST['y']; WATER = 31.0   # the crest at plateau level: you walk onto it from the west plateau
for i in range(N):
    t0, t1 = i / N, (i + 1) / N
    a0, a1 = arc_pt(t0, R0), arc_pt(t1, R0); b0, b1 = arc_pt(t0, R0 + 10), arc_pt(t1, R0 + 10); c0, c1 = arc_pt(t0, R0 - 70), arc_pt(t1, R0 - 70)
    quad('asphalt', [a0[0], crest + 0.02, a0[1]], [a1[0], crest + 0.02, a1[1]], [b1[0], crest + 0.02, b1[1]], [b0[0], crest + 0.02, b0[1]])   # crest road, asphalt like the road that leads onto it
    quad('dam', [a1[0], crest, a1[1]], [a0[0], crest, a0[1]], [c0[0], RIVER, c0[1]], [c1[0], RIVER, c1[1]])                   # downstream face
    quad('dam', [b0[0], crest, b0[1]], [b1[0], crest, b1[1]], [b1[0], WATER - 2, b1[1]], [b0[0], WATER - 2, b0[1]])        # upstream face
    quad('water_far', [b0[0], WATER, b0[1]], [b0[0], WATER, -FAR], [b1[0], WATER, -FAR], [b1[0], WATER, b1[1]])           # reservoir
def by_tower(x, z):   # a parapet piece inside a tower, or across its door, is left out
    for T in TOWERS:
        x0, x1, z0, z1, _ = T['box']
        if x0 - 0.3 < x < x1 + 0.3 and z0 - 0.3 < z < z1 + 0.3: return True
        if abs(x - T['door']) < 2.2 and z1 - 1.0 < z < z1 + 2.0: return True
    return False
NP = N * 12
PAR = ((R0, R0 + 0.5), (R0 + 9.5, R0 + 10.0))   # crest parapets: solid precast walls 0.5 m thick, 1.1 m high, both sides of the road (tools/dam_build.py: the same bands)
for i in range(NP):   # in short pieces, left out at the towers and their doors
    t0, t1 = i / NP, (i + 1) / NP
    for ri, ro in PAR:
        if ri > R0 + 5 and by_tower(*((np.array(arc_pt(t0, (ri + ro) / 2)) + arc_pt(t1, (ri + ro) / 2)) / 2)): continue
        i0, i1, o0, o1 = arc_pt(t0, ri), arc_pt(t1, ri), arc_pt(t0, ro), arc_pt(t1, ro); y0, y1 = crest, crest + 1.1
        P = lambda q, y: [q[0], y, q[1]]
        c = np.array([(i0[0] + o1[0]) / 2, (y0 + y1) / 2, (i0[1] + o1[1]) / 2]); fo = lambda *q: np.mean([np.array(v) for v in q], 0) - c
        for qa in ((P(i0, y1), P(i1, y1), P(o1, y1), P(o0, y1)), (P(i0, y0), P(i1, y0), P(i1, y1), P(i0, y1)), (P(o0, y0), P(o1, y0), P(o1, y1), P(o0, y1)),
                   (P(i0, y0), P(o0, y0), P(o0, y1), P(i0, y1)), (P(i1, y0), P(o1, y0), P(o1, y1), P(i1, y1))):
            quad_out('trim', *qa, fo(*qa))
    if i % 4 < 2: strip('paint', [arc_pt(t0, R0 + 4.92), arc_pt(t1, R0 + 4.92)], [arc_pt(t0, R0 + 5.08), arc_pt(t1, R0 + 5.08)], crest + 0.04)   # dashed centre line
    for rr in (R0 + 0.8, R0 + 9.2):
        if rr > R0 + 5 and by_tower(*((np.array(arc_pt(t0, rr)) + arc_pt(t1, rr)) / 2)): continue
        strip('paint', [arc_pt(t0, rr - 0.08), arc_pt(t1, rr - 0.08)], [arc_pt(t0, rr + 0.08), arc_pt(t1, rr + 0.08)], crest + 0.04)   # edge lines
for T in TOWERS:   # intake towers on the upstream edge of the crest (dam_layout.js TOWERS): a door onto the crest, windows on the sides
    x0, x1, z0, z1, top = T['box']
    box('concrete', [x0, WATER - 4, z0], [x1, top, z1], 'tXxzZ', top='roof'); parapet(x0, x1, z0, z1, top, h=0.6)
    window_bands_x(x0, z0, z1, -1, [crest + 5.5], h=1.2, pad=1.5); window_bands_x(x1, z0, z1, 1, [crest + 5.5], h=1.2, pad=1.5)
    box('trim', [T['door'] - 1.8, crest + 2.6, z1], [T['door'] + 1.8, crest + 2.9, z1 + 0.6], 'tbxXZ')   # a hood over the door
    box('yellow', [x0 - 0.05, crest + 7.6, z1 - 0.05], [x1 + 0.05, crest + 8.0, z1 + 0.05], 'Z')   # a painted band
ground('water', RIM_W + 34, RIM_E - 34, arc_pt(0.5, R0 - 70)[1], FAR, RIVER + 0.4)   # the river below the dam

# ================= car park (north of the road) =================
CP = (-283.0, -100.0, -83.0, -38.5); CPY = 40.4
box('carpark', [CP[0], F - 0.3, CP[2]], [CP[1], CPY, CP[3]], 'txXzZ')
for z in (-80.5, -60.0):   # bays: white lines
    for x in np.arange(CP[0] + 6, CP[1] - 6, 3.0): ground('paint', x, x + 0.12, z, z + 5.5, CPY + 0.02)
for z in (-52.0,):
    for x in np.arange(CP[0] + 6, CP[1] - 6, 3.0): ground('paint', x, x + 0.12, z, z + 5.5, CPY + 0.02)
for x0, x1 in ((-261, -243), (-227, -209), (-166, -148), (-146, -132)):    # planted islands along the north fence
    box('concrete', [x0, CPY, -75.6], [x1, CPY + 0.25, -73.8], 'xXzZ', top='grass')
# car park fence (lower), gap for the gate lane
cpf = 1.6
fence_run((CP[0], CP[2]), (-206.0, CP[2]), h=cpf, y=CPY); fence_run((-198.0, CP[2]), (-126.5, CP[2]), h=cpf, y=CPY); fence_run((-115.5, CP[2]), (CP[1], CP[2]), h=cpf, y=CPY);   # gap x -126.5..-115.5: the road to the dam
   # gap x -206..-198: the way north to the power plant's east hall door
fence_run((CP[0], CP[2]), (CP[0], CP[3]), h=cpf, y=CPY); fence_run((CP[1], CP[2]), (CP[1], CP[3]), h=cpf, y=CPY)
fence_run((CP[0], CP[3]), (-209.5, CP[3]), h=cpf, y=CPY); fence_run((-199.5, CP[3]), (CP[1], CP[3]), h=cpf, y=CPY)
# gate lane down to the road, a gatehouse and a canopy over it
ground('asphalt', -209.5, -199.5, CP[3], 0.6, F + 0.02)
fence_run((-209.5, CP[3]), (-209.5, -13.0), h=cpf); fence_run((-199.5, CP[3]), (-199.5, -13.0), h=cpf)
box('wall', [-218, F, -27], [-212, F + 3.2, -21], 'txXzZ', top='roof'); window_bands_x(-212, -27, -21, 1, [F + 1.1], h=1.1, pad=0.6)
for x in (-209.7, -199.3):
    for z in (-25.6, -21.4): box('metal', [x - 0.15, F, z - 0.15], [x + 0.15, F + 5.5, z + 0.15], 'xXzZ')
box('trim', [-213, F + 5.5, -26.2], [-196, F + 6.3, -20.8], 'tbxXzZ'); box('yellow', [-209.45, F + 1.0, -23.6], [-209.25, F + 6.0, -23.4], 'xXzZt')   # boom, raised

# ================= the road from the car park to the dam: north out of the car park's east gap, bending onto the crest's west end =================
def bez(p0, p1, p2, p3, n=14): return [tuple(((1 - t) ** 3) * np.array(p0) + 3 * ((1 - t) ** 2) * t * np.array(p1) + 3 * (1 - t) * t * t * np.array(p2) + t ** 3 * np.array(p3)) for t in np.linspace(0, 1, n)]
_e0, _e1 = np.array(arc_pt(0, R0)), np.array(arc_pt(0, R0 + 10))      # the crest's west end: south (east-side) and north (west-side) corners
_tg = np.array(arc_pt(0.001, R0 + 5)) - arc_pt(0, R0 + 5); _tg /= np.linalg.norm(_tg)
DR_L = [(-126.0, z) for z in np.linspace(CP[2], -150.0, 12)][:-1] + bez((-126.0, -150.0), (-126.0, -162.0), tuple(_e1 - _tg * 14), tuple(_e1))
DR_R = [(-116.0, z) for z in np.linspace(CP[2], -150.0, 12)][:-1] + bez((-116.0, -150.0), (-116.0, -162.0), tuple(_e0 - _tg * 14), tuple(_e0))
strip('asphalt', DR_L, DR_R, F + 0.02)
lerp = lambda f: [tuple(np.array(l) * (1 - f) + np.array(r) * f) for l, r in zip(DR_L, DR_R)]
for f in (0.08, 0.92): strip('paint', lerp(f - 0.008), lerp(f + 0.008), F + 0.04)
C0, C1 = lerp(0.492), lerp(0.508)
for k in range(0, len(C0) - 1, 2): strip('paint', C0[k:k + 2], C1[k:k + 2], F + 0.04)
def on_dam_road(x, z): return -130 < x < -100 and -192 < z < CP[2] + 2

# ================= the power plant site: built where it was designed, south of the road, then moved PLANT_DZ along z to stand north of the car park =================
mark = {k: len(v) for k, v in MESH.items()}
for (x0, x1, z0, z1) in ((-270, -196, 29.2, 36.4), (-241.0, -230.0, 95.3, 120.0), (-216, -189, 132.0, 140.0), (-252.25, -241.04, 120.3, 131.0)):   # paved paths and aprons (clear of the buildings)
    ground('concrete', x0, x1, z0, z1, F + 0.04)
A, H_, W_, E_, EH = SH['annex'], SH['hall'], SH['west'], SH['east'], SH['ehall']
TW = [-275.0, -253.0, H_[3], 143.4, 69.3]   # tower behind the turbine hall (closed)
# entrance block (annex): north / west / east walls, glazed entrance
building(A[0], A[1], A[2], A[3], A[4], 'xXz')
wall_z('window', A[2] - 0.03, -273.0, -251.0 - 8.5, F + 0.2, F + 3.2, -1)          # entrance glazing either side of the door
box('trim', [-274.0, F + 3.2, A[2] - 2.4], [-258.0, F + 3.6, A[2]], 'tbxXz')      # entrance canopy
for x in (-279.2, -266.0, -253.2): box('trim', [x - 0.45, F, A[2] - 0.5], [x + 0.45, A[4], A[2]], 'xXzt')   # pilasters
# turbine hall: tall, walls above the low neighbours, a raised clerestory on the roof
upper_walls(H_[0], H_[1], H_[2], H_[3], F, H_[4], 'Z')
wall_z('wall', H_[2], H_[0], A[0], F, H_[4], -1); upper_walls(A[0], H_[1], H_[2], H_[3], A[4], H_[4], 'z')
wall_x('wall', H_[0], H_[2], W_[2], F, H_[4], -1); upper_walls(H_[0], H_[1], W_[2], H_[3], W_[4], H_[4], 'x')
wall_x('wall', H_[1], H_[2], E_[2], F, H_[4], 1); upper_walls(H_[0], H_[1], E_[2], H_[3], E_[4], H_[4], 'X')
ground('roof', H_[0], H_[1], H_[2], H_[3], H_[4]); parapet(H_[0], H_[1], H_[2], H_[3], H_[4])
window_bands_x(H_[0], W_[2], H_[3], -1, [W_[4] + 1.0], h=2.4, every=(4.0, 2.0)); window_bands_x(H_[1], E_[2], H_[3], 1, [E_[4] + 1.0], h=2.4, every=(4.0, 2.0))
window_bands_z(H_[2], A[0], H_[1], -1, [A[4] + 4.0, A[4] + 9.0], h=2.4, every=(4.0, 2.0))
box('wall', [-284.0, H_[4], 70.0], [-259.0, 69.3, 105.0], 'tXxzZ', top='roof'); window_bands_x(-284.0, 70, 105, -1, [H_[4] + 1.6], h=2.6, pad=1.0); window_bands_x(-259.0, 70, 105, 1, [H_[4] + 1.6], h=2.6, pad=1.0)
for x in (-280, -272, -264): box('metal', [x - 1.2, H_[4], 110], [x + 1.2, H_[4] + 2.0, 113], 'tXxzZ')   # roof vents
# wings
building(W_[0], W_[1], W_[2], W_[3], W_[4], 'xzZ'); building(E_[0], E_[1], E_[2], E_[3], E_[4], 'XzZ')
# tower block behind the hall
building(TW[0], TW[1], TW[2], TW[3], TW[4], 'xXZ'); upper_walls(TW[0], TW[1], TW[2], TW[3], H_[4], TW[4], 'z')
box('metal', [-266, TW[4], 128], [-262, TW[4] + 6, 132], 'tXxzZ')
# east hall with its loading bays on the north side and a roof monitor
building(EH[0], EH[1], EH[2], EH[3], EH[4], 'xXzZ')
for x0 in (-224.1, -212.0, -199.8, -187.7): wall_z('metal', EH[2] - 0.04, x0, x0 + 6.1, F, F + 5.5, -1); box('yellow', [x0 - 0.1, F + 5.5, EH[2] - 0.3], [x0 + 6.2, F + 5.8, EH[2]], 'tbxXz')
box('wall', [-203.9, EH[4], 114.6], [-182.6, 71.3, 125.3], 'tXxzZ', top='roof'); window_bands_z(114.6, -203.9, -182.6, -1, [EH[4] + 2.0], h=2.5, pad=1.0)
# silos and tanks to the west, small tanks along the road side, silos east
for (x, z, r, h) in ((-330, 52, 6, 24), (-330, 68, 6, 24), (-320, 96, 8.5, 18), (-318, 140, 7, 14), (-142, 88, 5, 20), (-142, 76, 5, 20)):   # (the east pair stood back off the dam road)
    cyl('wall', (x, z), r, F, F + h, 16, top='roof'); cyl('teal', (x, z), r + 0.15, F + h - 1.2, F + h, 16, top='roof')
    box('metal', [x - 0.4, F, z + r - 0.1], [x + 0.4, F + h, z + r + 0.6], 'xXZ')
for x in (-212, -197, -182): cyl('purple', (x, 47), 2.0, F, F + 4.2, 10, top='metal')
# switchyard: pad, fence, gantries, transformers
ground('purple', -230, -155, 60, 86, F + 0.03)
fence_run((-230, 60), (-155, 60), h=2.0); fence_run((-230, 60), (-230, 86), h=2.0); fence_run((-155, 60), (-155, 86), h=2.0)
for x in (-218, -199, -180):
    for z in (65, 76):
        box('orange', [x - 2.2, F, z - 1.5], [x + 2.2, F + 2.6, z + 1.5], 'tXxzZ'); cyl('metal', (x, z), 0.5, F + 2.6, F + 4.0, 6)
    for z in (62.5, 83.5):
        box('teal', [x + 5 - 0.3, F, z - 0.3], [x + 5 + 0.3, F + 9.0, z + 0.3], 'xXzZ'); box('teal', [x + 5 - 0.3, F + 9.0, z - 0.3], [x + 5 + 0.3, F + 9.6, z + 0.3], 'txXzZ')
    box('teal', [x + 4.7, F + 8.4, 62.2], [x + 5.3, F + 9.0, 83.8], 'tbxXzZ')

for k, v in MESH.items():   # move the plant north
    for i in range(mark[k], len(v)): v[i] = tuple(np.array([q[0], q[1], q[2] + PLANT_DZ]) for q in v[i])
PLANT_BOX = (-306.0, -165.0, 28.0 + PLANT_DZ, 145.0 + PLANT_DZ)   # where it stands now (trees and town buildings keep out)
def in_plant(x, z, m=4.0): return PLANT_BOX[0] - m < x < PLANT_BOX[1] + m and PLANT_BOX[2] - m < z < PLANT_BOX[3] + m
# ================= around: trees, a few town buildings, the visitor centre on the rim =================
# The trees are not in the model: the game draws the Grand Prix pines (tools/gp_trees.py) at these spots, written to
# js/game/levels/dam_trees.js as [x, z, scale] (the random draws stay the same, so the rest of the map doesn't move)
TREES = []
def tree(x, z, s=1.0):
    if not in_plant(x, z) and not on_dam_road(x, z): TREES.append([round(float(x), 2), round(float(z), 2), round(float(s), 3)])
for x, z in [(-300, -95), (-270, -98), (-230, -96), (-180, -95), (-140, -97), (-110, -92), (-300, 5), (-285, -15), (-255, -20), (-170, -12), (-140, 5), (-120, -20),
             (-345, 40), (-350, 120), (-345, 180), (-290, 175), (-250, 178), (-170, 180), (-120, 130), (-110, 70), (-108, 40), (-300, -140), (-200, -140), (-130, -150)]:
    tree(x + R.uniform(-2, 2), z + R.uniform(-2, 2), R.uniform(0.85, 1.3))
for (x0, x1, z0, z1, h) in ((-420, -380, -120, -80, 12), (-420, -390, 40, 90, 16), (-470, -430, 120, 170, 10)):   # (two more stood where the plant is now)
    building(x0, x1, z0, z1, F + h)
building(-130, -100, -360, -330, F + 10)   # visitor centre on the west rim, looking at the dam
box('trim', [-134, F, -336], [-96, F + 0.3, -326], 'txXzZ')

open(os.path.join(HERE, '..', 'js', 'game', 'levels', 'dam_trees.js'), 'w').write(
    '// Tree spots round the dam town, written by tools/dam_make.py: [x, z, scale] on the plateau (the game draws the pines)\nexport const TREES = ' + json.dumps(TREES) + ';\n')
# ================= the backdrop: a ring all round the map with the canyon country painted on it (dam_textures.canyon_panorama) =================
# Out where the map ends you see buttes, mesas and far ranges in Grand Canyon reds instead of the edge of the ground and an empty sky.
# Inside the camera's 900 m reach from anywhere you can walk; the game draws it unlit and without haze (game.js glossMap), so its sky
# meets the level's clear colour (levels/dam.js sky) at the top edge. Normals up: nothing in the model depends on them for this one.
RING_C, RING_R, RING_REP, RING_SEG = (10.0, -160.0), 540.0, 2, 128
RING_Y0, RING_Y1, RING_BASE = 38.0, 200.0, -112.0   # picture from y0 (its bottom row) to y1 (top row); below y0 its bottom colour down past the river
FARUV = []
for i in range(RING_SEG):
    a0, a1 = 2 * math.pi * i / RING_SEG, 2 * math.pi * (i + 1) / RING_SEG; u0, u1 = RING_REP * i / RING_SEG, RING_REP * (i + 1) / RING_SEG
    p0 = (RING_C[0] + RING_R * math.cos(a0), RING_C[1] + RING_R * math.sin(a0)); p1 = (RING_C[0] + RING_R * math.cos(a1), RING_C[1] + RING_R * math.sin(a1))
    for (ya, yb, va, vb) in ((RING_Y0, RING_Y1, 0.999, 0.0), (RING_BASE, RING_Y0, 0.999, 0.999)):
        A, B, C, D = [p0[0], ya, p0[1]], [p1[0], ya, p1[1]], [p1[0], yb, p1[1]], [p0[0], yb, p0[1]]
        n = np.cross(np.subtract(B, A), np.subtract(C, A)); inward = (RING_C[0] - p0[0], 0, RING_C[1] - p0[1])
        if np.dot(n, inward) >= 0: tri('far', A, B, C); tri('far', A, C, D); FARUV += [((u0, va), (u1, va), (u1, vb)), ((u0, va), (u1, vb), (u0, vb))]
        else: tri('far', D, C, B); tri('far', D, B, A); FARUV += [((u0, vb), (u1, vb), (u1, va)), ((u0, vb), (u1, va), (u0, va))]

# ---------------- write the glTF (positions, normals, planar texture coordinates) ----------------
blob = bytearray(); views, accs, meshes, nodes, mats, imgs, texs = [], [], [], [], [], [], []
def view(b, target=None):
    while len(blob) % 4: blob.append(0)
    v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b)}
    if target: v['target'] = target
    blob.extend(b); views.append(v); return len(views) - 1
ntri = 0
for name, ts in MESH.items():
    if not ts: continue
    img, tile = TEX[name]; bio = io.BytesIO(); img.save(bio, 'JPEG', quality=88)
    imgs.append({'bufferView': view(bio.getvalue()), 'mimeType': 'image/jpeg'}); texs.append({'source': len(imgs) - 1, 'sampler': 0})
    mats.append({'name': name, 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(texs) - 1}, 'metallicFactor': 0.0, 'roughnessFactor': 0.9}})
    T = np.array(ts); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); ln = np.linalg.norm(n, axis=1); keep = ln > 1e-9; T, n = T[keep], n[keep] / ln[keep, None]
    P = T.reshape(-1, 3); Nn = np.repeat(n, 3, axis=0); ax = np.abs(Nn)
    u = np.where(ax[:, 1] >= np.maximum(ax[:, 0], ax[:, 2]), P[:, 0], np.where(ax[:, 0] >= ax[:, 2], P[:, 2], P[:, 0]))
    v = np.where(ax[:, 1] >= np.maximum(ax[:, 0], ax[:, 2]), P[:, 2], -P[:, 1])
    UV = (np.stack([u, v], 1) / tile).astype(np.float32); P = P.astype(np.float32); Nn = Nn.astype(np.float32)
    if name == 'far': UV = np.array(FARUV, np.float32).reshape(-1, 2); Nn[:] = (0, 1, 0)   # its own picture coordinates (see the backdrop above)
    I = np.arange(len(P), dtype=np.uint32); a = len(accs); ntri += len(T)
    accs += [{'bufferView': view(P.tobytes(), 34962), 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()},
             {'bufferView': view(Nn.tobytes(), 34962), 'componentType': 5126, 'count': len(P), 'type': 'VEC3'},
             {'bufferView': view(UV.tobytes(), 34962), 'componentType': 5126, 'count': len(P), 'type': 'VEC2'},
             {'bufferView': view(I.tobytes(), 34963), 'componentType': 5125, 'count': len(I), 'type': 'SCALAR'}]
    meshes.append({'name': name, 'primitives': [{'attributes': {'POSITION': a, 'NORMAL': a + 1, 'TEXCOORD_0': a + 2}, 'indices': a + 3, 'material': len(mats) - 1}]})
    nodes.append({'name': 'map-' + name, 'mesh': len(meshes) - 1})
nodes.append({'name': 'map', 'children': list(range(len(nodes)))})
while len(blob) % 4: blob.append(0)
G = {'asset': {'version': '2.0', 'generator': 'nah dam_make.py'}, 'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': meshes, 'materials': mats,
     'textures': texs, 'images': imgs, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print('map', out, ntri, 'triangles', len(meshes), 'materials', round(os.path.getsize(out) / 1e6, 1), 'MB')
