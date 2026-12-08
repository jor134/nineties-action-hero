# Dev tool: render the dam map model and the level's code-built geometry (tools/level_glb.mjs) together.
# usage: python3 tools/level_render.py static/assets/dam.glb /tmp/level.glb "eye_x,eye_y,eye_z,tx,ty,tz,out.png[,fov[,w,h]]" ...
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb_render import load, render
tris = load(sys.argv[1]) + (load(sys.argv[2]) if sys.argv[2] else [])
for a in sys.argv[3:]:
    v = a.split(',')
    if v[0] == 'top': render(tris, None, None, v[4], top=(float(v[1]), float(v[2]), float(v[3])), W=800, H=800)
    else: render(tris, [float(t) for t in v[0:3]], [float(t) for t in v[3:6]], v[6], *([float(v[7])] if len(v) > 7 else []), *([int(v[8]), int(v[9])] if len(v) > 9 else []))
