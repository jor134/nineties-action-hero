import os
# Dev tool: render a static glb (all nodes, textured base colour, flat shading) from a camera, z-buffered, to a PNG.
# Used to check generated maps and props (tools/jungle_make.py) without the editor.
# usage: python3 tools/glb_render.py model.glb "eye_x,eye_y,eye_z,target_x,target_y,target_z,out.png[,fov_deg[,w,h]]" ...
#        a 'top' camera: "top,cx,cz,half_size,out.png" (orthographic, looking down)
import sys, io, json, struct
import numpy as np
from PIL import Image

def load(path, names=False, skip=None):   # names: each triangle set also carries its node's name chain; skip: a regex of node names to leave out
    b = open(path, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + jl]); B = b[20 + jl + 8:]
    def acc(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; sz = np.dtype(dt).itemsize
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0)
        if st and st != n * sz: return np.frombuffer(B, np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n)
        return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n).copy()
    texc = {}
    def tex(mi):
        if mi in texc: return texc[mi]
        m = J['materials'][mi]; pb = m.get('pbrMetallicRoughness', {}); r = None
        if 'baseColorTexture' in pb:
            im = J['images'][J['textures'][pb['baseColorTexture']['index']]['source']]; v = J['bufferViews'][im['bufferView']]
            r = np.array(Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB').resize((256, 256))).astype(float)
        else: r = np.array(pb.get('baseColorFactor', [0.8, 0.8, 0.8, 1])[:3]) * 255
        texc[mi] = r; return r
    def q2m(q):
        x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    N = J['nodes']; par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
    def wm(i):
        n = N[i]; M = np.eye(4)
        if 'matrix' in n: M = np.array(n['matrix']).reshape(4, 4).T
        else: M[:3, :3] = q2m(n.get('rotation', [0, 0, 0, 1])) * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0])
        return wm(par[i]) @ M if i in par else M
    tris = []
    import re as _re
    def chain(i): return (chain(par[i]) + '/' if i in par else '') + N[i].get('name', '')
    for i, n in enumerate(N):
        if 'mesh' not in n: continue
        nm = chain(i)
        if skip and _re.search(skip, nm): continue
        M = wm(i)
        for p in J['meshes'][n['mesh']]['primitives']:
            a = p['attributes']; P = acc(a['POSITION']).astype(float) @ M[:3, :3].T + M[:3, 3]
            U = acc(a['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in a else np.zeros((len(P), 2))
            I = acc(p['indices']).reshape(-1, 3)
            tris.append((P[I], U[I], tex(p.get('material', 0)) if 'material' in p else np.array([200, 200, 200.]), J['materials'][p['material']].get('name', '') if 'material' in p else '') + ((nm,) if names else ()))
    return tris

def render(tris, eye, target, out, fov=60, W=900, H=600, top=None):
    # NIGHT=1: a dark sky, everything dimmed but the lights ('glow' materials); see-through 'fcar-haloN-rrggbb' shells blended over
    import re
    NIGHT = os.environ.get('NIGHT'); img = np.full((H, W, 3), [18, 22, 34] if NIGHT else [205, 215, 225], float); zb = np.full((H, W), np.inf)
    tris = sorted(tris, key=lambda t: t[3].startswith('fcar-halo'))
    eye, target = np.array(eye, float), np.array(target, float)
    if top is None:
        f = target - eye; f /= np.linalg.norm(f); r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, f); fl = (W / 2) / np.tan(np.radians(fov) / 2)
    L = np.array([float(t) for t in os.environ['LIGHT'].split(',')] if os.environ.get('LIGHT') else [0.4, 0.8, 0.3]); L /= np.linalg.norm(L)   # LIGHT: towards the sun
    def split(P, U, S):   # SUBDIV=<m>: cut big triangles near the eye into small ones (this renderer drops any triangle reaching behind the eye)
        for _ in range(8):
            e = np.max(np.linalg.norm(P - np.roll(P, 1, axis=1), axis=2), axis=1); near = np.min(np.linalg.norm(P - eye, axis=2), axis=1) < 30
            big = (e > S) & near
            if not big.any(): break
            Pb, Ub = P[big], U[big]; m = lambda A, i, j: (A[:, i] + A[:, j]) / 2
            pm = [m(Pb, 0, 1), m(Pb, 1, 2), m(Pb, 2, 0)]; um = [m(Ub, 0, 1), m(Ub, 1, 2), m(Ub, 2, 0)]
            nP = np.concatenate([np.stack(t, 1) for t in ([Pb[:, 0], pm[0], pm[2]], [pm[0], Pb[:, 1], pm[1]], [pm[2], pm[1], Pb[:, 2]], [pm[0], pm[1], pm[2]])])
            nU = np.concatenate([np.stack(t, 1) for t in ([Ub[:, 0], um[0], um[2]], [um[0], Ub[:, 1], um[1]], [um[2], um[1], Ub[:, 2]], [um[0], um[1], um[2]])])
            P, U = np.concatenate([P[~big], nP]), np.concatenate([U[~big], nU])
        return P, U
    SUB = float(os.environ.get('SUBDIV', 0))
    for P, U, tx, mname in tris:
        hm = re.match(r'fcar-halo(\d)-([0-9a-f]{6})', mname); ha = [0, 0.35, 0.16, 0.07][int(hm.group(1))] if hm else 0
        glow = 'glow' in mname
        if top is None and SUB: P, U = split(P, U, SUB)
        if top is None:
            d = P - eye; Z = d @ f; X = d @ r; Y = d @ u
            ok = (Z > 0.1).all(1)
            sx = W / 2 + fl * X / np.maximum(Z, 1e-3); sy = H / 2 - fl * Y / np.maximum(Z, 1e-3)
        else:
            cx, cz, hs = top; s = (min(W, H) / 2) / hs
            sx = W / 2 + (P[..., 0] - cx) * s; sy = H / 2 + (P[..., 2] - cz) * s; Z = 1000 - P[..., 1]; ok = np.ones(len(P), bool)
        nrm = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); nl = np.linalg.norm(nrm, axis=1) + 1e-12; AMB = float(os.environ.get('AMB', 0.55)); sh = AMB + (1 - AMB) * np.abs(nrm @ L) / nl
        if eye is not None and os.environ.get('CULL'): ok = ok & (np.einsum('ij,ij->i', nrm, P[:, 0] - np.asarray(eye, float)) < 0)   # the engine's back-face culling
        for k in np.nonzero(ok)[0]:
            X_, Y_, Zk = sx[k], sy[k], Z[k]
            x0, x1 = int(max(0, np.floor(X_.min()))), int(min(W - 1, np.ceil(X_.max()))); y0, y1 = int(max(0, np.floor(Y_.min()))), int(min(H - 1, np.ceil(Y_.max())))
            if x0 > x1 or y0 > y1 or (x1 - x0) * (y1 - y0) > int(os.environ.get('MAXPX', 400000)): continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            dd = (Y_[1] - Y_[2]) * (X_[0] - X_[2]) + (X_[2] - X_[1]) * (Y_[0] - Y_[2])
            if abs(dd) < 1e-9: continue
            w0 = ((Y_[1] - Y_[2]) * (gx - X_[2]) + (X_[2] - X_[1]) * (gy - Y_[2])) / dd; w1 = ((Y_[2] - Y_[0]) * (gx - X_[2]) + (X_[0] - X_[2]) * (gy - Y_[2])) / dd; w2 = 1 - w0 - w1
            ins = (w0 >= 0) & (w1 >= 0) & (w2 >= 0)
            zp = 1 / (w0 / Zk[0] + w1 / Zk[1] + w2 / Zk[2]); sub = zb[y0:y1 + 1, x0:x1 + 1]; m = ins & (zp < sub)
            if not m.any(): continue
            if hm:
                hc = np.array([int(hm.group(2)[i:i + 2], 16) for i in (0, 2, 4)], float); img[y0:y1 + 1, x0:x1 + 1][m] = img[y0:y1 + 1, x0:x1 + 1][m] * (1 - ha) + hc * ha; continue
            sub[m] = zp[m]
            if tx.ndim == 3:
                uu = (w0 * U[k, 0, 0] / Zk[0] + w1 * U[k, 1, 0] / Zk[1] + w2 * U[k, 2, 0] / Zk[2]) * zp; vv = (w0 * U[k, 0, 1] / Zk[0] + w1 * U[k, 1, 1] / Zk[1] + w2 * U[k, 2, 1] / Zk[2]) * zp
                col = tx[((vv[m] % 1) * 255).astype(int), ((uu[m] % 1) * 255).astype(int)]
            else: col = tx
            img[y0:y1 + 1, x0:x1 + 1][m] = col * (1.0 if glow else sh[k] * (0.3 if NIGHT else 1))
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(out)
    if os.environ.get('DEPTH'): np.save(out + '.depth.npy', zb.astype(np.float32))   # DEPTH=1: the z-buffer beside it (tools/money_shot.py: fog, sky)

if __name__ == '__main__':
    tris = load(sys.argv[1])
    for a in sys.argv[2:]:
        v = a.split(',')
        if v[0] == 'top': render(tris, None, None, v[4], top=(float(v[1]), float(v[2]), float(v[3])), W=800, H=800)
        else: render(tris, [float(t) for t in v[0:3]], [float(t) for t in v[3:6]], v[6], *([float(v[7])] if len(v) > 7 else []), *([int(v[8]), int(v[9])] if len(v) > 9 else []))
