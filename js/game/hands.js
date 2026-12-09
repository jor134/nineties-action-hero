// Per-hero hand settings from the in-game hand editor (wle/handedit.js), keyed by the hero's rig (chars.js RIGS key).
// Each, all optional:
//   open, fist, grip: [thumb, index, middle, ring, pinky] x 3 joints, radians from straight toward the palm. A hand blends from
//                     open to fist with how far you close it; a hand on a gun takes grip (the trigger finger still follows the
//                     trigger). Missing: the built-in curves (chars.js RELAX / CURL).
//   twist:            per finger, radians: turns the finger's bend axis about its own length (a finger bending sideways)
//   pivot:            per finger, per joint, [along the hand, out of the back of the hand, across] metres: moves where that
//                     joint bends from (a knuckle fitted too far up or down the finger stretches the skin)
//   place:            { kn: [x, y, z] metres, rot: [pitch, yaw, roll] radians }: the hand on the controller (right hand; the left
//                     is mirrored)
//   track:            { pos: [along, back, across] metres, rot: quaternion }: his hand against your tracked wrist under hand
//                     tracking, in the tracked wrist's own frame (the left mirrored); MATCH MY HAND measures it
// BAKED: committed settings (pulled from the server after an EXPORT). HANDSET: what the game uses now = baked, then the server's
// (/api/hands, loaded at start), then this headset's unsaved edits.
export const BAKED = {};
export const HANDSET = {};
export const FINGER_NAMES = ['THUMB', 'INDEX', 'MIDDLE', 'RING', 'PINKY'];
// the built-in curves as tables (chars.js uses the same numbers)
export const DEFAULT_OPEN = [[0.03, 0.05, 0.04], [0.18, 0.3, 0.15], [0.26, 0.38, 0.2], [0.34, 0.45, 0.24], [0.42, 0.52, 0.28]];
export const DEFAULT_FIST = [[0.3, 0.5, 0.4], [1.1, 1.3, 0.8], [1.2, 1.4, 0.85], [1.2, 1.4, 0.85], [1.2, 1.4, 0.85]];
const t3 = a => a.map(r => r.slice());
export function blankHands() {
  return { open: t3(DEFAULT_OPEN), fist: t3(DEFAULT_FIST), grip: null, twist: [0, 0, 0, 0, 0], pivot: [0, 1, 2, 3, 4].map(() => [[0, 0, 0], [0, 0, 0], [0, 0, 0]]), place: { kn: [0, 0, 0], rot: [0, 0, 0] }, track: { pos: [0, 0, 0], rot: [0, 0, 0, 1] } };
}
// a hero's settings, filled out with the defaults (for editing)
export function handsFor(rig) {
  const b = blankHands(), h = HANDSET[rig] || {};
  return { open: h.open ? t3(h.open) : b.open, fist: h.fist ? t3(h.fist) : b.fist, grip: h.grip ? t3(h.grip) : null, twist: (h.twist || b.twist).slice(),
    pivot: h.pivot ? h.pivot.map(f => f.map(j => j.slice())) : b.pivot, place: { kn: ((h.place && h.place.kn) || b.place.kn).slice(), rot: ((h.place && h.place.rot) || b.place.rot).slice() },
    track: { pos: ((h.track && h.track.pos) || b.track.pos).slice(), rot: ((h.track && h.track.rot) || b.track.rot).slice() }, rev: MODEL_REV[rig] || 0 };
}
export function setHands(rig, data) { HANDSET[rig] = data; }
// merge layers: baked < server < local
// A hero's hand settings belong to one build of his model: pivots and placement are measured from his finger joints, so after
// he is rebuilt (rig room joints) the old ones throw his finger pieces apart. MODEL_REV counts each rig's rebuilds; settings
// saved with another rev (none = 0) are left out. Bump a rig here whenever its model is rebuilt.
export const MODEL_REV = { neo: 2, hero_jcdam: 2, hero_mcclane: 1, hero_rambo: 2, hero_t800: 1, hero_predator: 2, hero_cruise: 1, hero_blade: 2, hero_noir: 2 };   // Mixamo re-rigs: neo, jcdam, mcclane, rambo, predator, cruise, noir
const current = (L) => Object.fromEntries(Object.entries(L || {}).filter(([k, v]) => v && (v.rev || 0) === (MODEL_REV[k] || 0)));
export function loadHands(server = {}, local = {}) {
  for (const k of Object.keys(HANDSET)) delete HANDSET[k];
  Object.assign(HANDSET, current(JSON.parse(JSON.stringify(BAKED))), current(server), current(local));
}
loadHands();
