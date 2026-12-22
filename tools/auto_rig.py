# Rig any T- or A-pose character with the hero's Mixamo skeleton fitted to its own body (generalised from tools/neo_rig.py, which
# stays for Neo's coat): the hero's 65 joints scaled to the character, arms along its own arms (wrist at 70% of the way from the
# shoulder to the fingertip, as on the hero), each finger found in the hand (the hero's hand as a template where the fingers can't
# be told apart), legs and spine through the middle of its own body. Skin weights by distance to the bone segments (4 nearest,
# 1/d^6, only bones about as near as the nearest), with rules: the head and hair on the head, past the wrists only that hand,
# below the armpits nothing follows the arms. Every character comes out 1.80 m tall, facing +Z, metres (chars.js RIGS k = 1).
# Already-rigged models are re-rigged the same way (their own skeletons all differ), from their rest pose.
# Per-model options (CFG): raw = take the skinned meshes' stored positions (when the scene pose is an animation frame), rot =
# Euler degrees to stand it up / turn its arms along X, drop = materials or node names to leave out (held weapons, scenery),
# only = node name prefixes to keep. Output still goes through tools/rig_glb.py and tools/double_side.py (see README).
# usage: python3 tools/auto_rig.py <id> char.glb static/assets/models/hero.glb out.glb
import sys, os, json, struct
import numpy as np

CFG = {
    'rambo': {'rot': [0, 90, 0]},
    'noir': {}, 'cruise': {}, 'mcclane': {},
    'thug': {'mitten': True, 'steep_arms': True, 'arm_down': [45, 'L_arm_015', 'R_arm_00']}, 'gunman': {'steep_arms': True, 'mitten': True},                                         # the terrorists, as Ethan Prey's own body in disguise (hero_thug, hero_gunman)
    'predator': {'rigid': True, 'knuckle': True, 'rigid_max': 0.9},   # armour plates, wrist blades and claws: each piece moves as one (on the hand, not the fingers)
    'blade': {'steep_arms': True},                                                       # West Pipes: the MCU coat model (no swords in his hands; the sword on his back stays)
    't800': {'raw': True, 'rot': [90, 90, 0], 'drop': ['lewis-dieselgun'], 'rigid': True, 'rigid_max': 0.45, 'claw': True},   # claw off when built from rig-room joints (rig_build ... '{"claw": false}'): the fingers are placed by hand   # metal: every loose piece moves as one; the hands rigid (his metal fingers don't sit where finger bones can be fitted)
    't2': {'only': ['Suit', 'unamed']},
    'policebot': {'rot': [0, -90, 0], 'rigid': True, 'rigid_max': 0.6},   # (21 Dec) Policebot, a future hero: armour plates; the Sketchfab file faces +X                                 # the Terminator out of his scene (posed on the bike: not usable yet)
}
hid, src, hero_p, out = sys.argv[1:5]; C = CFG.get(hid, {})
if os.environ.get("AUTO_RIG_CFG"): C = {**C, **json.loads(os.environ["AUTO_RIG_CFG"])}   # extra options (tools/rigroom_add.py)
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

# ---- the character: meshes in its rest pose, then stood up, 1.80 m, facing +Z ----
CJ, CB = load(src); cacc = accf(CJ, CB); parts = []
world = {}
def wk(i, P):
    W = P @ node_m(CJ['nodes'][i]); world[i] = W
    for c in CJ['nodes'][i].get('children', []): wk(c, W)
for r in CJ['scenes'][CJ.get('scene', 0)]['nodes']: wk(r, np.eye(4))
if C.get('arm_down'):   # a T-pose character with its own skeleton: lower its upper arms (and everything on them) this many degrees first, to the
    # A-pose the hero's joints are made for (fitted straight out sideways, the arm's twist and elbow come out wrong: the gun hand folded up)
    a_ = np.radians(C['arm_down'][0]); kids = lambda i: [i] + [x for c in CJ['nodes'][i].get('children', []) for x in kids(c)]
    for nm_ in C['arm_down'][1:]:
        j = next(i for i, nd in enumerate(CJ['nodes']) if nd.get('name', '').split(':')[-1] == nm_); piv = world[j][:3, 3]
        sgn = -1 if piv[0] > np.median([w[0, 3] for w in world.values()]) else 1; c_, s_ = np.cos(sgn * a_), np.sin(sgn * a_)
        R = np.eye(4); R[:3, :3] = [[c_, -s_, 0], [s_, c_, 0], [0, 0, 1]]; T = np.eye(4); T[:3, 3] = piv; Ti = np.eye(4); Ti[:3, 3] = -piv; M_ = T @ R @ Ti
        for x in kids(j): world[x] = M_ @ world[x]
