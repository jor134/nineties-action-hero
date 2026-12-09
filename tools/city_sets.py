# Stage 3 of the city (run by tools/city_make.py, in its namespace, after the textures): three set pieces off the streets.
#   CLUB    the Halcyon, a night club on the middle avenue's west side (block x -57..-9, z 9..57), furnished with You Can't Hide's
#           club kit ("Night Club" by MBRODERI2, CC BY 4.0, cut into pieces by You Can't Hide's tools/club_kit.py): a lobby, a
#           hall with the stage and the DJ, the bar, booths and the lit dance floor. Its music plays (game.js).
#   STATION the police headquarters, overrun (block x 9..57, z 75..123, the first block north of the barricade, east side):
#           the lobby and front desk, the bullpen's desks, the holding cells, the armoury.
#   MARINA  the west waterfront (between z -47 and 49, beyond the west avenue): the quay, three piers, a yacht, speedboats, a
#           boathouse; the water can't be walked on (no ground in the height field there).
# Points for levels/city.js in PTS['sets']; interior lamps added to PTS['intLamps'] (the night's four real lights follow you in).
import math, json, struct, io
import numpy as np
from PIL import Image, ImageDraw, ImageFont

R90 = math.pi / 2
def font(sz):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(f): return ImageFont.truetype(f, sz)
    return ImageFont.load_default()
def sign_tex(text, fg, bg, w=512, h=128, glow=True):
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); f = font(int(h * 0.62)); bb = d.textbbox((0, 0), text, font=f); x = (w - (bb[2] - bb[0])) / 2 - bb[0]; y = (h - (bb[3] - bb[1])) / 2 - bb[1]
    if glow:
        for r in (5, 3, 2): d.text((x, y), text, font=f, fill=tuple(int(c * 0.35 + b * 0.65) for c, b in zip(fg, bg)), stroke_width=r, stroke_fill=tuple(int(c * 0.3 + b * 0.7) for c, b in zip(fg, bg)))
    d.text((x, y), text, font=f, fill=fg); return im
def tint(im, k): return Image.fromarray(np.clip(np.asarray(im.resize((256, 256), Image.LANCZOS), np.float32) * np.array(k), 0, 255).astype(np.uint8))
INT = PTS['intLamps']
def ilamp(x, y, z, w=1.6, d=0.3, mat='lamp', chunk=None, light=True):
    box(mat, [x - w / 2, y - 0.06, z - d / 2], [x + w / 2, y, z + d / 2], 1, chunk=chunk)
    if light: INT.append([round(x, 2), round(y - 0.2, 2), round(z, 2)])
def wall(mat, x0, z0, x1, z1, y0=0.0, y1=4.0, t=2, chunk=None, tag='wall', draw=True, solid=True, shoot=True, walk=True):
    if draw: box(mat, [x0, y0, z0], [x1, y1, z1], t, chunk=chunk)
    col([x0, y0, z0], [x1, y1, z1], tag, walk=walk, solid=solid, shoot=shoot)
def wall_gaps(mat, axis, fixed, a0, a1, gaps, th, y0, y1, head, t=2, chunk=None):
    """a wall along x (axis 'x': z = fixed) or z from a0 to a1 with door gaps [(g0, g1)], a lintel from head up"""
    cuts = [a0] + [v for g in sorted(gaps) for v in g] + [a1]
    for k in range(0, len(cuts), 2):
        s0, s1 = cuts[k], cuts[k + 1]
        if s1 - s0 < 0.01: continue
        if axis == 'x': wall(mat, s0, fixed - th / 2, s1, fixed + th / 2, y0, y1, t, chunk)
        else: wall(mat, fixed - th / 2, s0, fixed + th / 2, s1, y0, y1, t, chunk)
    for g in gaps:
        if axis == 'x': wall(mat, g[0], fixed - th / 2, g[1], fixed + th / 2, head, y1, t, chunk, tag='doorhead')
        else: wall(mat, fixed - th / 2, g[0], fixed + th / 2, g[1], head, y1, t, chunk, tag='doorhead')
SETS = {}

