# GP-T800's shotgun: the Remington 870 from You Can't Hide (jor134/breachline quest-store, public/models/props/shotgun.glb:
# "Remington 870 Shotgun" by Milin Andrei, CC BY 4.0), baked into this game's gun frame: turned to face +Z in the file (gunModel
# turns every gun 180 degrees), its wrist (behind the trigger guard, You Can't Hide's SG_WRIST) at the origin. Colour texture only.
# Prints the points for SHOTGUN in chars.js.
# usage: python3 tools/slim_textures.py shotgun.glb /tmp/sg.glb 1024 && python3 tools/shotgun_import.py /tmp/sg.glb static/assets/models/shotgun.glb
import sys, json, struct
import numpy as np
src, dst = sys.argv[1:3]
WRIST = np.array([0, 0.05, -0.015])
d = open(src, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + L]); B = bytearray(d[20 + L + 8:20 + L + 8 + struct.unpack('<I', d[20 + L:24 + L])[0]])
done = set()
for m in J['meshes']:
    for p in m['primitives']:
        for key, sub in (('POSITION', True), ('NORMAL', False)):
            i = p['attributes'].get(key)
            if i is None or i in done: continue
            done.add(i); a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
            A = np.frombuffer(bytes(B[off:off + a['count'] * 12]), np.float32).reshape(-1, 3).astype(np.float64)
            if sub: A = A - WRIST
            A[:, 0] *= -1; A[:, 2] *= -1      # 180 degrees about Y
            B[off:off + a['count'] * 12] = A.astype(np.float32).tobytes()
            if sub: a['min'] = A.min(0).tolist(); a['max'] = A.max(0).tolist()
for mt in J.get('materials', []):
    for k in ('emissiveFactor', 'emissiveTexture', 'alphaMode', 'normalTexture', 'occlusionTexture'): mt.pop(k, None)
    mt['doubleSided'] = False
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4); B += b'\0' * ((4 - len(B) % 4) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + B)
# the points in the game's gun frame (-Z forward): the original coordinates minus the wrist
P = []
for m in J['meshes']:
    for p in m['primitives']:
        a = J['accessors'][p['attributes']['POSITION']]; v = J['bufferViews'][a['bufferView']]; off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        P.append(np.frombuffer(bytes(B[off:off + a['count'] * 12]), np.float32).reshape(-1, 3))
P = np.vstack(P); P = P * [-1, 1, -1]     # back to -Z forward
front = P[P[:, 2] < P[:, 2].min() + 0.02]
print('muzzle', np.round([0, float(np.median(front[:, 1])), float(P[:, 2].min())], 4).tolist(), 'pump', np.round(np.array([0, 0.062, -0.46]) - WRIST, 4).tolist(), 'extent z', round(float(P[:, 2].min()), 3), round(float(P[:, 2].max()), 3))