for i, nd in enumerate(CJ['nodes']):
    if 'mesh' not in nd: continue
    nm = nd.get('name', '')
    if C.get('only') and not any(nm.startswith(o) for o in C['only']): continue
    for p in CJ['meshes'][nd['mesh']]['primitives']:
        mat = CJ['materials'][p['material']].get('name', '') if 'material' in p else ''
        if any(d in (nm, mat) for d in C.get('drop', [])): continue
        v = cacc(p['attributes']['POSITION']).astype(float); nrm = cacc(p['attributes']['NORMAL']).astype(float) if 'NORMAL' in p['attributes'] else np.tile([0, 1, 0], (len(v), 1))
        uv = cacc(p['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in p['attributes'] else np.zeros((len(v), 2), np.float32)
        idx = cacc(p['indices']).ravel() if 'indices' in p else np.arange(len(v))
        if 'skin' in nd and 'JOINTS_0' in p['attributes'] and not C.get('raw'):   # skinned: its rest pose through its own skeleton
            sk2 = CJ['skins'][nd['skin']]; ib = cacc(sk2['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); Jm = np.stack([world[j] @ ib[q] for q, j in enumerate(sk2['joints'])])
            jj = cacc(p['attributes']['JOINTS_0']).astype(int); ww = cacc(p['attributes']['WEIGHTS_0']).astype(float)
            if ww.max() > 1.5: ww /= 255.0
            ww /= np.maximum(1e-9, ww.sum(1, keepdims=True)); vh = np.c_[v, np.ones(len(v))]; pw = np.zeros((len(v), 3)); nw = np.zeros((len(v), 3))
            for c in range(4): Mx = Jm[jj[:, c]]; pw += ww[:, c:c + 1] * np.einsum('nij,nj->ni', Mx, vh)[:, :3]; nw += ww[:, c:c + 1] * np.einsum('nij,nj->ni', Mx[:, :3, :3], nrm)
        else:
            W = np.eye(4) if ('skin' in nd and C.get('raw')) else world[i]
            pw = (np.c_[v, np.ones(len(v))] @ W.T)[:, :3]; nw = nrm @ np.linalg.inv(W[:3, :3]).T
        nw /= np.maximum(1e-9, np.linalg.norm(nw, axis=1, keepdims=True))
        parts.append({'name': nm or mat, 'mat': p.get('material', 0), 'P': pw, 'N': nw, 'UV': uv, 'I': idx})
def euler(d):
    rx, ry, rz = np.radians(d); X = np.array([[1, 0, 0], [0, np.cos(rx), -np.sin(rx)], [0, np.sin(rx), np.cos(rx)]]); Y = np.array([[np.cos(ry), 0, np.sin(ry)], [0, 1, 0], [-np.sin(ry), 0, np.cos(ry)]]); Z = np.array([[np.cos(rz), -np.sin(rz), 0], [np.sin(rz), np.cos(rz), 0], [0, 0, 1]])
    return Z @ Y @ X
Rm = euler(C.get('rot', [0, 0, 0]))
for q in parts: q['P'] = q['P'] @ Rm.T; q['N'] = q['N'] @ Rm.T
ALL = np.vstack([q['P'] for q in parts]); lo, hi = ALL.min(0), ALL.max(0); k_ = 1.80 / (hi[1] - lo[1])
for q in parts: q['P'] = (q['P'] - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) * k_
# facing: the toes stick out forward of the shins
ALL = np.vstack([q['P'] for q in parts]); feet = ALL[ALL[:, 1] < 0.04]; shins = ALL[(ALL[:, 1] > 0.18) & (ALL[:, 1] < 0.32)]
if len(feet) and len(shins) and feet[:, 2].mean() < shins[:, 2].mean():
    for q in parts: q['P'][:, [0, 2]] *= -1; q['N'][:, [0, 2]] *= -1
    print('turned round to face +Z')
kind = lambda n: 'body'   # no part names to go by: the rules below work from where each vertex is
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
body = by('body'); coat = pants = boots = head = body; top = 1.80
print('character', hid, sum(len(q['P']) for q in parts), 'vertices,', len(parts), 'parts')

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
    side = lambda P: P[((P[:, 0] - cx) * sx > 0.02) & ((P[:, 0] - cx) * sx < 0.24)]   # this leg only (not an A-pose hand hanging beside it)
    for n, src_pts in (('UpLeg', body), ('Leg', body), ('Foot', body)):
        c = slab(side(src_pts), J[S + n][1], 0.03)
        if c is not None: J[S + n][0], J[S + n][2] = c[0], c[2]
    bt = side(boots)
    if len(bt):
        front = bt[bt[:, 2] > np.percentile(bt[:, 2], 85)]; J[S + 'Toe_End'] = np.array([front[:, 0].mean(), 0.03, bt[:, 2].max()])
        J[S + 'ToeBase'] = np.array([front[:, 0].mean(), 0.03, J[S + 'Foot'][2] + 0.62 * (bt[:, 2].max() - J[S + 'Foot'][2])])
    # arm: a line fitted to the arm; the fingertip is the furthest point along it, the wrist 70% of the way out (as on the hero)
    ap = body[((body[:, 0] - cx) * sx > 0.30) & ((body[:, 0] - cx) * sx < 0.52) & (body[:, 1] > 0.85)]
    c0 = ap.mean(0); _, _, V = np.linalg.svd(ap - c0, full_matrices=False); d = V[0] * np.sign(V[0][0] * sx)
    on = lambda x: c0 + d * ((x - c0[0]) / d[0])
    sh = on(J[S + 'Arm'][0]) if not C.get('steep_arms') else c0 + d * ((J[S + 'Arm'][1] - c0[1]) / d[1])   # steep A-pose (arms ~60 degrees down): the shoulder where the arm's line reaches shoulder height (the x of the hero's shoulder put it 15 cm too high)
    side_pts = body[((body[:, 0] - cx) * sx > 0.25) & (body[:, 1] > 0.6)]
    reach_ = ((side_pts - sh) @ d).max(); hr = np.linalg.norm(HW[S + 'Hand'] - HW[S + 'Arm']) / (np.linalg.norm(HW[S + 'HandMiddle4'] - HW[S + 'Arm']) + 0.025)
    wr = sh + d * reach_ * hr; hl = [np.linalg.norm(HW[S + 'ForeArm'] - HW[S + 'Arm']), np.linalg.norm(HW[S + 'Hand'] - HW[S + 'ForeArm'])]
    wr = c0 + d * ((wr - c0) @ d)   # on the arm's line
    if C.get('wrist_out'): wr = on(cx + sx * C['wrist_out'])   # the wrist measured by hand (the narrowest point of the arm, m from the middle): big mitten hands put the 70% rule short
    J[S + 'Arm'] = sh; J[S + 'ForeArm'] = sh + (wr - sh) * hl[0] / sum(hl); J[S + 'Hand'] = wr
    J[S + 'Shoulder'] = np.array([cx + (J[S + 'Shoulder'][0] - cx), (J['Neck'][1] + sh[1]) / 2, (J['Neck'][2] + sh[2]) / 2])
    # hand: across-the-hand axis (horizontal, toward +Z, where the thumb is), fingertips clustered across it
    a = d; l = np.cross([0, 1, 0], a) * sx; l = l / np.linalg.norm(l)
    if l[2] < 0: l = -l
    rel = body - wr; along_ = rel @ a; off_ = np.linalg.norm(rel - np.outer(along_, a), axis=1)
    hp = body[(along_ > -0.01) & (along_ < 0.25) & (off_ < 0.09)]; sa, ta = (hp - wr) @ a, (hp - wr) @ l   # the hand only: near the arm's line, within 25 cm
    palm = np.linalg.norm(HW[S + 'HandMiddle1'] - HW[S + 'Hand']) * s * 0.95
    fz = sa > palm + 0.025; ft = ta[fz]; good = fz.sum() > 40
    if good:
        cen = np.percentile(ft, [12, 37, 63, 88])
        for _ in range(20): lab = np.argmin(np.abs(ft[:, None] - cen[None]), 1); cen = np.array([ft[lab == k].mean() if (lab == k).any() else cen[k] for k in range(4)])
        good = np.min(np.diff(np.sort(cen))) > 0.008 and all((lab == k).sum() > 6 for k in range(4))
    # the hero's hand frame (wrist, along the arm, across toward the thumb), to copy his fingers where these can't be told apart
    ha = HW[S + 'Hand'] - HW[S + 'ForeArm']; ha /= np.linalg.norm(ha); hl_ = np.cross([0, 1, 0], ha) * sx; hl_ /= np.linalg.norm(hl_)
    if hl_[2] < 0: hl_ = -hl_
    hu = np.cross(ha, hl_); hu *= np.sign(hu[1]); u_ = np.cross(a, l); u_ *= np.sign(u_[1])
    sc_h = palm / (np.linalg.norm(HW[S + 'HandMiddle1'] - HW[S + 'Hand']) * 0.95)
    tmpl = lambda n: wr + sc_h * (a * ((HW[n] - HW[S + 'Hand']) @ ha) + l * ((HW[n] - HW[S + 'Hand']) @ hl_) + u_ * ((HW[n] - HW[S + 'Hand']) @ hu))
    tlen = lambda fn: np.linalg.norm(HW[S + 'Hand' + fn + '4'] - HW[S + 'Hand' + fn + '1']) * sc_h
    for fn in ['Index', 'Middle', 'Ring', 'Pinky']:
        for j in [1, 2, 3, 4]: J[S + 'Hand' + fn + str(j)] = tmpl(S + 'Hand' + fn + str(j))   # the hero's hand first, measured fingers over it where believable
    used = 0
    if good:
        order = np.argsort(-cen); fpts = hp[fz]
        for k, fn in zip(order, ['Index', 'Middle', 'Ring', 'Pinky']):
            P = fpts[lab == k]; ps = (P - wr) @ a
            tip = P[ps >= np.percentile(ps, 92)].mean(0); base = wr + a * palm + l * cen[k]; bb = slab(hp, base[1], 0.03); base[1] = bb[1] if bb is not None else base[1]
            L_ = np.linalg.norm(tip - base); dirok = ((tip - base) @ a) / max(L_, 1e-9) > 0.6
            if not (0.6 * tlen(fn) < L_ < 1.5 * tlen(fn) and dirok): continue   # too short, too long or not pointing out of the hand: keep the hero's
            ch = []
            for j, t in zip([1, 2, 3, 4], [0, 0.42, 0.72, 1.0]):
                p = base + (tip - base) * t; near = P[np.linalg.norm(P - p, axis=1) < 0.012]; ch.append(near.mean(0) if (len(near) > 3 and j > 1) else p)
            if min(np.linalg.norm(ch[i + 1] - ch[i]) for i in range(3)) > 0.008: used += 1; [J.__setitem__(S + 'Hand' + fn + str(j), ch[j - 1]) for j in (1, 2, 3, 4)]
    if used < 3:   # a mix of measured and copied fingers splays unevenly: all the hero's then
        for fn in ['Index', 'Middle', 'Ring', 'Pinky']:
            for j in [1, 2, 3, 4]: J[S + 'Hand' + fn + str(j)] = tmpl(S + 'Hand' + fn + str(j))
        used = 0
    print('  ', S, 'hand:', used, 'of 4 fingers measured' + ('' if used else ' (the hero\'s hand fitted instead)'))
    if not good: cen = np.array([0.0])
    th = hp[(ta > cen.max() + 0.012) & (sa < palm + 0.03)] if good else np.zeros((0, 3))
    tth = np.linalg.norm(HW[S + 'HandThumb4'] - HW[S + 'HandThumb1']) * sc_h; thumb_ok = False
    if len(th) > 10:
        dd = np.linalg.norm(th - wr, axis=1); tip = th[dd >= np.percentile(dd, 90)].mean(0); base = th[dd <= np.percentile(dd, 25)].mean(0)
        L_ = np.linalg.norm(tip - base); out_ = (tip - base) @ (0.6 * a + 0.8 * l) / max(L_, 1e-9)
        thumb_ok = 0.6 * tth < L_ < 1.6 * tth and out_ > 0.3      # long enough and pointing out of the hand, toward the fingers' side
        if thumb_ok:
            for j, t in zip([1, 2, 3, 4], [0, 0.4, 0.72, 1.0]): J[S + 'HandThumb' + str(j)] = base + (tip - base) * t
    if not thumb_ok:
        for j in [1, 2, 3, 4]: J[S + 'HandThumb' + str(j)] = tmpl(S + 'HandThumb' + str(j))
    print(S, 'arm', np.round(sh, 3), '->', np.round(wr, 3), 'fingers at', np.round(np.sort(cen), 3))

# ---- joints placed by hand in the rig room (DEV: RIG A MODEL, exported to /api/rigs): they replace the fitted ones ----
if C.get('joints_file'):
    for jj in json.load(open(C['joints_file']))['joints']:
        if jj['name'] in J: J[jj['name']] = np.array(jj['pos'], float)
# mirror_hand: 'Right' (or 'Left'): that hand's joints, mirrored across the body's middle, replace the other hand's (Castor: his left
# hand's fitted fingers came out wrong while the right was good)
if C.get('mirror_hand'):
    src_s = C['mirror_hand']; dst_s = 'Left' if src_s == 'Right' else 'Right'; mx = (J['LeftShoulder'][0] + J['RightShoulder'][0]) / 2
    for n in list(J):
        if n.startswith(src_s + 'Hand'): p_ = J[n].copy(); p_[0] = 2 * mx - p_[0]; J[dst_s + n[len(src_s):]] = p_
    print('mirrored', src_s, 'hand onto', dst_s, 'about x', round(float(mx), 4))
if os.environ.get('DUMP_JOINTS'): json.dump({'joints': [{'name': n, 'pos': [float(v) for v in J[n]]} for n in J]}, open(os.environ['DUMP_JOINTS'], 'w'))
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
    low = (q['P'][:, 1] < min(J['LeftArm'][1], J['RightArm'][1]) - 0.2) & (np.abs(q['P'][:, 0] - cx) < 0.22)   # in the body's column (A-pose hands hang outside it)
    D[np.ix_(low, armb)] = 9; D0 = D.copy()
    # past the wrist only that hand and its fingers; behind the wrist (2 cm) never that hand or its fingers
    for S in ('Left', 'Right'):
        a = J[S + 'Hand'] - J[S + 'ForeArm']; a /= np.linalg.norm(a); rel = q['P'] - J[S + 'Hand']; along = rel @ a
        off = np.linalg.norm(rel - np.outer(along, a), axis=1); in_hand = (along > 0.005) & (along < 0.3) & (off < 0.12) & (np.abs(q['P'][:, 0] - cx) > 0.24)   # never the hips/thighs an A-pose hand hangs beside   # near the arm's line (A-pose legs are "past the wrist" too)
        mine = np.array([seg[i][0] == S + 'Hand' or (fingers(seg[i][0]) and seg[i][0].startswith(S)) for i in ok])
        D[np.ix_(in_hand, ~mine)] = 9; D[np.ix_(~in_hand, mine)] = 9
    # the head and hair go on the head (hidden with it on your own body), the neck between head and neck
    headb = np.array([seg[i][0] == 'Head' for i in ok]); neckb = np.array([seg[i][0] in ('Head', 'Neck') for i in ok])
    above = q['P'][:, 1] > J['Head'][1] + 0.02; neckz = (q['P'][:, 1] > J['Neck'][1]) & ~above
    near_mid = np.abs(q['P'][:, 0] - cx) < 0.16
    D[np.ix_(above & near_mid, ~headb)] = 9; D[np.ix_(neckz & near_mid, ~neckb)] = 9; D0 = D.copy()
    # a part worn on the torso (shirt, vest, harness, holsters) never follows the arms, or it is dragged up when they move
    if np.abs(q['P'][:, 0] - cx).max() < 0.26 and q['P'][:, 1].min() > 0.75:
        D[:, np.array([any(k_ in seg[i][0] for k_ in ('Arm', 'Hand')) and 'UpLeg' not in seg[i][0] for i in ok])] = 9; D0 = D.copy()
    lost = D.min(1) > 5; D[lost] = D0[lost]   # nothing left (a coat sleeve past the wrist): the nearest allowed bones after all
    top4 = np.argsort(D, 1)[:, :4]; dv = np.take_along_axis(D, top4, 1); w = 1 / np.maximum(dv, 0.006) ** 6
    w[(dv > 5) | (dv > dv[:, :1] * 2 + 0.02)] = 0; w /= w.sum(1, keepdims=True)   # only bones about as near as the nearest
    # smooth along the surface (3 passes over each vertex's neighbours) so shoulders and hips blend instead of folding
    dense = np.zeros((len(q['P']), len(ok))); np.put_along_axis(dense, top4, w, 1)
    t3_ = q['I'].reshape(-1, 3); ed = np.vstack([t3_[:, [0, 1]], t3_[:, [1, 2]], t3_[:, [2, 0]]]); ed = np.vstack([ed, ed[:, ::-1]])
    deg = np.bincount(ed[:, 0], minlength=len(q['P'])).astype(float)
    hand_cols = np.array([any(k_ in seg[i][0] for k_ in ('HandThumb', 'HandIndex', 'HandMiddle', 'HandRing', 'HandPinky')) for i in ok])
    for _ in range(3):
        acc_ = np.zeros_like(dense); np.add.at(acc_, ed[:, 0], dense[ed[:, 1]])
        sm = (dense + acc_) / (1 + deg)[:, None]
        sm[:, hand_cols] = dense[:, hand_cols]     # fingers keep their own (neighbouring fingers must not bleed into each other)
        dense = sm / np.maximum(1e-9, sm.sum(1, keepdims=True))
    top4 = np.argsort(-dense, 1)[:, :4]; w = np.take_along_axis(dense, top4, 1); w /= np.maximum(1e-9, w.sum(1, keepdims=True))
    if C.get('rigid'):   # each loose piece (under rigid_max, 25 cm) follows the one bone most of it belongs to (blending stretched metal into shards)
        par_ = np.arange(len(q['P']))
        def fd(x):
            while par_[x] != x: par_[x] = par_[par_[x]]; x = par_[x]
            return x
        for a_, b_ in t3_[:, [0, 1]].tolist() + t3_[:, [1, 2]].tolist(): ra, rb = fd(a_), fd(b_); par_[ra] = rb if ra != rb else par_[ra]
        roots = np.array([fd(i) for i in range(len(q['P']))]); drop_ = set(); blades_ = {'Left': [], 'Right': []}
        for r in np.unique(roots):
            idx = np.where(roots == r)[0]; ext = q['P'][idx].max(0) - q['P'][idx].min(0)
            if np.linalg.norm(ext) > C.get('rigid_max', 0.25): continue
            sc = np.zeros(len(ok)); np.add.at(sc, top4[idx].ravel(), w[idx].ravel()); b0 = int(sc.argmax())
            cen_ = q['P'][idx].mean(0)
            for S in ('Left', 'Right'):   # in a hand: by where the piece sits, not by its vertices' votes
                av = J[S + 'Hand'] - J[S + 'ForeArm']; av /= np.linalg.norm(av); al = (cen_ - J[S + 'Hand']) @ av; off_ = np.linalg.norm((cen_ - J[S + 'Hand']) - al * av)
                if off_ > 0.12 or al > (0.5 if C.get('knuckle') else 0.3) or abs(cen_[0] - cx) < 0.24: continue   # not the hip pieces an A-pose hand hangs beside (the Predator's blade tips reach 0.45 m past the wrist)
                pl = np.linalg.norm(J[S + 'HandMiddle1'] - J[S + 'Hand'])
                names_ = [seg[i][0] for i in ok]
                if C.get('knuckle') and np.linalg.norm(ext) > 0.2 and al > -0.3:   # a long wrist blade: on the gauntlet (shrunk below, so it never reaches past the claws)
                    cand = [k for k, n in enumerate(names_) if n == S + 'ForeArm']
                elif al < 0: cand = [k for k, n in enumerate(names_) if n == S + 'ForeArm']
                elif C.get('knuckle') and np.linalg.norm(ext) < 0.13 and np.linalg.norm(ext) > 0.035 and min(dseg(cen_[None], seg[i][1], seg[i][2])[0] for i in ok if fingers(seg[i][0]) and seg[i][0].startswith(S)) < 0.02: cand = 'keep'   # fingers (and the palm they grow from): weighted along the bones so they bend
                elif C.get('knuckle') and dseg(cen_[None], J[S + 'Hand'], J[S + 'HandMiddle1'])[0] > 0.035: cand = [k for k, n in enumerate(names_) if n == S + 'ForeArm']   # off the palm: the wrist blades, mounted on the gauntlet
                elif al < pl * 0.9: cand = [k for k, n in enumerate(names_) if n == S + 'Hand']
                elif C.get('claw'): cand = [k for k, n in enumerate(names_) if n == S + 'Hand']
                elif C.get('knuckle'): cand = [k for k, n in enumerate(names_) if n == S + 'Hand']   # the Predator: blade pieces past the fingers stay on the hand (his fingers and claw tips are weighted above)
                else: cand = [k for k, n in enumerate(names_) if n.startswith(S + 'Hand') and n != S + 'Hand']
                if os.environ.get('RIGDBG'): print('PIECE', S, len(idx), 'ext %.3f al %.3f off %.3f pl %.3f' % (np.linalg.norm(ext), al, off_, pl), cand if cand == 'keep' else [names_[k] for k in cand][:2], 'cen', np.round(cen_, 3).tolist())
                if cand == 'keep': b0 = None; break
                if C.get('knuckle') and cand and names_[cand[0]] == S + 'ForeArm': blades_[S].append(idx)   # gauntlet pieces and wrist blades
                if cand: b0 = min(cand, key=lambda k: dseg(cen_[None], seg[ok[k]][1], seg[ok[k]][2])[0])
            if b0 is None: continue
            top4[idx] = b0; w[idx] = 0; w[idx, 0] = 1
    if C.get('rigid') and C.get('knuckle'):   # the Predator's wrist blades: everything on the gauntlet past the wrist (tips included) is squeezed along the forearm so it ends
        for S, L_ in blades_.items():           # just short of the claws; rigid on the forearm, so nothing past the hand stretches
            if not L_: continue
            idx = np.unique(np.concatenate(L_)); av = J[S + 'Hand'] - J[S + 'ForeArm']; av /= np.linalg.norm(av)
            alv = (q['P'][idx] - J[S + 'Hand']) @ av; lim = float((J[S + 'HandMiddle4'] - J[S + 'Hand']) @ av) * C.get('blade_len', 0.9); mx = alv.max()
            if mx > lim:
                m = alv > 0; k_ = lim / mx; q['P'][idx[m]] += av[None] * (alv[m] * (k_ - 1))[:, None]
                if os.environ.get('RIGDBG'): print('BLADES', S, 'reach %.3f -> %.3f' % (mx, lim), m.sum(), 'vertices')
    if C.get('rigid') and drop_:   # blade parts cut off: their triangles go
        t_ = q['I'].reshape(-1, 3); dm = np.zeros(len(q['P']), bool); dm[list(drop_)] = True; q['I'] = t_[~dm[t_].any(1)].ravel()
    if C.get('mitten'):   # a hand modelled as a mitten (no fingers to measure): all of it on the hand bone, so curling the fingers can't drag it out in streaks
        nm_ = [seg[i][0] for i in ok]
        for S in ('Left', 'Right'):
            hb = nm_.index(S + 'Hand'); fcols = [k for k, n in enumerate(nm_) if n.startswith(S + 'Hand') and n != S + 'Hand']
            top4[np.isin(top4, fcols)] = hb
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
    sg = m.get('extensions', {}).get('KHR_materials_pbrSpecularGlossiness')   # older models: the colour is the diffuse texture
    if sg and 'pbrMetallicRoughness' not in m:
        pb = {'metallicFactor': 0.0, 'roughnessFactor': 0.8}
        if 'diffuseTexture' in sg: pb['baseColorTexture'] = {'index': sg['diffuseTexture']['index']}
        if 'diffuseFactor' in sg: pb['baseColorFactor'] = sg['diffuseFactor']
        m2['pbrMetallicRoughness'] = pb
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
