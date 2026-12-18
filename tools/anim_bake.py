# Bake Mixamo animation clips (Collada, "Pro Rifle Pack": one .dae per clip, each zipped; plus the character Rocketbox.dae for its
# bind pose) into static/assets/anim/rifle.json, retargetable to any of our rigs by role (js/game/wle/anim.js):
#   per frame, in the model frame (+Y up, +Z the way he faces, normalised by the clip's hip height):
#   - AIM bones: the direction from the bone to the next role bone, and a "pole" (the model's forward in the rest pose, carried by the
#     bone's own rotation): the target bone is turned from its rest so its own direction and pole match (works whatever the rest
#     pose: T-pose heroes, A-pose terrorists)
#   - DELTA bones (head, hands, feet): the bone's world rotation relative to its rest
#   - the hips' offset from rest (locomotion: its drift taken out, so the game moves him; deaths: kept), each ankle's height
# usage: python3 tools/anim_bake.py <folder of clip .dae files (zipped or not)> <Rocketbox.dae> out.json
#   a single Mixamo clip downloaded With Skin on its own character: REST=bind python3 tools/anim_bake.py <dir> <that clip .dae> out.json
#   (the rest is its skin's bind pose, a T-pose), then tools/anim_merge.py adds its clips to rifle.json
import sys, os, io, json, zipfile, base64, glob
import xml.etree.ElementTree as ET
import numpy as np

src, restf, dst = sys.argv[1:4]
AIM = [('hips', 'Hips', 'Spine1'), ('spine', 'Spine1', 'Neck'), ('neck', 'Neck', 'Head'),
       ('upL', 'LeftArm', 'LeftForeArm'), ('foreL', 'LeftForeArm', 'LeftHand'), ('upR', 'RightArm', 'RightForeArm'), ('foreR', 'RightForeArm', 'RightHand'),
       ('thighL', 'LeftUpLeg', 'LeftLeg'), ('shinL', 'LeftLeg', 'LeftFoot'), ('thighR', 'RightUpLeg', 'RightLeg'), ('shinR', 'RightLeg', 'RightFoot')]
DELTA = [('head', 'Head'), ('handL', 'LeftHand'), ('handR', 'RightHand'), ('footL', 'LeftFoot'), ('footR', 'RightFoot')]
FPS = 30

def load(data):
    R = ET.fromstring(data); NS = {'c': R.tag.split('}')[0][1:]}; return R, NS
def skeleton(R, NS):
    nodes, parent, local, order = {}, {}, {}, []
    def walk(n, par):
        nm = (n.get('name') or '').replace('mixamorig_', ''); m = n.find('c:matrix', NS)
        local[nm] = np.array(m.text.split(), float).reshape(4, 4) if m is not None else np.eye(4); parent[nm] = par; order.append(nm); nodes[n.get('id')] = nm
        for c in n.findall('c:node', NS): walk(c, nm)
    for n in R.findall('.//c:visual_scene/c:node', NS): walk(n, None)
    return parent, local, order, nodes

# ---- the clip skeleton's rest: Rocketbox's pose (world matrices of its joints) ----
RR, RNS = load(open(restf, 'rb').read()); rpar, rloc, rord, _ = skeleton(RR, RNS)
REST = {}
for skin in RR.findall('.//c:controller/c:skin', RNS):   # (a character in several pieces: every piece's bind matrices)
    jsrc = {i.get('semantic'): i.get('source').lstrip('#') for i in skin.findall('c:joints/c:input', RNS)}
    names = [n.replace('mixamorig_', '') for n in next(s for s in skin.findall('c:source', RNS) if s.get('id') == jsrc['JOINT']).find('c:Name_array', RNS).text.split()]
    ibm = np.array(next(s for s in skin.findall('c:source', RNS) if s.get('id') == jsrc['INV_BIND_MATRIX']).find('c:float_array', RNS).text.split(), float).reshape(-1, 4, 4)
    bsm = np.array(skin.find('c:bind_shape_matrix', RNS).text.split(), float).reshape(4, 4)
    for i, n in enumerate(names): REST.setdefault(n, np.linalg.inv(ibm[i]))
