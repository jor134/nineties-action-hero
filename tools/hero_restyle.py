# Restyle the S.W.A.T. Operator (Mateusz Wolinski, CC BY 4.0) into the game's 90s action hero.
#  - helmet, goggles and goggle mount removed from the head
#  - the balaclava is repainted as a head: buzz cut, skin matched to the face, stubble and a mouth line
#  - modern multicam retinted to 90s woodland, the black plate carrier to olive drab
# Output still needs tools/rig_glb.py (drops the held gun, simplifies, shrinks textures).
# usage: python3 tools/hero_restyle.py in.glb out.glb
import sys, io, json, struct
import numpy as np
from PIL import Image, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
CT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
d = open(src, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + L]); b0 = 20 + L + 8
B = bytearray(d[b0:b0 + struct.unpack('<I', d[20 + L:24 + L])[0]])

def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; dt = CT[a['componentType']]; n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', 0); isz = np.dtype(dt).itemsize * n
    if stride and stride != isz:
        raw = np.frombuffer(bytes(B), np.uint8, a['count'] * stride, off).reshape(a['count'], stride)[:, :isz]
        return np.frombuffer(raw.tobytes(), dt).reshape(a['count'], n).copy()
    return np.frombuffer(bytes(B), dt, a['count'] * n, off).reshape(a['count'], n).copy()
def append(arr, target=None):
    while len(B) % 4: B.append(0)
    off = len(B); B.extend(arr.tobytes()); v = {'buffer': 0, 'byteOffset': off, 'byteLength': arr.nbytes}
    if target: v['target'] = target
    j['bufferViews'].append(v); return len(j['bufferViews']) - 1
def image(i):
    bv = j['bufferViews'][j['images'][i]['bufferView']]; o = bv.get('byteOffset', 0)
    return Image.open(io.BytesIO(bytes(B[o:o + bv['byteLength']]))).convert('RGB')
def set_image(i, img):
    buf = io.BytesIO(); img.save(buf, 'PNG'); j['images'][i] = {'bufferView': append(np.frombuffer(buf.getvalue(), np.uint8)), 'mimeType': 'image/png'}
def mat(name): return next(i for i, m in enumerate(j['materials']) if m.get('name', '').startswith(name))
def tex_img(t): return j['textures'][t['index']]['source']

def inbox(c, boxes):
    m = np.zeros(len(c), bool)
    for u0, v0, u1, v1 in boxes: m |= (c[:, 0] >= u0) & (c[:, 0] < u1) & (c[:, 1] >= v0) & (c[:, 1] < v1)
    return m

MASK = [(0, 0, 0.31, 0.5)]
DROP = [(0, 0.5, 1, 1.01), (0.31, 0.21, 0.55, 0.5), (0.31, 0, 0.39, 0.21)]   # helmet + gear, goggle mount, mount scraps
FACE = (0.67, 0.0, 1.0, 0.5)

hm = mat('HeadGear'); hcol = tex_img(j['materials'][hm]['pbrMetallicRoughness']['baseColorTexture']); hnrm = tex_img(j['materials'][hm]['normalTexture'])
col = np.asarray(image(hcol)).astype(np.float32); nrm = np.asarray(image(hnrm)).astype(np.float32); H, W = col.shape[:2]
# skin tone from the middle of the face island (cheeks/forehead), ignoring dark pixels (eyes, nostrils)
fx0, fy0, fx1, fy1 = int(0.72 * W), int(0.04 * H), int(0.97 * W), int(0.45 * H)
patch = col[fy0:fy1, fx0:fx1].reshape(-1, 3); lum = patch.mean(1); skin = np.median(patch[(lum > np.percentile(lum, 40)) & (lum < np.percentile(lum, 90))], 0)
print('skin tone', skin.round())

