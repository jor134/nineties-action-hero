# City skylines on the horizon (21 Dec, Jordan: "backgrounds to downtown, prison and future city ... a city in the horizon. The
# future city should have futuristic buildings"). One painted panorama per map and time of day, on the same dome as the
# Battlefield's (game.js buildBackdrop; tools/battlefield_sky.py): seamless left to right, wrapped twice round the map, rows by
# elevation (ROWS, the same knots as the Battlefield). The foot of each picture is the map's own fog colour (its level file's
# sky), so the ground's haze runs into it with no seam.
#   downtown - a 1990s city: glass and stone towers, setbacks, spires, antennas with red lights; by night lit windows and an
#              orange city glow
#   prison   - the city across the water: low hills and a small skyline, far off in the haze
#   future   - futuristic towers: needles, tapered blades, rings, sky bridges, curved sails; by night neon strips, light bands
# Painted at twice the size and scaled down (smooth edges). usage: python3 tools/city_sky.py  ->  static/assets/sky_<map>_<day|night>.png
import os, math
import numpy as np, cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H, S = 2048, 384, 2                     # output size; painted at S times that
ROWS = [(-4, 383), (0, 336), (3, 296), (6, 256), (9, 216), (12, 180), (16, 148), (22, 116), (35, 76), (55, 36), (90, 0)]
WW, HH = W * S, H * S
def row(e): return float(np.interp(e, [k for k, _ in ROWS], [r for _, r in ROWS])) * S
E = np.interp(np.arange(HH) / S, [r for _, r in ROWS][::-1], [k for k, _ in ROWS][::-1])   # each painted row's elevation
def c255(v): return tuple(round(x * 255) for x in v[:3])

# each map: its fog colours (= the level file's sky, day and night), and how its sky runs up from the horizon
MAPS = {
    'downtown': {'day': c255([0.62, 0.74, 0.88]), 'night': c255([0.03, 0.042, 0.085]), 'glow': (70, 44, 30), 'seed': 11},
    'prison':   {'day': c255([0.6, 0.7, 0.82]),   'night': c255([0.02, 0.025, 0.055]), 'glow': (40, 32, 30), 'seed': 23},
    'future':   {'day': c255([0.62, 0.72, 0.85]), 'night': c255([0.02, 0.03, 0.07]),  'glow': (46, 22, 66), 'seed': 37},
}

def wrap_poly(img, pts, col):
    for dx in (-WW, 0, WW): cv2.fillPoly(img, [np.array([(int(px + dx), int(py)) for px, py in pts], np.int32)], col)
def wrap_rect(img, x0, y0, x1, y1, col):
    for dx in (-WW, 0, WW): cv2.rectangle(img, (int(x0 + dx), int(y0)), (int(x1 + dx), int(y1)), col, -1)
def wrap_line(img, x0, y0, x1, y1, col, t=1):
    for dx in (-WW, 0, WW): cv2.line(img, (int(x0 + dx), int(y0)), (int(x1 + dx), int(y1)), col, t)
def wrap_ell(img, x, y, ax, ay, col, t=-1, a0=0, a1=360):
    for dx in (-WW, 0, WW): cv2.ellipse(img, (int(x + dx), int(y)), (max(1, int(ax)), max(1, int(ay))), 0, a0, a1, col, t)
def mix(a, b, t): return tuple(a[i] * (1 - t) + b[i] * t for i in range(3))