# ================================================================= the club kit
def kit_glb(path):
    d = open(path, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + L]); B = d[20 + L + 8:]
    def acc(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        st = v.get('byteStride', 0); sz = np.dtype(dt).itemsize
        if st and st != n * sz: return np.frombuffer(d[20 + L + 8:], np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n).astype(np.float64)
        return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n).astype(np.float64 if dt == np.float32 else np.int64)
    def img(ti):
        v = J['bufferViews'][J['images'][J['textures'][ti]['source']]['bufferView']]; return Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGBA')
    mats = {}
    for i, m in enumerate(J['materials']):
        pb = m.get('pbrMetallicRoughness', {}); base = img(pb['baseColorTexture']['index']) if 'baseColorTexture' in pb else None
        em = img(m['emissiveTexture']['index']) if 'emissiveTexture' in m else None
        if base is None and em is None: mats[i] = ('ckc_' + m['name'], [c * 0.8 for c in pb.get('baseColorFactor', [0.5, 0.5, 0.5, 1])[:3]] + [1]); continue
        sz = (256, 256); b = np.asarray((base or Image.new('RGBA', sz, (0, 0, 0, 255))).resize(sz, Image.LANCZOS), np.float32)
        rgb = b[..., :3] * (b[..., 3:4] / 255) + 12 * (1 - b[..., 3:4] / 255)     # masked parts over a dark backing (no alpha in our pipelines)
        glowy = em is not None and m['name'] in ('M_Screens', 'M_Floor', 'M_LightsMediumProps')
        if em is not None: rgb = rgb + np.asarray(em.resize(sz, Image.LANCZOS), np.float32)[..., :3] * (1.0 if base is None else 0.6)
        name = ('glowck_' if glowy or m['name'] == 'M_Floor' else 'ck_') + m['name'].lower()
        TEX[name] = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)); mats[i] = (name, None)
    # the dance floor's tiles: lit squares (its own texture is a dark floor; the club's floor glows in colours)
    df = Image.new('RGB', (256, 256)); dd = ImageDraw.Draw(df); rr = np.random.default_rng(4)
    for i in range(4):
        for j in range(4): c = [(255, 40, 160), (40, 160, 255), (160, 60, 255), (255, 170, 40)][int(rr.integers(4))]; dd.rectangle([i * 64 + 3, j * 64 + 3, i * 64 + 60, j * 64 + 60], fill=tuple(int(v * (0.55 + 0.45 * rr.random())) for v in c))
    TEX['glowck_m_floor'] = df
    out = {}
    for n in J['nodes']:
        if 'mesh' not in n: continue
        parts = []
        for p in J['meshes'][n['mesh']]['primitives']:
            a = p['attributes']; P = acc(a['POSITION']); Nn = acc(a['NORMAL']); U = acc(a['TEXCOORD_0']) if 'TEXCOORD_0' in a else np.zeros((len(P), 2)); I = acc(p['indices']).astype(np.int64).reshape(-1, 3)
            parts.append((mats[p['material']], P[I], Nn[I], U[I]))
        out[n['name']] = parts
    return out
CK = kit_glb(CLUBKIT) if CLUBKIT else {}
def kit(name, pos, yaw=0.0, s=1.0, chunk='club', mirror=False):
    """a kit piece (facing +z as the model has it, except: bar and shelf face +x, the bench -x); mirror: flipped along its own z
    (You Can't Hide builds each booth from two benches, the second mirrored: together a half-round seat)"""
    if name not in CK: return
    c, sn = math.cos(yaw), math.sin(yaw); R = np.array([[c, 0, sn], [0, 1, 0], [-sn, 0, c]]); pos = np.asarray(pos, float)
    for (mname, colr), P, Nn, U in CK[name]:
        if colr is not None: COLOR[mname] = colr
        if mirror: P = P * [1, 1, -1]; Nn = Nn * [1, 1, -1]; P, Nn, U = P[:, [0, 2, 1]], Nn[:, [0, 2, 1]], U[:, [0, 2, 1]]
        M(mname, chunk).add((P * s) @ R.T + pos, Nn @ R.T, U)

# ================================================================= CLUB: the Halcyon
CX0, CX1, CZ0, CZ1, CH_ = -56.5, -9.5, 9.5, 56.5, 8.0
TEX['clubfloor'] = tint(TEX['concrete'], (0.28, 0.25, 0.3)); TEX['clubwall'] = tint(TEX['brick'], (0.42, 0.36, 0.48))
TEX['glow_halcyon'] = sign_tex('HALCYON', (255, 70, 190), (20, 8, 30))
ch = 'club'
box('clubfloor', [CX0, -0.2, CZ0], [CX1, 0.02, CZ1], 3, skip=('bottom',), chunk=ch); box('concrete', [CX0 - 0.5, -0.3, CZ0 - 0.5], [CX1 + 0.5, 0.0, CZ1 + 0.5], 3, skip=('bottom',), chunk=ch)   # (and the strip round it to the sidewalks)
# outer walls (the front's doors on the avenue, z 31..35), roof
wall_gaps('brick', 'z', CX1 - 0.2, CZ0, CZ1, [(31.0, 35.0)], 0.4, 0, CH_, 3.0, 3, ch)
wall('brick', CX0, CZ0, CX0 + 0.4, CZ1, 0, CH_, 3, ch); wall('brick', CX0, CZ0, CX1, CZ0 + 0.4, 0, CH_, 3, ch); wall('brick', CX0, CZ1 - 0.4, CX1, CZ1, 0, CH_, 3, ch)
box('concrete', [CX0, CH_, CZ0], [CX1, CH_ + 0.4, CZ1], 4, chunk=ch); col([CX0, CH_, CZ0], [CX1, CH_ + 0.4, CZ1], 'roof')
box('clubfloor', [CX0 + 0.4, CH_ - 0.3, CZ0 + 0.4], [CX1 - 0.4, CH_, CZ1 - 0.4], 4, chunk=ch)   # the black ceiling
# inside the walls: dark painted brick (the outer walls' inner faces are the brick; a thin skin in front of them)
for (a, b, c_, d) in [(CX0 + 0.4, CZ0 + 0.4, CX0 + 0.45, CZ1 - 0.4), (CX0 + 0.4, CZ0 + 0.4, -18.0, CZ0 + 0.45), (CX0 + 0.4, CZ1 - 0.45, -18.0, CZ1 - 0.4)]:
    box('clubwall', [a, 0, b], [c_, CH_ - 0.3, d], 3, chunk=ch)
