# The future battlefield's sky (17 Dec, Jordan: "a two-dimensional map of buildings ... getting hit with bombs and missiles";
# "make the sky kind of red, like apocalyptic"). One painted panorama on a dome round the map (game.js backdrop): a burning red
# sky, a ruined city's silhouette in two layers (the far one lost in haze), smoke columns, fires at their feet and in their
# windows. The bombs and missiles that hit it are drawn live in game (game.js barrage). Seamless left to right; the dome wraps it
# twice. Rows are by elevation (ROWS: [degrees above the horizon, row]); the dome's rings sit on the same knots.
# usage: python3 tools/battlefield_sky.py   ->  static/assets/battlefield_sky.png
import os, math
import numpy as np, cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 2048, 384
ROWS = [(-4, 383), (0, 336), (3, 296), (6, 256), (9, 216), (12, 180), (16, 148), (22, 116), (35, 76), (55, 36), (90, 0)]
FOG = (150, 52, 32)          # = the level's sky/fog colour (battlefield.js SKY_FOG): the ground fades into the dome's foot
rng = np.random.default_rng(17)
def row(e): return float(np.interp(e, [k for k, _ in ROWS], [r for _, r in ROWS]))
E = np.interp(np.arange(H), [r for _, r in ROWS][::-1], [k for k, _ in ROWS][::-1])   # each row's elevation
# the sky: dark blood red overhead, burning orange low down, the fog colour below the horizon
SKY = [(-4, FOG), (0, (196, 78, 38)), (5, (178, 62, 32)), (14, (140, 40, 24)), (30, (96, 22, 16)), (60, (58, 12, 11)), (90, (40, 8, 9))]
img = np.zeros((H, W, 3), np.float32)
for c in range(3): img[:, :, c] = np.interp(E, [k for k, _ in SKY], [v[c] for _, v in SKY])[:, None]
# smoke banks drifting across the sky: dark streaks, soft
def blob_layer(n, ymin, ymax, sx, sy, a, col):
    L = np.zeros((H, W), np.float32)
    for _ in range(n):
        x, y = rng.uniform(0, W), rng.uniform(ymin, ymax); w, h = rng.uniform(*sx), rng.uniform(*sy)
        for dx in (-W, 0, W): cv2.ellipse(L, (int(x + dx), int(y)), (int(w), int(h)), 0, 0, 360, 1.0, -1)
    L = cv2.GaussianBlur(L, (0, 0), 9) * a; L = np.clip(L, 0, 1)[:, :, None]
    return L, np.array(col, np.float32)
for n, y0, y1, sx, sy, a, col in ((30, 60, 170, (80, 260), (6, 16), 0.55, (40, 14, 12)), (24, 120, 250, (60, 200), (5, 12), 0.5, (70, 24, 16))):
    L, cc = blob_layer(n, y0, y1, sx, sy, a, col); img = img * (1 - L) + cc * L
# a city's skyline: towers of a ruin - broken tops, girders sticking up, holes blown through; drawn into a mask, wrapping round
def skyline(base_e, hmin, hmax, wmin, wmax, gap, seed):
    r = np.random.default_rng(seed); M = np.zeros((H, W), np.uint8); fires = []; windows = []
    x = 0.0; yb = row(base_e)
    while x < W:
        w = r.uniform(wmin, wmax); top = row(r.uniform(hmin, hmax)); x0, x1 = x, x + w
        # the outline: a flat or stepped top, then bites taken out of it (a broken floor, a collapsed corner)
        pts = [(x0, yb)]
        k = r.integers(0, 4)
        if k == 0: pts += [(x0, top), (x1, top)]
        elif k == 1: m = r.uniform(0.3, 0.7); t2 = top + r.uniform(8, 30); pts += [(x0, top), (x0 + w * m, top), (x0 + w * m, t2), (x1, t2)]
        elif k == 2:   # jagged: a ruined top
            n = r.integers(4, 9)
            for i in range(n + 1): pts.append((x0 + w * i / n, top + (r.uniform(0, 26) if i % 2 else r.uniform(0, 8))))
        else:   # a collapsed corner, slanting down
            pts += [(x0, top), (x0 + w * 0.5, top + r.uniform(0, 6)), (x1, top + r.uniform(20, 50))]
        pts += [(x1, yb)]
        for dx in (-W, 0, W): cv2.fillPoly(M, [np.array([(int(px + dx), int(py)) for px, py in pts], np.int32)], 255)
        if r.random() < 0.35:   # girders sticking up out of it
            for _ in range(r.integers(1, 4)):
                gx = r.uniform(x0 + 2, x1 - 2); gl = r.uniform(6, 22); ga = r.uniform(-0.5, 0.5)
                for dx in (-W, 0, W): cv2.line(M, (int(gx + dx), int(top + 2)), (int(gx + dx + math.sin(ga) * gl), int(top - math.cos(ga) * gl)), 255, 1)
        if r.random() < 0.4:   # a hole blown through it (sky behind)
            hx, hy = r.uniform(x0 + w * 0.2, x1 - w * 0.2), r.uniform(top + 10, (top + yb) / 2 + 4); hr = r.uniform(3, min(10, w / 4))
            for dx in (-W, 0, W): cv2.circle(M, (int(hx + dx), int(hy)), int(hr), 0, -1)
        for _ in range(int(w * (yb - top) / 220)):   # windows: some burning
            wx, wy = r.uniform(x0 + 2, x1 - 2), r.uniform(top + 6, yb - 4)
            if r.random() < 0.22: windows.append((wx, wy))
        if r.random() < 0.3: fires.append((r.uniform(x0, x1), yb - r.uniform(0, 4), r.uniform(6, 16)))
        if r.random() < 0.15: fires.append((r.uniform(x0 + 3, x1 - 3), top + 3, r.uniform(4, 10)))
        x = x1 + (r.uniform(0, gap) if r.random() < 0.5 else 0)
    return M, fires, windows
