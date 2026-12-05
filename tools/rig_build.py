# Build a hero from the rig room: the joints you placed in the headset (DEV: RIG A MODEL, EXPORT TO BUILD -> /api/rigs) replace
# the first guess, the skin weights are made from them, packed, shoulders blended, hands cleaned (the usual hero steps).
# usage: python3 tools/rig_build.py <id> model.glb joints.json static/assets/models/hero_<id>.glb [triangles=40000] [auto_rig options JSON]
#   joints.json: one hero's entry from https://nineties-action-hero.jor134.workers.dev/api/rigs ({"joints": [{name, pos}]})
import sys, os, json, subprocess, tempfile
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
hid, src, joints, out = sys.argv[1:5]; tris = sys.argv[5] if len(sys.argv) > 5 else '40000'; opts = json.loads(sys.argv[6]) if len(sys.argv) > 6 else {}
opts['joints_file'] = os.path.abspath(joints); tmp = tempfile.mkdtemp(); rigged = os.path.join(tmp, 'r.glb'); py = [sys.executable, '-I']
subprocess.run(py + [os.path.join(ROOT, 'tools/auto_rig.py'), hid, src, os.path.join(ROOT, 'static/assets/models/hero.glb'), rigged], check=True, env=dict(os.environ, AUTO_RIG_CFG=json.dumps(opts)))
subprocess.run(py + [os.path.join(ROOT, 'tools/hero_pack.py'), rigged, out, tris, '1024'], check=True)
for t in ('blend_shoulders.py', 'fix_hand_weights.py'): subprocess.run(py + [os.path.join(ROOT, 'tools', t), out], check=True)
print('built', out)