quad('glow_halcyon', [CX1 + 0.05, 4.2, 37.0], [CX1 + 0.05, 4.2, 29.0], [CX1 + 0.05, 6.2, 29.0], [CX1 + 0.05, 6.2, 37.0], (0, 1), (1, 1), (1, 0), (0, 0), chunk=ch)
box('trimdark', [CX1, 3.0, 30.6], [CX1 + 1.6, 3.15, 35.4], 1, chunk=ch)   # the canopy over the doors
# the lobby (x -18..-9.5, z 24..42): back rooms either side are solid; into the hall through a wide opening (z 30..36)
wall_gaps('clubwall', 'z', -18.0, CZ0, CZ1, [(30.0, 36.0)], 0.3, 0, CH_, 3.2, 3, ch)
wall('clubwall', -18.0, 23.85, CX1 - 0.4, 24.15, 0, CH_, 3, ch); wall('clubwall', -18.0, 41.85, CX1 - 0.4, 42.15, 0, CH_, 3, ch)
col([-18.0, 0, CZ0], [CX1, CH_, 23.85], 'building'); col([-18.0, 0, 42.15], [CX1, CH_, CZ1], 'building')
wall('trimdark', -15.2, 37.5, -14.2, 41.6, 0, 1.1, 1, ch, tag='desk'); box('marble', [-15.3, 1.1, 37.4], [-14.1, 1.18, 41.7], 1, chunk=ch)   # the coat check
for z in (26.0, 40.0): ilamp(-13.8, 3.2, z, 1.2, 0.3, chunk=ch)
# the stage (west, 0.6 high: step up), the DJ, the screens and stacks
wall('trimdark', CX0 + 0.45, 22.0, -49.0, 44.0, 0, 0.6, 2, ch, tag='stage')
kit('djstand', [-53.0, 0.6, 33.0], R90, 1.0); col([-54.2, 0.6, 31.8], [-51.8, 1.8, 34.2], 'desk', walk=False)
for z in (27.0, 39.0): kit('screen', [-56.0, 3.0, z], R90, 1.4)
for z in (22.8, 43.2):
    kit('speaker', [-49.8, 0.6, z], R90, 1.4); col([-50.4, 0.6, z - 0.6], [-49.2, 3.4, z + 0.6], 'speaker', walk=False)
for z in (24.5, 41.5): kit('speaker', [-50.0, 0.6, z], R90, 1.0)
# the dance floor: 3 x 2 lit tiles
for x in (-45.0, -40.94, -36.88):
    for z in (29.6, 36.36): kit('dancefloor', [x, 0.03, z], 0.0, 1.0)
# the bar along the north wall, stools, the back shelves
for k in range(11): kit('bar', [-44.1 + 1.84 * k, 0.02, 51.6], R90, 1.0)
kit('barend', [-45.0, 0.02, 51.6], R90, 1.0); kit('barend', [-44.1 + 1.84 * 10.5, 0.02, 51.6], R90, 1.0)
col([-45.1, 0, 51.1], [-24.3, 1.1, 52.1], 'bar', walk=False)
for k in range(14): kit('barstool', [-44.0 + 1.45 * k, 0.02, 50.4], 0.0, 1.0)
for k in range(22): kit('shelf', [-44.6 + 0.92 * k, 0.02, 55.8], R90, 1.0)
col([-45.1, 0, 55.4], [-24.2, 2.2, 56.1], 'shelf', walk=False)
# booths along the south wall, a table before each
# booths along the south wall facing the floor: each two benches side by side, the first mirrored (a half-round seat), a table before it
for x in (-45.0, -39.5, -34.0, -28.5, -23.0):
    kit('bench', [x - 0.915, 0.02, 11.0], R90, 1.0, mirror=True); kit('bench', [x + 0.915, 0.02, 11.0], R90, 1.0)
    col([x - 1.85, 0, 10.0], [x + 1.85, 1.08, 12.0], 'booth', walk=False)
    kit('table', [x, 0.02, 12.9], R90, 1.0); col([x - 0.63, 0, 12.5], [x + 0.63, 0.5, 13.3], 'table', walk=False)
