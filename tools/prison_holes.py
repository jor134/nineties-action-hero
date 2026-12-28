#!/usr/bin/env python3
"""Looks for holes in the prison (26 Dec): lines of sight from every stair (each step and landing), every cell and gallery, all round.
python3 tools/prison_holes.py [file.glb]: how many see the back of a face (that is, through it), or leave the building other than by a window or the door."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, ctypes, math, bake_map as B
F = sys.argv[1] if len(sys.argv) > 1 else B.A + 'prison.glb'; PV = 'pvp' in F; g = B.Glb(F); T, own = [], []
for q in g.prims: T.append(q['W'][q['idx']].reshape(-1, 9)); own += [q['name'].rsplit('-', 1)[0]] * len(q['idx'])
T = np.ascontiguousarray(np.concatenate(T), np.float32); Z = np.zeros((len(T), 3), np.float32); own = np.array(own); B.L.build(len(T), B.F(T), B.F(Z), B.F(Z))
LV = [0.0, 3.0, 6.0, 9.2, 12.2, 15.4]; rng = np.random.default_rng(1); D2R = math.pi / 180
def at(a, r, t, y): c, s = math.cos(a * D2R), math.sin(a * D2R); return [c * r - s * t, y, s * r + c * t]
S = {'stairs': [], 'cells': [], 'galleries': [], 'bridges': []}
for i, a in ([(i, a) for i in range(3) for a in (315, 135)] if PV else [(i, 270 if i % 2 == 0 else 90) for i in range(5)]):
    h = (LV[i + 1] - LV[i]) / 2
    for e in (1.0, 1.65):
        for t in (-1.2, -.7, 0, .7, 1.2): S['stairs'].append(at(a, 15.2, t, LV[i] + h + e))
        for f in (.2, .5, .8): S['stairs'] += [at(a, 11.9 + 2.24 * f, -.7, LV[i] + h * f + e), at(a, 14.14 - 2.24 * f, .7, LV[i] + h + h * f + e)]
for i, y in enumerate(LV[:4] if PV else LV):
    for k in range(24):
        if (k * 15 in (315, 135) if PV else i and k * 15 == (270 if (i - 1) % 2 == 0 else 90)): continue
        for r, t in ((15.5, 0), (15.6, 1.1), (13, -.8)): S['cells'].append(at(k * 15, r, t, y + 1.65))
        if i: S['galleries'].append(at(k * 15 + 4, 11, 0, y + 1.65))
for y in LV[1:4] if PV else LV[1:]:
    for a in (0, 180): S['bridges'] += [at(a, d_, 0, y + 1.65) for d_ in (1.5, 2.6, 3.06, 3.6, 6, 9.3, 9.9, 10.5)]
N = int(os.environ.get('RAYS', 8000)); bad = 0
WX = ((-1.517, -0.488), (0.546, 1.575)); WY = [(0.686, 2.229), (3.771, 5.314), (6.857, 8.4), (9.943, 11.486), (13.021, 14.564), (16.107, 17.65)]
for nm, P in S.items():
    P = np.repeat(np.array(P), N, 0).astype(np.float32); D = rng.normal(size=P.shape).astype(np.float32); D /= np.linalg.norm(D, axis=1, keepdims=True); o = np.zeros((len(P), 2), np.float32); idd = np.zeros(len(P), np.int32)
    B.L.look(len(P), B.F(P), B.F(D), B.F(o), idd.ctypes.data_as(ctypes.POINTER(ctypes.c_int))); H = P + D * o[:, :1]
    back = (o[:, 1] > 0) & (idd >= 0); w, c = np.unique(own[idd[back]], return_counts=True)
    # out of the building: where it crosses the outer wall's inside plane, it must be in a window or the door
    a = (np.degrees(np.arctan2(H[:, 2], H[:, 0])) + 360) % 360; far = (np.linalg.norm(H[:, [0, 2]], axis=1) > 17.3) | (idd < 0); esc = 0; X = P[far]; V = D[far]; cross = np.zeros(len(X), bool); okw = np.zeros(len(X), bool)
    for k in range(24):
        ax = np.array([math.cos(k * 15 * D2R), math.sin(k * 15 * D2R)]); sd = np.array([-ax[1], ax[0]]); vz = V[:, [0, 2]] @ ax; s = (16.327 - X[:, [0, 2]] @ ax) / np.where(abs(vz) < 1e-6, 1e-6, vz); Q = X + V * s[:, None]; x = Q[:, [0, 2]] @ sd; y = Q[:, 1]; inb = (s > 0) & (vz > 0) & (abs(x) <= 16.327 * math.tan(7.5 * D2R)); cross |= inb
        okw |= inb & (np.any([(x > p - .002) & (x < q + .002) for p, q in WX], 0) & np.any([(y > p - .002) & (y < q + .002) for p, q in WY], 0) | ((k in ((6, 18) if PV else (6,))) & (abs(x) < 1.08) & (y < 2.61)))
    leak = int((cross & ~okw & (X[:, 1] < 18.4)).sum()); bad += int(back.sum()) + leak
    print(f'{nm}: {len(P)} looks, {int(back.sum())} through a back face', dict(zip(w.tolist(), c.tolist())), f'{leak} out of the building past a window\'s edge')
    if os.environ.get('SHOW') and back.any(): q = np.nonzero(back)[0][:: max(1, back.sum() // 12)]; [print('   ', own[idd[i]], 'from', np.round(P[i], 2).tolist(), 'to', np.round(H[i], 2).tolist(), 'r %.2f' % np.hypot(H[i, 0], H[i, 2])) for i in q]
sys.exit(1 if bad > int(os.environ.get('MAX', 0)) else 0)
