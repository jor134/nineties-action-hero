# Rig an unrigged T-pose character with the hero's Mixamo skeleton, fitted to the character's own body:
#  - the hero's 65 joints (names and hierarchy from hero.glb), scaled to the character's height
#  - the arms laid along the character's own arms (fitted line), the wrist where the coat sleeve ends, each finger's joints along
#    that finger (the hand's fingertips clustered across the hand, the thumb apart), legs and spine through the middle of the
#    character's own legs and body
#  - skin weights by distance to the bone segments (the 4 nearest, 1/d^4), limited by part: head and hair on the head and neck,
#    hands on the hand and its fingers, boots on the legs, the coat never on fingers or head
# Joints keep no rotation (identity), the inverse bind matrices are their translations. The result still goes through
# tools/rig_glb.py (simplify, shrink textures). Model: metres, +Y up, facing +Z, as the game's characters (chars.js RIGS).
# usage: python3 tools/neo_rig.py char.glb static/assets/models/hero.glb out.glb
import sys, json, struct
import numpy as np

src, hero_p, out = sys.argv[1:4]
def load(p):
    b = open(p, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + jl]), b[20 + jl + 8:]
def accf(J, B):
    def acc(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; sz = np.dtype(dt).itemsize
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0)
        if st and st != n * sz: return np.frombuffer(B, np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n)
        return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n).copy()
    return acc
def node_m(nd):
    if 'matrix' in nd: return np.array(nd['matrix'], float).reshape(4, 4).T
    m = np.eye(4); t = nd.get('translation', [0, 0, 0]); x, y, z, w = nd.get('rotation', [0, 0, 0, 1]); s = nd.get('scale', [1, 1, 1])
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    m[:3, :3] = R * np.array(s); m[:3, 3] = t; return m

# ---- the hero's skeleton: names, parents, bind positions ----
HJ, HB = load(hero_p); hacc = accf(HJ, HB); sk = HJ['skins'][0]
clean = lambda n: n.split(':')[-1].rsplit('_', 1)[0] if '_' in n.split(':')[-1] and n.split(':')[-1].rsplit('_', 1)[1].isdigit() else n.split(':')[-1]
jnodes = sk['joints']; names = [clean(HJ['nodes'][j]['name']) for j in jnodes]
IBM = hacc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); HW = {n: np.linalg.inv(IBM[i])[:3, 3] for i, n in enumerate(names)}
par = {}
for i, j in enumerate(jnodes):
    for c in HJ['nodes'][j].get('children', []):
        if c in jnodes: par[names[jnodes.index(c)]] = names[i]
names = [n for n in names if n != 'GLTF_created_0_rootJoint' and not n.startswith('GLTF_created')]
for n in list(par):
    if par[n] not in names: del par[n]

