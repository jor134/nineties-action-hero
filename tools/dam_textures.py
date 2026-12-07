# Procedural textures for the dam map (used by tools/dam_make.py). Every texture tiles and has real surface detail:
# cladding ribs, rust streaks, mortar, joints, stains, cracks, aggregate, strata, glass reflections, brushed metal.
# Each entry: name -> (PIL image, metres per repeat). Deterministic (fixed seeds).
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

def vnoise(sz, cells, seed):
    """tiling value noise, smooth (bicubic-ish via cosine interpolation), range 0..1"""
    r = np.random.default_rng(seed); g = r.random((cells, cells))
    t = np.arange(sz) * cells / sz; i0 = np.floor(t).astype(int); f = t - i0; f = (1 - np.cos(f * np.pi)) / 2; i1 = (i0 + 1) % cells
    a = g[i0][:, i0]; b = g[i0][:, i1]; c = g[i1][:, i0]; d = g[i1][:, i1]
    fx = f[None, :]; fy = f[:, None]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
def fbm(sz, seed, octaves=(4, 8, 16, 32, 64, 128), gain=0.55):
    n = np.zeros((sz, sz)); w = 1.0; tot = 0
    for k, c in enumerate(octaves): n += vnoise(sz, c, seed + k * 101) * w; tot += w; w *= gain
    return n / tot
def streaks(sz, seed, cells_x=48, cells_y=3):
    """vertical streaks (rust runs, rain stains): noise stretched along y"""
    r = np.random.default_rng(seed); g = r.random((cells_y, cells_x))
    img = Image.fromarray((g * 255).astype(np.uint8)).resize((sz, sz), Image.BICUBIC)
    return np.array(img) / 255.0
def to_img(a): return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def colorize(base, *layers):
    """base RGB + list of (mask 0..1 or -1..1, rgb delta) layers"""
    out = np.array(base, float)[None, None, :].repeat(layers[0][0].shape[0], 0).repeat(layers[0][0].shape[1], 1) if layers else None
    for m, d in layers: out = out + m[:, :, None] * np.array(d, float)[None, None, :]
    return out
def speckle(sz, seed, density=0.02):
    r = np.random.default_rng(seed); return (r.random((sz, sz)) < density).astype(float) * r.random((sz, sz))

