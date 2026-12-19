# (18 Dec, Jordan: "I can see inside his hip") Make a model's surfaces visible from both sides: every triangle gets a back-facing twin
# (its own vertices, normals turned), for models built from thin metal plates whose facing can't be decided part by part
# (tools/hero_pack.py turns whole parts; GP-T800's plates point both ways inside one part, so the culled side showed holes).
# Vertex order kept (the twins come after the originals), so per-vertex settings (hands.js) still line up. Indices to 32-bit.
#   python3 tools/double_side.py model.glb [more.glb ...]        (in place; skips a file already done: extras.doubleSided)
import sys, json, struct
import numpy as np
NT = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}; DT = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}
for path in sys.argv[1:]:
    d = open(path, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); bl = struct.unpack('<I', d[20 + jl:24 + jl])[0]; B = d[28 + jl:28 + jl + bl]
    if J.get('extras', {}).get('doubleSided'): print(path, 'already done'); continue
    def read(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = NT[a['type']]; dt = DT[a['componentType']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0); sz = np.dtype(dt).itemsize
        if st and st != n * sz: return np.frombuffer(B, np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n)
        return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n).copy()
    new = {}   # accessor index -> new array (replaces its data)
    for m in J['meshes']:
        for p in m['primitives']:
            at = p['attributes']; nv = J['accessors'][at['POSITION']]['count']
            for k, ai in at.items():
                arr = read(ai); twin = -arr if k == 'NORMAL' else arr; new[ai] = np.vstack([arr, twin])
            t3 = read(p['indices']).reshape(-1, 3).astype(np.uint32); new[p['indices']] = np.vstack([t3, t3[:, [0, 2, 1]] + nv]).reshape(-1, 1)
    # rebuild the buffer: views of replaced accessors get the new data, every other view copied as it was
    viewOf = {ai: J['accessors'][ai]['bufferView'] for ai in new}; blob = bytearray(); views = []
    for vi, v in enumerate(J['bufferViews']):
        while len(blob) % 4: blob.append(0)
        ai = next((a for a, w in viewOf.items() if w == vi), None)
        if ai is not None:
            arr = new[ai]; A = J['accessors'][ai]
            if A['type'] == 'SCALAR': arr = arr.astype(np.uint32); A['componentType'] = 5125
            data = np.ascontiguousarray(arr).tobytes(); A['count'] = len(arr); A.pop('byteOffset', None); nv_ = dict(v); nv_.pop('byteStride', None)
        else: data = B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]; nv_ = dict(v)
        nv_['byteOffset'] = len(blob); nv_['byteLength'] = len(data); blob.extend(data); views.append(nv_)
    J['bufferViews'] = views
    while len(blob) % 4: blob.append(0)
    J['buffers'][0]['byteLength'] = len(blob); J.setdefault('extras', {})['doubleSided'] = True
    js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(path, 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(blob)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(blob)) + b'BIN\x00' + bytes(blob))
    print(path, 'triangles x2, now', sum(J['accessors'][p['indices']]['count'] // 3 for m in J['meshes'] for p in m['primitives']), round(len(blob) / 1e6, 2), 'MB')
