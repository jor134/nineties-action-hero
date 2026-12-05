// Web worker for the in-game mesh editor: works out the collapse order once, then answers triangle counts (js/game/mesh-simplify.js,
// copied next to this file by tools/prep-deploy.mjs). Runs off the main thread so the headset keeps its frame rate.
import { prepare, at, weld } from './mesh-simplify.js';
let S = null, I = null;
onmessage = (e) => {
  const m = e.data;
  if (m.t === 'prep') {
    I = weld(m.P, m.UV, m.I, m.part); S = prepare(m.P, I, m.floor || 300, live => postMessage({ t: 'progress', live }));
    postMessage({ t: 'ready', min: S.live[S.live.length - 1], max: S.live[0] });
  } else if (m.t === 'at' && S) {
    const r = at(S, I, m.target), out = r.I.slice();
    postMessage({ t: 'mesh', I: out, keep: r.keep, tris: r.tris, target: m.target }, [out.buffer, r.keep.buffer]);
  }
};