def cladding(sz=1024):
    # corrugated steel cladding: trapezoid ribs every 1/8 of the tile, panel seam halfway, rivets, rust streaks, grime at the foot
    ph = (np.arange(sz) / sz * 8) % 1.0                       # 8 ribs per tile
    prof = np.where(ph < 0.35, 0.9, np.where(ph < 0.45, 0.9 - (ph - 0.35) * 20, np.where(ph < 0.85, -0.8, np.where(ph < 0.95, -0.8 + (ph - 0.85) * 25, 0.9))))
    prof += np.where((ph > 0.33) & (ph < 0.36), 0.8, 0) - np.where((ph > 0.45) & (ph < 0.5), 0.5, 0)
    shade = np.tile(prof, (sz, 1))
    n = fbm(sz, 11) - 0.5; st = streaks(sz, 12) ; st2 = streaks(sz, 13, 90, 5)
    rust = np.clip((st - 0.62) * 3.0, 0, 1) * np.clip((fbm(sz, 14) - 0.4) * 3, 0, 1)
    img = colorize((146, 58, 42), (shade, (22, 9, 7)), (n, (40, 18, 12)), (st2 - 0.5, (-26, -12, -8)), (rust, (-30, -6, 10)))
    img[sz // 2 - 3:sz // 2 + 3, :] *= 0.62; img[sz // 2 + 3:sz // 2 + 5, :] *= 1.15                      # panel seam
    for yy in (sz // 2 - 9, sz // 2 + 10, 6, sz - 7):
        for xx in range(sz // 32, sz, sz // 8): img[yy - 2:yy + 3, xx - 2:xx + 3] = img[yy - 2:yy + 3, xx - 2:xx + 3] * 0.5 + 60
    return to_img(img)
def precast(sz=1024):
    # cream precast concrete panels: joints, slight panel-to-panel tint, rain stains below the joints, pits
    n = fbm(sz, 21) - 0.5; st = streaks(sz, 22, 64, 4); pits = speckle(sz, 23, 0.015)
    img = colorize((204, 194, 170), (n, (34, 32, 28)), (st - 0.5, (-30, -30, -28)), (pits, (-60, -60, -55)))
    q = sz // 2
    for p in range(2):
        for r_ in range(2):
            img[p * q:(p + 1) * q, r_ * q:(r_ + 1) * q] += (p * 7 - r_ * 5)
    for k in (0, q): img[k:k + 5, :] = img[k:k + 5, :] * 0.55; img[:, k:k + 5] = img[:, k:k + 5] * 0.55
    return to_img(img)
def glass(sz=512):
    # dark glazing: sky reflection gradient top to bottom, diagonal highlights, aluminium frame and a transom, blinds behind
    y = np.linspace(0, 1, sz)[:, None]; x = np.linspace(0, 1, sz)[None, :]
    img = np.zeros((sz, sz, 3)); img[:] = (34, 48, 62)
    img += (1 - y)[:, :, None] * np.array([40, 52, 62])
    diag = ((x * 1.0 + y * 0.6) % 0.5); hl = np.exp(-((diag - 0.18) / 0.03) ** 2) * 0.55 + np.exp(-((diag - 0.27) / 0.012) ** 2) * 0.35
    img += hl[:, :, None] * np.array([120, 135, 150])
    blinds = ((np.arange(sz) // 6) % 2)[:, None] * (y < 0.45)
    img += blinds[:, :, None] * np.array([10, 10, 9])
    fr = np.array([150, 156, 160]); b = sz // 64
    img[:, :b] = fr; img[:, -b:] = fr * 0.7; img[:b, :] = fr; img[-b:, :] = fr * 0.6; img[int(sz * 0.62):int(sz * 0.62) + b, :] = fr * 0.85
    img[:, sz // 2 - b // 2:sz // 2 + b // 2] = fr * 0.8
    return to_img(img)
def roof(sz=512):
    # bitumen membrane: overlapping sheet seams, gravel speckle, dried puddle stains
    n = fbm(sz, 31) - 0.5; sp = speckle(sz, 32, 0.25); pud = np.clip((fbm(sz, 33, (3, 6, 12)) - 0.58) * 6, 0, 1)
    img = colorize((88, 88, 90), (n, (26, 26, 26)), (sp - 0.12, (60, 58, 54)), (pud, (-22, -20, -16)))
    for k in range(0, sz, sz // 4): img[k:k + 3, :] *= 0.6; img[k + 3:k + 5, :] *= 1.12
    return to_img(img)
def slab(sz=1024, base=(170, 168, 160), seed=41, joints=4):
    # poured concrete: saw-cut joints, trowel marks, stains, hairline cracks, aggregate
    n = fbm(sz, seed) - 0.5; agg = speckle(sz, seed + 1, 0.08); stain = np.clip((fbm(sz, seed + 2, (2, 4, 8)) - 0.55) * 4, 0, 1)
    trowel = np.sin(np.linspace(0, 40 * np.pi, sz))[None, :] * np.sin(np.linspace(0, 7, sz))[:, None] * 0.5
    img = colorize(base, (n, (30, 30, 28)), (agg - 0.04, (40, 38, 34)), (stain, (-34, -32, -26)), (trowel, (5, 5, 5)))
    for k in range(0, sz, sz // joints): img[k:k + 3, :] *= 0.62; img[:, k:k + 3] *= 0.62
    im = to_img(img); d = ImageDraw.Draw(im); r = np.random.default_rng(seed + 3)
    for _ in range(3):
        p = r.random(2) * sz; a = r.random() * 6.3
        for _ in range(30): a += r.normal(0, 0.35); q = p + np.array([np.cos(a), np.sin(a)]) * 6; d.line([tuple(p), tuple(q)], fill=tuple(int(v * 0.7) for v in base), width=1); p = q
    return im
def asphalt(sz=1024, base=(70, 70, 74), seed=51):
    n = fbm(sz, seed) - 0.5; agg = speckle(sz, seed + 1, 0.35); patch = np.clip((fbm(sz, seed + 2, (2, 3, 6)) - 0.6) * 5, 0, 1); oil = np.clip((fbm(sz, seed + 3, (5, 10, 20)) - 0.66) * 5, 0, 1)
    img = colorize(base, (n, (22, 22, 22)), (agg - 0.17, (52, 50, 48)), (patch, (-12, -12, -10)), (oil, (-20, -20, -18)))
    im = to_img(img); d = ImageDraw.Draw(im); r = np.random.default_rng(seed + 4)
    for _ in range(3):
        p = r.random(2) * sz; a = r.random() * 6.3
        for _ in range(40): a += r.normal(0, 0.3); q = p + np.array([np.cos(a), np.sin(a)]) * 6; d.line([tuple(p), tuple(q)], fill=tuple(int(v * 0.55) for v in base), width=1); p = q
    return im
def paint(base, seed, sz=256):
    n = fbm(sz, seed) - 0.5; scuff = speckle(sz, seed + 1, 0.05)
    return to_img(colorize(base, (n, (18, 18, 18)), (scuff, (-70, -70, -70))))
def grass(sz=1024, seed=61):
    # the canyon rim: red dust and pebbles with clumps of dry olive scrub (it was park-green lawn)
    n = fbm(sz, seed) - 0.5; big = fbm(sz, seed + 1, (2, 4, 8)) - 0.5; peb = speckle(sz, seed + 2, 0.25)
    scrub = np.clip((fbm(sz, seed + 3, (8, 16, 32, 64)) - 0.56) * 5, 0, 1)
    img = colorize((176, 126, 88), (n, (34, 26, 20)), (big, (26, 16, 8)), (peb - 0.12, (30, 26, 22)), (scrub, (-78, -28, -44)))
    return to_img(img).filter(ImageFilter.SMOOTH)
def rock(sz=1024, seed=71):
    # sandstone strata, warped bands, cracks, darker crevices
    y = np.arange(sz)[:, None] / sz; w = fbm(sz, seed, (2, 4, 8)) * 0.35; n = fbm(sz, seed + 1) - 0.5
    bands = np.sin((y + w) * 2 * np.pi * 9) * 0.5 + np.sin((y + w * 1.7) * 2 * np.pi * 23) * 0.25
    crev = np.clip((fbm(sz, seed + 2, (16, 32, 64)) - 0.66) * 6, 0, 1) * 0.7
    img = colorize((182, 104, 66), (bands, (40, 32, 26)), (n, (40, 30, 22)), (crev, (-70, -50, -40)))   # Grand Canyon reds, cream and rust bands
    return to_img(img)
def canyon_panorama(W=2048, H=512, seed=171):   # 2048 x 512: 1 Mtexel of the shared atlas (3072 x 768 was 2.4)
    """The view all round from the dam, painted for the backdrop ring (tools/dam_make.py FAR_RING): a late-afternoon sky over
    layer upon layer of flat-topped buttes and stepped mesas in Grand Canyon reds, creams and rusts, each farther layer hazier and
    bluer, a far mountain line. Tiles round (the left and right edges meet). Row HORIZON is eye level."""
    r = np.random.default_rng(seed); y = np.arange(H)[:, None] / H; HZ = 0.62
    sky_top, sky_hz = np.array([158, 184, 214.]), np.array([238, 204, 170.])   # top: the dam level's clear colour (levels/dam.js sky), where the ring ends
    img = (sky_top[None, None, :] * (1 - (y / HZ) ** 1.6)[:, :, None].clip(0, 1) + sky_hz[None, None, :] * ((y / HZ) ** 1.6)[:, :, None].clip(0, 1)) * np.ones((1, W, 1))
    # thin clouds near the horizon
    cl = np.clip((fbm(W, seed + 1, (8, 16, 32, 64))[:H, :] - 0.6) * 3, 0, 1) * np.clip(1 - np.abs(y - 0.42) * 6, 0, 1)
    img += cl[:, :, None] * np.array([30, 18, 8.])[None, None, :]
    X = np.arange(W)
    def ridge(base, amp, cells, sd):   # terraced skyline: smooth tiling noise cut into steps (mesas, buttes, ledges); tiles round
        h = np.zeros(W); w = 1.0; tot = 0
        for o, c in enumerate((cells, cells * 2, cells * 5)):
            g = np.random.default_rng(sd + o).random(c); t = X * c / W; i0 = np.floor(t).astype(int); f = t - i0; f = (1 - np.cos(f * np.pi)) / 2
            h += (g[i0 % c] * (1 - f) + g[(i0 + 1) % c] * f) * w; tot += w; w *= 0.45
        h = h / tot; h = (h - h.min()) / (h.max() - h.min() + 1e-6)
        steps = 5; q = h * steps; fq = q - np.floor(q)
        h = (np.floor(q) + np.clip((fq - 0.7) / 0.3, 0, 1) ** 2) / steps   # flat treads, steep risers
        slope = np.abs(np.gradient(h)) * W / cells
        return base - h * amp, slope
    strata = np.array([(226, 184, 140), (190, 96, 60), (200, 112, 70), (172, 80, 52), (206, 122, 78), (184, 92, 58), (216, 150, 106), (160, 74, 50)], float)
    thick = np.array([0.6, 1.4, 1.0, 2.0, 0.8, 1.6, 0.5, 1.8])
    edges = np.cumsum(thick) / thick.sum()
    layers = [   # (skyline row 0..1, height, cells, haze)
        (0.605, 0.035, 7, 0.68), (0.63, 0.075, 9, 0.5), (0.67, 0.12, 7, 0.32), (0.73, 0.17, 5, 0.15), (0.85, 0.24, 4, 0.03)]
    haze = np.array([226, 186, 158.])
    for k, (base, amp, cells, hz) in enumerate(layers):
        sky, slope = ridge(base, amp, cells, seed + 10 + k * 7)
        mask = y >= sky[None, :]
        warp = fbm(W, seed + 20 + k, (4, 8, 16))[:H, :] * 0.01
        sc = 1.6 + k * 0.9   # strata cycles per image height
        q = ((y + warp) * sc + k * 0.37) % 1
        col = strata[np.searchsorted(edges, q).clip(0, len(strata) - 1)]
        n = fbm(W, seed + 40 + k, (8, 16, 32, 64))[:H, :] - 0.5
        col = col * (1 + n[:, :, None] * 0.35)
        lit = np.clip(slope, 0, 1)[None, :] * np.sign(np.gradient(sky))[None, :]   # cliffs facing the low western sun glow, the rest fall in shade
        col = col * (1 + lit[:, :, None] * 0.05)
        under = np.clip((y - sky[None, :]) / 0.12, 0, 1)
        col = col * (1 - under[:, :, None] * 0.28)   # down in the side canyons: shade
        col = col * (1 - hz) + haze[None, None, :] * hz
        img = np.where(mask[:, :, None], col, img)
    return to_img(img)
def water(sz=512, seed=81, base=(56, 112, 160)):
    n = fbm(sz, seed, (4, 8, 16, 32)); w2 = fbm(sz, seed + 5, (16, 32, 64)); glint = np.clip((w2 - 0.68) * 6, 0, 1) * 0.6
    return to_img(colorize(base, (n - 0.5, (30, 40, 40)), (glint, (90, 100, 90))))
def panel_fence(sz=512, seed=91):
    # profiled steel fence panel: deep vertical channels, bolts at the rails, dust at the foot
    x = np.arange(sz) / sz * 8 * np.pi; prof = np.tile(np.clip(np.sin(x) * 2, -1, 1), (sz, 1)); n = fbm(sz, seed) - 0.5; y = np.arange(sz)[:, None] / sz
    img = colorize((46, 120, 108), (prof, (14, 26, 24)), (n, (20, 26, 24)), (np.clip(y - 0.75, 0, 1) * 4 * np.ones((1, sz)), (30, 10, -10)))
    for yy in (int(sz * 0.12), int(sz * 0.8)): img[yy - 3:yy + 3, :] *= 0.7
    return to_img(img)
def brushed(sz=512, seed=101, base=(122, 128, 134)):
    # brushed steel: horizontal grain, a few scratches, plate seams with rivets
    r = np.random.default_rng(seed); grain = np.array(Image.fromarray((r.random((sz, 8)) * 255).astype(np.uint8)).resize((sz, sz), Image.BILINEAR)).T / 255.0
    n = fbm(sz, seed + 1) - 0.5
    img = colorize(base, (grain - 0.5, (30, 30, 32)), (n, (20, 20, 22)))
    im = to_img(img); d = ImageDraw.Draw(im)
    for _ in range(30): p = r.random(2) * sz; d.line([tuple(p), tuple(p + r.normal(0, 30, 2))], fill=(170, 175, 180), width=1)
    for k in (0, sz // 2): d.line([0, k, sz, k], fill=(70, 72, 76), width=3)
    for k in (8, sz // 2 + 8):
        for xx in range(16, sz, 64): d.ellipse([xx - 4, k - 4, xx + 4, k + 4], fill=(150, 154, 158), outline=(80, 82, 86))
    return im
def painted_steel(base, seed, sz=512):
    # painted machinery: slight orange-peel, chipped edges, dirt at the bottom, a panel line
    n = fbm(sz, seed) - 0.5; chips = np.clip((speckle(sz, seed + 1, 0.00025) > 0).astype(float), 0, 1); chips = np.array(to_img(chips * 255).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(0.8))) / 255.0 * 0.8
    y = np.arange(sz)[:, None] / sz * np.ones((1, sz))
    img = colorize(base, (n, (26, 26, 26)), (chips, tuple(70 - v for v in base)), (np.clip(y - 0.8, 0, 1) * 4, (-40, -40, -40)))
    img[sz // 3:sz // 3 + 3, :] *= 0.6
    return to_img(img)
def foliage(sz=512, seed=111):
    n = fbm(sz, seed, (8, 16, 32, 64, 128)) ; sp = speckle(sz, seed + 1, 0.3)
    return to_img(colorize((52, 108, 52), (n - 0.5, (60, 70, 40)), (sp - 0.15, (30, 40, 20))))
def bark(sz=256, seed=121):
    st = streaks(sz, seed, 40, 2); n = fbm(sz, seed + 1) - 0.5
    return to_img(colorize((100, 72, 50), (st - 0.5, (60, 44, 30)), (n, (20, 16, 12))))
def dam_concrete(sz=1024, seed=131):
    # mass concrete: formwork board marks, horizontal lift lines, leaching stains running down
    x = np.arange(sz) / sz; boards = (np.sin(x * 2 * np.pi * 16) > 0.97)[None, :] * np.ones((sz, 1)); st = streaks(sz, seed, 70, 3); n = fbm(sz, seed + 1) - 0.5
    img = colorize((196, 190, 178), (boards, (-14, -14, -14)), (st - 0.5, (-36, -34, -30)), (n, (26, 26, 24)))
    for k in range(0, sz, sz // 6): img[k:k + 4, :] *= 0.78
    return to_img(img)

def make():
    return {
        'wall': (cladding(), 6.0), 'trim': (precast(), 6.0), 'window': (glass(), 2.0), 'roof': (roof(), 8.0),
        'concrete': (slab(), 6.0), 'asphalt': (asphalt(), 8.0), 'carpark': (asphalt(base=(104, 100, 112), seed=57), 8.0),
        'paint': (paint((236, 233, 222), 141), 2.0), 'yellow': (paint((236, 196, 42), 142), 2.0),
        'grass': (grass(), 12.0), 'dirt': (slab(512, (150, 132, 108), 151, 1), 10.0), 'rock': (rock(), 30.0),
        'water': (water(), 24.0), 'fence': (panel_fence(), 3.0), 'metal': (brushed(), 2.0),
        'orange': (painted_steel((214, 150, 56), 161), 2.5), 'teal': (painted_steel((60, 148, 138), 162), 2.5), 'purple': (painted_steel((124, 108, 166), 163), 2.5),
        'far': (canyon_panorama(), 1.0),   # the backdrop ring (its own picture coordinates)
        'tree': (foliage(), 4.0), 'trunk': (bark(), 2.0), 'dam': (dam_concrete(), 16.0), 'water_far': (water(512, 82, (64, 124, 170)), 60.0),
    }

if __name__ == '__main__':   # preview sheet
    T = make(); names = list(T); cols = 6; S = 200
    sheet = Image.new('RGB', (cols * S, ((len(names) + cols - 1) // cols) * (S + 16)), 'white'); d = ImageDraw.Draw(sheet)
    for i, k in enumerate(names): x, y = (i % cols) * S, (i // cols) * (S + 16); sheet.paste(T[k][0].resize((S - 4, S - 4)), (x + 2, y + 14)); d.text((x + 4, y + 1), k, fill=(0, 0, 0))
    sheet.save('/tmp/dam_textures.png')
