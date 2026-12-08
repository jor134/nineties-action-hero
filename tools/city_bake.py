# The city's buildings as picture boxes (tools/city_make.py): the kit's three buildings are 18k-45k triangles each and cut to pieces
# when simplified, so each is drawn once here from its four sides and from above (orthographic, the kit's own textures, a sun from
# the upper front and the deeper parts shaded darker so the relief still reads) into one 2048 px atlas by day and a 1024 px one by
# night (walls dark, the lit interiors behind the windows glowing). The map then puts textured boxes where the buildings stand.
# usage (from city_make.py): bake(kit_dir, tex_dir) -> (day RGB image, night RGB image, {building: {side: (u0, v0, u1, v1), 'box': ...}})
import os, json, math
import numpy as np
from PIL import Image

SIDES = ['front', 'back', 'left', 'right', 'top']
def _tex(texd, name, size=1024):
    im = np.asarray(Image.open(os.path.join(texd, name + '.png')).convert('RGB').resize((size, size), Image.LANCZOS), np.float32)
    base = name.replace('_BaseColor', '')   # the kit's relief baked in, as tools/city_make.py kt() does
    if os.path.exists(os.path.join(texd, base + '_Normal.png')):
        n = np.asarray(Image.open(os.path.join(texd, base + '_Normal.png')).convert('RGB').resize((size, size), Image.LANCZOS), np.float32) / 127.5 - 1
        n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-6; L = np.array([-0.35, 0.45, 0.82]); L /= np.linalg.norm(L)
        sh = (0.62 + 0.38 * np.clip(n @ L, 0, 1)) / (0.62 + 0.38 * L[2])
        if os.path.exists(os.path.join(texd, base + '_ORM.png')): sh *= 0.35 + 0.65 * np.asarray(Image.open(os.path.join(texd, base + '_ORM.png')).convert('RGB').resize((size, size), Image.LANCZOS), np.float32)[..., 0] / 255
        im = im * sh[..., None]
    return im