# high tables round the floor (the kit's table, raised: cover)
for (x, z) in [(-30.0, 24.0), (-27.0, 31.0), (-30.0, 40.0), (-24.0, 44.0), (-24.0, 20.0)]:
    box('trimdark', [x - 0.08, 0, z - 0.08], [x + 0.08, 1.0, z + 0.08], 1, chunk=ch); kit('table', [x, 0.6, z], 0.0, 0.8); col([x - 0.35, 0, z - 0.5], [x + 0.35, 1.0, z + 0.5], 'table', walk=False)
# ceiling: light bars and swivel lights over the floor, speakers; lamps
for x in (-45.0, -41.0, -37.0):
    for z in (27.0, 39.0): kit('swivel', [x, CH_ - 1.4, z], 0.0, 1.0)
for x in range(-46, -20, 4): kit('lightbar', [x, CH_ - 0.6, 47.0], 0.0, 1.5); kit('lightbar', [x, CH_ - 0.6, 16.0], 0.0, 1.5)
for (x, z) in [(-30.0, 18.0), (-30.0, 48.0), (-22.0, 33.0)]: kit('ceilspeaker', [x, CH_ - 1.4, z], 0.0, 1.0)
for (x, z) in [(-42.0, 17.0), (-30.0, 33.0), (-42.0, 48.0), (-24.0, 15.0), (-24.0, 50.0), (-52.0, 33.0)]: ilamp(x, CH_ - 0.3, z, 1.4, 0.4, chunk=ch)
SETS['club'] = {'dj': [-53.0, 2.2, 33.0], 'door': [-9.5, 0, 33.0], 'label': [-33.0, 0, 33.0]}

# ================================================================= STATION: police headquarters
SX0, SX1, SZ0, SZ1, SH = 9.5, 56.5, 75.5, 122.5, 9.0
ch = 'station'
TEX['stfloor'] = tint(TEX['concrete'], (0.85, 0.87, 0.9)); TEX['stwall'] = tint(TEX['concrete'], (1.05, 1.03, 0.98))
TEX['glow_police'] = sign_tex('POLICE', (235, 240, 255), (18, 40, 120))
box('stfloor', [SX0, -0.2, SZ0], [SX1, 0.02, SZ1], 3, skip=('bottom',), chunk=ch); box('concrete', [SX0 - 0.5, -0.3, SZ0 - 0.5], [SX1 + 0.5, 0.0, SZ1 + 0.5], 3, skip=('bottom',), chunk=ch)
wall_gaps('brickpale', 'z', SX0 + 0.2, SZ0, SZ1, [(96.0, 100.0)], 0.4, 0, SH, 2.7, 3, ch)   # the front, on the avenue: the doors
wall('brickpale', SX1 - 0.4, SZ0, SX1, SZ1, 0, SH, 3, ch); wall('brickpale', SX0, SZ0, SX1, SZ0 + 0.4, 0, SH, 3, ch); wall('brickpale', SX0, SZ1 - 0.4, SX1, SZ1, 0, SH, 3, ch)
box('concrete', [SX0 + 0.4, 4.0, SZ0 + 0.4], [SX1 - 0.4, 4.4, SZ1 - 0.4], 4, chunk=ch); col([SX0, 4.0, SZ0], [SX1, SH, SZ1], 'building')   # the floor above: not played
box('concrete', [SX0 - 0.2, SH, SZ0 - 0.2], [SX1 + 0.2, SH + 0.5, SZ1 + 0.2], 4, chunk=ch)
# windows painted on the outside (dark glass with frames) on the front and the two street sides, both storeys; the sign over the doors
for (y0, y1) in [(1.1, 2.7), (5.2, 7.4)]:
    for z in np.arange(78.0, 121.0, 4.0):
        if y0 < 3 and 94.5 < z < 101.5: continue
        quad('dark', [SX0 - 0.02, y0, z - 0.2], [SX0 - 0.02, y0, z + 1.4], [SX0 - 0.02, y1, z + 1.4], [SX0 - 0.02, y1, z - 0.2], (0, 1), (1, 1), (1, 0), (0, 0), chunk=ch)
        box('trim', [SX0 - 0.12, y0 - 0.12, z - 0.3], [SX0, y0, z + 1.5], 1, chunk=ch)
    for x in np.arange(13.0, 55.0, 4.0):
        for zf, s in ((SZ0 - 0.02, 1), (SZ1 + 0.02, -1)):
            a, b = (x + 1.4, x - 0.2) if s > 0 else (x - 0.2, x + 1.4)
            quad('dark', [a, y0, zf], [b, y0, zf], [b, y1, zf], [a, y1, zf], (0, 1), (1, 1), (1, 0), (0, 0), chunk=ch)