# ---- the character: meshes in world space (metres) ----
CJ, CB = load(src); cacc = accf(CJ, CB); parts = []
def walk(i, P):
    nd = CJ['nodes'][i]; W = P @ node_m(nd)
    if 'mesh' in nd:
        for p in CJ['meshes'][nd['mesh']]['primitives']:
            v = cacc(p['attributes']['POSITION']).astype(float); nrm = cacc(p['attributes']['NORMAL']).astype(float) if 'NORMAL' in p['attributes'] else np.tile([0, 1, 0], (len(v), 1))
            uv = cacc(p['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in p['attributes'] else np.zeros((len(v), 2), np.float32)
            idx = cacc(p['indices']).ravel() if 'indices' in p else np.arange(len(v))
            pw = (np.c_[v, np.ones(len(v))] @ W.T)[:, :3]; nw = nrm @ np.linalg.inv(W[:3, :3]).T; nw /= np.maximum(1e-9, np.linalg.norm(nw, axis=1, keepdims=True))
            parts.append({'name': nd.get('name', ''), 'mat': p.get('material', 0), 'P': pw, 'N': nw, 'UV': uv, 'I': idx})
    for c in nd.get('children', []): walk(c, W)
for r in CJ['scenes'][CJ.get('scene', 0)]['nodes']: walk(r, np.eye(4))
ALL = np.vstack([q['P'] for q in parts]); unit = 0.01 if ALL[:, 1].max() - ALL[:, 1].min() > 10 else 1.0
for q in parts: q['P'] = q['P'] * unit
ALL = np.vstack([q['P'] for q in parts]); floor = ALL[:, 1].min()
for q in parts: q['P'][:, 1] -= floor
ALL = np.vstack([q['P'] for q in parts]); top = ALL[:, 1].max()
kind = lambda n: 'face' if 'cabeza' in n.lower() else 'head' if any(k in n.lower() for k in ('pelo', 'ojos', 'cejas', 'polysurface')) else 'boot' if 'bota' in n.lower() else 'coat' if 'gabardina' in n.lower() else 'pants' if 'pantal' in n.lower() else 'body'
for q in parts: q['kind'] = kind(q['name'])
# weld: many parts came with a separate copy of each vertex per triangle, which the simplifier tears apart; merge copies that share
# position and texture coordinate (normals averaged)
for q in parts:
    key = np.c_[np.round(q['P'] / 1e-5), np.round(q['UV'].astype(float) / 1e-5)].astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    n0 = len(q['P']); N = np.zeros((len(first), 3)); np.add.at(N, inv, q['N']); N /= np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True))
    q['P'] = q['P'][first]; q['UV'] = q['UV'][first]; q['N'] = N; q['I'] = inv[q['I']]
    tri = q['I'].reshape(-1, 3); keep = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2]); q['I'] = tri[keep].ravel()
by = lambda *ks: np.vstack([q['P'] for q in parts if q['kind'] in ks])
body, coat, pants, boots, head = by('body'), by('coat'), by('pants'), by('boot'), by('head', 'face')
print('character', round(top, 3), 'm tall,', sum(len(q['P']) for q in parts), 'vertices,', len(parts), 'parts')

# ---- fit the skeleton ----
s = top / 1.835; cx = float(np.median(body[np.abs(body[:, 0]) < 0.2][:, 0]))   # hero's top of the head ~1.835 m
J = {n: np.array([cx + (HW[n][0] + 0.02) * s, HW[n][1] * s, HW[n][2] * s]) for n in names}
def slab(pts, y, h=0.03, xr=None):
    m = np.abs(pts[:, 1] - y) < h
    if xr is not None: m &= (pts[:, 0] > xr[0]) & (pts[:, 0] < xr[1])
    return pts[m].mean(0) if m.sum() > 3 else None
# spine, neck, head: through the middle of the body at their heights (x centred, z from the body)
for n in ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']:
    if n not in J: continue
    c = slab(np.vstack([body, head]), J[n][1], 0.025, (cx - 0.12, cx + 0.12));
    if c is not None: J[n][0] = cx; J[n][2] = c[2] + (0.0 if n != 'Head' else 0.0)
