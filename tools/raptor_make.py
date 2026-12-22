# The Rapture's model and clips from "The Raptor" (Dinolover, CC BY 4.0):
#  - his own skeleton, small joints folded into their parents (eyelids, tongue, last finger and toe joints, IK helpers) so it stays under
#    64 joints; scaled to 1.75 m at the head (about 4 m long), feet on the floor, facing +z like every other model; colours lifted
#  - clips (idle, walk, run: one clean loop each; roar) sampled to static/assets/anim/raptor.json: per joint local turns, the hip's place
# usage: python3 tools/raptor_make.py the_raptor.glb /tmp/raptor.glb && python3 tools/hero_pack.py /tmp/raptor.glb static/assets/models/hero_raptor.glb 33238 1024
import sys, io, json, struct, re, numpy as np
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]; b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); B = b[28 + n:]
HEAD_H, FPS = 1.75, 24
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); sz = np.dtype(dt).itemsize * k; st = v.get('byteStride') or sz
    return np.frombuffer(B, np.uint8, st * (a['count'] - 1) + sz, o)[np.arange(a['count'])[:, None] * st + np.arange(sz)].copy().view(dt).reshape(-1, k)
def M(t, r, s):
    x, y, z, w = r; m = np.eye(4); m[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(s); m[:3, 3] = t; return m
N = J['nodes']; par = {c: i for i, q in enumerate(N) for c in q.get('children', [])}; joints = J['skins'][0]['joints']; short = lambda i: re.sub(r'(_\d+)+$', '', N[i].get('name', ''))
FOLD = re.compile(r'tongue|eyelid|IK\.|finger\.[abc]\.004|toes\.[abc]\.002|eye\.')
keep = [j for j in joints if not FOLD.search(short(j))]; print('joints', len(joints), '->', len(keep)); assert len(keep) <= 66
up = lambda j: j if j in keep else up(par[j])
class Clip:
    def __init__(s, name):
        a = next(a for a in J['animations'] if a['name'] == name); s.ch = {}
        for c in a['channels']: sm = a['samplers'][c['sampler']]; s.ch.setdefault(c['target']['node'], {})[c['target']['path']] = (acc(sm['input'])[:, 0], acc(sm['output']).astype(float))
        s.T = max(v[0][-1] for d in s.ch.values() for v in d.values())
    def trs(s, i, t):
        q = N[i]; o = {'translation': np.array(q.get('translation', [0, 0, 0]), float), 'rotation': np.array(q.get('rotation', [0, 0, 0, 1]), float), 'scale': np.array(q.get('scale', [1, 1, 1]), float)}
        for p, (T, V) in s.ch.get(i, {}).items():
            k = int(np.clip(np.searchsorted(T, t) - 1, 0, max(len(T) - 2, 0))); f = 0 if len(T) < 2 else float(np.clip((t - T[k]) / (T[k + 1] - T[k] + 1e-9), 0, 1)); a, c = V[k], V[min(k + 1, len(V) - 1)]
            if p == 'rotation' and a @ c < 0: c = -c
            v = a * (1 - f) + c * f; o[p] = v / np.linalg.norm(v) if p == 'rotation' else v
        return o
    def world(s, t):
        W = {}
        def go(i, p):
            q = N[i]; m = np.array(q['matrix']).reshape(4, 4).T if 'matrix' in q else M(*[s.trs(i, t)[k] for k in ('translation', 'rotation', 'scale')]); W[i] = p @ m
            for c in q.get('children', []): go(c, W[i])
        for r in J['scenes'][0]['nodes']: go(r, np.eye(4))
        return W
C = {k: Clip(v) for k, v in {'walk': 'walk2', 'run': 'run', 'roar': 'roar'}.items()}
ID = {short(j): j for j in keep}
# the loops: where the pose at t comes back most exactly at t + period
def loop(c, lo, hi, t0s):
    rot = lambda t: np.concatenate([c.trs(j, t)['rotation'] for j in keep]); best = None
    for t0 in t0s:
        a = rot(t0)
        for P in np.arange(lo, hi, 1 / 60):
            if t0 + P > c.T - .05: continue
            d = sum(np.abs(np.abs((rot(t0 + f * .1) * rot(t0 + P + f * .1)).reshape(-1, 4).sum(1)) - 1).sum() for f in (0, 1))
            if best is None or d < best[0]: best = (d, t0, P)
    return best
RUN = loop(C['run'], .4, .8, np.arange(.3, 3, .3)); WALK = loop(C['walk'], .9, 1.5, np.arange(.3, 4, .5)); print('run', RUN, 'walk', WALK)
span = {'run': (RUN[1], RUN[2]), 'walk': (WALK[1], WALK[2]), 'roar': (1.6, 4.6), 'idle': (0.0, 1.5)}; clip = {'run': C['run'], 'walk': C['walk'], 'roar': C['roar'], 'idle': C['roar']}
# the size: head joint's height over the sole while walking
W0 = C['walk'].world(WALK[1]); prim = [(q, p) for q in N if 'mesh' in q and 'skin' in q for p in J['meshes'][q['mesh']]['primitives']]; ibm = acc(J['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
def skin(W):
    out = []
    for q, p in prim:
        P = np.c_[acc(p['attributes']['POSITION']).astype(float), np.ones(J['accessors'][p['attributes']['POSITION']]['count'])]; w = acc(p['attributes']['WEIGHTS_0']).astype(float); w /= w.sum(1, keepdims=True); jn = acc(p['attributes']['JOINTS_0']); m = np.stack([W[j] @ ibm[k] for k, j in enumerate(joints)])
        out.append(sum(w[:, k, None] * np.einsum('nij,nj->ni', m[jn[:, k]], P) for k in range(4))[:, :3])
    return np.concatenate(out)
V0 = skin(W0); floor = V0[:, 1].min(); S = HEAD_H / (V0[:, 1].max() - floor); print('scale', S, 'size', (np.ptp(V0, axis=0) * S).round(2)); hipz = W0[ID['hip']][2, 3]
# ---- clips ----
joint_names = [short(j) for j in keep]; out = {'joints': joint_names, 'clips': {}}; top = keep[0]
chain = np.eye(4); i = par[top]; path = []
while i is not None: path.append(i); i = par.get(i)
for i in reversed(path): chain = chain @ (np.array(N[i]['matrix']).reshape(4, 4).T if 'matrix' in N[i] else M(N[i].get('translation', [0, 0, 0]), N[i].get('rotation', [0, 0, 0, 1]), N[i].get('scale', [1, 1, 1])))
def local(c, t):   # each kept joint against its kept parent
    W = c.world(t); L = []
    for j in keep:
        p = par[j]
        while p not in keep and p in joints: p = par[p]
        m = np.linalg.inv(W[p] if p in keep else chain) @ W[j]; s = np.linalg.norm(m[:3, :3], axis=0); r = m[:3, :3] / s; L.append((m[:3, 3], r, s))
    return L
def quat(r):
    w = np.sqrt(max(0, 1 + r[0, 0] + r[1, 1] + r[2, 2])) / 2; x = np.sqrt(max(0, 1 + r[0, 0] - r[1, 1] - r[2, 2])) / 2; y = np.sqrt(max(0, 1 - r[0, 0] + r[1, 1] - r[2, 2])) / 2; z = np.sqrt(max(0, 1 - r[0, 0] - r[1, 1] + r[2, 2])) / 2
    q = np.array([np.copysign(x, r[2, 1] - r[1, 2]), np.copysign(y, r[0, 2] - r[2, 0]), np.copysign(z, r[1, 0] - r[0, 1]), w]); return q / np.linalg.norm(q)
hipk = keep.index(ID['hip'])
for name, (t0, P) in span.items():
    nf = max(2, round(P * FPS)); q = []; h = []
    for f in range(nf): L = local(clip[name], t0 + P * f / nf); q.append([quat(r) for _, r, _ in L]); h.append(L[hipk][0])
    q = np.array(q); h = np.array(h)
    if name == 'idle': q = np.concatenate([q, q[-2:0:-1]]); h = np.concatenate([h, h[-2:0:-1]]); P = P * 2 * len(q) / (2 * nf); nf = len(q)   # breathing in, then back out
    st = [clip[name].world(t0 + P * f / 40) for f in range(40)] if name in ('run', 'walk') else []; spd = 0
    if st:   # ground speed: how fast a planted foot goes back
        y = np.array([w[ID['foot.L']][1, 3] for w in st]); z = np.array([w[ID['foot.L']][2, 3] - w[ID['hip']][2, 3] for w in st]); down = y < y.min() + .003; dz = -np.diff(z) / (P / 40); spd = float(np.median(dz[down[1:] & (dz > 0)]) * S)
    out['clips'][name] = {'T': round(float(P), 4), 'n': nf, 'speed': round(spd, 2), 'q': [round(float(v), 4) for v in q.ravel()], 'h': [round(float(v), 5) for v in h.ravel()]}; print(name, nf, 'frames', round(P, 2), 's', round(spd, 2), 'm/s')
json.dump(out, open('static/assets/anim/raptor.json', 'w'), separators=(',', ':'))
# ---- the model ----
blob = bytearray(); views, accs = [], []
def put(arr, typ, comp):
    while len(blob) % 4: blob.append(0)
    d = np.ascontiguousarray(arr).tobytes(); views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(d)}); blob.extend(d); a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(arr), 'type': typ}
    if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