quad('glow_police', [SX0 - 0.05, 3.0, 95.0], [SX0 - 0.05, 3.0, 101.0], [SX0 - 0.05, 4.4, 101.0], [SX0 - 0.05, 4.4, 95.0], (0, 1), (1, 1), (1, 0), (0, 0), chunk=ch)
for z in (94.6, 101.4): box('lamp', [SX0 - 0.35, 2.2, z - 0.15], [SX0 - 0.05, 2.6, z + 0.15], 1, chunk=ch)
for z in (93.0, 103.0): box('concrete', [SX0 - 1.6, 0, z - 0.4], [SX0 - 0.8, 0.9, z + 0.4], 1, chunk=ch); col([SX0 - 1.6, 0, z - 0.4], [SX0 - 0.8, 0.9, z + 0.4], 'bollard', walk=False)
# the lobby (x 9.5..20, z 86..112) and its front desk; solid back rooms either side
wall('stwall', SX0 + 0.4, 85.85, 20.0, 86.15, 0, 4.0, 3, ch); wall('stwall', SX0 + 0.4, 111.85, 20.0, 112.15, 0, 4.0, 3, ch)
col([SX0, 0, SZ0], [20.0, 4.0, 85.85], 'building'); col([SX0, 0, 112.15], [20.0, 4.0, SZ1], 'building')
wall_gaps('stwall', 'z', 20.0, 86.0, 112.0, [(102.5, 106.5)], 0.3, 0, 4.0, 2.6, 3, ch)
wall('trimdark', 15.8, 89.0, 17.0, 101.0, 0, 1.1, 1, ch, tag='desk'); box('marble', [15.7, 1.1, 88.9], [17.1, 1.18, 101.1], 1, chunk=ch)
for z in (90.0, 108.0): wall('trimgreen', 10.2, z - 1.2, 10.9, z + 1.2, 0, 0.5, 1, ch, tag='bench', walk=False)
# the bullpen (x 20..44): desks in rows, pillars
for x in (24.0, 30.0, 36.0):
    for z in (80.0, 86.0, 92.0, 104.0, 110.0, 116.0):
        wall('trimdark', x - 0.8, z - 0.4, x + 0.8, z + 0.4, 0, 0.76, 1, ch, tag='desk', walk=False); box('trim', [x - 0.25, 0.76, z - 0.1], [x + 0.25, 1.1, z + 0.15], 1, chunk=ch)
for z in (87.0, 99.0, 111.0): wall('concrete', 41.4, z - 0.3, 42.0, z + 0.3, 0, 4.0, 1, ch, tag='pillar')
for x in (26.0, 34.0, 40.0):
    for z in (81.0, 93.0, 105.0, 117.0): ilamp(x, 4.0, z, 1.6, 0.3, chunk=ch, light=(x == 34.0))
for z in (92.0, 104.0): ilamp(14.0, 4.0, z, 1.6, 0.3, chunk=ch)
# the cells and armoury behind the wall at x 44 (a corridor x 44..47 along the cells)
wall_gaps('stwall', 'z', 44.0, SZ0 + 0.4, SZ1 - 0.4, [(88.0, 90.4), (109.8, 112.2)], 0.3, 0, 4.0, 2.6, 3, ch)
wall('stwall', 44.0, 99.85, SX1 - 0.4, 100.15, 0, 4.0, 3, ch)
for z in (83.5, 91.5): wall('stwall', 47.0, z - 0.15, SX1 - 0.4, z + 0.15, 0, 4.0, 3, ch)
for (z0, z1, gap) in [(75.9, 83.35, None), (83.65, 91.35, (86.0, 87.4)), (91.65, 99.85, None)]:   # cell fronts: bars (stop you, not bullets); the middle cell's door open
    zs = np.arange(z0 + 0.12, z1, 0.22)
    for z in zs:
        if gap and gap[0] < z < gap[1]: continue
        box('metalcon', [46.97, 0, z - 0.025], [47.03, 3.0, z + 0.025], 1, chunk=ch)
    box('metalcon', [46.95, 2.95, z0], [47.05, 3.1, z1], 1, chunk=ch)
    segs = [(z0, gap[0]), (gap[1], z1)] if gap else [(z0, z1)]
    for (a, b) in segs: col([46.95, 0, a], [47.05, 3.0, b], 'bars', shoot=False)
    wall('trimgreen', 54.8, (z0 + z1) / 2 - 1.0, 56.0, (z0 + z1) / 2 + 1.0, 0, 0.45, 1, ch, tag='bunk', walk=False); ilamp(52.0, 4.0, (z0 + z1) / 2, 0.8, 0.3, chunk=ch, light=False)