def paint(M, col, soft=0.0):
    global img
    a = M.astype(np.float32) / 255
    if soft: a = cv2.GaussianBlur(a, (0, 0), soft)
    a = a[:, :, None]; img = img * (1 - a) + np.array(col, np.float32) * a
# smoke columns rising from the city, bending with the wind, fading up into the smoke banks
def column(x, yb, height, width, col, alpha):
    L = np.zeros((H, W), np.float32); y = yb; cx = x; wnow = width * 0.4; lean = rng.uniform(0.2, 0.9)
    while y > yb - height:
        for dx in (-W, 0, W): cv2.circle(L, (int(cx + dx), int(y)), int(max(1, wnow)), 1.0, -1)
        y -= 3; up = (yb - y) / height; cx += lean * 3 * up * up * 2.2 + rng.uniform(-0.6, 0.6); wnow = min(width * 2.2, wnow + 0.45)   # straight up, then the wind takes it
    L = cv2.GaussianBlur(L, (0, 0), 4) * alpha
    k = np.clip((np.arange(H)[:, None] - (yb - height)) / height, 0, 1); L *= (0.15 + 0.85 * k ** 0.7)   # thinning as it rises
    return L
# the far city: tall, lost in the red haze
far, ffires, fwin = skyline(-0.5, 4, 12.5, 30, 110, 40, 3)
paint(far, (118, 42, 30), soft=0.8)
for _ in range(10):   # smoke from far fires, behind the near city
    x = rng.uniform(0, W); L = column(x, row(rng.uniform(3, 7)), rng.uniform(90, 170), rng.uniform(14, 30), None, 0.75)[:, :, None]
    img = img * (1 - L) + np.array((48, 20, 16), np.float32) * L
# the near city: lower, dark against it, burning
near, nfires, nwin = skyline(-1.5, 1.5, 8.5, 22, 80, 90, 9)
for _ in range(9):
    x = rng.uniform(0, W); L = column(x, row(rng.uniform(1, 4)), rng.uniform(120, 220), rng.uniform(16, 36), None, 0.85)[:, :, None]
    img = img * (1 - L) + np.array((30, 14, 12), np.float32) * L
paint(near, (44, 16, 14), soft=0.6)
# fire light: windows and fires glowing yellow-orange with a bloom round them
glow = np.zeros((H, W), np.float32); core = np.zeros((H, W), np.float32)
for (wx, wy) in fwin + nwin:
    for dx in (-W, 0, W): cv2.rectangle(core, (int(wx + dx), int(wy)), (int(wx + dx) + 1, int(wy) + 2), 0.8, -1)
for (fx, fy, fr) in ffires + nfires:
    for dx in (-W, 0, W):
        cv2.ellipse(glow, (int(fx + dx), int(fy)), (int(fr * 1.4), int(fr)), 0, 0, 360, 1.0, -1)
        for _ in range(4): cv2.circle(core, (int(fx + dx + rng.uniform(-fr, fr) * 0.6), int(fy - rng.uniform(0, fr * 0.6))), int(max(1, fr * rng.uniform(0.15, 0.35))), 1.0, -1)
bloom = cv2.GaussianBlur(glow, (0, 0), 7) * 0.65 + cv2.GaussianBlur(core, (0, 0), 2.5) * 0.9 + cv2.GaussianBlur(core, (0, 0), 0.7) * 0.9
bloom = np.clip(bloom, 0, 1.4)[:, :, None]
img = img + bloom * np.array((255, 150, 50), np.float32) * 0.9
img[np.arange(H) > row(-0.6)] = img[np.arange(H) > row(-0.6)] * 0.25 + np.array(FOG, np.float32) * 0.75   # the foot: into the fog
# grain, so the flats don't band
img += rng.normal(0, 1.6, img.shape).astype(np.float32)
out = np.clip(img, 0, 255).astype(np.uint8)
cv2.imwrite(os.path.join(ROOT, 'static/assets/battlefield_sky.png'), cv2.cvtColor(out, cv2.COLOR_RGB2BGR))
print('static/assets/battlefield_sky.png', W, 'x', H)
print('ROWS', [[e, r] for e, r in ROWS])