J['HeadTop_End'] = np.array([cx, top, J['Head'][2]])
for S, sx in (('Left', 1), ('Right', -1)):   # model faces +Z: its left is +X
    # legs: through the middle of each trouser leg / boot
    side = lambda P: P[(P[:, 0] - cx) * sx > 0.02]
    for n, src_pts in (('UpLeg', pants), ('Leg', pants), ('Foot', np.vstack([boots, pants]))):
        c = slab(side(src_pts), J[S + n][1], 0.03)
        if c is not None: J[S + n][0], J[S + n][2] = c[0], c[2]
    bt = side(boots)
    if len(bt):
        front = bt[bt[:, 2] > np.percentile(bt[:, 2], 85)]; J[S + 'Toe_End'] = np.array([front[:, 0].mean(), 0.03, bt[:, 2].max()])
        J[S + 'ToeBase'] = np.array([front[:, 0].mean(), 0.03, J[S + 'Foot'][2] + 0.62 * (bt[:, 2].max() - J[S + 'Foot'][2])])
    # arm: a line fitted to the arm, the wrist where the coat sleeve ends
    arm_pts = np.vstack([body, coat]); ap = arm_pts[((arm_pts[:, 0] - cx) * sx > 0.30) & ((arm_pts[:, 0] - cx) * sx < 0.58) & (arm_pts[:, 1] > 1.0)]
    c0 = ap.mean(0); _, _, V = np.linalg.svd(ap - c0); d = V[0] * np.sign(V[0][0] * sx)
    on = lambda x: c0 + d * ((x - c0[0]) / d[0])
    cs = coat[((coat[:, 0] - cx) * sx > 0.3) & (coat[:, 1] > 1.0)]; xw = cx + sx * (np.max((cs[:, 0] - cx) * sx) - 0.012)
    sh = on(J[S + 'Arm'][0]); wr = on(xw); hl = [np.linalg.norm(HW[S + 'ForeArm'] - HW[S + 'Arm']), np.linalg.norm(HW[S + 'Hand'] - HW[S + 'ForeArm'])]
    J[S + 'Arm'] = sh; J[S + 'ForeArm'] = sh + (wr - sh) * hl[0] / sum(hl); J[S + 'Hand'] = wr
    J[S + 'Shoulder'] = np.array([cx + (J[S + 'Shoulder'][0] - cx), (J['Neck'][1] + sh[1]) / 2, (J['Neck'][2] + sh[2]) / 2])
    # hand: across-the-hand axis (horizontal, toward +Z, where the thumb is), fingertips clustered across it
    a = d; l = np.cross([0, 1, 0], a) * sx; l = l / np.linalg.norm(l)
    if l[2] < 0: l = -l
    hp = body[((body - wr) @ a) > -0.01]; sa, ta = (hp - wr) @ a, (hp - wr) @ l
    palm = np.linalg.norm(HW[S + 'HandMiddle1'] - HW[S + 'Hand']) * s * 0.95
    fz = sa > palm + 0.025; ft = ta[fz]
    cen = np.percentile(ft, [12, 37, 63, 88])
    for _ in range(20): lab = np.argmin(np.abs(ft[:, None] - cen[None]), 1); cen = np.array([ft[lab == k].mean() if (lab == k).any() else cen[k] for k in range(4)])
    order = np.argsort(-cen)   # index nearest the thumb (+l), pinky furthest
    fpts = hp[fz]
    for k, fn in zip(order, ['Index', 'Middle', 'Ring', 'Pinky']):
        P = fpts[lab == k]; ps = (P - wr) @ a
        tip = P[ps >= np.percentile(ps, 92)].mean(0); base = wr + a * palm + l * cen[k]; bb = slab(hp, base[1], 0.03); base[1] = bb[1] if bb is not None else base[1]
        for j, t in zip([1, 2, 3, 4], [0, 0.42, 0.72, 1.0]):
            p = base + (tip - base) * t
            near = P[np.linalg.norm(P - p, axis=1) < 0.012]
            J[S + 'Hand' + fn + str(j)] = near.mean(0) if (len(near) > 3 and j > 1) else p
    th = hp[(ta > cen.max() + 0.012) & (sa < palm + 0.03)]
    if len(th) > 10:
        dd = np.linalg.norm(th - wr, axis=1); tip = th[dd >= np.percentile(dd, 90)].mean(0); base = th[dd <= np.percentile(dd, 25)].mean(0)
        for j, t in zip([1, 2, 3, 4], [0, 0.4, 0.72, 1.0]): J[S + 'HandThumb' + str(j)] = base + (tip - base) * t
    else: print('warning: no thumb found on the', S, 'hand')
    print(S, 'arm', np.round(sh, 3), '->', np.round(wr, 3), 'fingers at', np.round(np.sort(cen), 3))

# ---- the rig room's joints (DEV: RIG A MODEL, EXPORT TO BUILD -> /api/rigs), if given: JOINTS_FILE=neo.json ----
import os
if os.environ.get('JOINTS_FILE'):
    for j in json.load(open(os.environ['JOINTS_FILE']))['joints']:
        if j['name'] in J: J[j['name']] = np.array(j['pos'], dtype=float)
    print('joints from', os.environ['JOINTS_FILE'])
