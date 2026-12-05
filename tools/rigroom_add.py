# Add a model to the in-game rig room (DEV: RIG A MODEL): reduce it to about 40k triangles with one 1024 px texture and give it
# a first-guess 65-joint skeleton (tools/auto_rig.py + tools/hero_pack.py), then list it in static/assets/rigroom/index.json.
# In the headset you then drag the joints into place and EXPORT; the hero is built from those joints (tools/rig_build.py).
# usage: python3 tools/rigroom_add.py <id> "<NAME>" model.glb [triangles=40000] [auto_rig options as JSON, e.g. '{"rot":[90,0,0]}']
import sys, os, json, subprocess, tempfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
hid, name, src = sys.argv[1:4]; tris = sys.argv[4] if len(sys.argv) > 4 else '40000'; opts = sys.argv[5] if len(sys.argv) > 5 else ''
os.makedirs(os.path.join(ROOT, 'static/assets/rigroom'), exist_ok=True)
tmp = tempfile.mkdtemp(); rigged = os.path.join(tmp, 'r.glb'); out = os.path.join(ROOT, f'static/assets/rigroom/{hid}.glb')
env = dict(os.environ, AUTO_RIG_CFG=opts) if opts else os.environ
subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'tools/auto_rig.py'), hid, src, os.path.join(ROOT, 'static/assets/models/hero.glb'), rigged], check=True, env=env)
subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'tools/hero_pack.py'), rigged, out, tris, '1024'], check=True)
ip = os.path.join(ROOT, 'static/assets/rigroom/index.json')
L = json.load(open(ip)) if os.path.exists(ip) else []
L = [m for m in L if m['id'] != hid] + [{'id': hid, 'name': name.upper(), 'file': f'assets/rigroom/{hid}.glb'}]
json.dump(L, open(ip, 'w'), indent=1)
print('rig room:', name.upper(), '->', out, os.path.getsize(out) // 1024, 'KB')
