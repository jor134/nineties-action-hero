// The headset's own keyboard (Quest): it opens when a text box on the page gets focus, and writes into that box. In You Can't Hide it does;
// in this game (Wonderland) the box stayed empty on Jordan's headset (28 Dec), and nothing here on a computer shows why: the engine
// neither takes the keys, nor the focus, nor does its pause when the session blurs. So: six ways to ask for it, tried from DEV > KEYBOARD
// TEST, with a log of what the browser did; the way that works is kept on the headset (store 'kbWay') and feedback uses it.
export const WAYS = {
  1: 'AS IN YOU CAN\'T HIDE', 2: 'ONLY WHEN THE TRIGGER IS LET GO', 3: 'A BIG VISIBLE BOX', 4: 'A PAGE OF ITS OWN', 5: 'HIDDEN FROM THE ENGINE', 6: 'A MOMENT LATER',
};
export class HeadsetKeys {
  constructor() { this.on = null; }
  // text(words): as they're typed; done(words, raw, log): the keyboard closed ('' if nothing came)
  open(way, start, ses, { text, done, canvas = null }) {
    this.close(); const t0 = Date.now(), log = [], say = s => { if (log.length < 60) log.push((Date.now() - t0) + ' ' + s); }, K = this.on = { way, log, say, ses, text, done, undo: [], want: way !== 6, value: () => K.el.value };
    const W = window, D = document, big = way === 3, box = 'position:fixed;left:0;top:0;border:0;padding:0;' + (big ? 'width:360px;height:60px;font-size:24px;z-index:99999;opacity:1' : 'width:2px;height:2px;opacity:0.01');
    let doc = D;
    if (way === 4) { const f = D.createElement('iframe'); f.style.cssText = 'position:fixed;left:0;top:0;border:0;width:360px;height:80px;opacity:0.01'; D.body.appendChild(f); doc = f.contentDocument; K.frame = f; K.undo.push(() => f.remove()); }
    if (way === 5) { const types = ['keydown', 'keyup', 'keypress', 'focus', 'blur'], stop = e => { if (e.target !== K.el || e.type.startsWith('key')) e.stopImmediatePropagation(); }; for (const t of types) W.addEventListener(t, stop, true); K.undo.push(() => { for (const t of types) W.removeEventListener(t, stop, true); }); }
    if (big && canvas) { const ti = canvas.getAttribute('tabindex'); canvas.removeAttribute('tabindex'); canvas.blur(); K.undo.push(() => { if (ti !== null) canvas.setAttribute('tabindex', ti); }); }
    const el = K.el = doc.createElement(big ? 'input' : 'textarea'); if (big) el.type = 'text'; el.maxLength = 500; el.style.cssText = box; doc.body.appendChild(el); K.undo.push(() => el.remove()); el.value = start || '';
    for (const t of ['focus', 'blur', 'keydown', 'compositionstart', 'compositionend', 'beforeinput', 'change']) el.addEventListener(t, e => say(t + (t === 'keydown' ? ':' + e.keyCode : t === 'beforeinput' ? ':' + e.inputType : '')));
    el.addEventListener('input', () => { say('input:' + el.value.length); text(clean(el.value)); });
    say(`way ${way} session ${ses.visibilityState} page ${D.visibilityState} focus ${D.hasFocus()} features ${[...(ses.enabledFeatures || [])].join('+')}`);
    if (way === 1 || way === 3 || way === 4 || way === 5) this.focus();
  }
  focus() { const K = this.on; if (!K) return; try { if (K.frame) K.frame.contentWindow.focus(); K.el.focus(); } catch (e) { K.say('focus failed ' + e.message); } K.say('asked, active ' + ((document.activeElement || {}).tagName || '-') + ' page focus ' + document.hasFocus()); }
  select() { const K = this.on; if (!K) return; if (K.want) { K.want = false; this.focus(); } else if (K.way === 6 && !K.later) { K.later = true; setTimeout(() => { if (this.on === K) this.focus(); }, 350); } }   // the trigger's release: a user's action
  // the session's visibility changed; back to 'visible' = the keyboard closed. Its words can come a moment later
  visibility(state) {
    const K = this.on; if (!K) return; K.say('session ' + state + ' text ' + K.value().length); if (state !== 'visible' || K.closing) return; K.closing = true; const end = Date.now() + 700;
    const look = () => { if (this.on !== K) return; const raw = K.value(); if (!raw.trim() && Date.now() < end) return setTimeout(look, 100); K.say('closed with ' + raw.length + ' active ' + ((document.activeElement || {}).tagName || '-')); this.close(); K.done(clean(raw).trim(), raw, K.log); }; look();
  }
  close() { const K = this.on; if (!K) return; this.on = null; try { K.el.blur(); } catch (e) { /* gone */ } for (const f of K.undo.reverse()) try { f(); } catch (e) { /* gone */ } }
}
const clean = t => t.replace(/\s*[\r\n]+\s*/g, ' ').trimStart().slice(0, 500);