def sky(name, night):
    M = MAPS[name]; fog = M[night and 'night' or 'day']
    if night:   # dark overhead, the fog colour at the horizon, a city glow just above it
        top = mix(fog, (0, 0, 4), 0.55); stops = [(-4, fog), (0, mix(fog, M['glow'], 0.75)), (4, mix(fog, M['glow'], 0.35)), (12, fog), (40, mix(fog, top, 0.6)), (90, top)]
    else:       # hazy pale at the horizon, a deeper blue overhead
        top = (88, 132, 196); stops = [(-4, fog), (0, mix(fog, (235, 238, 240), 0.25)), (6, fog), (25, mix(fog, top, 0.5)), (90, top)]
    img = np.zeros((HH, WW, 3), np.float32)
    for c in range(3): img[:, :, c] = np.interp(E, [k for k, _ in stops], [v[c] for _, v in stops])[:, None]
    r = np.random.default_rng(M['seed'] + (5 if night else 0))
    if not night:   # soft clouds, high and low
        L = np.zeros((HH, WW), np.float32)
        for _ in range(26):
            x, y = r.uniform(0, WW), r.uniform(row(30), row(6)); w = r.uniform(60, 220) * S; h = r.uniform(5, 13) * S
            for k in range(5): wrap_ell(L, x + r.uniform(-w, w) * 0.5, y + r.uniform(-h, h) * 0.4, w * r.uniform(0.3, 0.6), h * r.uniform(0.5, 1), 1.0)
        L = np.clip(cv2.GaussianBlur(L, (0, 0), 9 * S) * 0.55, 0, 0.6)[:, :, None]; img = img * (1 - L) + np.array((246, 248, 252), np.float32) * L
    else:           # a few stars, thinning toward the glowing horizon
        for _ in range(500):
            x, y = r.uniform(0, WW), r.uniform(0, row(10)); b = r.uniform(0.25, 1) * min(1, (row(10) - y) / (row(10) - row(40)))
            wrap_rect(img, x, y, x + S - 1, y + S - 1, tuple(v * b + (1 - b) * fog[i] for i, v in enumerate((220, 225, 240))))
    return img, fog, r

def haze(img, mask, col, fog, t):
    a = mask[:, :, None]; c = np.array(mix(col, fog, t), np.float32); return img * (1 - a) + c * a

# ---- 1990s towers: a skyline layer drawn into its own colour image + mask, then laid over the sky
def tower_90s(L, A, lit, r, x0, w, yb, top, night, tone):
    pts = [(x0, yb)]; x1 = x0 + w; k = r.integers(0, 6); tip = None
    if k == 0: pts += [(x0, top), (x1, top)]                                                       # flat
    elif k == 1:                                                                                   # setbacks
        t2, t3 = top + (yb - top) * 0.12, top + (yb - top) * 0.25; i1, i2 = w * 0.15, w * 0.3
        pts += [(x0, t3), (x0 + i1, t3), (x0 + i1, t2), (x0 + i2, t2), (x0 + i2, top), (x1 - i2, top), (x1 - i2, t2), (x1 - i1, t2), (x1 - i1, t3), (x1, t3)]
        if r.random() < 0.6: tip = (x0 + w / 2, top, r.uniform(8, 22) * S)
    elif k == 2: pts += [(x0, top + w * 0.35), (x0 + w / 2, top), (x1, top + w * 0.35)]             # pyramid cap
    elif k == 3: pts += [(x0, top), (x1, top + w * 0.55)]                                          # slanted crown
    elif k == 4: pts += [(x0, top + w * 0.25), (x1, top + w * 0.25)]; wrap_ell(A, x0 + w / 2, top + w * 0.25, w / 2, w * 0.25, 1.0, -1, 180, 360); wrap_ell(L, x0 + w / 2, top + w * 0.25, w / 2, w * 0.25, tone, -1, 180, 360)
    else: pts += [(x0, top), (x1, top)]; tip = (x0 + w * r.uniform(0.3, 0.7), top, r.uniform(14, 40) * S)   # flat + mast
    pts += [(x1, yb)]; wrap_poly(A, pts, 1.0); wrap_poly(L, pts, tone)
    if tip:
        wrap_line(A, tip[0], tip[1], tip[0], tip[1] - tip[2], 1.0, max(1, S)); wrap_line(L, tip[0], tip[1], tip[0], tip[1] - tip[2], tone, max(1, S))
        if night: lit.append((tip[0], tip[1] - tip[2], (255, 40, 30), 1.4))
    # windows: a grid; by day a faint pattern of glass, by night a scatter lit warm or cool
    fl, col = r.uniform(3.2, 4.6) * S, r.uniform(2.6, 4) * S; ystart = top + (w * 0.35 if k in (2, 4) else w * 0.6 if k == 3 else 3 * S)
    y = ystart
    while y < yb - 2 * S:
        x = x0 + col * 0.6
        while x < x1 - col * 0.6:
            if night:
                if r.random() < 0.09: lit.append((x, y, (255, 206, 130) if r.random() < 0.75 else (190, 210, 245), 0.45))
            elif r.random() < 0.5: wrap_rect(L, x, y, x + S - 1, y + S - 1, tuple(v * 0.86 for v in tone))
            x += col
        y += fl