# ...but the bind pose has the arms half down: the scene's own pose is a clean T-pose like our heroes' rest, so that is the rest used
if os.environ.get('REST') != 'bind':   # REST=bind: a clip downloaded With Skin, whose scene holds its first frame, not a T-pose
    REST = {}
    for b in rord: REST[b] = (REST[rpar[b]] if rpar[b] in REST else np.eye(4)) @ rloc[b]
need = {b for _, a, c in AIM for b in (a, c)} | {b for _, b in DELTA}
assert need <= set(REST), need - set(REST)
HIPH = REST['Hips'][1, 3] - min(REST[n][1, 3] for n in ('LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot') if n in REST)
FLOOR = REST['Hips'][1, 3] - HIPH
toes = REST['LeftToeBase'][:3, 3] - REST['LeftFoot'][:3, 3] if 'LeftToeBase' in REST else np.array([0, 0, 1])
assert toes[2] > 0, 'the clip character should face +Z'
nv = lambda v: v / (np.linalg.norm(v) + 1e-12)
FWD = np.array([0, 0, 1.0])
rest_pole = {}
for role, a, c in AIM:
    d = nv(REST[c][:3, 3] - REST[a][:3, 3]); p = nv(FWD - d * (FWD @ d)) if abs(FWD @ d) < 0.95 else nv(np.array([0, 1.0, 0]) - d * d[1])
    rest_pole[role] = REST[a][:3, :3].T @ p   # in the bone's own frame: carried by its rotation
def quat(M):
    m = M[:3, :3] / np.linalg.norm(M[:3, :3], axis=0); t = np.trace(m)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, 0.25 * s]
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]: s = np.sqrt(1 + m[0, 0] - m[1, 1] - m[2, 2]) * 2; q = [0.25 * s, (m[0, 1] + m[1, 0]) / s, (m[0, 2] + m[2, 0]) / s, (m[2, 1] - m[1, 2]) / s]
    elif m[1, 1] > m[2, 2]: s = np.sqrt(1 + m[1, 1] - m[0, 0] - m[2, 2]) * 2; q = [(m[0, 1] + m[1, 0]) / s, 0.25 * s, (m[1, 2] + m[2, 1]) / s, (m[0, 2] - m[2, 0]) / s]
    else: s = np.sqrt(1 + m[2, 2] - m[0, 0] - m[1, 1]) * 2; q = [(m[0, 2] + m[2, 0]) / s, (m[1, 2] + m[2, 1]) / s, 0.25 * s, (m[1, 0] - m[0, 1]) / s]
    q = np.array(q); return q / np.linalg.norm(q)

