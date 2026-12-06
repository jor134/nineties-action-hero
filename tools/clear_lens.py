# Take the glass out of a red-dot sight by islands: every separate piece (welded by position) of the named mesh whose box is a thin
# pane facing along the bore (wide in x and y, thin in z) inside the given box goes. Its triangles become degenerate (the buffer
# layout is kept). Coordinates are the model's own (glb) frame. Used for the pistol's sight, whose glass shares a material with
# the housing (tools/clear_sight.py's per-triangle cut took the hood's faces with it).
# usage: python3 tools/clear_lens.py in.glb out.glb mesh_name x0 x1 y0 y1 z0 z1
#   pistol: python3 tools/clear_lens.py pistol.glb pistol.glb sight -0.015 0.015 0.06 0.095 0.03 0.07
import sys, json, struct
import numpy as np
src, dst, name = sys.argv[1:4]; x0, x1, y0, y1, z0, z1 = map(float, sys.argv[4:10])
d = bytearray(open(src, 'rb').read()); L = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + L]); b0 = 20 + L + 8
CT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def view(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = CT[a['componentType']]; n = NC[a['type']]
    o = b0 + v.get('byteOffset', 0) + a.get('byteOffset', 0); assert not v.get('byteStride') or v['byteStride'] == np.dtype(dt).itemsize * n
    return np.frombuffer(d, dt, a['count'] * n, o).reshape(-1, n)
gone = 0
for m in j['meshes']:
    if m.get('name') != name: continue
    for p in m['primitives']:
        P = view(p['attributes']['POSITION']).astype(float); I = view(p['indices']).reshape(-1, 3)
        _, inv = np.unique(np.round(P, 5), axis=0, return_inverse=True); T = inv.ravel()[I]; par = np.arange(T.max() + 1)
        def f(x):
            while par[x] != x: par[x] = par[par[x]]; x = par[x]
            return x
        for t in T: a, b, c = f(t[0]), f(t[1]), f(t[2]); par[b] = a; par[f(c)] = a
        r = np.array([f(t[0]) for t in T]); kill = np.zeros(len(I), bool)
        for k in np.unique(r):
            sel = r == k; Q = P[I[sel].ravel()]; mn, mx = Q.min(0), Q.max(0); ext = mx - mn
            if mn[0] >= x0 and mx[0] <= x1 and mn[1] >= y0 and mx[1] <= y1 and mn[2] >= z0 and mx[2] <= z1 and ext[0] > 0.015 and ext[1] > 0.012 and ext[2] < 0.012: kill |= sel
        I[kill] = 0; gone += int(kill.sum())
open(dst, 'wb').write(d); print(dst, 'lens triangles removed:', gone)