def skyline_90s(img, fog, r, night, base_e, hmin, hmax, wmin, wmax, tone, hz, gapp=0.35):
    L = np.zeros((HH, WW, 3), np.float32); A = np.zeros((HH, WW), np.float32); lit = []
    x, yb = 0.0, row(base_e)
    while x < WW:
        w = r.uniform(wmin, wmax) * S; e = r.uniform(hmin, hmax) if r.random() > 0.15 else r.uniform(hmax, hmax * 1.35)
        f = r.uniform(0.82, 1.12); t = tuple(min(255, max(0, v * f)) for v in tone)   # brighter or darker, same hue
        tower_90s(L, A, lit, r, x, w, yb, row(e), night, t)
        x += w + (r.uniform(2, 25) * S if r.random() < gapp else 0)
    a = A[:, :, None]; c = L * (1 - hz) + np.array(fog, np.float32) * hz
    img = img * (1 - a) + c * a
    return img, lit

# ---- futuristic towers
def tower_future(L, A, lit, r, x0, w, yb, top, night, tone, accent):
    x1 = x0 + w; cx = x0 + w / 2; k = r.integers(0, 6); neon = []
    if k == 0:    # a needle: a slim shaft tapering to a long point
        pts = [(x0, yb), (x0 + w * 0.15, top + (yb - top) * 0.25), (cx, top - (yb - top) * 0.12), (x1 - w * 0.15, top + (yb - top) * 0.25), (x1, yb)]
        neon.append((cx, top, cx, yb))
    elif k == 1:  # a tapered blade, its top cut on a slant
        pts = [(x0, yb), (x0 + w * 0.2, top + w * 0.6), (x1 - w * 0.1, top), (x1, yb)]; neon.append((x1 - w * 0.12, top + 4 * S, x1 - w * 0.02, yb))
    elif k == 2:  # a curved sail
        n = 14; pts = [(x0, yb)] + [(x0 + w * (i / n) ** 0.6, top + (yb - top) * (1 - math.sin(i / n * math.pi / 2)) * 0.02 + (yb - top) * (i / n) ** 2.2) for i in range(n + 1)] + [(x1, yb)]
        pts = [(x0, yb), (x0, top)] + [(x0 + w * (i / n), top + (yb - top) * (i / n) ** 2.4) for i in range(1, n + 1)] + [(x1, yb)]
        neon.append((x0 + 2 * S, top, x0 + 2 * S, yb))
    elif k == 3:  # a tower with a ring (a disc seen edge-on) near the top
        pts = [(x0 + w * 0.2, yb), (x0 + w * 0.2, top), (x1 - w * 0.2, top), (x1 - w * 0.2, yb)]; ry = top + (yb - top) * r.uniform(0.12, 0.3)
        wrap_ell(A, cx, ry, w * 0.9, w * 0.14, 1.0); wrap_ell(L, cx, ry, w * 0.9, w * 0.14, tuple(v * 1.08 for v in tone)); neon.append((cx - w * 0.9, ry, cx + w * 0.9, ry))
    elif k == 4:  # stepped, glowing crown
        t2 = top + (yb - top) * 0.1; pts = [(x0, yb), (x0, t2), (x0 + w * 0.25, t2), (x0 + w * 0.25, top), (x1 - w * 0.25, top), (x1 - w * 0.25, t2), (x1, t2), (x1, yb)]
        neon.append((x0 + w * 0.25, top, x1 - w * 0.25, top))
    else:         # a twisting column: alternate wide and narrow floors
        pts = [(x0, yb)]; n = 8
        for i in range(n + 1): yy = yb - (yb - top) * i / n; dd = w * (0.12 if i % 2 else 0); pts.append((x0 + dd, yy))
        pts += [(x1 - (w * (0.12 if i % 2 else 0)), yb - (yb - top) * i / n) for i in range(n, -1, -1)]
    wrap_poly(A, pts, 1.0); wrap_poly(L, pts, tone)
    if night:
        for (ax, ay, bx, by) in neon:
            if r.random() < 0.45: lit.append(('line', ax, ay, bx, by, tuple(v * 0.8 for v in accent)))
        lit.append((cx, top - (yb - top) * (0.12 if k == 0 else 0), (255, 60, 90) if r.random() < 0.5 else accent, 1.2))
        y = top + (yb - top) * 0.15
        while y < yb - 3 * S:   # light bands round some floors, and lit window strips
            if r.random() < 0.04: lit.append(('line', x0 + w * 0.25, y, x1 - w * 0.25, y, accent))
            elif r.random() < 0.16: lit.append(('line', x0 + w * 0.35, y, x1 - w * 0.35, y, (150, 170, 200)))
            y += r.uniform(4, 8) * S
    else:   # glass catching the sky: a bright edge, faint floor lines
        wrap_line(L, x0 + w * 0.3, top + (yb - top) * 0.1, x0 + w * 0.3, yb, tuple(min(255, v * 1.12) for v in tone), S)
        y = top + (yb - top) * 0.15
        while y < yb - 3 * S:
            if r.random() < 0.6: wrap_line(L, x0 + w * 0.25, y, x1 - w * 0.25, y, tuple(v * 0.9 for v in tone), 1)
            y += r.uniform(3, 6) * S