def bake(piece, matmap, texd, buildings, px_per_m=30, atlas=2048, night_atlas=1024, cache='/tmp/city_bake'):
    os.makedirs(cache, exist_ok=True); key = os.path.join(cache, f'atlas_{px_per_m}_{atlas}.json')
    if os.path.exists(key):
        R = json.load(open(key)); return Image.open(key[:-5] + '_day.png'), Image.open(key[:-5] + '_night.png'), R
    T = {'asphalt': _tex(texd, 'T_Concrete_Asphalt_BaseColor'), 'metalcon': _tex(texd, 'T_MetalConcrete_BaseColor'), 'brick': _tex(texd, 'T_RedBrick_BaseColor'),
         'trim': _tex(texd, 'T_Trim_BaseColor'), 'concrete': _tex(texd, 'T_Concrete_BaseColor'), 'ornament': _tex(texd, 'T_Ornaments_BaseColor'), 'marble': _tex(texd, 'T_MarbleFloor_BaseColor'),
         'lit1': _tex(texd, 'T_lit_interior_1', 512), 'lit2': _tex(texd, 'T_lit_interior_2', 512), 'dark': _tex(texd, 'T_dark_interior', 512)}
    T['brickpale'] = np.clip(T['brick'] * [1.25, 1.18, 1.1], 0, 255); T['trimdark'] = T['trim'] * [0.35, 0.35, 0.37]; T['trimgreen'] = T['trim'] * [0.45, 0.62, 0.5]
    KMAP = {'MI_FakeInterior_1': 'lit1', 'MI_FakeInterior_2': 'lit2', 'MI_FakeInterior_3': 'lit1', 'MI_FakeInterior_4': 'dark', 'MI_FakeInterior': 'lit2'}
    shots = {}
    for b in buildings:
        mats = piece(b)
        allp = np.concatenate([v[0].reshape(-1, 3) for k, v in mats.items() if matmap.get(k) is not None]); mn, mx = allp.min(0), allp.max(0)
        for side in SIDES:
            # view axes: (u right, v up, depth toward the viewer)
            if side == 'front': ax = (np.array([1, 0, 0]), np.array([0, 1, 0]), np.array([0, 0, 1]))
            elif side == 'back': ax = (np.array([-1, 0, 0]), np.array([0, 1, 0]), np.array([0, 0, -1]))
            elif side == 'right': ax = (np.array([0, 0, -1]), np.array([0, 1, 0]), np.array([1, 0, 0]))
            elif side == 'left': ax = (np.array([0, 0, 1]), np.array([0, 1, 0]), np.array([-1, 0, 0]))
            else: ax = (np.array([1, 0, 0]), np.array([0, 0, -1]), np.array([0, 1, 0]))
            cu, cv, cd = (np.array([mn, mx]) @ np.array(ax).T).T
            u0, u1 = sorted(cu); v0, v1 = sorted(cv); d0, d1 = sorted(cd)
            W, H = max(4, int(round((u1 - u0) * px_per_m))), max(4, int(round((v1 - v0) * px_per_m)))
            day = np.zeros((H, W, 3), np.float32) + [90, 92, 96]; night = np.zeros((H, W, 3), np.float32) + [8, 9, 12]; zb = np.full((H, W), -np.inf)
            light = np.array([0.35, 0.75, 0.55]); light /= np.linalg.norm(light)
            for kmat, (P, N, U) in mats.items():
                m = matmap.get(kmat)
                if m is None: continue
                tx = T[KMAP.get(kmat, m if m in T else 'concrete')]; lit = kmat in ('MI_FakeInterior_1', 'MI_FakeInterior_2', 'MI_FakeInterior_3', 'MI_FakeInterior')
                pu = (P @ ax[0] - u0) * px_per_m; pv = (v1 - P @ ax[1]) * px_per_m; pd = P @ ax[2]
                nrm = N.mean(1); face = nrm @ ax[2]
                vl = np.c_[nrm @ ax[0], nrm @ ax[1], nrm @ ax[2]] @ np.array([light[0], light[1], light[2]])
                for k in np.nonzero(face > 0.05)[0]:
                    X_, Y_, D_ = pu[k], pv[k], pd[k]
                    x0, x1 = int(max(0, math.floor(X_.min()))), int(min(W - 1, math.ceil(X_.max()))); y0, y1 = int(max(0, math.floor(Y_.min()))), int(min(H - 1, math.ceil(Y_.max())))
                    if x0 > x1 or y0 > y1: continue
                    gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
                    dd = (Y_[1] - Y_[2]) * (X_[0] - X_[2]) + (X_[2] - X_[1]) * (Y_[0] - Y_[2])
                    if abs(dd) < 1e-9: continue
                    w0 = ((Y_[1] - Y_[2]) * (gx - X_[2]) + (X_[2] - X_[1]) * (gy - Y_[2])) / dd; w1 = ((Y_[2] - Y_[0]) * (gx - X_[2]) + (X_[0] - X_[2]) * (gy - Y_[2])) / dd; w2 = 1 - w0 - w1
                    ins = (w0 >= -1e-3) & (w1 >= -1e-3) & (w2 >= -1e-3); z = w0 * D_[0] + w1 * D_[1] + w2 * D_[2]
                    sub = zb[y0:y1 + 1, x0:x1 + 1]; msk = ins & (z > sub)
                    if not msk.any(): continue
                    sub[msk] = z[msk]
                    uu = w0 * U[k, 0, 0] + w1 * U[k, 1, 0] + w2 * U[k, 2, 0]; vv = w0 * U[k, 0, 1] + w1 * U[k, 1, 1] + w2 * U[k, 2, 1]
                    th, tw = tx.shape[:2]; col = tx[((vv[msk] % 1) * (th - 1)).astype(int), ((uu[msk] % 1) * (tw - 1)).astype(int)]
                    depth = np.clip((d1 - z[msk]) / 1.2, 0, 1)   # recessed (window reveals, under cornices): darker
                    sh = (0.62 + 0.38 * max(0.0, float(vl[k]))) * (1 - 0.35 * depth)
                    day[y0:y1 + 1, x0:x1 + 1][msk] = col * (sh[:, None] if np.ndim(sh) else sh)
                    night[y0:y1 + 1, x0:x1 + 1][msk] = (col * 1.05) if lit else col * 0.1
            shots[(b, side)] = (day, night)
    # pack: shelf packing, tallest first
    items = sorted(shots.items(), key=lambda kv: -kv[1][0].shape[0])
    scale = 1.0
    while True:
        x = y = shelf = 0; pos = {}; ok = True
        for (k, (d, n)) in items:
            h, w = int(d.shape[0] * scale), int(d.shape[1] * scale)
            if x + w > atlas: x = 0; y += shelf + 2; shelf = 0
            if y + h > atlas: ok = False; break
            pos[k] = (x, y, w, h); x += w + 2; shelf = max(shelf, h)
        if ok: break
        scale *= 0.95
    day = Image.new('RGB', (atlas, atlas), (90, 92, 96)); night = Image.new('RGB', (atlas, atlas), (8, 9, 12)); R = {}
    for (k, (d, n)) in items:
        x, y, w, h = pos[k]
        day.paste(Image.fromarray(np.clip(d, 0, 255).astype(np.uint8)).resize((w, h), Image.LANCZOS), (x, y))
        night.paste(Image.fromarray(np.clip(n, 0, 255).astype(np.uint8)).resize((w, h), Image.LANCZOS), (x, y))
        R.setdefault(k[0], {})[k[1]] = [(x + 0.5) / atlas, (y + 0.5) / atlas, (x + w - 0.5) / atlas, (y + h - 0.5) / atlas]
    for b in buildings:
        mats = piece(b); allp = np.concatenate([v[0].reshape(-1, 3) for k, v in mats.items() if matmap.get(k) is not None])
        R[b]['box'] = [allp.min(0).tolist(), allp.max(0).tolist()]
    night = night.resize((night_atlas, night_atlas), Image.LANCZOS)
    day.save(key[:-5] + '_day.png'); night.save(key[:-5] + '_night.png'); json.dump(R, open(key, 'w'))
    print('baked', len(shots), 'views at', round(px_per_m * scale, 1), 'px/m')
    return day, night, R