def bake(name, data):
    R, NS = load(data); par, loc, order, ids = skeleton(R, NS)
    chans = {}
    for an in R.findall('.//c:animation', NS):
        ch = an.find('.//c:channel', NS)
        if ch is None: continue
        tgt = ch.get('target').split('/')[0]; S = {s.get('id'): s for s in an.findall('.//c:source', NS)}
        smp = an.find('.//c:sampler', NS); inp = {i.get('semantic'): i.get('source').lstrip('#') for i in smp.findall('c:input', NS)}
        T = np.array(S[inp['INPUT']].find('c:float_array', NS).text.split(), float); M = np.array(S[inp['OUTPUT']].find('c:float_array', NS).text.split(), float).reshape(-1, 4, 4)
        chans[ids.get(tgt, tgt.replace('mixamorig_', ''))] = (T, M)
    dur = max(T[-1] for T, _ in chans.values()); n = max(2, int(round(dur * FPS)) + 1)
    frames = []
    for k in range(n):
        t = min(dur, k / FPS); W = {}
        for b in order:
            if b in chans:
                T, M = chans[b]; i = np.searchsorted(T, t); i = min(max(i, 1), len(T) - 1); u = (t - T[i - 1]) / max(1e-9, T[i] - T[i - 1]); u = min(1, max(0, u))
                L = M[i - 1] * (1 - u) + M[i] * u   # (matrices: 30 fps keys, frames land on them)
            else: L = loc[b]
            W[b] = (W[par[b]] if par[b] in W else np.eye(4)) @ L
        frames.append(W)
    # hips track: drift taken out for loops (the game moves the body), kept for one-offs (deaths)
    hp = np.array([W['Hips'][:3, 3] for W in frames]); loop = not name.startswith('death') and not name.startswith('jump')
    vel = (hp[-1] - hp[0]) / max(1e-6, dur); vel[1] = 0
    # in-place clips: the walking speed is how fast a planted foot slides back under him (feet within 3% of hip height of their lowest)
    gv = []
    for ft in ('LeftFoot', 'RightFoot'):
        P = np.array([W[ft][:3, 3] - W['Hips'][:3, 3] + (hp[k] - hp[0]) for k, W in enumerate(frames)]); y = P[:, 1]
        for k in range(len(P) - 1):
            if y[k] < y.min() + 0.03 * HIPH and y[k + 1] < y.min() + 0.03 * HIPH: gv.append(-(P[k + 1] - P[k]) * FPS)
    ground = np.mean(gv, 0) if gv else np.zeros(3); ground[1] = 0
    if loop and np.linalg.norm(ground) < 0.05 * HIPH: ground[:] = 0   # standing still (idle, turns)
    out = []
    for k, W in enumerate(frames):
        t = min(dur, k / FPS); h = hp[k] - REST['Hips'][:3, 3]
        if loop: h = h - vel * t; h[[0, 2]] -= (hp[:, [0, 2]] - REST['Hips'][:3, 3][[0, 2]] - np.outer(np.arange(len(frames)) / FPS, vel)[:, [0, 2]]).mean(0)
        row = list(h / HIPH)
        for role, a, c in AIM:
            d = nv(W[c][:3, 3] - W[a][:3, 3]); p = nv(nv(W[a][:3, :3]) @ rest_pole[role] if False else (W[a][:3, :3] / np.linalg.norm(W[a][:3, :3], axis=0)) @ rest_pole[role]); row += list(d) + list(p)
        for role, b in DELTA:
            Wr = W[b][:3, :3] / np.linalg.norm(W[b][:3, :3], axis=0); Rr = REST[b][:3, :3] / np.linalg.norm(REST[b][:3, :3], axis=0)
            row += list(quat(np.c_[np.r_[Wr @ Rr.T, [[0, 0, 0]]], [0, 0, 0, 1]]))
        row += [(W['LeftFoot'][1, 3] - FLOOR) / HIPH, (W['RightFoot'][1, 3] - FLOOR) / HIPH]
        out.append(row)
    A = np.array(out, np.float32)
    mv = vel if (not loop or np.linalg.norm(vel) > 0.1 * HIPH) else ground + vel   # a loop that travels (Mixamo without In Place: the crawl): its own drift is its speed
    return {'dur': round(float(dur), 4), 'loop': loop, 'speed': [round(float(v / HIPH), 4) for v in mv], 'n': len(A), 'data': base64.b64encode(np.clip(np.round(A * 8192), -32767, 32767).astype('<i2').tobytes()).decode()}

clips = {}
for f in sorted(glob.glob(os.path.join(src, '*.dae'))):
    nm = os.path.basename(f)[:-4]
    if nm == os.path.basename(restf)[:-4]: continue
    raw = open(f, 'rb').read()
    if raw[:2] == b'PK': z = zipfile.ZipFile(io.BytesIO(raw)); raw = z.read(next(i for i in z.namelist() if i.endswith('.dae')))
    clips[nm] = bake(nm, raw)
    print(f'{nm:32} {clips[nm]["dur"]:5.2f}s {clips[nm]["n"]:3} frames  speed {np.round(np.array(clips[nm]["speed"]), 2)} hip heights/s')
ANKLE0 = [round(float((REST[f][1, 3] - FLOOR) / HIPH), 4) for f in ('LeftFoot', 'RightFoot')]
meta = {'about': 'tools/anim_bake.py: Mixamo Pro Rifle Pack', 'fps': FPS, 'scale': 8192, 'aim': [a[0] for a in AIM], 'delta': [d[0] for d in DELTA],
        'layout': 'hips offset 3, aim dir+pole 6 each, delta quat 4 each, ankle heights 2; normalised by hip height', 'ankle0': ANKLE0, 'stride': 3 + 6 * len(AIM) + 4 * len(DELTA) + 2, 'clips': clips}
os.makedirs(os.path.dirname(dst), exist_ok=True); json.dump(meta, open(dst, 'w'), separators=(',', ':'))
print(dst, round(os.path.getsize(dst) / 1e6, 2), 'MB', len(clips), 'clips, hip height', round(HIPH, 2))