rng = np.random.default_rng(7)
grain = np.asarray(Image.fromarray((rng.random((H, W)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))).astype(np.float32) / 255
for m in j['meshes']:
    for p in m['primitives']:
        if p.get('material') != hm: continue
        I = acc(p['indices']).reshape(-1, 3); uv = acc(p['attributes']['TEXCOORD_0']); P = acc(p['attributes']['POSITION'])
        c = uv[I].mean(1)
        pc = P[I].mean(1)
        keep = I[~(inbox(c, DROP) | (inbox(c, [(0.54, 0.3, 0.58, 0.5)]) & (pc[:, 1] > 1.74)))]   # last bits of the mount sit beside the eyes in the atlas
        # fill the opening the goggle mount leaves in the scalp: fan-triangulate boundary loops that sit on top of the head
        from collections import defaultdict
        key = np.round(P / 2e-4).astype(np.int64); _, weld = np.unique(key, axis=0, return_inverse=True); weld = weld.ravel()
        inmask = inbox(uv, MASK); rep = {}
        for vi in np.unique(keep):
            w_ = weld[vi]
            if w_ not in rep or (inmask[vi] and not inmask[rep[w_]]): rep[w_] = vi
        ec = defaultdict(int)
        for t in weld[keep]:
            for a_, b_ in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): ec[(min(a_, b_), max(a_, b_))] += 1
        nxt = defaultdict(list)
        for (a_, b_), n_ in ec.items():
            if n_ == 1: nxt[a_].append(b_); nxt[b_].append(a_)
        seen, fills = set(), []
        for v0 in list(nxt):
            if v0 in seen: continue
            loop, prev, cur = [v0], None, v0; seen.add(v0)
            while True:
                nb = [w for w in nxt[cur] if w != prev and (w not in seen or (w == v0 and len(loop) > 2))]
                if not nb: break
                prev, cur = cur, nb[0]
                if cur == v0: break
                loop.append(cur); seen.add(cur)
            loop = [rep[w_] for w_ in loop]
            if len(loop) >= 3 and P[loop][:, 1].min() > 1.765:
                fills += [[loop[0], loop[k], loop[k + 1]] for k in range(1, len(loop) - 1)]
                fills += [[loop[0], loop[k + 1], loop[k]] for k in range(1, len(loop) - 1)]   # both windings: the cap shows whichever way the loop runs
        print('filled scalp gaps:', len(fills) // 2, 'triangles')
        if fills: keep = np.vstack([keep, np.array(fills, keep.dtype)])
        KEPT = keep
        p['indices'] = len(j['accessors']); j['accessors'].append({'bufferView': append(keep.astype(np.uint32).ravel(), 34963), 'componentType': 5125, 'count': int(keep.size), 'type': 'SCALAR'})
        mk = I[inbox(c, MASK)]
        fv = I[inbox(c, [FACE])]; eye_y = float(np.median(P[fv.ravel()][:, 1])) + 0.03     # face patch centre sits a little under the eye line
        hp = P[mk.ravel()]; cx = float(np.median(hp[:, 0])); zf, zb = float(hp[:, 2].max()), float(hp[:, 2].min()); zc = (zf + zb) / 2
        print('head: eye line %.3f  centre x %.3f  z %.3f..%.3f' % (eye_y, cx, zb, zf))
        # rasterise every balaclava triangle in texture space, interpolating its 3D position per texel
        for t in mk:
            q = uv[t] * [W, H]; x0, y0 = np.floor(q.min(0)).astype(int) - 1; x1, y1 = np.ceil(q.max(0)).astype(int) + 1
            x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, W - 1), min(y1, H - 1)
            if x1 < x0 or y1 < y0: continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            (ax, ay), (bx, by), (qx, qy) = q; den = (by - qy) * (ax - qx) + (qx - bx) * (ay - qy)
            if abs(den) < 1e-9: continue
            w0 = ((by - qy) * (gx - qx) + (qx - bx) * (gy - qy)) / den; w1 = ((qy - ay) * (gx - qx) + (ax - qx) * (gy - qy)) / den; w2 = 1 - w0 - w1
            ins = (w0 >= -0.02) & (w1 >= -0.02) & (w2 >= -0.02)
            if not ins.any(): continue
            pos = w0[..., None] * P[t[0]] + w1[..., None] * P[t[1]] + w2[..., None] * P[t[2]]
            x, y, z = pos[..., 0] - cx, pos[..., 1], pos[..., 2]
            front = np.clip((z - zc) / (zf - zc), -1, 1)                                     # +1 at the face, -1 at the back of the skull
            hairline = eye_y + 0.075 * np.clip(front, 0, 1) ** 0.6 + (-0.065) * np.clip(-front, 0, 1) + 0.035 * (1 - np.abs(front)) * (np.abs(x) > 0.06)
            hair = y > hairline
            out = np.repeat(skin[None, None], ins.shape[0], 0).repeat(ins.shape[1], 1).astype(np.float32)
            jaw = (y < eye_y - 0.055) & (front > -0.2)
            out = np.where(jaw[..., None], out * 0.80 + np.array([20, 18, 16]) * 0.2, out)                  # stubble shadow
            mouth = np.clip(1 - ((x / 0.026) ** 2 + ((y - (eye_y - 0.084)) / 0.006) ** 2), 0, 1) * (front > 0.7)   # soft lip shadow, not a painted bar
            out = out * (1 - 0.28 * mouth[..., None])
            buzz = np.array([38, 30, 24], np.float32)
            out = np.where(hair[..., None], buzz[None, None] * (0.75 + 0.5 * grain[y0:y1 + 1, x0:x1 + 1, None]), out)
            out = out * (0.92 + 0.16 * grain[y0:y1 + 1, x0:x1 + 1, None])                                     # skin/hair grain
            sl = (slice(y0, y1 + 1), slice(x0, x1 + 1))
            col[sl][ins] = out[ins]
            nrm[sl][ins] = np.where(hair[ins][:, None], [128 + 10 * (grain[sl][ins].mean() - .5), 128, 250], [128, 128, 255])
        break