L0 = local(clip['idle'], 0.0); nodes = [{'name': 'raptor', 'scale': [S] * 3, 'translation': [0, float(-floor * S), float(-hipz * S)], 'children': [1]}, {'name': 'raptor-frame', 'matrix': [float(v) for v in chain.T.ravel()], 'children': []}]
for k, j in enumerate(keep): t, r, s = L0[k]; nodes.append({'name': short(j), 'translation': t.tolist(), 'rotation': quat(r).tolist(), 'scale': [float(round(v, 5)) for v in s]})
for k, j in enumerate(keep):
    p = par[j]
    while p not in keep and p in joints: p = par[p]
    nodes[(keep.index(p) + 2) if p in keep else 1].setdefault('children', []).append(k + 2)
def fbm(h, w, cells, seed):   # soft blotches: value noise, three sizes
    r = np.random.default_rng(seed); o = np.zeros((h, w), np.float32); k = 0
    for m, a in ((1, .55), (2.3, .3), (5, .15)): n = int(cells * m); o += a * np.asarray(Image.fromarray((r.random((n, n)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
    return o
def scales(h, w, cell, seed):   # small pebbled scales: light in the middle, dark seams (distance to the nearest of a jittered grid's points)
    r = np.random.default_rng(seed); gy, gx = h // cell + 3, w // cell + 3; P = r.random((gy, gx, 2)) * .7 + .15; Y, X = np.mgrid[0:h, 0:w].astype(np.float32) / cell; cy, cx = Y.astype(int) + 1, X.astype(int) + 1; d = np.full((2, h, w), 9., np.float32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1): q = P[cy + a, cx + b]; e = np.hypot(cy + a - 1 + q[..., 0] - Y, cx + b - 1 + q[..., 1] - X); d[1] = np.minimum(d[1], np.maximum(e, d[0])); d[0] = np.minimum(d[0], e)
    return np.clip((d[1] - d[0]) / .35, 0, 1)
def recolour(pic):   # (22 Dec, Jordan: "match the rapture model colour to the video"; was green with blue stripes) his film's raptor: wet charcoal hide with bronze-brown blotches, near-black stripes, a dusty brown-grey belly, amber eyes; mouth, teeth and claws as they were. Lighter than the film's dusk: in shade he'd read as black
    a = np.asarray(pic, np.float32) / 255; H, W = a.shape[:2]; mx, mn = a.max(-1), a.min(-1); d = mx - mn + 1e-6; r, g, b = a[..., 0], a[..., 1], a[..., 2]; h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60; s = d / (mx + 1e-6)
    st = lambda x, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((x - lo) / (hi - lo), 0, 1)); hide = st(h, 165, 185) * (1 - st(h, 318, 335)) * st(s, .16, .32); stripe = st(h, 222, 242); v = mx ** .55 * 1.12
    c = lambda *k: np.array(k, np.float32); k = W / 1024; n = fbm(H, W, 16, 3); sc = scales(H, W, max(3, round(7 * k)), 5)[..., None]; bronze = st(n, .47, .62)[..., None]
    skin = c(.37, .365, .37) * (1 - bronze) + c(.43, .325, .25) * bronze; tone = (.45 + .75 * v)[..., None] * (.66 + .42 * sc); dark = c(.135, .125, .125) * (.75 + .5 * sc)
    base = a ** .8 * 1.12; teeth = st(mx, .72, .84) * (1 - st(s, .5, .7)); red = st(s, .45, .6) * ((h < 20) | (h > 335)); eye = ((h > 30) & (h < 60) & (s > .55)).astype(np.float32); belly = ((1 - hide) * (1 - teeth) * (1 - red) * (1 - eye) * st(mx, .12, .25))[..., None]
    out = base * (1 - belly) + base * c(.80, .70, .60) * (.74 + .34 * sc) * belly; out = out * (1 - eye[..., None]) + c(1, .52, .08) * mx[..., None] ** .5 * 1.1 * eye[..., None]
    out = out * (1 - hide[..., None]) + (skin * tone * (1 - stripe[..., None]) + dark * stripe[..., None]) * hide[..., None]
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))
remap = np.array([keep.index(up(j)) for j in joints], np.uint16); prims, mats, imgs = [], [], []
for q, p in prim:
    m = J['materials'][p['material']]; ti = m['pbrMetallicRoughness'].get('baseColorTexture'); im = J['images'][J['textures'][ti['index']]['source']]; v = J['bufferViews'][im['bufferView']]
    pic = Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB'); pic = recolour(pic); f = io.BytesIO(); pic.save(f, 'JPEG', quality=94); imgs.append(f.getvalue())
    at = p['attributes']; prims.append({'attributes': {'POSITION': put(acc(at['POSITION']), 'VEC3', 5126), 'NORMAL': put(acc(at['NORMAL']), 'VEC3', 5126), 'TEXCOORD_0': put(acc(at['TEXCOORD_0']), 'VEC2', 5126), 'JOINTS_0': put(remap[acc(at['JOINTS_0'])], 'VEC4', 5123), 'WEIGHTS_0': put(acc(at['WEIGHTS_0']).astype(np.float32), 'VEC4', 5126)}, 'indices': put(acc(p['indices']).astype(np.uint32), 'SCALAR', 5125), 'material': len(mats)})
    mats.append({'pbrMetallicRoughness': {'baseColorTexture': {'index': len(mats)}, 'metallicFactor': 0}})
ib = np.stack([ibm[joints.index(j)].T for j in keep]).astype(np.float32).reshape(-1, 16); ibA = put(ib, 'MAT4', 5126); nodes.append({'name': 'body', 'mesh': 0, 'skin': 0}); nodes[0]['children'].append(len(nodes) - 1)
G = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes, 'meshes': [{'primitives': prims}], 'skins': [{'joints': list(range(2, 2 + len(keep))), 'inverseBindMatrices': ibA}], 'materials': mats, 'textures': [{'source': k} for k in range(len(imgs))], 'images': []}
for d in imgs:
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(d)}); blob.extend(d); G['images'].append({'bufferView': len(views) - 1, 'mimeType': 'image/jpeg'})
while len(blob) % 4: blob.append(0)
G.update({'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}); js = json.dumps(G).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x4E4942) + bytes(blob)); print('wrote', dst)