def skyline_future(img, fog, r, night, base_e, hmin, hmax, wmin, wmax, tone, hz, accents):
    L = np.zeros((HH, WW, 3), np.float32); A = np.zeros((HH, WW), np.float32); lit = []
    x, yb = 0.0, row(base_e); towers = []
    while x < WW:
        w = r.uniform(wmin, wmax) * S; e = r.uniform(hmin, hmax) if r.random() > 0.2 else r.uniform(hmax, hmax * 1.5)
        f = r.uniform(0.84, 1.14); t = tuple(min(255, max(0, v * f)) for v in tone)
        tower_future(L, A, lit, r, x, w, yb, row(e), night, t, accents[r.integers(0, len(accents))]); towers.append((x, w, row(e)))
        x += w + (r.uniform(4, 30) * S if r.random() < 0.45 else 0)
    for i in range(len(towers) - 1):   # sky bridges between some neighbours
        (ax, aw, at), (bx, bw, bt) = towers[i], towers[i + 1]
        if r.random() < 0.3:
            yy = max(at, bt) + (yb - max(at, bt)) * r.uniform(0.2, 0.6); wrap_rect(A, ax + aw * 0.5, yy, bx + bw * 0.5, yy + 1.5 * S, 1.0); wrap_rect(L, ax + aw * 0.5, yy, bx + bw * 0.5, yy + 1.5 * S, tone)
            if night: lit.append(('line', ax + aw * 0.5, yy, bx + bw * 0.5, yy, accents[0]))
    a = A[:, :, None]; c = L * (1 - hz) + np.array(fog, np.float32) * hz
    img = img * (1 - a) + c * a
    return img, lit

def glow_lights(img, lits, strength=1.0):
    G = np.zeros_like(img); C = np.zeros_like(img)
    for li in lits:
        if li[0] == 'line':
            _, ax, ay, bx, by, col = li; wrap_line(C, ax, ay, bx, by, col, S); wrap_line(G, ax, ay, bx, by, col, 3 * S)
        else:
            x, y, col, s = li; rr = max(1, int(S * s)); wrap_ell(C, x, y, rr, rr, col); wrap_ell(G, x, y, rr * 3, rr * 3, tuple(v * 0.5 for v in col))
    return img + (cv2.GaussianBlur(G, (0, 0), 4 * S) * 0.6 + cv2.GaussianBlur(C, (0, 0), 0.6 * S)) * strength