# ---- skin weights: distance to bone segments, by part ----
kids = {n: [c for c in names if par.get(c) == n] for n in names}
seg = [(n, J[n], J[kids[n][0]] if kids[n] else None) for n in names if kids[n]]
segi = {n: i for i, (n, _, _) in enumerate(seg)}
fingers = lambda n: 'HandThumb' in n or 'HandIndex' in n or 'HandMiddle' in n or 'HandRing' in n or 'HandPinky' in n
allowed = {
    'head': lambda n: n == 'Head',              # hair, eyes, brows, glasses: all on the head (hidden with it on your own body)
    'face': lambda n: n in ('Head', 'Neck'),
    'boot': lambda n: 'Leg' in n or 'Foot' in n or 'Toe' in n,
    'coat': lambda n: not fingers(n) and n != 'Head' and not n.endswith('Hand'),
    'pants': lambda n: n in ('Hips', 'Spine') or 'Leg' in n or 'Foot' in n,
    'body': lambda n: True,
}
def dseg(P, a, b):
    ab = b - a; t = np.clip(((P - a) @ ab) / max(1e-9, ab @ ab), 0, 1); return np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
for q in parts:
    ok = [i for i, (n, _, _) in enumerate(seg) if allowed[q['kind']](n)]
    D = np.stack([dseg(q['P'], seg[i][1], seg[i][2]) for i in ok], 1)
    # below the armpits nothing follows the arms (the coat's skirt was dragged up with the rifle)
    armb = np.array([any(k in seg[i][0] for k in ('Shoulder', 'Arm', 'Hand')) and 'UpLeg' not in seg[i][0] for i in ok])
    low = q['P'][:, 1] < min(J['LeftArm'][1], J['RightArm'][1]) - 0.2
    D[np.ix_(low, armb)] = 9; D0 = D.copy()
    # past the wrist only that hand and its fingers; behind the wrist (2 cm) never that hand or its fingers
    for S in ('Left', 'Right'):
        a = J[S + 'Hand'] - J[S + 'ForeArm']; a /= np.linalg.norm(a); along = (q['P'] - J[S + 'Hand']) @ a
        mine = np.array([seg[i][0] == S + 'Hand' or (fingers(seg[i][0]) and seg[i][0].startswith(S)) for i in ok])
        D[np.ix_(along > 0.005, ~mine)] = 9; D[np.ix_(along < -0.02, mine)] = 9
    lost = D.min(1) > 5; D[lost] = D0[lost]   # nothing left (a coat sleeve past the wrist): the nearest allowed bones after all
    top4 = np.argsort(D, 1)[:, :4]; dv = np.take_along_axis(D, top4, 1); w = 1 / np.maximum(dv, 0.006) ** 6
    w[(dv > 5) | (dv > dv[:, :1] * 2 + 0.02)] = 0; w /= w.sum(1, keepdims=True)   # only bones about as near as the nearest
    Jq = np.array(ok)[top4]
    if Jq.shape[1] < 4: Jq = np.pad(Jq, ((0, 0), (0, 4 - Jq.shape[1])), mode='edge'); w = np.pad(w, ((0, 0), (0, 4 - w.shape[1])))   # always 4 per vertex
    q['J'] = Jq; q['W'] = w

# ---- skin under the coat moves with the coat (it poked through where the two were weighted apart) ----
cq = [q for q in parts if q['kind'] == 'coat']
if cq:
    CP = np.vstack([q['P'] for q in cq]); CJw = np.vstack([q['J'] for q in cq]); CW = np.vstack([q['W'] for q in cq])
    for q in parts:
        if q['kind'] not in ('body', 'pants'): continue
        for k0 in range(0, len(q['P']), 2000):
            P = q['P'][k0:k0 + 2000]; d2 = ((P[:, None, :] - CP[None, :, :]) ** 2).sum(2); nn = d2.argmin(1); dn = np.sqrt(d2[np.arange(len(P)), nn])
            under = dn < 0.05
            beyond = np.zeros(len(P), bool)
            for S in ('Left', 'Right'):
                a = J[S + 'Hand'] - J[S + 'ForeArm']; a /= np.linalg.norm(a); beyond |= ((P - J[S + 'Hand']) @ a) > -0.03
            under &= ~beyond & (P[:, 1] < J['Neck'][1] - 0.02)   # not the hands or the neck
            idx = np.arange(k0, k0 + len(P))[under]; q['J'][idx] = CJw[nn[under]]; q['W'][idx] = CW[nn[under]]
            q['P'][idx] -= q['N'][idx] * 0.01   # and sinks 1 cm under it, so the two never fight for the same depth

