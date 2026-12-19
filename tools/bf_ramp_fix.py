# (18 Dec, Jordan: "a gap in the stairs ... between the stairs and the landing") In the Battlefield's two-storey ruins the rubble ramp's
# top step started 0.4 m past the edge of the upper floor (tools/battlefield_make.py ruin(): steps from cx + 0.4, the floor ends at
# cx). This fills that gap with a stone block (cx .. cx + 0.45, floor to landing height, the ramp's 3 m width) in the built map and
# its colliders, without rebuilding the map (its source pack isn't kept here). battlefield_make.py makes the same block, so a rebuild
# has it too - don't run this after a rebuild. Idempotent: does nothing if 'bf-stone-rampfix' is already there.
#   python3 tools/bf_ramp_fix.py
import json, struct, re, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
GLB, LAY = os.path.join(ROOT, 'static/assets/battlefield.glb'), os.path.join(ROOT, 'js/game/levels/battlefield_layout.js')
lay = open(LAY).read()
ruins = json.loads(re.search(r'ruins: (\[\[.*?\]\]),', lay).group(1))
boxes = [(cx, y, cz) for cx, y, cz, w, d, floors in ruins if floors > 1]
d = open(GLB, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); bl = struct.unpack('<I', d[20 + jl:24 + jl])[0]; B = bytearray(d[28 + jl:28 + jl + bl])
if any(n['name'] == 'bf-stone-rampfix' for n in J['nodes']): print('already fixed'); raise SystemExit
P, N, U, I = [], [], [], []
def quad(a, b, c, e, n, uv):
    k = len(P); P.extend([a, b, c, e]); N.extend([n] * 4); U.extend(uv); I.extend([k, k + 1, k + 2, k, k + 2, k + 3])
for cx, y, cz in boxes:
    x0, x1, y0, y1, z0, z1, t = cx, cx + 0.45, y, y + 3.2, cz - 1.5, cz + 1.5, 0.5   # tile 2 m, as the ramp's own boxes
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [(x0 * t, z1 * t), (x1 * t, z1 * t), (x1 * t, z0 * t), (x0 * t, z0 * t)])
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [(x0 * t, -y0 * t), (x1 * t, -y0 * t), (x1 * t, -y1 * t), (x0 * t, -y1 * t)])
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [(x1 * t, -y0 * t), (x0 * t, -y0 * t), (x0 * t, -y1 * t), (x1 * t, -y1 * t)])
mat = next(i for i, m in enumerate(J['materials']) if m['name'] == 'bf-stone')
def add(data, target, comp, typ, count, mn=None, mx=None):
    while len(B) % 4: B.append(0)
    J['bufferViews'].append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(data), 'target': target}); B.extend(data)
    a = {'bufferView': len(J['bufferViews']) - 1, 'componentType': comp, 'count': count, 'type': typ}
    if mn is not None: a['min'], a['max'] = mn, mx
    J['accessors'].append(a); return len(J['accessors']) - 1
fl = lambda rows: b''.join(struct.pack('<' + 'f' * len(r), *r) for r in rows)
pa = add(fl(P), 34962, 5126, 'VEC3', len(P), [min(p[i] for p in P) for i in range(3)], [max(p[i] for p in P) for i in range(3)])
na = add(fl(N), 34962, 5126, 'VEC3', len(N)); ua = add(fl(U), 34962, 5126, 'VEC2', len(U))
ia = add(struct.pack('<' + 'H' * len(I), *I), 34963, 5123, 'SCALAR', len(I))
J['meshes'].append({'name': 'bf-stone-rampfix', 'primitives': [{'attributes': {'POSITION': pa, 'NORMAL': na, 'TEXCOORD_0': ua}, 'indices': ia, 'material': mat}]})
J['nodes'].append({'name': 'bf-stone-rampfix', 'mesh': len(J['meshes']) - 1}); J['scenes'][0]['nodes'].append(len(J['nodes']) - 1)
J['buffers'][0]['byteLength'] = len(B)
while len(B) % 4: B.append(0)
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(GLB, 'wb').write(b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(B)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(B)) + b'BIN\x00' + bytes(B))
cols = ''.join(f'  [{round(cx, 3)}, {round(y, 3)}, {round(cz - 1.5, 3)}, {round(cx + 0.45, 3)}, {round(y + 3.2, 3)}, {round(cz + 1.5, 3)}, "rubble", true, true, true],\n' for cx, y, cz in boxes)
lay = lay.replace('export const COLLIDERS = [\n', 'export const COLLIDERS = [\n' + cols, 1); open(LAY, 'w').write(lay)
print('filled', len(boxes), 'ramp gaps')
