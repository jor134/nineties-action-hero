# Add the clips of a separately baked file (tools/anim_bake.py, REST=bind for a Mixamo clip downloaded With Skin) to
# static/assets/anim/rifle.json. Poses are normalised by each clip's own hip height, so clips from another character mix in.
# usage: python3 tools/anim_merge.py extra.json static/assets/anim/rifle.json
import sys, json
src, dst = sys.argv[1:3]
A, B = json.load(open(dst)), json.load(open(src))
assert A['stride'] == B['stride'] and A['aim'] == B['aim'] and A['delta'] == B['delta'], 'same layout'
for k, c in B['clips'].items(): A['clips'][k.lower()] = c; print('added', k.lower(), c['dur'], 's speed', c['speed'])
if 'Mixamo' in A['about'] and '+' not in A['about']: A['about'] += ' + single Mixamo clips (tools/anim_merge.py)'
json.dump(A, open(dst, 'w'), separators=(',', ':'))