# ---- write the skinned glTF ----
blob = bytearray(); views, accs = [], []
def view(data, target=None):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
def put(arr, typ, comp=5126, target=34962):
    a = {'bufferView': view(np.ascontiguousarray(arr).tobytes(), target), 'componentType': comp, 'count': len(arr), 'type': typ}
    if typ == 'VEC3' and comp == 5126: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
nodes = [{'name': 'Armature', 'children': []}]
jidx = {}
for n in names: jidx[n] = len(nodes); nodes.append({'name': 'mixamorig:' + n})
for n in names:
    p = par.get(n); nodes[jidx[n]]['translation'] = (J[n] - (J[p] if p else 0)).tolist()
    if kids[n]: nodes[jidx[n]]['children'] = [jidx[c] for c in kids[n]]
roots = [n for n in names if n not in par]; nodes[0]['children'] += [jidx[n] for n in roots]
skin_joint_nodes = [jidx[n] for n in names]
ibm = np.stack([np.linalg.inv(np.block([[np.eye(3), J[n][:, None]], [np.zeros((1, 3)), np.ones((1, 1))]])).T for n in names]).astype(np.float32)
skin = {'joints': skin_joint_nodes, 'inverseBindMatrices': put(ibm.reshape(-1, 16), 'MAT4'), 'skeleton': jidx[roots[0]]}
seg_to_joint = np.array([names.index(n) for n, _, _ in seg])
meshes = []
for q in parts:
    if len(q['I']) == 0: continue
    big = len(q['P']) > 65535
    prim = {'attributes': {'POSITION': put(q['P'].astype(np.float32), 'VEC3'), 'NORMAL': put(q['N'].astype(np.float32), 'VEC3'), 'TEXCOORD_0': put(q['UV'].astype(np.float32), 'VEC2'),
                           'JOINTS_0': put(seg_to_joint[q['J']].astype(np.uint16), 'VEC4', 5123), 'WEIGHTS_0': put(q['W'].astype(np.float32), 'VEC4')},
            'indices': put(q['I'].astype(np.uint32 if big else np.uint16), 'SCALAR', 5125 if big else 5123, 34963), 'material': q['mat']}
    meshes.append({'name': q['name'], 'primitives': [prim]}); nodes.append({'name': q['name'], 'mesh': len(meshes) - 1, 'skin': 0}); nodes[0]['children'].append(len(nodes) - 1)
# materials and their images as they were
imgs, texs, mats = [], [], []
imap = {}
for i, im in enumerate(CJ.get('images', [])):
    v = CJ['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); imap[i] = len(imgs); imgs.append({'bufferView': view(CB[o:o + v['byteLength']]), 'mimeType': im.get('mimeType', 'image/png')})
for t in CJ.get('textures', []): texs.append({'source': imap[t['source']]})
for m in CJ['materials']:
    m2 = {k: v for k, v in m.items() if k in ('name', 'pbrMetallicRoughness', 'normalTexture', 'emissiveTexture', 'emissiveFactor', 'doubleSided', 'alphaMode', 'alphaCutoff')}
    if m2.get('alphaMode') == 'BLEND': m2['alphaMode'] = 'MASK'; m2['alphaCutoff'] = 0.5
    mats.append(m2)
G = {'asset': {'version': '2.0', 'generator': 'nah neo_rig.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes, 'meshes': meshes, 'skins': [skin],
     'materials': mats, 'images': imgs, 'textures': texs, 'samplers': [{}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': 0}]}
for t in G['textures']: t['sampler'] = 0
while len(blob) % 4: blob.append(0)
G['buffers'][0]['byteLength'] = len(blob)
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print('rigged', out, len(blob) // 1024, 'KB,', len(names), 'joints')