def hills(img, fog, r, base_e, amp, col, hz):
    A = np.zeros((HH, WW), np.float32); xs = np.arange(0, WW + 8, 8)
    f = sum(r.uniform(0.5, 1) * np.sin(xs / WW * 2 * math.pi * k + r.uniform(0, 6.3)) for k in (1, 2, 3, 5, 8))   # seamless: whole waves round the panorama
    f = (f - f.min()) / (f.max() - f.min()); top = [row(base_e + amp * v) for v in f]
    pts = [(0, row(-4))] + [(x, t) for x, t in zip(xs, top)] + [(WW, row(-4))]; wrap_poly(A, pts, 1.0)
    a = A[:, :, None]; return img * (1 - a) + np.array(mix(col, fog, hz), np.float32) * a

def finish(img, fog, name, tod):
    img[np.arange(HH) > row(-0.6)] = img[np.arange(HH) > row(-0.6)] * 0.2 + np.array(fog, np.float32) * 0.8   # the foot: into the fog
    out = cv2.resize(np.clip(img, 0, 255).astype(np.float32), (W, H), interpolation=cv2.INTER_AREA)
    out += np.random.default_rng(1).normal(0, 1.2, out.shape).astype(np.float32)   # grain, so the flats don't band
    p = os.path.join(ROOT, f'static/assets/sky_{name}_{tod}.png'); cv2.imwrite(p, cv2.cvtColor(np.clip(out, 0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR)); print(p)

for night in (False, True):
    tod = 'night' if night else 'day'
    # Downtown: two layers of 90s towers, the far one in the haze
    img, fog, r = sky('downtown', night)
    img, l1 = skyline_90s(img, fog, r, night, -0.5, 4, 11, 14, 46, (150, 162, 180) if not night else (14, 17, 28), 0.55 if not night else 0.35)
    img, l2 = skyline_90s(img, fog, r, night, -1.5, 2, 8, 18, 60, (92, 102, 120) if not night else (8, 10, 17), 0.22 if not night else 0.1, gapp=0.5)
    if night: img = glow_lights(img, l1 + l2, 1.0)
    finish(img, fog, 'downtown', tod)
    # the Prison: low hills across the water and a small city on them, far off
    img, fog, r = sky('prison', night)
    img = hills(img, fog, r, -0.8, 3.2, (120, 132, 140) if not night else (10, 12, 20), 0.6 if not night else 0.4)
    img, l1 = skyline_90s(img, fog, r, night, 0.4, 1.2, 4.2, 8, 26, (140, 150, 165) if not night else (12, 14, 22), 0.5 if not night else 0.3, gapp=0.75)
    img = hills(img, fog, np.random.default_rng(99), -1.2, 1.6, (104, 116, 120) if not night else (7, 8, 14), 0.3 if not night else 0.15)
    if night: img = glow_lights(img, l1, 0.8)
    finish(img, fog, 'prison', tod)
    # Future City: futuristic towers in two layers
    acc = [(60, 230, 255), (255, 70, 200), (140, 120, 255)]
    img, fog, r = sky('future', night)
    img, l1 = skyline_future(img, fog, r, night, -0.5, 6, 15, 10, 36, (168, 182, 200) if not night else (14, 16, 30), 0.55 if not night else 0.35, acc)
    img, l2 = skyline_future(img, fog, r, night, -1.5, 3, 10, 14, 44, (104, 120, 142) if not night else (8, 9, 18), 0.22 if not night else 0.1, acc)
    if night: img = glow_lights(img, l1 + l2, 0.7)
    finish(img, fog, 'future', tod)
print('ROWS', [[e, rr] for e, rr in ROWS])
