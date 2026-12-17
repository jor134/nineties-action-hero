# The prison's armed prisoners (Mission 04): the terrorists (thug, gunman) in orange jumpsuits. Copies their models (and the far-off
# low-detail copies) with the clothes in their textures turned prison orange: everything but skin, the darkest shadows (boots,
# straps, the balaclava's eye holes) and the guns keeps its shading, its colour replaced.
# Also Future City's crew (Mission 05, 17 Dec): the same men in future gear - their light, warm cloth turned white armour plates,
# the greys graphite, anything blue a cyan glow-stripe colour; skin, the darkest parts and the guns as they were (fut_*.glb).
# usage: python3 tools/prisoner_make.py          (writes static/assets/models/pris_thug.glb, pris_gunman.glb, their lo/ copies and hero_pris_*.glb, the disguise;
#                                                 and the fut_ set the same way)
import io, json, struct, os, sys
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ORANGE = np.array([236, 110, 30], float)

def orange(im):
    a = np.array(im.convert('RGB')).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx, mn = a.max(-1), a.min(-1); lum = a @ [0.3, 0.59, 0.11]; sat = (mx - mn) / (mx + 1e-6)
    skin = (r > g * 1.12) & (g > b * 1.05) & (r > 90) & (sat > 0.18) & (sat < 0.65)
    cloth = ~skin & (lum > 26)
    h, w = lum.shape; cloth[:int(h * 0.13), :int(w * 0.13)] = False   # thug.glb's eye picture (top left corner)
    k = np.clip((lum - 18) / 120, 0, 1.25)[..., None]
    out = a.copy(); out[cloth] = np.clip(ORANGE * (0.18 + 0.82 * k[cloth]), 0, 255)
    return Image.fromarray(out.astype(np.uint8))

def future(im, wide=False):
    a = np.array(im.convert('RGB')).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx, mn = a.max(-1), a.min(-1); lum = a @ [0.3, 0.59, 0.11]; sat = (mx - mn) / (mx + 1e-6)
    skin = ((r > g * 1.06) & (r > b * 1.18) & (r > 70) & (sat > 0.14)) if wide else ((r > g * 1.12) & (g > b * 1.05) & (r > 90) & (sat > 0.18) & (sat < 0.65))   # wide: the gunman's bare arms (speckled otherwise); not the thug's (his khaki shirt would pass)
    skin = np.array(Image.fromarray((skin * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))) > 0
    cloth = ~skin & (lum > 22)
    h, w = lum.shape; cloth[:int(h * 0.13), :int(w * 0.13)] = False
    warm = cloth & (r > b * 1.12) & (sat > 0.12) & (lum > (60 if wide else 28))   # khaki, browns: white armour plates (not the gunman's balaclava's dark brown)
    blue = cloth & (b > r * 1.15) & (sat > 0.15)                    # denim: cyan
    k = np.clip((lum - 15) / 110, 0, 1.3)[..., None]
    out = a.copy()
    grey = cloth & ~warm & ~blue
    out[grey] = np.clip(np.array([38, 44, 54]) * (0.35 + 0.9 * k[grey]), 0, 255)                 # graphite undersuit
    out[warm] = np.clip(np.array([228, 234, 240]) * (0.45 + 0.55 * np.clip(k[warm], 0, 1)), 0, 255)   # white plates
    out[blue] = np.clip(np.array([30, 225, 245]) * (0.45 + 0.6 * k[blue]), 0, 255)                # cyan
    return Image.fromarray(out.astype(np.uint8))

def recolor(src, dst, images=None, fn=None):
    fn = fn or orange
    d = open(src, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); B = d[20 + jl + 8:]
    # which pictures are the clothes: the body's material(s), not a held gun's (thug.glb's 'pistol3rd')
    body = set()
    for m in J.get('materials', []):
        t = m.get('pbrMetallicRoughness', {}).get('baseColorTexture')
        if t and 'pistol' not in (m.get('name') or ''): body.add(J['textures'][t['index']]['source'])
    img_views = {im['bufferView']: i for i, im in enumerate(J.get('images', []))}
    blob = bytearray(); views = []
    for vi, v in enumerate(J['bufferViews']):
        o = v.get('byteOffset', 0); data = B[o:o + v['byteLength']]; nv = dict(v)
        if vi in img_views and img_views[vi] in body:
            im = fn(Image.open(io.BytesIO(data))); bio = io.BytesIO(); im.save(bio, 'JPEG', quality=90); data = bio.getvalue(); nv['byteLength'] = len(data)
            J['images'][img_views[vi]]['mimeType'] = 'image/jpeg'
        while len(blob) % 4: blob.append(0)
        nv['byteOffset'] = len(blob); nv['buffer'] = 0; blob.extend(data); views.append(nv)
    J['bufferViews'] = views
    while len(blob) % 4: blob.append(0)
    J['buffers'] = [{'byteLength': len(blob)}]
    js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
    print(dst, len(body), 'pictures recoloured')

M = os.path.join(ROOT, 'static/assets/models')
for k in ('thug', 'gunman'):
    recolor(os.path.join(M, k + '.glb'), os.path.join(M, 'pris_' + k + '.glb'))
    recolor(os.path.join(M, 'lo', k + '.glb'), os.path.join(M, 'lo', 'pris_' + k + '.glb'))
    recolor(os.path.join(M, 'hero_' + k + '.glb'), os.path.join(M, 'hero_pris_' + k + '.glb'))   # Ethan Prey's disguise as one of them
    recolor(os.path.join(M, k + '.glb'), os.path.join(M, 'fut_' + k + '.glb'), fn=lambda im, k=k: future(im, k == 'gunman'))
    recolor(os.path.join(M, 'lo', k + '.glb'), os.path.join(M, 'lo', 'fut_' + k + '.glb'), fn=lambda im, k=k: future(im, k == 'gunman'))
    recolor(os.path.join(M, 'hero_' + k + '.glb'), os.path.join(M, 'hero_fut_' + k + '.glb'), fn=lambda im, k=k: future(im, k == 'gunman'))