ilamp(45.5, 4.0, 88.0, 1.0, 0.3, chunk=ch)
# the armoury: racks and a table (the bomb on it)
for z in (101.5, 121.0): wall('metalcon', 46.0, z - 0.3, 55.5, z + 0.3, 0, 2.2, 1, ch, tag='rack', walk=False)
wall('trimdark', 50.0, 109.0, 53.0, 113.0, 0, 0.8, 1, ch, tag='table', walk=False)   # (the bomb at its near edge: levels/city.js)
for z in (106.0, 116.0): ilamp(51.0, 4.0, z, 1.4, 0.3, chunk=ch, light=(z == 106.0))
SETS['station'] = {'door': [9.5, 0, 98.0], 'bomb': [51.5, 0.8, 111.0], 'label': [33.0, 0, 99.0]}

# ================================================================= MARINA: the west waterfront
ch = 'marina'; QX = X0 - 22.0       # the quay's edge (x -97); the water beyond it
MZ0, MZ1 = -47.0, 49.0              # the open stretch (buildings on either side)
TEX['water'] = None
w = np.zeros((256, 256, 3), np.float32); yy, xx = np.mgrid[0:256, 0:256] / 256.0
wv = 0.5 + 0.18 * np.sin(2 * math.pi * (3 * xx + 2 * yy)) + 0.12 * np.sin(2 * math.pi * (7 * yy - 5 * xx) + 1.3) + 0.08 * np.sin(2 * math.pi * (11 * xx + 13 * yy))
w[..., 0], w[..., 1], w[..., 2] = 24 + 22 * wv, 58 + 30 * wv, 74 + 36 * wv; TEX['water'] = Image.fromarray(np.clip(w, 0, 255).astype(np.uint8))
pl = Image.new('RGB', (256, 256)); dp = ImageDraw.Draw(pl); rr = np.random.default_rng(9)
for k in range(8): g = int(rr.integers(-14, 14)); dp.rectangle([0, k * 32, 256, k * 32 + 29], fill=(118 + g, 88 + g, 60 + g)); dp.rectangle([0, k * 32 + 29, 256, k * 32 + 32], fill=(52, 40, 30))
TEX['planks'] = pl
TEX['hullwhite'] = tint(TEX['concrete'], (1.35, 1.35, 1.38)); TEX['hullblue'] = tint(TEX['concrete'], (0.35, 0.5, 0.95)); TEX['hullred'] = tint(TEX['concrete'], (1.0, 0.35, 0.3))
TEX['glow_marina'] = sign_tex('MARINA', (255, 235, 180), (25, 45, 70))
# the water (far out, under the piers and round the boats) and the quay wall
quad('water', [-700, -0.9, MZ0 - 400], [-700, -0.9, MZ1 + 400], [QX, -0.9, MZ1 + 400], [QX, -0.9, MZ0 - 400], (0, 0), (0, 60), (40, 60), (40, 0), chunk=ch)
box('concrete', [QX - 0.3, -2.0, MZ0 - 60], [QX, 0.0, MZ1 + 60], 3, chunk=ch)
box('concrete', [QX, 0.0, MZ0], [QX + 0.35, 0.25, MZ1], 1, chunk=ch)   # the kerb along the edge (shin high: you can step on it, not over the edge)
for z in np.arange(MZ0 + 4, MZ1, 8.0):
    if any(abs(z - pz) < 3 for pz in (-30.0, 0.0, 30.0)): continue
    cyl('pole', [QX + 0.6, 0, z], [QX + 0.6, 0.6, z], 0.18, 8, ch); col([QX + 0.42, 0, z - 0.18], [QX + 0.78, 0.6, z + 0.18], 'bollard', walk=False)
# the end walls where the buildings stop (their sides face the quay)
# the piers: 30 m out, 3 m wide, on posts
PIERS = (-30.0, 0.0, 30.0); PL = 30.0
for pz in PIERS:
    box('planks', [QX - PL, -0.25, pz - 1.5], [QX + 0.0, 0.0, pz + 1.5], 3, chunk=ch)
    for x in np.arange(QX - PL + 1, QX, 4.0):
        for s in (-1, 1): cyl('trimdark', [x, -2.5, pz + s * 1.35], [x, 0.4, pz + s * 1.35], 0.12, 6, ch)
    for x in np.arange(QX - PL + 1, QX, 8.0): ilamp(x, 3.2, pz + 1.35, 0.3, 0.3, chunk=ch, light=False); cyl('pole', [x, 0, pz + 1.35], [x, 3.2, pz + 1.35], 0.05, 6, ch)
