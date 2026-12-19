// Touch controls for testing on a phone (19 Dec, Jordan: "just for me"). Off unless the page is opened with ?touch=1, and then
// only after the DEV PIN (checked by the Worker, /api/dev, like the DEV menu); a right PIN is remembered on that phone.
// It drives the keyboard-and-mouse test mode underneath: the left stick is WASD, dragging on the right half is the mouse, and the
// buttons are the desktop keys (README > Controls), so every hero's desktop move works without new game code.
// The Quest app and the store build never see any of this (no ?touch=1, and nothing loads without it).

export const TOUCH_KEY = 'nah_touch_ok';
export function touchWanted(loc = (typeof location !== 'undefined' ? location : null)) {
  try { return !!loc && new URLSearchParams(loc.search).get('touch') === '1'; } catch (e) { return false; }
}
// the buttons: [label, key, how] - 'tap' presses once, 'hold' keeps the key down while the finger stays on it
export const BUTTONS = [
  ['FIRE', 'MOUSE', 'hold'], ['RELOAD', 'KeyR', 'tap'], ['SWAP GUN', 'KeyQ', 'tap'], ['KICK / USE', 'KeyF', 'hold'],
  ['PUNCH', 'KeyG', 'tap'], ['SPRINT', 'ShiftLeft', 'tap'], ['PICK HERO', 'KeyE', 'tap'], ['MENU', 'Escape', 'tap'],
];
export const MORE = [
  ['GRAB', 'KeyH', 'hold'], ['SPLITS', 'KeyJ', 'tap'], ['DANCE / FACE', 'KeyM', 'hold'], ['AUTO / SHIELD', 'KeyV', 'tap'],
  ['CLOAK', 'KeyC', 'tap'], ['LIGHT / HEAT', 'KeyT', 'tap'], ['CROUCH', 'KeyX', 'tap'], ['BLOCK', 'KeyB', 'hold'], ['FLY', 'Space', 'hold'],
];

// pure helpers (tested): the stick's keys from its offset, and the look drag's mouse movement
export function stickKeys(dx, dy, r = 50, dead = 0.3) {
  const x = dx / r, y = dy / r, out = new Set();
  if (Math.hypot(x, y) < dead) return out;
  if (y < -dead) out.add('KeyW'); if (y > dead) out.add('KeyS'); if (x < -dead) out.add('KeyA'); if (x > dead) out.add('KeyD');
  return out;
}
export function lookDelta(dx, dy, sens = 1.6) { return [dx * sens, dy * sens]; }

function press(I, key, down) {
  if (key === 'MOUSE') { if (down) { I.mouse.down = true; I.mouse.clicked = true; } else I.mouse.down = false; return; }
  if (down) { if (!I.keys.has(key)) I.pressedKeys.add(key); I.keys.add(key); } else I.keys.delete(key);
}

const CSS = `
#tc{position:fixed;inset:0;z-index:50;touch-action:none;user-select:none;-webkit-user-select:none;font:700 12px/1 system-ui,sans-serif;color:#fff}
#tc .look{position:absolute;right:0;top:0;bottom:0;width:55%}
#tc .stick{position:absolute;left:28px;bottom:28px;width:130px;height:130px;border-radius:50%;background:rgba(255,255,255,.08);border:2px solid rgba(255,255,255,.25)}
#tc .nub{position:absolute;left:40px;top:40px;width:50px;height:50px;border-radius:50%;background:rgba(255,154,60,.75)}
#tc .btns{position:absolute;right:14px;bottom:14px;display:grid;grid-template-columns:repeat(4,64px);gap:8px}
#tc .more{position:absolute;right:14px;top:14px;display:none;grid-template-columns:repeat(5,64px);gap:8px}
#tc.open .more{display:grid}
#tc button{height:52px;border-radius:12px;border:1px solid rgba(255,255,255,.3);background:rgba(10,12,14,.55);color:#fff;font:inherit;letter-spacing:.04em;padding:0 4px;touch-action:none}
#tc button.on{background:rgba(255,154,60,.8);color:#140a02}
#tc button.fire{background:rgba(210,52,43,.7)}
#tc .tog{position:absolute;left:14px;top:14px;width:76px}
#tc .rot{position:absolute;inset:0;display:none;place-items:center;background:#0a0c0e;font-size:18px;text-align:center;padding:24px}
@media (orientation:portrait){#tc .rot{display:grid}}
#tcpin{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(10,12,14,.92);color:#fff;font:600 16px system-ui,sans-serif}
#tcpin form{display:grid;gap:12px;text-align:center}
#tcpin input{font:700 24px system-ui;text-align:center;width:180px;padding:10px;border-radius:10px;border:1px solid #555;background:#111;color:#fff}
#tcpin button{font:700 16px system-ui;padding:12px;border-radius:10px;border:0;background:#ff9a3c;color:#140a02}`;

function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }

