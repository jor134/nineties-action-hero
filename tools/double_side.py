# Give every primitive whose material is double-sided a back face (a mirrored copy with flipped normals), then mark
# the material single-sided. Wonderland culls back faces on runtime-loaded glTF, which punched holes through
# thin parts (rifle rails, sleeves, collars). usage: python3 tools/double_side.py in.glb out.glb
import sys, json, struct
import numpy as np
src, dst = sys.argv[1], sys.argv[2]
CT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
d = open(src, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + L]); b0 = 20 + L + 8
B = bytearray(d[b0:b0 + struct.unpack('<I', d[20 + L:24 + L])[0]])
def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; dt = CT[a['componentType']]; n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', 0); isz = np.dtype(dt).itemsize * n
    if stride and stride != isz:
        raw = np.frombuffer(bytes(B), np.uint8, a['count'] * stride, off).reshape(a['count'], stride)[:, :isz]
        return np.frombuffer(raw.tobytes(), dt).reshape(a['count'], n).copy()
    return np.frombuffer(bytes(B), dt, a['count'] * n, off).reshape(a['count'], n).copy()
def add(arr, like, target):
    while len(B) % 4: B.append(0)
    o = len(B); B.extend(arr.tobytes()); j['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': arr.nbytes, 'target': target})
    a = {k: v for k, v in like.items() if k in ('componentType', 'type', 'normalized')}; a.update(bufferView=len(j['bufferViews']) - 1, count=len(arr) if arr.ndim > 1 else arr.size)
    if 'min' in like and arr.ndim > 1: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    j['accessors'].append(a); return len(j['accessors']) - 1
ds = {i for i, m in enumerate(j['materials']) if m.get('doubleSided')}
added = 0
for m in j['meshes']:
    for p in m['primitives']:
        if p.get('material') not in ds or 'indices' not in p: continue
        attrs = {k: acc(v) for k, v in p['attributes'].items()}; n = len(attrs['POSITION'])
        for k, v in attrs.items():
            w = np.concatenate([v, -v if k == 'NORMAL' else (v * np.array([-1, -1, -1, 1], v.dtype) if k == 'TANGENT' else v)])
            p['attributes'][k] = add(w, j['accessors'][p['attributes'][k]], 34962)
        I = acc(p['indices']).reshape(-1, 3).astype(np.uint32); I2 = np.concatenate([I, I[:, [0, 2, 1]] + n]).ravel()
        I2 = I2.astype(np.uint16) if 2 * n < 65536 else I2
        p['indices'] = add(I2, {'componentType': 5123 if I2.dtype == np.uint16 else 5125, 'type': 'SCALAR'}, 34963); added += len(I)
        p.pop('targets', None)
for i in ds: j['materials'][i]['doubleSided'] = False
while len(B) % 4: B.append(0)
j['buffers'] = [{'byteLength': len(B)}]
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
print(dst, 'back faces added:', added)