set_image(hcol, Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)))
set_image(hnrm, Image.fromarray(np.clip(nrm, 0, 255).astype(np.uint8)))

# ---- uniform: multicam -> woodland, black carrier -> olive drab ----
bm = mat('Body'); bcol = tex_img(j['materials'][bm]['pbrMetallicRoughness']['baseColorTexture'])
a = np.asarray(image(bcol)).astype(np.float32) / 255; mx, mn = a.max(2), a.min(2); lum = a.mean(2); sat = (mx - mn) / np.maximum(mx, 1e-4)
gear = (lum < 0.2) & (sat < 0.35)                                     # black vest, pouches, straps
L8 = Image.fromarray((lum * 255).astype(np.uint8)); m1 = np.asarray(L8.filter(ImageFilter.BoxBlur(3))).astype(np.float32) / 255
m2 = np.asarray(Image.fromarray((lum * lum * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(3))).astype(np.float32) / 255
camo = ~gear & (lum >= 0.12) & (np.sqrt(np.maximum(m2 - m1 * m1, 0)) > 0.035)   # only busy patterned cloth: boots, gloves and buckles stay as they are
od = np.array([0.24, 0.26, 0.15])
outp = a.copy()
outp[gear] = od * (0.55 + 2.6 * lum[gear][:, None])
pal = np.array([[0.11, 0.10, 0.08], [0.29, 0.23, 0.16], [0.25, 0.30, 0.17], [0.43, 0.44, 0.31]])        # woodland: black, brown, green, khaki
cl = lum[camo]; band = np.clip(np.digitize(cl, [0.26, 0.33, 0.42]), 0, 3)
blur = np.asarray(Image.fromarray((lum * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32)[camo] / 255
band = np.clip(np.digitize(blur, [0.27, 0.33, 0.41]), 0, 3)                                                # blobs, not speckle
outp[camo] = pal[band] * (cl / np.maximum(blur, 1e-3)).clip(0.75, 1.25)[:, None]
set_image(bcol, Image.fromarray((np.clip(outp, 0, 1) * 255).astype(np.uint8)))

# ---- headband: a cloth band round the forehead, skinned to the head joint (hides the face-patch seam too) ----
hp_ = j['meshes'][next(i for i, m in enumerate(j['meshes']) if any(q.get('material') == hm for q in m['primitives']))]['primitives'][0]
HP = acc(hp_['attributes']['POSITION']); HJ = acc(hp_['attributes']['JOINTS_0']); HW = acc(hp_['attributes']['WEIGHTS_0'])
skin0 = j['skins'][0]; head_j = next(k for k, nidx in enumerate(skin0['joints']) if j['nodes'][nidx].get('name', '').split('_')[0].endswith(':Head'))
band_y = eye_y + 0.036; KP = HP[np.unique(KEPT)]; ring = KP[np.abs(KP[:, 1] - band_y) < 0.012]; cz = (ring[:, 2].max() + ring[:, 2].min()) / 2
N_, verts, nors = 40, [], []
for k in range(N_):
    ang = 2 * np.pi * k / N_; dx, dz = np.sin(ang), np.cos(ang)
    pr = (ring[:, 0] - cx) * dx + (ring[:, 2] - cz) * dz; rad = pr.max() + 0.005
    for dy in (-0.021, 0.021):
        verts.append([cx + dx * rad, band_y + dy - 0.004 * dz, cz + dz * rad]); nors.append([dx, 0, dz])
for k, (dx, dy) in enumerate(((-0.02, -0.07), (0.02, -0.075))):         # two knot tails hanging at the back
    b = np.array([cx + dx * 0.5, band_y, cz - (ring[:, 2] - cz).max() - 0.006])
    verts += [b + [-0.012, 0, 0], b + [0.012, 0, 0], b + [dx - 0.01, dy, -0.02], b + [dx + 0.01, dy, -0.02]]; nors += [[0, 0, -1]] * 4
V = np.array(verts, np.float32); NN = np.array(nors, np.float32); tris = []
for k in range(N_):
    a0, a1, b0_, b1 = 2 * k, 2 * k + 1, 2 * ((k + 1) % N_), 2 * ((k + 1) % N_) + 1
    tris += [[a0, b0_, a1], [a1, b0_, b1]]
for k in range(2):
    o = 2 * N_ + 4 * k; tris += [[o, o + 2, o + 1], [o + 1, o + 2, o + 3], [o, o + 1, o + 2], [o + 1, o + 3, o + 2]]
T = np.array(tris, np.uint16).ravel()
jt = np.zeros((len(V), 4), np.uint16); jt[:, 0] = head_j; wt = np.zeros((len(V), 4), np.float32); wt[:, 0] = 1
def addacc(arr, ct, typ, target, mm=False):
    a = {'bufferView': append(arr, target), 'componentType': ct, 'count': len(arr) if typ != 'SCALAR' else arr.size, 'type': typ}
    if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    j['accessors'].append(a); return len(j['accessors']) - 1
j['materials'].append({'name': 'Headband', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorFactor': [0.42, 0.05, 0.04, 1], 'metallicFactor': 0, 'roughnessFactor': 0.9}})
j['meshes'].append({'name': 'Headband', 'primitives': [{'attributes': {'POSITION': addacc(V, 5126, 'VEC3', 34962, True), 'NORMAL': addacc(NN, 5126, 'VEC3', 34962),
    'JOINTS_0': addacc(jt, 5123, 'VEC4', 34962), 'WEIGHTS_0': addacc(wt, 5126, 'VEC4', 34962)}, 'indices': addacc(T, 5123, 'SCALAR', 34963), 'material': len(j['materials']) - 1}]})
hn = next(n for n in j['nodes'] if n.get('mesh') is not None and j['meshes'][n['mesh']]['primitives'] and j['meshes'][n['mesh']]['primitives'][0].get('material') == hm)
j['nodes'].append({'name': 'Headband', 'mesh': len(j['meshes']) - 1, 'skin': hn['skin']})
par = next(n for n in j['nodes'] if j['nodes'].index(hn) in n.get('children', [])); par['children'].append(len(j['nodes']) - 1)
print('headband on joint', head_j, 'at y %.3f' % band_y)
# inner skull cap in hair colour: closes the hole the goggle mount leaves in the scalp
top = KEPT[(HP[KEPT][:, :, 1].mean(1) > band_y - 0.01)]
cv = np.unique(top); remap = {v: k for k, v in enumerate(cv)}; C = HP[cv].copy(); ctr = np.array([cx, band_y - 0.02, cz], np.float32)
C = ctr + (C - ctr) * 0.975; CN = (C - ctr) / np.linalg.norm(C - ctr, axis=1, keepdims=True)
CT_ = np.array([[remap[a_] for a_ in t] for t in top], np.uint16).ravel()
cj = np.zeros((len(C), 4), np.uint16); cj[:, 0] = head_j; cw = np.zeros((len(C), 4), np.float32); cw[:, 0] = 1
j['materials'].append({'name': 'Scalp', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorFactor': [0.035, 0.026, 0.02, 1], 'metallicFactor': 0, 'roughnessFactor': 1}})
j['meshes'].append({'name': 'Scalp', 'primitives': [{'attributes': {'POSITION': addacc(C.astype(np.float32), 5126, 'VEC3', 34962, True), 'NORMAL': addacc(CN.astype(np.float32), 5126, 'VEC3', 34962),
    'JOINTS_0': addacc(cj, 5123, 'VEC4', 34962), 'WEIGHTS_0': addacc(cw, 5126, 'VEC4', 34962)}, 'indices': addacc(CT_, 5123, 'SCALAR', 34963), 'material': len(j['materials']) - 1}]})
j['nodes'].append({'name': 'Scalp', 'mesh': len(j['meshes']) - 1, 'skin': hn['skin']}); par['children'].append(len(j['nodes']) - 1)

j['asset'].setdefault('extras', {})['title'] = 'Nineties Action Hero (restyled S.W.A.T. Operator by Mateusz Wolinski, CC BY 4.0)'
while len(B) % 4: B.append(0)
j['buffers'] = [{'byteLength': len(B)}]
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
print('wrote', dst)
