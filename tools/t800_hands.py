# GP-T800's hands (17 Dec, Jordan: "fix the fingers so that they close properly"). His hands are rigid metal pieces, one bone
# each, but the auto-rig put the finger joints up to 1.7 cm from where the pieces actually meet, so closing the hand pulled each
# piece away from the one before it (the knuckles opened by 1-1.6 cm in a fist); and the thumb's first two pieces were skinned to
# the hand, so it never bent. This moves each finger joint to where its piece meets the one before it (the bone and its inverse
# bind matrix together, so the model looks the same at rest: only where it bends changes), and gives the thumb's pieces (whole
# mesh islands lying along it) to the thumb's bones. In place, safe to run again. Bump hands.js MODEL_REV hero_t800 after.
# usage: python3 tools/t800_hands.py static/assets/models/hero_t800.glb [static/assets/models/lo/hero_t800.glb ...]
import sys, json, struct
import numpy as np
from scipy.spatial import cKDTree

def qmat(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])

def fix(path):
    d = open(path, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); B = bytearray(d[20 + jl + 8:])
    def view(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]
        assert not v.get('byteStride') or v['byteStride'] == n * np.dtype(dt).itemsize
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n), o, dt
    N = J['nodes']; name = {n.get('name'): i for i, n in enumerate(N)}; PAR = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
    def local(i):
        n = N[i]; M = np.eye(4)
        if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
        M[:3, :3] = qmat(n.get('rotation', [0, 0, 0, 1])) * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0]); return M
    def world(i): return world(PAR[i]) @ local(i) if i in PAR else local(i)
    sk = J['skins'][0]; joints = sk['joints']; jk = {j: k for k, j in enumerate(joints)}
    ibm_raw, ibm_o, _ = view(sk['inverseBindMatrices']); IBM = ibm_raw.reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
    mi = [i for i, n in enumerate(N) if 'mesh' in n and 'skin' in n][0]; pr = J['meshes'][N[mi]['mesh']]['primitives']
    assert len(pr) == 1, 'one primitive expected'
    pr = pr[0]; P = view(pr['attributes']['POSITION'])[0].astype(float)
    Jt, jo, jdt = view(pr['attributes']['JOINTS_0']); Wt, wo, wdt = view(pr['attributes']['WEIGHTS_0'])
    Jt = Jt.copy(); Wt = Wt.copy().astype(float) / (255.0 if wdt == np.uint8 else 65535.0 if wdt == np.uint16 else 1.0)
    I = view(pr['indices'])[0].ravel().astype(np.int64).reshape(-1, 3)
    dom = Jt[np.arange(len(Jt)), Wt.argmax(1)]
    bindW = {j: np.linalg.inv(IBM[k]) for k, j in enumerate(joints)}   # each joint's rest transform in the mesh's space
    # mesh islands (vertices joined by triangles, and by sharing a position across UV seams)
    par = np.arange(len(P))
    def find(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    def union(a, b):
        ra, rb = find(a), find(b)
        if ra != rb: par[ra] = rb
    for a, b, c in I: union(a, b); union(b, c)
    _, first, inv = np.unique(np.round(P, 5), axis=0, return_index=True, return_inverse=True)
    for v, f in enumerate(first[inv.ravel()]): union(v, f)
    isl = np.array([find(v) for v in range(len(P))])
    changed = 0
    for side in ('Left', 'Right'):
        hand = name[f'mixamorig:{side}Hand']
        # the thumb: islands now on the hand that lie along a thumb bone go to that bone
        th = [name[f'mixamorig:{side}HandThumb{n}'] for n in (1, 2, 3, 4)]; tp = [bindW[j][:3, 3] for j in th]
        for k in range(3):
            a, b = tp[k], tp[k + 1]; L = b - a; t = np.clip(((P - a) @ L) / (L @ L), -1, 2); dd = np.linalg.norm(a + np.clip(t, 0, 1)[:, None] * L - P, axis=1)
            near = (dd < 0.011) & (t > 0.08) & (t < 1.05)
            for r in np.unique(isl[near & (dom == jk[hand])]):
                m = isl == r
                if near[m].mean() > 0.8 and m.sum() < 400:
                    Jt[m] = 0; Wt[m] = 0; Jt[m, 0] = jk[th[k]]; Wt[m, 0] = 1; dom[m] = jk[th[k]]; changed += int(m.sum())
        # each finger joint to where its piece meets the one before it
        for f in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'):
            ch = [name[f'mixamorig:{side}Hand{f}{n}'] for n in (1, 2, 3, 4)]
            for n in range(3):
                j, pj = ch[n], hand if n == 0 else ch[n - 1]
                A, C = P[dom == jk[pj]], P[dom == jk[j]]
                if len(A) < 8 or len(C) < 8: continue
                dd, _ = cKDTree(A).query(C); c = C[dd <= max(np.percentile(dd, 8), dd.min() * 1.5) + 1e-9].mean(0)
                old = bindW[j][:3, 3]
                if np.linalg.norm(c - old) > 0.03 or np.linalg.norm(c - old) < 5e-4: continue
                Bn = bindW[j].copy(); Bn[:3, 3] = c
                # the node: same rotation, new place; its children kept where they were (in the world)
                G = world(j) @ IBM[jk[j]]   # mesh space -> node world
                Wn = G @ Bn; Lj = np.linalg.inv(world(PAR[j])) @ Wn
                kids = [(ci, world(ci)) for ci in N[j].get('children', [])]
                N[j]['translation'] = Lj[:3, 3].tolist()
                for ci, Wc in kids: N[ci]['translation'] = (np.linalg.inv(Wn) @ Wc)[:3, 3].tolist()
                IBM[jk[j]] = np.linalg.inv(Bn); bindW[j] = Bn; changed += 1
    # write back: inverse binds, joints, weights (in their own formats), the JSON
    ibm_raw_new = IBM.transpose(0, 2, 1).reshape(-1, 16).astype(np.float32).tobytes(); B[ibm_o:ibm_o + len(ibm_raw_new)] = ibm_raw_new
    jb = Jt.astype(jdt).tobytes(); B[jo:jo + len(jb)] = jb
    Wq = Wt / Wt.sum(1, keepdims=True)
    wb = (np.round(Wq * (255 if wdt == np.uint8 else 65535)).astype(wdt) if wdt != np.float32 else Wq.astype(np.float32)).tobytes(); B[wo:wo + len(wb)] = wb
    js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
    print(path, 'changed:', changed)

for p in sys.argv[1:]: fix(p)
