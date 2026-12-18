# Marketing stills of the maps ("money shots", 18 Dec 2026): renders the map models with tools/glb_render.py at twice the size
# (anti-aliasing), then grades them like the game: the level's sky behind (a gradient from its sky colour), its haze by distance,
# the sun's colour, a soft vignette. Not part of the game or the tests.
# usage: python3 tools/money_shot.py shots.json outdir      (shots.json: [{name, glbs[], eye, target, fov, sky, fog, sun, light, amb}])
import sys, os, json, subprocess
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
W, H, SS = (960, 540, 1) if os.environ.get('PREVIEW') else (2560, 1440, 2)
def placed(gr, b):
    # copies of named nodes of a glb (city kit buildings: '...-bld-<kind>'), each moved to [x, y, z] turned by yaw
    out = []
    for (P, U, tx, mn, nm) in gr.load(b['glb'], names=True):
        for c in b['at']:
            if not nm.endswith(c[0]): continue
            x, y, z, yaw = c[1:5]; cs, sn = np.cos(yaw), np.sin(yaw)
            Q = P.copy(); Q[..., 0] = P[..., 0] * cs + P[..., 2] * sn + x; Q[..., 2] = -P[..., 0] * sn + P[..., 2] * cs + z; Q[..., 1] += y
            out.append((Q, U, tx, mn))
    return out

def shadow_mask(tris, S, z, w, h):
    # sun shadows: a depth map seen from the sun (orthographic, round the target), each pixel's world point looked up in it
    Ld = np.array(S.get('light'), float); Ld /= np.linalg.norm(Ld); fw = -Ld
    rt = np.cross(fw, [0, 1, 0] if abs(fw[1]) < 0.95 else [1, 0, 0]); rt /= np.linalg.norm(rt); up = np.cross(rt, fw)
    c = np.array(S.get('shadowCentre', S['target']), float); hs = S.get('shadowHalf', 90.0); R = 4096; sc = (R / 2) / hs
    sm = np.full((R, R), np.inf, np.float32)
    for P, U, tx, mn in tris:
        d = P - c; X = d @ rt; Y = d @ up; Z = d @ fw
        sx = R / 2 + X * sc; sy = R / 2 - Y * sc
        for k in range(len(P)):
            X_, Y_, Zk = sx[k], sy[k], Z[k]
            x0, x1 = int(max(0, np.floor(X_.min()))), int(min(R - 1, np.ceil(X_.max()))); y0, y1 = int(max(0, np.floor(Y_.min()))), int(min(R - 1, np.ceil(Y_.max())))
            if x0 > x1 or y0 > y1: continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            dd = (Y_[1] - Y_[2]) * (X_[0] - X_[2]) + (X_[2] - X_[1]) * (Y_[0] - Y_[2])
            if abs(dd) < 1e-9: continue
            w0 = ((Y_[1] - Y_[2]) * (gx - X_[2]) + (X_[2] - X_[1]) * (gy - Y_[2])) / dd; w1 = ((Y_[2] - Y_[0]) * (gx - X_[2]) + (X_[0] - X_[2]) * (gy - Y_[2])) / dd; w2 = 1 - w0 - w1
            ins = (w0 >= 0) & (w1 >= 0) & (w2 >= 0); zp = w0 * Zk[0] + w1 * Zk[1] + w2 * Zk[2]
            sub = sm[y0:y1 + 1, x0:x1 + 1]; m = ins & (zp < sub); sub[m] = zp[m]
    # each camera pixel's world point
    eye = np.array(S['eye'], float); f = np.array(S['target'], float) - eye; f /= np.linalg.norm(f); r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, f)
    fl = (w / 2) / np.tan(np.radians(S.get('fov', 55)) / 2)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); yy += 0.5; xx += 0.5
    Zc = np.where(np.isfinite(z), z, 0).astype(np.float32); Xc = (xx - w / 2) * Zc / fl; Yc = -(yy - h / 2) * Zc / fl
    Pw = eye + Zc[..., None] * f + Xc[..., None] * r + Yc[..., None] * u
    d = Pw - c; lx = R / 2 + (d @ rt) * sc; ly = R / 2 - (d @ up) * sc; lz = d @ fw
    ix = np.clip(lx.astype(int), 0, R - 1); iy = np.clip(ly.astype(int), 0, R - 1)
    inside = (lx >= 0) & (lx < R) & (ly >= 0) & (ly < R) & np.isfinite(z)
    bias = S.get('shadowBias', 0.25) + 0.02 * Zc
    shad = inside & (sm[iy, ix] < lz - bias)
    m = 1 - S.get('shadowDark', 0.42) * cv2.GaussianBlur(shad.astype(np.float32), (0, 0), 1.6)
    return m

