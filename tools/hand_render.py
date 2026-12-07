# Skin hero.glb with the dumped bone transforms and render it with the gun (z-buffered, flat shaded by normal, textured base colour).
import sys, json, struct, io, numpy as np
from PIL import Image

import os; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'static') + '/'
P = json.load(open('/tmp/pose.json'))
def glb(path):
    b = open(path, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + jl]); B = b[20 + jl + 8:]
    def acc(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; sz = np.dtype(dt).itemsize; st = v.get('byteStride', 0); o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        if st and st != n * sz: x = np.frombuffer(B, np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n)
        else: x = np.frombuffer(B, dt, n * a['count'], o).reshape(-1, n)
        if a.get('normalized') and dt != np.float32: x = x / float(np.iinfo(dt).max)
        return x.astype(float) if dt == np.float32 or a.get('normalized') else x
    def tex(mi):
        try:
            m = J['materials'][mi]; ti = m['pbrMetallicRoughness']['baseColorTexture']['index']; im = J['images'][J['textures'][ti]['source']]; v = J['bufferViews'][im['bufferView']]
            return np.array(Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB').resize((256, 256))).astype(float)
        except Exception:
            c = J['materials'][mi].get('pbrMetallicRoughness', {}).get('baseColorFactor', [0.7, 0.7, 0.7, 1]); return np.array(c[:3]) * 255
    return J, acc, tex
def M4(t, r, s):
    x, y, z, w = r; R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    m = np.eye(4); m[:3, :3] = R * np.array(s)[None, :]; m[:3, 3] = t; return m
TR = []
def add_model(dumpd):
    J, acc, tex = glb(ROOT + dumpd['file']); W = {int(k): M4(v['t'], v['r'], v['s']) for k, v in dumpd['nodes'].items()}
    for i, n in enumerate(J['nodes']):
        if 'mesh' not in n or i not in W: continue
        for pr in J['meshes'][n['mesh']]['primitives']:
            at = pr['attributes']; p = acc(at['POSITION']); idx = acc(pr['indices']).ravel().astype(int).reshape(-1, 3) if 'indices' in pr else np.arange(len(p)).reshape(-1, 3)
            uv = acc(at['TEXCOORD_0']) if 'TEXCOORD_0' in at else np.zeros((len(p), 2))
            if 'skin' in n and 'JOINTS_0' in at:
                sk = J['skins'][n['skin']]; ibm = acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
                Jm = np.array([W[j] @ ibm[k] for k, j in enumerate(sk['joints'])]); jt = acc(at['JOINTS_0']).astype(int); wt = acc(at['WEIGHTS_0']); wt = wt / (wt.sum(1, keepdims=True) + 1e-9)
                ph = np.c_[p, np.ones(len(p))]; out = np.zeros((len(p), 3))
                for k in range(4): out += wt[:, k:k + 1] * np.einsum('nij,nj->ni', Jm[jt[:, k]], ph)[:, :3]
                p = out
            else: p = (W[i] @ np.c_[p, np.ones(len(p))].T).T[:, :3]
            TR.append((p[idx], uv[idx], tex(pr.get('material', 0))))
add_model(P['hero'])
if P['gun']: add_model(P['gun'])
if P.get('gun2'): add_model(P['gun2'])   # Castor's second pistol (hand_pose.mjs dual)
def render(eye, tgt, out, W=900, H=700, fov=1.0):
    eye = np.array(eye, float); f = np.array(tgt, float) - eye; f /= np.linalg.norm(f); r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, f)
    Fp = W / 2 / np.tan(fov / 2); img = np.zeros((H, W, 3)); img[:] = (215, 225, 235); zb = np.full((H, W), np.inf); L = np.array([0.3, 0.8, 0.5]); L /= np.linalg.norm(L)
    for tris, uvs, tx in TR:
        V = tris - eye; z = V @ f; n = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; sh = 0.45 + 0.55 * np.abs(n @ L)
        sx = W / 2 + Fp * (V @ r) / np.maximum(z, 1e-3); sy = H / 2 - Fp * (V @ u) / np.maximum(z, 1e-3)
        for k in np.nonzero((z > 0.02).all(1))[0]:
            x0, x1 = int(max(0, sx[k].min())), int(min(W - 1, sx[k].max() + 1)); y0, y1 = int(max(0, sy[k].min())), int(min(H - 1, sy[k].max() + 1))
            if x0 > x1 or y0 > y1: continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5); X, Y, Z = sx[k], sy[k], z[k]
            d = (Y[1] - Y[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Y[0] - Y[2])
            if abs(d) < 1e-9: continue
            w0 = ((Y[1] - Y[2]) * (gx - X[2]) + (X[2] - X[1]) * (gy - Y[2])) / d; w1 = ((Y[2] - Y[0]) * (gx - X[2]) + (X[0] - X[2]) * (gy - Y[2])) / d; w2 = 1 - w0 - w1
            ins = (w0 >= 0) & (w1 >= 0) & (w2 >= 0); zp = 1 / (w0 / Z[0] + w1 / Z[1] + w2 / Z[2]); sub = zb[y0:y1 + 1, x0:x1 + 1]; m = ins & (zp < sub)
            if not m.any(): continue
            sub[m] = zp[m]
            if tx.ndim == 3:
                uu = (w0 * uvs[k, 0, 0] / Z[0] + w1 * uvs[k, 1, 0] / Z[1] + w2 * uvs[k, 2, 0] / Z[2]) * zp; vv = (w0 * uvs[k, 0, 1] / Z[0] + w1 * uvs[k, 1, 1] / Z[1] + w2 * uvs[k, 2, 1] / Z[2]) * zp
                col = tx[((vv[m] % 1) * 255).astype(int), ((uu[m] % 1) * 255).astype(int)]
            else: col = tx
            img[y0:y1 + 1, x0:x1 + 1][m] = col * sh[k]
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(out)
for a in sys.argv[1:]:
    v = a.split(","); render([float(t) for t in v[0:3]], [float(t) for t in v[3:6]], v[6], fov=float(v[7]) * 3.14159 / 180 if len(v) > 7 else 1.0)