// ask for the PIN once per phone; resolves true when it's right (or was right before)
export async function touchUnlock() {
  try { if (localStorage.getItem(TOUCH_KEY) === '1') return true; } catch (e) { /* private mode: ask every time */ }
  return new Promise(done => {
    const box = el('div'); box.id = 'tcpin';
    box.innerHTML = '<form><div>TOUCH TEST MODE<br><small style="opacity:.6">DEV PIN</small></div><input type="password" inputmode="numeric" autocomplete="off"><button>UNLOCK</button><div class="msg" style="min-height:20px;color:#ff9a3c"></div><a href="/" style="color:#aaa;font-size:13px">Play without touch</a></form>';
    document.body.appendChild(box);
    const f = box.querySelector('form'), inp = box.querySelector('input'), msg = box.querySelector('.msg');
    f.addEventListener('submit', async e => {
      e.preventDefault(); msg.textContent = 'CHECKING...';
      let ok = false;
      try { const r = await fetch('/api/dev', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin: inp.value }) }); ok = !!(r && r.ok && (await r.json()).ok); } catch (err) { /* offline */ }
      if (!ok) { msg.textContent = 'WRONG PIN'; inp.value = ''; return; }
      try { localStorage.setItem(TOUCH_KEY, '1'); } catch (err) { /* not remembered */ }
      box.remove(); done(true);
    });
  });
}

// any script error in touch mode is shown on screen (Jordan can't open a console on the phone); first 4 only
export function showErrors() {
  if (typeof window === 'undefined' || window.__tcErr) return; window.__tcErr = 0;
  const show = msg => {
    if (window.__tcErr++ >= 4) return;
    let box = document.getElementById('tcerr');
    if (!box) { box = el('div'); box.id = 'tcerr'; box.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:70;background:rgba(150,20,20,.92);color:#fff;font:12px/1.35 monospace;padding:8px 10px;border-radius:8px;white-space:pre-wrap;max-height:45vh;overflow:auto'; box.addEventListener('pointerdown', () => box.remove()); document.body.appendChild(box); }
    box.textContent += (box.textContent ? '\n' : '') + String(msg).slice(0, 400);
  };
  window.addEventListener('error', e => show('ERROR: ' + (e.message || e.type) + (e.filename ? ' @ ' + e.filename.split('/').pop() + ':' + e.lineno : '') + (e.error && e.error.stack ? '\n' + e.error.stack.split('\n').slice(0, 3).join('\n') : '')));
  window.addEventListener('unhandledrejection', e => show('PROMISE: ' + ((e.reason && (e.reason.stack || e.reason.message)) || e.reason)));
}

export function setupTouch(I) {
  if (typeof document === 'undefined' || document.getElementById('tc')) return;
  const st = el('style'); st.textContent = CSS; document.head.appendChild(st);
  const root = el('div'); root.id = 'tc';
  const look = el('div', 'look'), stick = el('div', 'stick'), nub = el('div', 'nub'), btns = el('div', 'btns'), more = el('div', 'more');
  const tog = el('button', 'tog', 'MORE'), rot = el('div', 'rot', 'Turn your phone sideways to play');
  stick.appendChild(nub); root.append(look, stick, btns, more, tog, rot); document.body.appendChild(root);
  I.touch = true; I.mouse.locked = true;   // the game reads a locked mouse as "aiming": fire, menu clicks and darts need it

  // left stick: WASD
  let sId = null, s0 = null, held = new Set();
  const setStick = (dx, dy) => {
    const r = 50, l = Math.hypot(dx, dy), k = l > r ? r / l : 1; nub.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    const now = stickKeys(dx, dy, r); for (const c of held) if (!now.has(c)) press(I, c, false); for (const c of now) if (!held.has(c)) press(I, c, true); held = now;
  };
  stick.addEventListener('pointerdown', e => { e.preventDefault(); sId = e.pointerId; s0 = [e.clientX, e.clientY]; stick.setPointerCapture(e.pointerId); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === sId) setStick(e.clientX - s0[0], e.clientY - s0[1]); });
  const sEnd = e => { if (e.pointerId === sId) { sId = null; setStick(0, 0); } };
  stick.addEventListener('pointerup', sEnd); stick.addEventListener('pointercancel', sEnd);

  // right half: drag to look
  const last = new Map();
  look.addEventListener('pointerdown', e => { e.preventDefault(); last.set(e.pointerId, [e.clientX, e.clientY]); look.setPointerCapture(e.pointerId); });
  look.addEventListener('pointermove', e => { const p = last.get(e.pointerId); if (!p) return; const [dx, dy] = lookDelta(e.clientX - p[0], e.clientY - p[1]); I.mouse.dx += dx; I.mouse.dy += dy; last.set(e.pointerId, [e.clientX, e.clientY]); });
  const lEnd = e => last.delete(e.pointerId); look.addEventListener('pointerup', lEnd); look.addEventListener('pointercancel', lEnd);

  const make = (box, [label, key, how]) => {
    const b = el('button', key === 'MOUSE' ? 'fire' : '', label); box.appendChild(b);
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.setPointerCapture(e.pointerId); b.classList.add('on'); press(I, key, true); if (how === 'tap') setTimeout(() => { press(I, key, false); b.classList.remove('on'); }, 120); });
    const up = e => { e.preventDefault(); if (how === 'hold') { press(I, key, false); b.classList.remove('on'); } };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  };
  BUTTONS.forEach(d => make(btns, d)); MORE.forEach(d => make(more, d));
  tog.addEventListener('pointerdown', e => { e.preventDefault(); root.classList.toggle('open'); tog.textContent = root.classList.contains('open') ? 'LESS' : 'MORE'; });
  root.addEventListener('contextmenu', e => e.preventDefault());
}
