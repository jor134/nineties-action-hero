# Shrink a model's textures for Wonderland's texture atlas (16384 px since 13 Dec, shared by every texture in the game): drop the maps the
# game's pipelines don't use (normal, occlusion, emissive and metal/rough maps; base colour only) and scale base colour pictures
# down to at most max_px. Geometry and everything else unchanged.
# usage: python3 tools/slim_textures.py in.glb out.glb [max_px=512]
import sys, io, json, struct
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]; MAXPX = int(sys.argv[3]) if len(sys.argv) > 3 else 512
d = open(src, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); B = d[20 + jl + 8:]
for m in J.get('materials', []):
    for k in ('normalTexture', 'occlusionTexture', 'emissiveTexture'): m.pop(k, None)
    pb = m.get('pbrMetallicRoughness', {}); pb.pop('metallicRoughnessTexture', None)
    m.pop('extensions', None)
used_tex = sorted({m['pbrMetallicRoughness']['baseColorTexture']['index'] for m in J.get('materials', []) if 'baseColorTexture' in m.get('pbrMetallicRoughness', {})})
tex_map = {t: i for i, t in enumerate(used_tex)}
for m in J.get('materials', []):
    pb = m.get('pbrMetallicRoughness', {})
    if 'baseColorTexture' in pb: pb['baseColorTexture'] = {'index': tex_map[pb['baseColorTexture']['index']]}
textures = [dict(J['textures'][t]) for t in used_tex]
used_img = sorted({t['source'] for t in textures}); img_map = {s: i for i, s in enumerate(used_img)}
for t in textures: t['source'] = img_map[t['source']]
# rebuild the binary: every buffer view kept as it was except the pictures (re-encoded) and the dropped ones
new_img_data = {}
for s in used_img:
    im = J['images'][s]; v = J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); I = Image.open(io.BytesIO(B[o:o + v['byteLength']]))
    alpha = I.mode in ('RGBA', 'LA', 'P') and 'A' in I.convert('RGBA').getbands() and min(I.convert('RGBA').getchannel('A').getextrema()) < 250
    I = I.convert('RGBA' if alpha else 'RGB')
    if max(I.size) > MAXPX: I.thumbnail((MAXPX, MAXPX), Image.LANCZOS)
    bio = io.BytesIO(); (I.save(bio, 'PNG', optimize=True) if alpha else I.save(bio, 'JPEG', quality=88)); new_img_data[s] = (bio.getvalue(), 'image/png' if alpha else 'image/jpeg')
img_views = {J['images'][s]['bufferView'] for s in range(len(J.get('images', [])))}
blob = bytearray(); views = []; vmap = {}
for i, v in enumerate(J['bufferViews']):
    if i in img_views: continue
    while len(blob) % 4: blob.append(0)
    o = v.get('byteOffset', 0); nv = dict(v); nv['byteOffset'] = len(blob); nv['buffer'] = 0; blob.extend(B[o:o + v['byteLength']]); vmap[i] = len(views); views.append(nv)
for a in J.get('accessors', []):
    if 'bufferView' in a: a['bufferView'] = vmap[a['bufferView']]
images = []
for s in used_img:
    data, mime = new_img_data[s]
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data)}); blob.extend(data); images.append({'bufferView': len(views) - 1, 'mimeType': mime})
J['bufferViews'] = views; J['images'] = images; J['textures'] = textures
for k in ('extensionsUsed', 'extensionsRequired'):
    if k in J: J[k] = [e for e in J[k] if e not in ('KHR_materials_pbrSpecularGlossiness',)] or None
    if k in J and not J[k]: del J[k]
while len(blob) % 4: blob.append(0)
J['buffers'] = [{'byteLength': len(blob)}]
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print(dst, len(images), 'pictures, max', MAXPX, 'px,', round(len(blob) / 1e6, 2), 'MB')