def shot(S, outdir):
    os.environ['DEPTH'] = '1'; os.environ['MAXPX'] = str(S.get('maxpx', 1500000)); os.environ['SUBDIV'] = str(S.get('subdiv', 4))
    os.environ['LIGHT'] = ','.join(map(str, S.get('light', [0.4, 0.8, 0.3]))); os.environ['AMB'] = str(S.get('amb', 0.5))
    import importlib, glb_render; importlib.reload(glb_render)
    tris = sum((glb_render.load(g, skip=S.get('skipre')) for g in S['glbs']), []) + sum((placed(glb_render, b) for b in S.get('placed', [])), [])
    raw = f"/tmp/ms_{S['name']}.png"
    glb_render.render(tris, S['eye'], S['target'], raw, S.get('fov', 55), W * SS, H * SS)
    img = cv2.imread(raw).astype(np.float32); z = np.load(raw + '.depth.npy')
    if S.get('shadow', True) and not os.environ.get('PREVIEW'): img *= shadow_mask(tris, S, z, img.shape[1], img.shape[0])[..., None]
    sky = np.array(S['sky'][:3], np.float32)[::-1] * 255   # BGR
    top = np.array(S.get('skyTop', [c * 0.75 for c in S['sky'][:3]]), np.float32)[::-1] * 255
    gy = np.linspace(0, 1, img.shape[0], dtype=np.float32)[:, None, None]
    skyimg = top * (1 - gy) + sky * gy
    if S.get('pano'):   # a painted panorama round the map (the Battlefield): each sky pixel's direction looked up in it
        pn = S['pano']; pim = cv2.imread(pn['file']).astype(np.float32); ph, pw = pim.shape[:2]; h_, w_ = img.shape[:2]
        eye = np.array(S['eye'], float); f = np.array(S['target'], float) - eye; f /= np.linalg.norm(f); r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, f)
        fl = (w_ / 2) / np.tan(np.radians(S.get('fov', 55)) / 2); yy, xx = np.mgrid[0:h_, 0:w_].astype(np.float32)
        D = f[None, None] * fl + r[None, None] * (xx - w_ / 2)[..., None] - u[None, None] * (yy - h_ / 2)[..., None]
        el = np.degrees(np.arctan2(D[..., 1], np.hypot(D[..., 0], D[..., 2]))); az = (np.degrees(np.arctan2(D[..., 0], -D[..., 2])) % 360) / 360
        R_ = np.array(pn['rows'], float); row = np.interp(el, R_[:, 0], R_[:, 1]); col = (az * pn.get('repeat', 1) % 1) * (pw - 1)
        skyimg = cv2.remap(pim, col.astype(np.float32), row.astype(np.float32), cv2.INTER_LINEAR)
    hit = np.isfinite(z)
    # sun colour on the lit parts, haze by distance (exp fog, as the game's)
    sunc = np.array(S.get('sun', [1, 1, 1]), np.float32)[::-1]; img = img * (0.75 + 0.25 * sunc)
    f = 1 - np.exp(-S.get('fog', 0.004) * np.where(hit, z, 0) * S.get('fogMul', 1.0)); f = f[..., None]
    img = img * (1 - f) + sky * f
    img = np.where(hit[..., None], img, skyimg)
    img = cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA)
    # grade: a little contrast and saturation, a soft vignette
    g = cv2.cvtColor(np.clip(img, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32); g[..., 1] *= S.get('sat', 1.15)
    img = cv2.cvtColor(np.clip(g, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32)
    img = (img - 128) * S.get('contrast', 1.08) + 128 + S.get('lift', 0)
    yy, xx = np.mgrid[0:H, 0:W]; d = ((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2
    img *= (1 - 0.22 * np.clip(d - 0.35, 0, 1))[..., None]
    out = os.path.join(outdir, S['name'] + '.png'); cv2.imwrite(out, np.clip(img, 0, 255).astype(np.uint8)); print(out)
if __name__ == '__main__':
    shots = json.load(open(sys.argv[1])); os.makedirs(sys.argv[2], exist_ok=True)
    only = sys.argv[3:] 
    for S in shots:
        if not only or S['name'] in only: shot(S, sys.argv[2])
