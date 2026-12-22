# A hero's card: his model posed and rendered from the front, the back and his head, beside his name, tagline, health, guns and
# every move he has (the same text as the dojo's moves board: heroes.js heroMoves, built from his numbers, so it never goes stale).
# Make one whenever a hero is added or changed.
# usage: python3 tools/hero_card.py <hero id, e.g. jcvd> [out.png]     (needs node; renders through tools/hand_pose.mjs + hand_render.py)
import re, sys, json, os, subprocess, textwrap
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); hid = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else f'/tmp/card_{hid}.png'
tmp = f'/tmp/card_{hid}'; os.makedirs(tmp, exist_ok=True)
run = lambda cmd, env=None: subprocess.run(cmd, cwd=ROOT, env={**os.environ, **(env or {})}, check=True, capture_output=True, text=True).stdout
info = json.loads(run(['node', '--input-type=module', '-e', f"""
import {{ HEROES, heroMoves }} from './js/game/heroes.js';
const h = HEROES[{json.dumps(hid)}]; if (!h) {{ console.error('no hero ' + {json.dumps(hid)}); process.exit(1); }}
console.log(JSON.stringify({{ name: h.name, tag: h.tag, rig: h.rig, hp: h.hp || 100, startHp: h.startHp, primary: h.primary || (h.noGuns ? 'none' : 'rifle'), sidearm: h.sidearm || (h.noGuns ? 'none' : 'pistol'), dpGuns: !!h.dpGuns, killRounds: h.killRounds || 0, moves: heroMoves({json.dumps(hid)}) }}));"""]))

# ---- renders: standing (idle), facing -z at (0, 0, -3.1) ----
if info['rig'] == 'hero_raptor':   # The Rapture: his own skeleton and size (4 m long)
    run(['node', '--import', './test/stub-loader.mjs', 'tools/raptor_pose.mjs', 'idle'])
    views = {'front': ('2.2,1.5,-8.2,0,0.95,0', 27), 'back': ('-1.8,2.0,8.2,0.1,0.95,0', 27), 'head': ('1.3,1.75,-3.3,0,1.5,-1.3', 30)}
else:
    run(['node', '--import', './test/stub-loader.mjs', 'tools/hand_pose.mjs'], {'NPC': info['rig'], 'CLIP': 'idle', 'T': '0.6'})
    import struct
    pose = json.load(open('/tmp/pose.json'))['hero']; g = open(os.path.join(ROOT, 'static', pose['file']), 'rb').read(); jl = struct.unpack('<I', g[12:16])[0]
    gn = [n.get('name', '') for n in json.loads(g[20:20 + jl])['nodes']]; hx, hy, hz = pose['nodes'][str(next(i for i, n in enumerate(gn) if n.endswith(':Head')))]['t']
    cy = (hy + 0.1) / 2   # the middle of him, feet to the top of his head
    views = {'front': (f'0.6,{cy + 0.15},-8.6,0,{cy},-3.1', 26), 'back': (f'-2.2,{cy + 0.35},2.0,0,{cy},-3.1', 26),
             'head': (f'{hx + 0.42},{hy + 0.1},{hz - 0.85},{hx},{hy + 0.06},{hz}', 30)}
run(['python3', 'tools/hand_render.py'] + [f'{v},{tmp}/{k}.png,{f}' for k, (v, f) in views.items()])
crop = lambda im, w: im.crop(((im.width - w) // 2, 0, (im.width + w) // 2, im.height))
front, back = crop(Image.open(f'{tmp}/front.png'), 430), crop(Image.open(f'{tmp}/back.png'), 430)
hd = Image.open(f'{tmp}/head.png'); head = hd.crop(((hd.width - hd.height) // 2, 0, (hd.width + hd.height) // 2, hd.height)).resize((430, 430))

# ---- the card ----
F = '/usr/share/fonts/truetype/dejavu/'; font = lambda n, s: ImageFont.truetype(F + n, s)
fT, fG, fM, fB, fK = font('DejaVuSans-Bold.ttf', 46), font('DejaVuSans-Oblique.ttf', 24), font('DejaVuSans-Bold.ttf', 21), font('DejaVuSans.ttf', 18), font('DejaVuSansMono-Bold.ttf', 15)
BG, FG, ACC, DIM = (16, 18, 22), (236, 236, 236), (230, 70, 50), (150, 156, 166)
TX = 1345; tw = 740
# every hero punches, kicks, blocks, sprints and grabs a human shield: one line for all of it, not four (the dojo's ring sign still explains each)
BASIC = {'PUNCH': 'punch', 'CLAWS': 'claws', 'KICK': 'kick', 'BLOCK': 'block', 'SPRINT': 'sprint', 'RUN': 'run', 'HUMAN SHIELD': 'human shield'}
moves = [m for m in info['moves'] if m[0] not in BASIC]
basic = sorted((m for m in info['moves'] if m[0] in BASIC), key=lambda m: list(BASIC).index(m[0]))   # punch, kick, block, sprint
if basic:
    def word(m):
        w = BASIC[m[0]]; t = re.search(r'(\d+(?:\.\d+)?) s burst', m[1])
        return f"{w} ({t.group(1)} s)" if t else w
    moves.insert(0, ('THE BASICS', ', '.join(word(m) for m in basic).capitalize() + ' - like every hero (the dojo ring sign shows how)', ' / '.join(m[2] for m in basic if m[2])))
lines = []
for nm, how, key in moves:
    body = textwrap.wrap(how, 78) or ['']; lines.append((nm, body, key))
H = max(740, 230 + sum(34 + 23 * len(b) + 12 for _, b, _ in lines) + 40)
C = Image.new('RGB', (TX + tw + 40, H), BG); d = ImageDraw.Draw(C)
for i, im in enumerate((front, back)): C.paste(im, (20 + i * 440, 0))
C.paste(head, (880, 0))
d.text((20, 708), 'FRONT', font=fK, fill=DIM); d.text((460, 708), 'BACK', font=fK, fill=DIM); d.text((890, 438), 'HEAD', font=fK, fill=DIM)
hp = f"{info['startHp']} -> {info['hp']} HEALTH" if info.get('startHp') else f"{info['hp']} HEALTH"
guns = ' + '.join(g.upper() for g in (info['primary'], info['sidearm']) if g and g != 'none') or 'NO GUNS'
if info.get('dpGuns'): guns += ' (EARNED IN THE FIGHT)'   # (no hero earns guns any more: Jean-Claude Dam has none since 15 Dec)
d.text((890, 480), hp, font=fM, fill=FG); d.text((890, 512), guns, font=fB, fill=DIM)
d.text((TX, 28), info['name'], font=fT, fill=FG); d.text((TX, 88), info['tag'], font=fG, fill=ACC)
d.line([TX, 130, TX + tw, 130], fill=(60, 64, 72), width=2); d.text((TX, 146), 'ABILITIES', font=fK, fill=DIM)   # (no key column: the game is headset-only, 15 Dec)
y = 180
for nm, body, key in lines:
    d.text((TX, y), nm, font=fM, fill=ACC)
    if key: d.text((TX + tw - d.textlength(key, font=fK), y + 4), key, font=fK, fill=DIM)
    y += 30
    for ln in body: d.text((TX, y), ln, font=fB, fill=FG); y += 23
    y += 14
C.save(out); print(out, C.size)