# the yacht: moored on the middle pier's north side, a gangway across; deck walkable (0.5), the cabin solid
YX0, YX1, YZ0, YZ1, YD = QX - 28.0, QX - 9.0, 2.2, 7.4, 0.5
box('hullwhite', [YX0 + 3.0, -1.4, YZ0], [YX1, YD, YZ1], 3, chunk=ch)
for (a, b) in [((YX0 + 3.0, YZ0), (YX0, (YZ0 + YZ1) / 2)), ((YX0, (YZ0 + YZ1) / 2), (YX0 + 3.0, YZ1))]:   # the bow: two slanted sides and the deck over it
    quad('hullwhite', [a[0], -1.4, a[1]], [b[0], -1.4, b[1]], [b[0], YD, b[1]], [a[0], YD, a[1]], (0, 0), (1, 0), (1, 1), (0, 1), chunk=ch)
    quad('hullwhite', [b[0], -1.4, b[1]], [a[0], -1.4, a[1]], [a[0], YD, a[1]], [b[0], YD, b[1]], (0, 0), (1, 0), (1, 1), (0, 1), chunk=ch)
M('planks', ch).add(np.array([[[YX0 + 3.0, YD + 0.01, YZ1], [YX0 + 3.0, YD + 0.01, YZ0], [YX0, YD + 0.01, (YZ0 + YZ1) / 2]]]), np.tile([0, 1, 0], (1, 3, 1)), np.array([[(0, 1), (0, 0), (1, 0.5)]]))
box('planks', [YX0 + 3.0, YD, YZ0 + 0.1], [YX1 - 0.1, YD + 0.02, YZ1 - 0.1], 2, chunk=ch)
box('hullblue', [YX0 + 3.0, -0.2, YZ0 - 0.02], [YX1, 0.1, YZ1 + 0.02], 3, chunk=ch)   # the stripe
wall('hullwhite', YX0 + 8.0, YZ0 + 0.9, YX1 - 4.0, YZ1 - 0.9, YD, YD + 2.2, 2, ch, tag='cabin')
box('dark', [YX0 + 8.3, YD + 1.1, YZ0 + 0.86], [YX1 - 4.3, YD + 1.8, YZ1 - 0.86], 1, chunk=ch)
box('hullwhite', [YX0 + 9.0, YD + 2.2, YZ0 + 1.4], [YX1 - 6.0, YD + 2.4, YZ1 - 1.4], 2, chunk=ch); cyl('pole', [YX1 - 7.0, YD + 2.4, (YZ0 + YZ1) / 2], [YX1 - 7.0, YD + 5.5, (YZ0 + YZ1) / 2], 0.06, 6, ch)
for (z0, z1) in [(YZ0, YZ0 + 0.08), (YZ1 - 0.08, YZ1)]: box('metalcon', [YX0 + 3.0, YD + 0.9, z0], [YX1, YD + 0.95, z1], 1, chunk=ch)   # rails
col([YX0, -1.4, YZ0], [YX1, YD, YZ1], 'boat')   # the hull under the deck (its top is the deck: walk on it)
col([YX0 + 3.0, YD, YZ1 - 0.1], [YX1, YD + 0.95, YZ1], 'rail', walk=False, shoot=False); col([YX0 + 3.0, YD, YZ0], [YX1 - 3.5, YD + 0.95, YZ0 + 0.1], 'rail', walk=False, shoot=False)
box('planks', [YX1 - 3.4, 0.0, 1.5], [YX1 - 2.0, 0.25, YZ0 + 0.05], 1, chunk=ch); col([YX1 - 3.4, -0.5, 1.5], [YX1 - 2.0, 0.25, YZ0 + 0.05], 'gangway')
YACHT = {'x0': YX0, 'x1': YX1, 'z0': YZ0, 'z1': YZ1, 'deck': YD, 'gang': [YX1 - 2.7, 1.5, YZ0 + 0.05]}
# speedboats: cover beside the piers (not boarded)
for (x, z, m) in [(QX - 20.0, -26.0, 'hullred'), (QX - 12.0, -34.0, 'hullwhite'), (QX - 22.0, 26.0, 'hullwhite'), (QX - 14.0, -4.0, 'hullred'), (QX - 24.0, 34.0, 'hullblue')]:
    box(m, [x - 3.6, -1.0, z - 1.2], [x + 3.0, 0.35, z + 1.2], 2, chunk=ch); box('hullwhite', [x - 3.6, 0.35, z - 1.1], [x - 1.6, 0.4, z + 1.1], 2, chunk=ch)
    M(m, ch).add(np.array([[[x + 3.0, 0.35, z - 1.2], [x + 4.4, 0.35, z], [x + 3.0, -1.0, z - 1.2]], [[x + 4.4, 0.35, z], [x + 3.0, 0.35, z + 1.2], [x + 3.0, -1.0, z + 1.2]]]), np.tile([1, 0, 0], (2, 3, 1)), np.zeros((2, 3, 2)))
    box('dark', [x - 0.6, 0.35, z - 0.9], [x - 0.3, 1.0, z + 0.9], 1, chunk=ch)
    col([x - 3.6, -1.0, z - 1.2], [x + 4.4, 0.9, z + 1.2], 'boat', walk=False)
# the boathouse on the quay (open on its east side), crates and containers for cover, the sign
BX0, BX1, BZ0, BZ1 = QX + 2.0, QX + 16.0, -45.0, -31.0
wall('metalcon', BX0, BZ0, BX1, BZ0 + 0.3, 0, 6.0, 3, ch); wall('metalcon', BX0, BZ1 - 0.3, BX1, BZ1, 0, 6.0, 3, ch); wall('metalcon', BX0, BZ0, BX0 + 0.3, BZ1, 0, 6.0, 3, ch)
wall_gaps('metalcon', 'z', BX1 - 0.15, BZ0, BZ1, [(BZ0 + 3.0, BZ1 - 3.0)], 0.3, 0, 6.0, 4.0, 3, ch)
box('trimdark', [BX0 - 0.3, 6.0, BZ0 - 0.3], [BX1 + 0.3, 6.3, BZ1 + 0.3], 3, chunk=ch); col([BX0, 6.0, BZ0], [BX1, 6.3, BZ1], 'roof')
ilamp((BX0 + BX1) / 2, 6.0, (BZ0 + BZ1) / 2, 1.6, 0.3, chunk=ch)
quad('glow_marina', [BX1 + 0.05, 4.3, BZ1 - 2.0], [BX1 + 0.05, 4.3, BZ0 + 2.0], [BX1 + 0.05, 5.7, BZ0 + 2.0], [BX1 + 0.05, 5.7, BZ1 - 2.0], (0, 1), (1, 1), (1, 0), (0, 0), chunk=ch)
for (x0, z0, x1, z1, h, m) in [(BX0 + 1.0, BZ0 + 1.0, BX0 + 3.0, BZ0 + 4.0, 1.4, 'trimgreen'), (BX0 + 1.0, BZ1 - 4.0, BX0 + 2.4, BZ1 - 1.0, 1.0, 'trim'), (BX0 + 6.0, BZ0 + 5.0, BX0 + 7.2, BZ0 + 6.2, 1.2, 'trim'),
                               (QX + 4.0, -14.0, QX + 6.4, -8.0, 2.6, 'trimgreen'), (QX + 4.0, 12.0, QX + 6.4, 18.0, 2.6, 'hullblue'), (QX + 9.0, 20.0, QX + 10.4, 21.4, 1.0, 'trim'),
                               (QX + 10.0, -20.0, QX + 11.2, -18.8, 1.1, 'trim'), (QX + 12.0, 38.0, QX + 14.4, 44.0, 2.6, 'hullred'), (QX + 3.0, 40.0, QX + 4.4, 41.4, 1.0, 'trim')]:
    wall(m, x0, z0, x1, z1, 0, h, 2, ch, tag='crate', walk=h < 0.75)
for z in np.arange(MZ0 + 10, MZ1, 24.0): lamp(QX + 3.0, z, -1, 0)
SETS['marina'] = {'yacht': YACHT, 'piers': list(PIERS), 'qx': QX, 'z0': MZ0, 'z1': MZ1, 'boathouse': [BX0, BZ0, BX1, BZ1], 'label': [QX + 8.0, 0, 0.0]}
PTS['sets'] = SETS

# the height field's edits (city_make applies them): the water has no ground; piers, the yacht's deck and the gangway do
def hf_edit(GX, GZ, HGT):
    water = (GX < QX)
    HGT[water] = np.nan
    for pz in PIERS: HGT[(GX >= QX - PL) & (GX < QX) & (GZ >= pz - 1.5) & (GZ < pz + 1.5)] = 0.0
    HGT[(GX >= YX0 + 3.0) & (GX < YX1) & (GZ >= YZ0) & (GZ < YZ1)] = YD
    HGT[(GX >= YX0) & (GX < YX0 + 3.0) & (GZ >= YZ0 + 1.0) & (GZ < YZ1 - 1.0)] = YD
    HGT[(GX >= YX1 - 3.4) & (GX < YX1 - 2.0) & (GZ >= 1.4) & (GZ < YZ0 + 0.1)] = 0.25
    HGT[(GX >= QX) & (GX < QX + 0.35) & (GZ >= MZ0) & (GZ < MZ1)] = 0.25
HF_EDITS.append(hf_edit)
