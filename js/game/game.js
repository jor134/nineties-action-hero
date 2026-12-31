// Danger Back: Never Look Back (repo: nineties-action-hero): the whole game, driven by the nah-game component (js/components/nah-game.js).
// Dojo (training + Matrix terminal menu) -> Mission 01: The Dam, solo or up to 3 players co-op.
import { HeadsetKeys, WAYS } from './keyboard.js';
import { Gfx, paint, setActive } from './wle/gfx.js';
import { Input } from './wle/input.js';
import { Sfx, SFX_LIST } from './wle/audio.js';
import { HudBars, MapBoard, MatrixMenu, Panel, TextPanel, MovesBoard } from './wle/ui.js';
import { LodChar } from './wle/lodchar.js';
import { loadHands, HANDSET } from './hands.js';
import { KICK_T } from './wle/chars.js';
import { AnimSet } from './anim.js';
import { Character, RIGS, RIFLE, MG, SHOTGUN, PISTOL, SPISTOL, SUPP_FILE, KNIFE, DEAGLE, SILVER, SWORD, SMG, GRIP_AT, POSE, gunModel, gunPoint, gunDir } from './wle/chars.js';
import { Geo, inSilhouette } from './geo.js';
import { World, Heightfield } from './world.js';
import { Mission, Drill, PHASE, WIRES, MELEE, LEDGE, GRAB_HOLD } from './mission.js';
import { Rag, ragsBusy, CHEST as RAG_CHEST, HEAD as RAG_HEAD } from './ragdoll.js';
import { Gun, WEAPONS } from './weapons.js';
import { hitPerson } from './hits.js';
import { Net, newCode, CODE_CHARS } from './net.js';
import { Raptor } from './wle/raptor.js';
import { Twin } from './twin.js';
import { Crowd } from './crowd.js';
import { PVP_METHODS } from './pvp.js';
import { Abilities, HEROES , heroMoves, lockables, pickLimb } from './heroes.js';
import { Sparring, SPAR } from './spar.js';
import { DOJO, buildDojo, RING } from './levels/dojo.js';
import { applyBake, unpackGeo } from './bake.js';
import { MeshAttribute } from '@wonderlandengine/api';
import { DynRes } from './dynres.js';
// the missions: the map model, its height field, the builder (colliders, objectives, this run's picks), trees to plant
const CAR_NEAR = 35;   // metres: full cars within this of you
const BLD_NEAR = 30;   // metres from a building's centre: its full 3D model within, its picture box beyond
import { LEVELS } from './levels/index.js';   // every mission's map: add a new one there (docs/MAKING_MAPS.md)
import { planBoxes } from './mapplan.js';
import { Progress, START_HEROES, MISSIONS } from './progress.js';
import { makeUnlock } from './unlock.js';
import { Steps } from './steps.js';
import { TREES } from './levels/dam_trees.js';
const ARENA = { full: 3, near: 9, tiny: 14, tinyHeavy: 9, heavy: ['hero_t800', 'hero_blade'], half: 18, third: 32 };   // drawing 16 players (arenaRank): see the arena section. heavy: rigs whose light copy is itself big (47,000 and 26,000 triangles): the smallest one from 9 m, never the detailed one
const SCREEN_HZ = 72;   // pictures a second the game asks the headset for (screenRate)
const ARENA_GUNS = { mg: 'mg', deagle: 'deagle', silver: 'deagle_silver', sword: 'sword', pistol: 'pistol', shotgun: 'shotgun', smg: 'smg', rifleLo: 'rifle_lo' };   // prefab: its light copy (static/assets/models/arena)
const LOD_NEAR = 3, LOD_MAX = 5;   // metres to a pedestal before its full hero shows; how many full heroes at once (18 Dec, Jordan: 5 within 3 m, full)
const NPC_NEAR = 15;              // terrorists and hostages: full detail within this many metres, the light copy beyond
const BANNER_D = 2.0, BANNER_T = 2.0;   // the message banner: metres in front of your eyes, seconds up
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// how far into the splits t s after they start (0..1): down over 0.3 s, held, back up over the last 0.35 s of len (Jean-Claude Dam)
const splitsAmount = (t, len = 1.4) => { if (t === null || t === undefined || !(len > 0) || t < 0 || t > len) return 0; const k = t < 0.3 ? t / 0.3 : t > len - 0.35 ? (len - t) / 0.35 : 1; return k * k * (3 - 2 * k); };
// pieces with baked light get more ambient, so a map stays about as bright as before and only its corners and depths go darker
// (Jordan, 25 Dec, on the dojo: "a little bit darker or dimmer"): 0.92 over the map's mean baked light, tools/bake_map.py prints it
const BAKED_UP = { jungle: 1.35, junglepvp: 1.35, dam: 1.25, city: 1.95, prison: 1.55, futurecity: 1.4, battlefield: 1.4, battlepvp: 1.4, prisonpvp: 1.55, cave: 1.35 };
const GEO_UP = 1.95;   // how much more ambient light the pieces made in code get with their baked light (the Dam's rooms)
const AMBIENT = [0.3, 0.31, 0.34, 1];   // imported materials' ambient light (a level's sky can set its own: the city at night)
const WIRE_X = [-0.07, 0, 0.07];   // the city bombs' three wires (red, blue, yellow) across the front, x in the bomb's frame
const CIVS = ['civ_m1', 'civ_m2', 'civ_m3', 'civ_f1', 'civ_f2', 'cop_m', 'cop_f'];   // You Can't Hide's civilians and police: the city's hostages
import { add, sub, scale, addScaled, norm, cross, dot, dist, distXZ, len, qrot, qmul, qconj, qyaw, qlook, qaxis, qslerp, wrapAngle, forward, right, yawOf, clamp, lerp, rng, segSeg } from './math.js';

// the artists credited in CREDITS.md (their models are in the game), for the CREDITS page
const CREDIT_ARTISTS = ["Mateusz Woliński", "DJMaesen", "Upgrade titan camera man", "qsardor", "Dave Love", "flo-bit", "Comrade1280", "bobeer", "Nerorule", "Aayush.Bhattarai", "Tremolo_1404_", "Sunny khude 3d model", "Vasian-Digital3D", "technical sunny aarti sunil khude", "GekWyd", "Miguelangelo Rosario", "Milin Andrei", "azoz@toji", "~D-Try~", "masterdome", "Next Stop Willoughby", "Myles Zhang", "golukumar", "Smileyhisart", "Blenderust", "kraytay", "britdawgmasterfunk", "00amza", "Duane's Mind", "TÏZZLËMØD3", "Vxcl", "Liam kendall", "Michael Constantine", "ART_LOLL", "heedongq", "MBRODERI2"];
export const HERO = { name: 'JEAN-CLAUDE DAM', tag: '"SPLITS THE GROIN"' };   // one place to rename the hero before a store release
const SNAP = Math.PI / 6, SPEED = 2.6, DESK_EYE = 1.7;
const SPLIT_DROP = 0.85;   // Jean-Claude Dam's splits: how far his view drops (to the floor and back up: viewDrop)
const CROUCH_H = 0.75, CROUCH_DROP = 0.8;   // John Mcellans crouched: how tall he is to walls and ceilings, and how far his view drops (the vents are 0.9 m high)
// You Can't Hide's rig: where the rifle, the pistol and the magazine pouch sit, from the head (-z forward, x to the gun side)
const HOLSTER = { rifle: [0.0, -0.76, -0.2], pistol: [0.24, -0.72, 0.02], pouch: [-0.2, -0.62, -0.16], back: [0.15, -0.14, 0.17] };   // back: West Pipes' sword hilt, over the gun-side shoulder
const store = { get: (k, d) => { try { const v = localStorage.getItem('nah_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('nah_' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };

const SUN_SHADOW = { range: 160, cascades: 3 };   // metres around you that cast sun shadows; cascades (near ones sharper)

// the texture atlas every texture shares (NinetiesActionHero.wlp, Rendering > textureAtlasSize: 16384 px since 13 Dec, was 8192), in M texels
const DOJO_MUSIC = 0.28;   // the dojo music's level (the sounds and voices stay over it)
const DANCE_UP = 0.15;   // a hand this far above the head: the dance's signal (left, held); below it, at the shoulder, the death punch's
const WRIST_Q = [-0.5, 0.5, -0.5, 0.5];   // the wrist panel in the left controller's frame: facing +x (the inner wrist), up toward the fingers
// (20 Dec, Jordan) the screen on the wall beside each hero: black until you grip him, then his moves. Local to the pedestal, turned to
// face you (yaw + pi): x = to your right, y = up, z = out from the wall (the wall's face is 0.8 m behind him, posts stand 5 cm proud)
// (20 Dec, Jordan) each hero's ability film, played on his wall screen when you grip him (then his moves); heroes without one show their moves
// (21 Dec, Jordan) play as a terrorist ("invade"): on for everyone since 22 Dec (Jordan, after the store release);
// false here turns it off for players again (DEV > INVADERS (TEST) then tries it on one headset). mission.js INVADE has the rules
export const INVADE_ON = true;
export const DISCORD = 'https://discord.gg/MDKKxPfyX';   // the Danger Back server (22 Dec), never expires
export const HERO_FILMS = { rambo: 'media/heroes/rambo.mp4', mcclane: 'media/heroes/mcclane.mp4', cruise: 'media/heroes/cruise.mp4', predator: 'media/heroes/predator.mp4', jcvd: 'media/heroes/jcvd.mp4', noir: 'media/heroes/noir.mp4', neo: 'media/heroes/neo.mp4', t800: 'media/heroes/t800.mp4', blade: 'media/heroes/blade.mp4',
  policebot: 'media/heroes/policebot.mp4', raptor: 'media/heroes/raptor.mp4' };   // all nine, and Policebot's and The Rapture's (22 Dec; not released: their pedestals show with DEV open)
export const HERO_SCREEN = { w: 2.0, h: 1.125, x: 1.7, y: 1.6, wallZ: -0.8, depth: 0.1 };   // 16:9, the films' shape (21 Dec, Jordan: no black bars)
export const HELI_SCALE = 1.5, HELI_RPS = [7 / (2 * Math.PI), 30 / (2 * Math.PI)];   // helicopter size; rotor turns per second (main, tail): You Can't Hide's 7 and 30 rad/s
const ATLAS_M = 16384 * 16384 / 1e6;
// each mission's film (static/media), played the first time the mission is loaded in a launch; the rest still to make
// the ending film: once per launch, when the last mission is won, before its end menu
// models that can wait: the city's people, the stand-in heroes, the guns only some heroes hold
const LATER = /^(?:lo_)?(?:civ_|cop_)|^(?:hero|neo|rifle|shotgun|pistol|deagle|silver|knife|sword|smg|pistol_supp)$/;
export const ENDING_FILM = { src: 'media/ending.mp4', after: 'battlefield' };
export const MISSION_FILMS = { jungle: 'media/mission_jungle.mp4', dam: 'media/mission_dam.mp4', city: 'media/mission_city.mp4', prison: 'media/mission_prison.mp4', futurecity: 'media/mission_futurecity.mp4', battlefield: 'media/mission_battlefield.mp4' };

// typed all in capitals on the menu's keyboard: written as sentences
// a shot at someone lying on the ground (a downed player in PvP): a low body along the way he lies
function hitLying(o, d, at, yaw, range) { const f = forward(yaw), a = [at[0] - f[0] * 0.7, at[1] + 0.25, at[2] - f[2] * 0.7], b = [at[0] + f[0] * 0.7, at[1] + 0.25, at[2] + f[2] * 0.7], h = segSeg(o, addScaled(o, d, range), a, b); return h.d < 0.34 ? { t: Math.max(0.01, h.s * range), part: 'body' } : null; }
export const sentences = t => t.toLowerCase().replace(/(^|[.?!]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\bi\b/g, 'I');
export class Game {
  // rig: { player, cam, left, right } objects from the scene (see the .wlp)
  constructor(engine, rig) {
    this.engine = engine; this.rig = rig; this.gfx = new Gfx(engine); this.input = new Input(engine); this.sfx = new Sfx(); this.net = new Net();
    this.opts = { invaders: store.get('invaders', true), invTest: store.get('invTest', false), baked: store.get('baked', true), heroTest: false, vignette: store.get('vignette', false), turn: store.get('turn', 'snap'), hand: 'R', best: store.get('best', null), fit: Object.assign({ d: 0, up: 0, gear: 0, gup: 0 }, store.get('fit', {})) };
    this.opts.counts = store.get('counts', true);   // SETTINGS > PLAY COUNTS (steps.js)
    this.opts.music = store.get('music', true);   // the dojo's music on or off (SETTINGS)
    this.opts.musicVol = Math.max(0, Math.min(100, +store.get('musicVol', 75) || 0));   // (18 Dec, Jordan: a quarter lower, and a slider) its volume, % of DOJO_MUSIC
    this.opts.ped = Object.assign({ tier: 'full', near: LOD_MAX, dist: LOD_NEAR }, store.get('ped2', {}));   // (default FULL, 5 at once, within 3 m: Jordan, 18 Dec; stored as 'ped2' so everyone gets these, not an older choice)   // the dojo's hero pedestals (DEV > PEDESTALS)
    // progression (progress.js): which missions and heroes are open; this headset's player id (its save on the Worker)
    const old = !!store.get('pid');   // this headset ran the game before (until 30 Dec the opening film played at every launch: seen)
    if (store.get('introSeen', null) === null) store.set('introSeen', old);
    this.steps = new Steps(store, () => this.devOk || !this.opts.counts || typeof document === 'undefined', !old);
    this.pid = store.get('pid') || Array.from(crypto.getRandomValues ? crypto.getRandomValues(new Uint8Array(12)) : Array.from({ length: 12 }, () => Math.random() * 256 | 0), b => (b & 255).toString(16).padStart(2, '0')).join(''); store.set('pid', this.pid);
    // the full-game add-on (unlock.js, 17 Dec): asked of Meta at launch; menus, signs and locks refresh once it answers
    this.devOk = !!store.get('devOk', false); Progress.test = () => !!this.opts.heroTest || this.devOk;   // heroes not released yet (DEV open on this headset)
    if (typeof document !== 'undefined') { this.unlock = makeUnlock(store); Progress.paid = Progress.bought = () => this.unlock.full();
      this.unlock.ready.then(() => { if (!this.prog.heroOpen(this.heroId)) this.setHero(START_HEROES[0]); this.platesRefresh(); if (this.mode === 'dojo' && this.menu && this.menu.page === 'main') this.menuMain(); }).catch(() => { }); }
    else this.unlock = null;
    this.prog = new Progress(store.get('progress', null)); this.prog.all = !!store.get('unlockAll', false); this.syncProgress().then(() => this.linkAccount());
    this.heroId = HEROES[store.get('hero')] ? store.get('hero') : START_HEROES[0];
    if (!this.prog.heroOpen(this.heroId)) this.heroId = START_HEROES[0];   // which hero you play (grip one on his pedestal in the dojo)
    this.abil = new Abilities(this.heroId); if (this.body && this.bodyRig !== (this.hero.rig || 'hero') && this.prefabs[this.hero.rig || 'hero']) this.makeBody();   // the hero's special abilities (heroes.js): sprint burst, kick, punches, flight
    this.p = { feet: [0, 0, 2.5], yaw: 0, pitch: 0, hp: 100, alive: true, body: [0, 0, 2.5], stepAcc: 0, revive: 0 };
    this.mode = 'boot'; this.level = null; this.world = new World({ floorY: 0 }); this.mission = null; this.drill = null;
    this.remotes = new Map(); this.fx = []; this.msgs = []; this.netT = 0; this.snapT = 0; this.workAcc = {}; this.kick = 0; this.support = false; this.rackG = null; this.light = false; this.bodyYaw = null; this.heldMag = null; this.paused = false; this.r = rng(Date.now() & 0xffff);
  }

  async boot() {
    const G = this.gfx;
    this.tex = {}; for (const k of ['tatami', 'wood', 'dark', 'shoji', 'sand', 'crate', 'target']) this.tex[k] = G.canvasTexture(paint(k, 256));
    for (const k of ['concrete', 'house', 'floor', 'stone', 'metal', 'rail', 'roof', 'carpaint', 'trim', 'hazard', 'plastic']) this.tex[k] = G.canvasTexture(paint(k, 512));
    this.mat = {
      tatami: G.textured(this.tex.tatami, 'tatami'), wood: G.textured(this.tex.wood, 'wood'), dark: G.textured(this.tex.dark, 'dark'), shoji: G.textured(this.tex.shoji, 'shoji'),
      sand: G.textured(this.tex.sand, 'sand'), crate: G.textured(this.tex.crate, 'crate'), concrete: G.textured(this.tex.concrete, 'concrete', [1, 1, 1, 1], { shine: 0.08, gloss: 14 }), house: G.textured(this.tex.house, 'house', [1, 1, 1, 1], { shine: 0.1, gloss: 16 }),
      floor: G.textured(this.tex.floor, 'floor', [1, 1, 1, 1], { shine: 0.28, gloss: 30 }),   // sealed concrete floor
      roof: G.textured(this.tex.roof, 'roof'), metal: G.textured(this.tex.metal, 'metal', [1, 1, 1, 1], { shine: 0.6, gloss: 48 }), screen: G.glow([0.1, 0.6, 0.25, 1]),
      lz: G.textured(this.tex.hazard, 'lz', [1, 1, 1, 1], { shine: 0.2, gloss: 20 }), rail: G.textured(this.tex.rail, 'rail', [1, 1, 1, 1], { shine: 0.45, gloss: 36 }),
      trim: G.textured(this.tex.trim, 'trim', [1, 1, 1, 1], { shine: 0.3, gloss: 28 }), red: G.textured(this.tex.carpaint, 'carpaint', [1, 1, 1, 1], { shine: 0.75, gloss: 80 }),   // car paint
      stone: G.textured(this.tex.stone, 'stone'),
      yellow: G.textured(this.tex.metal, 'paint-yellow', [1, 0.78, 0.12, 1], { shine: 0.5, gloss: 40 }), blue: G.textured(this.tex.metal, 'paint-blue', [0.22, 0.38, 0.78, 1], { shine: 0.45, gloss: 36 }),   // dam storage and machinery
      green: G.textured(this.tex.metal, 'paint-green', [0.32, 0.52, 0.36, 1], { shine: 0.4, gloss: 30 }), orange: G.textured(this.tex.metal, 'paint-orange', [1, 0.42, 0.08, 1], { shine: 0.4, gloss: 30 }),
      target: G.textured(this.tex.target, 'target'), tracer: G.glow([1, 0.85, 0.4, 1]), flash: G.glow([1, 0.75, 0.3, 1]), laser: G.glow([0.2, 1, 0.4, 1]), dot: G.glow([1, 0.12, 0.06, 1]), lens: G.glow([1, 0.97, 0.85, 1]),
      lamp: G.glow([1, 0.96, 0.86, 1]), ledR: G.glow([1, 0.05, 0.05, 1]), ledG: G.glow([0.1, 1, 0.3, 1]), charge: G.textured(this.tex.plastic, 'charge', [1, 1, 1, 1], { shine: 0.35, gloss: 40 }), wire0: G.glow([0.95, 0.08, 0.06, 1]), wire1: G.glow([0.1, 0.3, 1, 1]), wire2: G.glow([1, 0.85, 0.05, 1]), mag: G.color([0.1, 0.1, 0.1, 1]), puff: G.color([0.6, 0.58, 0.55, 1]),
    };
    const files = { hero: RIGS.hero.file, neo: RIGS.neo.file, [this.hero.rig]: RIGS[this.hero.rig] ? RIGS[this.hero.rig].file : RIGS.hero.file, thug: RIGS.thug.file, gunman: RIGS.gunman.file, boss: RIGS.boss.file, hostage: RIGS.hostage.file, lo_thug: 'assets/models/lo/thug.glb', lo_gunman: 'assets/models/lo/gunman.glb', rifleFar: 'assets/models/rifle_far.glb', lo_boss: 'assets/models/lo/boss.glb', lo_hostage: 'assets/models/lo/hostage.glb', bomb: 'assets/models/bomb.glb', ...Object.fromEntries(CIVS.flatMap(k => [[k, RIGS[k].file], ['lo_' + k, 'assets/models/lo/' + k + '.glb']])), rifle: RIFLE.file, rifleLo: 'assets/models/rifle_lo.glb', rifleMag: 'assets/models/rifle_mag.glb', mg: 'assets/models/mg.glb', shotgun: SHOTGUN.file, cars: 'assets/models/cars.glb', cars_lo: 'assets/models/cars_lo.glb', trees: 'assets/models/trees.glb', pineLow: 'assets/models/pine_lowpoly.glb', pistol: PISTOL.file, deagle: DEAGLE.file, silver: SILVER.file, knife: KNIFE.file, sword: SWORD.file, smg: SMG.file, pistol_supp: SUPP_FILE, heli: 'assets/models/heli.glb' };
    this.prefabs = {};
    // every model loaded, for the texture atlas readout (texels.json: tools/texel_table.py)
    this.loadedFiles = new Set(); if (this.engine.loadGLTF && !this.engine._counted) { const lg = this.engine.loadGLTF.bind(this.engine); this.engine.loadGLTF = async (f, ...a) => { const r = await lg(f, ...a); this.loadedFiles.add(f); return r; }; this.engine._counted = true; }
    fetch('assets/texels.json').then(r => r.json()).then(t => { this.texels = t; }).catch(() => { this.texels = null; });
    // (30 Dec: a new player waited for all 42 MB of these, then 54 MB more of heroes and film) now only what you stand in the dojo with
    // comes first; the rest follows behind the menu (loadRest), and a mission waits for what it needs (needModels)
    this.files = files; this.modelP = {}; this.steps.start();
    await this.needModels([this.hero.rig || 'hero', 'thug', ...this.heroGuns()]);
    // walk / run / crouch / death clips for every character (Mixamo Pro Rifle Pack, tools/anim_bake.py); without them: the old gait
    try { const r = await fetch('assets/anim/rifle.json'); Character.ANIM = new AnimSet(JSON.parse(new TextDecoder().decode(await r.arrayBuffer()))); } catch (e) { console.warn('animation clips', e); }
    this.sfx.load(SFX_LIST); this.dynres = new DynRes();
    // the player's guns and body
    this.guns = { rifle: new Gun('rifle', this.hero.primary), pistol: new Gun('pistol', this.sideGunId()) }; this.gunId = this.hasSlot('rifle') ? 'rifle' : 'pistol';
    this.gunObj = { rifle: this.longModel(), pistol: this.sideModel() }; this.dual = null; this.makeDual();   // starting as Castor: his second pistol too
    this.body = null; this.makeBody();
    this.magObj = G.draw(null, new Geo().box([-0.017, -0.11, -0.035], [0.017, 0, 0.035], 1), this.mat.mag, 'held-mag'); setActive(this.magObj, false);   // pistol magazine
    // the rifle's magazine is its own piece (tools/split_mag.py, as You Can't Hide): hidden in the gun once dropped, a loose copy for
    // the one in your hand and the ones falling to the floor
    this.rifleMagNode = this.gunObj.rifle.findByNameRecursive ? (this.gunObj.rifle.findByNameRecursive('rifle-mag')[0] || null) : null;
    this.looseMag = () => { const o = G.node(null, 'loose-mag'); if (this.prefabs.rifleMag) { const i = this.engine.scene.instantiate(this.prefabs.rifleMag).root; i.parent = o; } this.needTune = true; return o; };
    this.heldRifleMag = this.looseMag(); setActive(this.heldRifleMag, false); this.drops = [];
    this.laser = G.draw(null, new Geo().box([-0.003, -0.003, -1], [0.003, 0.003, 0], 1), this.mat.laser, 'laser'); setActive(this.laser, false);
    // handling: the grab-zone marker and its name, the weapon light, the red dot (sized per metre of distance: ring and centre dot)
    this.zoneMark = G.draw(null, new Geo().box([-0.012, -0.012, -0.012], [0.012, 0.012, 0.012], 1), this.mat.laser, 'zone'); setActive(this.zoneMark, false);
    this.zoneTag = new TextPanel(G, null, 0.2, 0.04, 256, 'zone-tag'); this.zoneTag.show(false);
    // weapon light: the lens lights up. No light is cast: adding a light from code made Wonderland drop the sun and dim the dojo
    // lamps (checked in the editor preview), and spot lights draw nothing with this project's pipelines.
    this.lens = G.draw(null, new Geo().box([-0.013, -0.013, -0.004], [0.013, 0.013, 0.002], 1), this.mat.lens, 'weapon-light-lens'); setActive(this.lens, false);
    // one red dot per eye (sized per metre of distance: ring and centre dot), see reticleTick
    this.reticles = [0, 1].map(i => { const r = G.draw(null, new Geo().ring([0, 0, 0], 0.0072, 0.0094, 40).ring([0, 0, 0], 0.0003, 0.0034, 16), this.mat.dot, 'red-dot-' + i); setActive(r, false); return r; });
    this.reticle = this.reticles[0];
    // UI
    this.keys = new HeadsetKeys();
    this.menu = new MatrixMenu(G, null, DOJO.menu.w, DOJO.menu.h);
    this.wrist = new TextPanel(G, null, 0.19, 0.11, 512, 'wrist');   // up to 5 lines: mission, objectives, gun, abilities, cool-downs
    this.banner = new TextPanel(G, null, 1.3, 0.16, 1024, 'banner'); this.banner.show(false);
    this.label = new TextPanel(G, null, 0.5, 0.12, 512, 'label'); this.label.show(false);
    this.movesBoard = new MovesBoard(G, null); this.movesBoard.show(false); this.mapBoard = new MapBoard(G, null); this.mapBoard.show(false); this.hudBars = new HudBars(G, null); this.hudBars.show(false);
    // per-hero hand settings (hands.js): committed ones, then the server's (the hand editor's EXPORT), then this headset's SAVE
    this.store = store; loadHands({}, store.get('handsLocal', {}));
    fetch('/api/hands').then(r => r.ok ? r.json() : null).then(j => { if (j && j.heroes) loadHands(j.heroes, store.get('handsLocal', {})); }).catch(() => { /* offline or no server: the committed hands */ });   // the hero's moves, shown when you pick him (and from the menus)
    // pools for shots
    const tracerGeo = this.gfx.mesh(new Geo().box([-0.004, -0.004, -1], [0.004, 0.004, 0], 1).finish()), puffGeo = this.gfx.mesh(new Geo().box([-0.04, -0.04, -0.04], [0.04, 0.04, 0.04], 1).finish()), flashGeo = this.gfx.mesh(new Geo().box([-0.035, -0.035, -0.06], [0.035, 0.035, 0.02], 1).finish());
    const pool = (n, mesh, mat) => Array.from({ length: n }, () => { const o = this.gfx.node(null, 'fx'); o.addComponent('mesh', { mesh, material: mat }); setActive(o, false); return { o, t: 0 }; });
    this.pools = { tracer: pool(16, tracerGeo, this.mat.tracer), puff: pool(16, puffGeo, this.mat.puff), flash: pool(8, flashGeo, this.mat.flash), smoke: this.smokePool(16) };
    // XR: stand on the real floor
    this.engine.onXRSessionStart.add(() => {
      this.sfx.unlock(); const xr = this.engine.xr; let s = null;
      try { s = xr.referenceSpaceForType('local-floor'); } catch (e) { s = null; }
      // fixed foveated rendering: the edges of each eye drawn at lower resolution (Quest; the GPU was the limit at 100%). Wonderland
      // renders into a WebXR projection layer (engine.xr.baseLayer); the session's render state is only the fallback.
      try { const rs = xr.session && xr.session.renderState, L = xr.baseLayer || (rs && (rs.baseLayer || (rs.layers && rs.layers[0]))); if (L && 'fixedFoveation' in L) { L.fixedFoveation = 1; this.foveation = L.fixedFoveation; } } catch (e) { /* not supported */ }
      // dynamic resolution (dynres.js): the drawn part of each eye shrinks when frames run late
      try { this.dynres.install(); const fr = xr.session && xr.session.frameRate; if (fr) this.dynres.setRate(fr); } catch (e) { console.warn('dynamic resolution', e); }
      if (s) { xr.currentReferenceSpace = s; this.input.floorOffset = 0; } else this.input.floorOffset = 1.6;   // 'local' starts at head height
      try { const ses = xr.session; ses.addEventListener('select', () => { this.keys.select(); this.linkSelect(); }); ses.addEventListener('visibilitychange', e => this.keys.visibility(e.session.visibilityState)); } catch (e) { /* no session events */ }   // the feedback keyboard
    });
    if (typeof window !== 'undefined') window.addEventListener('pointerdown', () => this.sfx.unlock(), { once: false });
    this.netHandlers();
    this.enterDojo();
    this.heroesLoaded = this.loadRest();   // everything else, in the background
    Promise.resolve(this.heroesLoaded).catch(() => { }).then(() => { this.heroesDone = true; });
  }
  // ---------- the models, in the order a player needs them (30 Dec) ----------
  getModel(k) { const f = this.files[k]; return this.modelP[k] || (this.modelP[k] = !f || this.prefabs[k] ? Promise.resolve() : (async () => { try { this.prefabs[k] = await this.engine.loadGLTF(f); this.needTune = true; } catch (e) { console.error('model failed', f, e); } })()); }
  needModels(keys = Object.keys(this.files)) { return Promise.all([...new Set(keys)].map(k => this.getModel(k))); }
  // what a hero holds: his long gun and sidearm by their file keys (longSpec, sideSpec), a second gun if he has one
  heroGuns(H = this.hero) { return [{ mg: 'mg', shotgun: 'shotgun', sword: 'sword' }[H.primary] || (H.primary === 'none' && !H.killRounds ? null : 'rifle'), 'rifleMag', ({ knife: ['knife'], deagle: ['deagle'], silver: ['silver'], smg: ['smg'], spistol: ['pistol', 'pistol_supp'], none: [] }[H.sidearm] || ['pistol']), H.dual === 'smg' ? 'smg' : null].flat().filter(Boolean); }
  // the Jungle, alone: a new player's first map needs none of the city's people or the other heroes' guns
  missionModels(level) { return level === 'jungle' && !this.net.online && !this.mp ? Object.keys(this.files).filter(k => !LATER.test(k) || this.heroGuns().includes(k)) : Object.keys(this.files); }
  // a hero picked before his guns were in: handed to him when they are
  gunsLater() {
    const id = this.heroId, miss = this.heroGuns().filter(k => this.files && this.files[k] && !this.prefabs[k]); if (!miss.length) return;
    this.needModels(miss).then(() => { if (this.heroId === id && this.gunObj && this.gunObj.rifle && this.mode === 'dojo' && miss.some(k => this.prefabs[k])) { this.swapLongGun(); this.swapSidearm(); } });
  }
  gunsLack() { const n = o => !!(o && o.children && o.children[0] && !o.children[0].children.length); return !!this.gunObj && ((this.hasSlot('rifle') && n(this.gunObj.rifle)) || (this.hasSlot('pistol') && n(this.gunObj.pistol))); }
  // nothing downloads behind a mission, its loading or a film (it would slow them); PvP and the frame test need every hero, so there it goes on
  async quiet() { while (!((this.mode === 'dojo' && !this.introOn()) || this.mp || this.arena || this.net.online)) await new Promise(r => setTimeout(r, 200)); }
  async loadRest() {
    const later = Object.keys(this.files).filter(k => LATER.test(k)); await this.needModels(Object.keys(this.files).filter(k => !later.includes(k)));
    await this.loadLightHeroes();
    for (const k of later) { await this.quiet(); await this.getModel(k); }
    for (const [, r] of this.remotes || []) if (r.show && this.mode === 'dojo') this.dropRemoteVisual(r);   // a friend who came in before his gun did: drawn again with it
    // the Jungle's map into the headset's own cache before a new player asks for it
    if (typeof document !== 'undefined' && !this.prog.done.has('jungle')) { await this.quiet(); this.mapAhead = fetch(LEVELS.jungle.L.terrain).then(r => r.blob()).catch(() => { }); await this.mapAhead; this.mapAhead = null; }
    await this.loadHeroes();
  }

  // ---------- levels ----------
  clearLevel() {
    this.arenaEnd();
    this.twinDrop(); this.corpses = [];
    this.rags = new Set(); this.barrage = null; this.skyMats = [];
    for (const h of this.levelLoops || []) h.stop(); this.levelLoops = [];
    if (this.music) { this.music.stop(); this.music = null; }
    this.cityLamps = null; this.lods = [];
    if (this.thermalOn) this.thermal(false);   // heat vision off between levels: it kept the last level's sky and haze to put back (the jungle came back night-blue)
    if (this.morphFrom) { const b = this.morphFrom; this.morphFrom = null; this.setHero(b, true); this.morphCool = 0; }   // a new level: Castor back to himself
    if (this.movesBoard) this.movesBoard.show(false); this.heroFilmEnd(); this.heroScreenOn = null; this.heroScreen = null;   // the wall screen (and any film on it) goes with the dojo
    for (const r of this.remotes.values()) this.dropRemoteVisual(r);
    if (this.levelRoot) this.levelRoot.destroy();
    this.levelRoot = this.gfx.node(null, 'level'); this.chars = []; this.mission = null; this.drill = null; this.charges = []; this.heli = null; this.hostageChars = []; this.enemyChars = [];
  }
  // A map's textures take a big share of the one texture atlas every texture shares (67 M texels). They're freed when you leave
  // for the dojo or another map (Texture.destroy gives the space back: measured on the real runtime, 12 Downtown loads with no
  // overflow), so the atlas only has to hold one map at a time. Replaying the same map keeps it loaded.
  noteMapTex(root) {
    this.mapTex = this.mapTex || new Set();
    const walk = o => { for (const m of o.getComponents('mesh')) { const mt = m.material; if (!mt) continue; for (const k of ['diffuseTexture', 'albedoTexture', 'flatTexture', 'emissiveTexture']) { try { const t = mt[k]; if (t && typeof t.destroy === 'function') this.mapTex.add(t); } catch (e) { /* not this pipeline's */ } } } o.children.forEach(walk); };
    walk(root);
  }
  // a downed friend, animated (chars.js downAnim): he falls, then crawls the way he's moving (his body's position from his pose),
  // the clip played as fast as he goes, held when he stops; turned towards where he's going at up to 3 rad/s
  downCrawl(r, c, feetY, y, dt) {
    const S = Character.ANIM; if (!c || !c.downAnim || !S || !S.has('crawling') || !c.A) return false;
    const b = r.pose.b, prev = r.crawlAt || b, dx = b[0] - prev[0], dz = b[2] - prev[2], v = Math.min(3, Math.hypot(dx, dz) / Math.max(dt, 1e-3));
    r.crawlAt = b.slice(); r.crawlV = (r.crawlV || 0) + (v - (r.crawlV || 0)) * Math.min(1, dt * 6);
    if (r.crawlYaw === undefined) r.crawlYaw = y;
    if (v > 0.05) { let d = yawOf([dx, 0, dz]) - r.crawlYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); r.crawlYaw += clamp(d, -3 * dt, 3 * dt); }
    const m = S.clips.crawling.mag * c.A.hipH; r.crawlCT = (r.crawlCT || 0) + (r.crawlV > 0.08 ? dt * r.crawlV / Math.max(0.05, m) : 0);
    const gy = this.world ? this.world.ground(b[0], b[2], b[1] + 1) : feetY;
    c.place([b[0], Number.isFinite(gy) ? gy : feetY, b[2]], r.crawlYaw);
    return c.downAnim(r.downT, r.crawlCT);
  }
  // a downed friend crawls (0.4 m/s on his side): his body on the ground follows him, dragged along by the chest, so the beacon and
  // the place to revive him go where he goes. Still for 0.6 s: let go, and the body settles where it lies.
  crawlDrag(r, feetY, dt) {
    const b = r.pose.b, h = r.rag.get(0), gap = Math.hypot(b[0] - h[0], b[2] - h[2]);
    if (gap > 0.35) r.crawlT = 0.6; else if (r.crawlT > 0) r.crawlT -= dt;
    if (!(r.crawlT > 0)) { if (r.crawlPin) { r.rag.setPin(null); r.crawlPin = null; } return; }
    const gy = this.world ? this.world.ground(b[0], b[2], b[1] + 1) : feetY, to = [b[0], (Number.isFinite(gy) ? gy : feetY) + 0.16, b[2]];
    if (!r.crawlPin) r.crawlPin = r.rag.get(RAG_CHEST);
    const d = sub(to, r.crawlPin), L = Math.hypot(d[0], d[1], d[2]), mv = Math.min(L, 1.2 * dt);
    if (L > 1e-4) r.crawlPin = addScaled(r.crawlPin, d, mv / L);
    r.rag.setPin(r.crawlPin);
  }
  // a downed teammate's beacon: a ring on the ground round his body and a 6 m pillar of light over it, unlit and fog-free so it shows
  // across the map; pulses gently. Where his body is (the ragdoll's hips once he's fallen), not where his head is in his room
  downBeacon(r, down, feetY, dt) {
    if (r.beacon && r.beaconRoot !== this.levelRoot) r.beacon = null;   // the level was rebuilt
    if (!down) { if (r.beacon) setActive(r.beacon, false); return; }
    if (!r.beacon) {
      if (!this.beaconMat) { this.beaconMat = this.gfx.glow([1.0, 0.28, 0.12, 1]); if (this.beaconMat && this.fog) Gfx.set(this.beaconMat, 'fogColor', [0, 0, 0, 0]); }
      const g = new Geo(), N = 16; for (let k = 0; k < N; k++) { const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2, R0 = 1.1, cx = Math.cos((a0 + a1) / 2) * R0, cz = Math.sin((a0 + a1) / 2) * R0, L = R0 * (a1 - a0) / 2 + 0.03;
        const t = [-Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2)]; g.box([cx - Math.abs(t[0]) * L - 0.05, 0.02, cz - Math.abs(t[1]) * L - 0.05], [cx + Math.abs(t[0]) * L + 0.05, 0.06, cz + Math.abs(t[1]) * L + 0.05], 1); }
      g.box([-0.07, 0, -0.07], [0.07, 6, 0.07], 1);
      r.beacon = this.gfx.node(this.levelRoot, 'down-beacon'); r.beaconRoot = this.levelRoot; this.gfx.draw(r.beacon, g, this.beaconMat, 'down-beacon-mesh');
    }
    setActive(r.beacon, true); r.beaconT = (r.beaconT || 0) + dt;
    const hp = r.rag ? r.rag.get(0) : r.pose.b, gy = this.world ? this.world.ground(hp[0], hp[2], hp[1] + 1) : feetY;
    r.beacon.setPositionWorld([hp[0], Number.isFinite(gy) ? gy : feetY, hp[2]]); const s = 1 + 0.12 * Math.sin(r.beaconT * 4); r.beacon.setScalingLocal([s, 1, s]);
    // (18 Dec, from Jordan's footage) right beside him, reviving, the pillar and ring filled the view as big red slabs: hidden within
    // 2.5 m (the REVIVE label over him stays)
    { const h = this.headWorld(); if (Math.hypot(h[0] - hp[0], h[2] - hp[2]) < 2.5) setActive(r.beacon, false); }
  }
  // Every full hero someone tried in the dojo stayed in the texture atlas (1.2 M texels each); try them all and the city's
  // buildings, then any hero loaded after, came up with no textures (beige). Before a mission, free every full hero but your
  // own (and his face, if Castor borrowed one): friends are drawn from the mid copies already loaded for the pedestals.
  dropIdleHeroes() {
    const keep = new Set([this.hero.rig, this.bodyRig, 'neo', ...[...(this.remotes || new Map()).values()].map(r => r.pose && HEROES[r.pose.hk] && HEROES[r.pose.hk].rig)].filter(Boolean)), drop = [];   // Neo: loaded at start, kept (his rig is his own); friends' heroes: what they look like to you
    for (const H of Object.values(HEROES)) if (H.rig && H.rig !== 'hero' && !keep.has(H.rig) && this.prefabs[H.rig] && RIGS[H.rig]) drop.push(H.rig);
    if (!drop.length) return;
    const pfs = new Set(drop.map(r => this.prefabs[r]));
    for (const D of this.displays || []) if (D.hi && pfs.has(D.hiPf)) { if (D.c === D.hi) D.c = null; D.hi.root.destroy(); D.hi = null; D.hiPf = null; }   // a FULL pedestal (DEV)
    this.dropPrefabs(drop);
    for (const r of drop) { if (this.heroLoading) this.heroLoading.delete(r); if (this.loadedFiles) this.loadedFiles.delete(RIGS[r].file); }
  }
  // free loaded prefabs that were never placed: their textures (found on a throwaway copy) and the prefabs themselves
  dropPrefabs(keys) {
    for (const k of keys) {
      const pf = this.prefabs[k]; if (!pf) continue; delete this.prefabs[k];
      try { const t = new Set(), keep = this.mapTex; this.mapTex = t; const inst = this.engine.scene.instantiate(pf).root; this.noteMapTex(inst); inst.destroy(); this.mapTex = keep; for (const x of t) { try { x.destroy(); } catch (e) { /* gone */ } } } catch (e) { /* nothing placed */ }
      try { if (pf.destroy) pf.destroy(); } catch (e) { /* older runtime */ }
    }
  }
  dropMap() {
    if (!this.mapLevel) return;
    this.dropPrefabs((this.mapModels || []).filter(k => k !== this.hero.rig && k !== this.bodyRig)); this.mapModels = [];   // (the Battlefield's GP-T800 is your own hero if you're playing him: he stays)
    for (const [k, m] of this.bakedMats || []) if (m) { if (this.ambTuned) this.ambTuned.delete(m._index !== undefined ? m._index : m); try { if (m.destroy) m.destroy(); } catch (e) { /* older runtime */ } } this.bakedMats = null;   // the copies with baked light
    this.farMat = null; this.decalMats = null;   // they hold the last map's textures, freed below: a second visit to the Dam showed a menu sign for its mountains (found 26 Dec)
    for (const t of this.mapTex || []) { try { t.destroy(); } catch (e) { /* already gone */ } }
    for (const k of this.mapKeys || []) { const pf = this.prefabs[k]; delete this.prefabs[k]; try { if (pf && pf.destroy) pf.destroy(); } catch (e) { /* older runtime */ } }
    for (const f of this.mapFiles || []) if (this.loadedFiles) this.loadedFiles.delete(f);   // the atlas readout: no longer loaded
    this.mapTex = new Set(); this.mapKeys = []; this.mapFiles = []; this.mapLevel = null; this.mapRoot = null;
  }
  // a map's pieces made in code; with the light baked for them (D.geoLight, js/game/bake.js unpackGeo) drawn with it, else as they are
  drawGeo(G, matFor, light = null) {
    let B = null; if (light && this.opts.baked !== false) { try { B = unpackGeo(G, light); } catch (e) { console.warn('baked rooms', e); } if (!B) console.warn('baked rooms: made for other pieces (python3 tools/bake_map.py ' + this.levelId + '_geo)'); }
    for (const [k, g] of Object.entries(G)) if (g.count) { const src = matFor(k) || this.mat.concrete, mat = B && B[k] && this.geoMat(src), mesh = mat && this.gfx.mesh(B[k]); this.gfx.draw(this.levelRoot, mesh || g, mesh ? mat : src, k); }
  }
  geoMat(src) {   // a material that also draws the baked light (it goes with the map: dropMap); brighter, as the baked light only takes away
    const C = this.bakedMats = this.bakedMats || new Map(), key = m => m._index !== undefined ? m._index : m; for (const b of C.values()) if (b && key(b) === key(src)) return src;   // a map's own, swapped already
    if (!C.has(key(src))) { const m = this.gfx.bakedLit(src), a = src.ambientColor || [0.45, 0.45, 0.45]; if (m) Gfx.set(m, 'ambientColor', [a[0] * GEO_UP, a[1] * GEO_UP, a[2] * GEO_UP, 1]); C.set(key(src), m); } return C.get(key(src));
  }
  // the dojo's music: the trailer's synthwave track (absounds, 80s Super Hero Retro Synthwave, Pixabay), quietly under everything,
  // turned down while someone dances (Jean-Claude Dam's dance plays the club's track) - Jordan, 15 Dec
  musicGain() { return DOJO_MUSIC * (this.opts.musicVol ?? 75) / 100; }   // SETTINGS > MUSIC - / +
  dojoMusic() {
    if (!this.opts.music) return;
    this.sfx.load(['dojo_music']).then(() => { if (this.mode === 'dojo' && !this.music && this.opts.music) { this.music = this.sfx.bgLoop('dojo_music', this.musicGain()); this.musicDuck = false; } }).catch(() => {});
  }
  // the dojo's walls and floors, with the light baked in (for everyone since 25 Dec) or lit by the lamps (live: DEV > BAKED LIGHT off). Both are kept once drawn, so the switch is instant; anything missing (file, pipeline, point colours) leaves the live ones
  // baked light can't lift a surface past its own picture, so the floor's are painted lighter for it (Jordan, 25 Dec: "a little bit darker or dimmer")
  bakeTex(k) {
    const up = { wood: 0.5, tatami: 0.3, dark: 0.4, stone: 0.35 }[k]; if (!up) return null; const B = this.bakeTexs = this.bakeTexs || {}; if (k in B) return B[k];
    try { const c = paint(k, 256), g = c.getContext('2d'); g.globalCompositeOperation = 'lighter'; g.globalAlpha = up; g.drawImage(c, 0, 0); B[k] = this.gfx.canvasTexture(c); } catch (e) { B[k] = null; } return B[k];
  }
  dojoLight() {
    const W = this.dojoWalls, want = this.opts.baked !== false;
    if (want && !W.baked && !this.bakeBad) {
      if (!this.bakeBuf) { if (!this.bakeLoad) this.bakeLoad = fetch('assets/dojo_light.bin').then(r => { if (r.ok === false) throw new Error('dojo light ' + r.status); return r.arrayBuffer(); }).then(b => { this.bakeBuf = b; }).catch(e => { this.bakeBad = 'NO LIGHT FILE'; console.warn('baked light', e); }).then(() => { this.bakeLoad = null; if (this.mode === 'dojo') { this.dojoLight(); if (this.menu.page === 'dev') this.menuDev(); } }); }
      else {
        const b = applyBake(this.dojoGeo, this.bakeBuf), TX = { red: 'carpaint' }, set = []; if (!b) this.bakeBad = 'LIGHT FILE IS OUT OF DATE';
        else for (const [k, g] of Object.entries(b.meshes)) { const mat = this.gfx.baked(this.bakeTex(k) || this.tex[TX[k] || k], 'baked-' + k), mesh = mat && this.gfx.mesh(g); if (!mesh) { this.bakeBad = mat ? 'NO POINT COLOURS IN THIS BUILD' : 'NOT IN THIS BUILD'; break; } set.push([mesh, mat, k]); }
        if (!this.bakeBad) W.baked = set.map(([mesh, mat, k]) => this.gfx.draw(this.levelRoot, mesh, mat, 'baked-' + k));
      }
    }
    const on = want && !!W.baked; if (!on && !W.live) W.live = Object.entries(this.dojoGeo).filter(([, g]) => g.count).map(([k, g]) => this.gfx.draw(this.levelRoot, g, this.mat[k] || this.mat.concrete, k));
    for (const o of W.live || []) setActive(o, !on); for (const o of W.baked || []) setActive(o, on);
  }
  // a map's own light (tools/bake_map.py: a colour on every point): its pieces swap to copies of their materials that draw it. Right
  // after a part of the map is put in the scene, before anything else looks at its materials; the copies go with the map (dropMap)
  bakeMats(root) {
    if (this.opts.baked === false) return; const C = this.bakedMats = this.bakedMats || new Map();
    const walk = o => {
      for (const m of o.getComponents('mesh')) {
        let has = false; try { has = !!(m.mesh && m.mesh.attribute(MeshAttribute.Color)); } catch (e) { /* no such attribute */ } const src = m.material; if (!has || !src) continue;
        const k = src._index !== undefined ? src._index : src; if (!C.has(k)) C.set(k, this.gfx.bakedLit(src)); const b = C.get(k); if (b) m.material = b;
      }
      o.children.forEach(walk);
    }; walk(root);
  }
  enterDojo() {
    this.rifleFound = false; this.dpGunsFound = false; this.dpVictim = null; this.pool = this.hero.pool || 0; this.crouched = false;
    this.clearLevel(); this.dropMap(); this.mode = 'dojo'; this.paused = false; this.roomInfo(); this.menuHeld = false; this.dojoMusic();
    this.world = new World({ floorY: 0 }); const L = buildDojo(this.world); this.dummies = L.dummies || [];
    this.dojoGeo = L.geo; this.dojoWalls = {}; this.dojoLight();
    this.engine.scene.clearColor = DOJO.sky; this.levelSky = DOJO.sky.slice(); this.sunShadows(false);
    for (const p of DOJO.lights) { const o = this.gfx.node(this.levelRoot, 'lamp'); o.setPositionWorld(p); const l = o.addComponent('light', { lightType: 0 }); if (l) { l.intensity = 1.9; l.color = [1, 0.9, 0.75]; } }   // 3 bleached the tatami, the guns and your hands white near the lamps
    const m = DOJO.menu; this.menu.show(true); this.menu.place(m.pos, Math.PI / 2); this.menuMain();
    // every hero on his pedestal in the wings, holding a rifle at the ready, his name over him; a sign over each wing's doorway
    this.displays = []; this.plates = new Map(); this.heroScreens = new Map();
    this.heroScreen = new MovesBoard(this.gfx, this.levelRoot, HERO_SCREEN.w - 0.06, HERO_SCREEN.h - 0.06, 'hero-screen'); this.heroScreen.show(false); this.heroScreenOn = null;   // one texture for all nine
    this.addDisplays(); if (this.devOk && this.heroesDone) this.testHeroes();   // (after a mission: their models were freed)
    this.display = this.displays[0] ? this.displays[0].c : null;
    for (const w of DOJO.wings) { const sg = new TextPanel(this.gfx, this.levelRoot, 2.6, 0.4, 1024, 'wing-sign', 'wing-sign:' + w.side + ':' + w.title), yaw = w.side === 'east' ? -Math.PI / 2 : w.side === 'west' ? Math.PI / 2 : Math.PI;
      const off = w.side === 'east' ? [-0.9, 0] : w.side === 'west' ? [0.9, 0] : [0, -0.9]; sg.place([w.sign[0] + off[0], 4.7, w.sign[1] + off[1]], yaw); sg.set([w.title], { center: true }); sg.flush(); }
    // the ring: a sparring partner, and a score board over the ring's north side facing the hall
    this.spar = new Sparring(RING); this.pvp = { you: 0, them: 0 };
    const sk = this.prefabs.thug ? 'thug' : null; this.sparChar = sk ? new Character(this.gfx, this.prefabs[sk], sk, this.levelRoot) : null;
    // HOW TO FIGHT: a four-sided sign hung over the middle of the ring, one face to each side, with your hero's punch, kick and
    // grab (heroMoves: his own words and numbers). The four faces share one texture (the Panel key), drawn once per hero
    { const y = RING.h + 2.2 + 0.78, d = 1.12,   // its bottom edge 2.2 m over the mat: just over the heads (Jordan: lower)
      fr = this.gfx.node(this.levelRoot, 'ring-howto'); this.ringHowto = [];
      const box = new Geo(); box.box([RING.x - d - 0.05, y - 0.78, RING.z - d - 0.05], [RING.x + d + 0.05, y + 0.78, RING.z + d + 0.05], 1); const dk = this.gfx.color([0.06, 0.05, 0.05, 1], { key: 'ring-howto-dark' }); this.gfx.draw(fr, box, dk, 'ring-howto-box');
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = new MovesBoard(this.gfx, fr, 2.2, 1.5, 'ring-howto', true); b.place([RING.x + Math.sin(a) * (d + 0.06), y, RING.z + Math.cos(a) * (d + 0.06)], a); this.ringHowto.push(b); }
      for (let k = 0; k < 4; k++) { const c = new Geo(); c.box([-0.015, 0, -0.015], [0.015, 6 - y - 0.78, 0.015], 1); const o = this.gfx.draw(fr, c, dk, 'ring-howto-chain'); o.setPositionWorld([RING.x + (k & 1 ? d : -d), y + 0.78, RING.z + (k & 2 ? d : -d)]); } }
    this.ringBoard = new TextPanel(this.gfx, this.levelRoot, 3.2, 0.5, 1024, 'ring-board', 'ring-board'); this.ringBoard.place([RING.x, 4.4, RING.z - RING.half - 1.5], Math.PI);
    // pop-up targets and the mover
    const tg = new Geo().silhouette(0.02),   // a person-shaped board (Jordan), not a square
      post = new Geo().box([-0.02, -0.5, -0.02], [0.02, 0, 0.02], 1);
    const tgMesh = this.gfx.mesh(tg.finish()), postMesh = this.gfx.mesh(post.finish());
    this.targets = [...DOJO.targets, [DOJO.mover.x0, DOJO.mover.z]].map(([x, z], i) => {
      const o = this.gfx.node(this.levelRoot, 'target'); o.setPositionWorld([x, 0.5, z]);
      const board = this.gfx.node(o, 'board'); board.addComponent('mesh', { mesh: tgMesh, material: this.mat.target }); const p = this.gfx.node(o, 'post'); p.addComponent('mesh', { mesh: postMesh, material: this.mat.dark });
      return { o, board, x, z, up: i === DOJO.targets.length, mover: i === DOJO.targets.length, rise: 1, upT: 0, hits: 0 };
    });
    this.drill = new Drill(this.targets.slice(0, DOJO.targets.length));
    for (const t of this.targets.slice(0, DOJO.targets.length)) { t.up = true; t.rise = 1; }   // free practice until a drill starts
    this.spawn(DOJO.start, DOJO.startYaw);
    this.ambient = AMBIENT; this.tuneMaterials([0, 0, 0, 0]);
    this.say('WELCOME TO THE DOJO');
  }
  async enterMission(seed = 1, level = 'dam', night = false) {
    const LV = LEVELS[level] || LEVELS.dam, D = LV.L; level = D.id;
    if (!this.mp) this.steps.step('mission');
    this.mode = 'loading'; this.menu.title = 'LOADING...'; this.menu.setItems([]); this.menu.draw(); this.say('LOADING ' + LV.name);
    this.filmsSeen = this.filmsSeen || new Set();
    if (MISSION_FILMS[level] && !this.filmsSeen.has(level) && !this.introOn()) { this.filmsSeen.add(level); this.introPrep(MISSION_FILMS[level], level); }   // downloads alongside the map
    this.hfs = this.hfs || {};
    if (this.mapLevel && this.mapLevel !== level) { this.clearLevel(); this.dropMap(); }
    if (this.files) { const want = this.missionModels(level); await this.needModels(want); if (this.mapAhead && level === 'jungle') await this.mapAhead; if (this.gunsLack()) { this.swapLongGun(); this.swapSidearm(); } }
    this.dropIdleHeroes();   // the full heroes tried in the dojo but not played: their 1024 px textures out of the atlas before the map's go in   // another map: free the last one's textures first
    try {
      if (!this.hfs[level]) { const r = await fetch(D.height); this.hfs[level] = new Heightfield(new Uint8Array(await r.arrayBuffer())); }
      if (!this.prefabs['map_' + level]) this.prefabs['map_' + level] = await this.engine.loadGLTF(D.terrain);
      if (D.bld && !this.prefabs['bld_' + level]) this.prefabs['bld_' + level] = await this.engine.loadGLTF(D.bld);
      for (const pr of D.props || []) if (!this.prefabs['prop_' + pr.model]) this.prefabs['prop_' + pr.model] = await this.engine.loadGLTF(pr.file);   // a level's own models (the tower's lifts)
      for (const [k, f] of Object.entries(D.models || {})) if (!this.prefabs[k]) this.prefabs[k] = await this.engine.loadGLTF(f);   // a level's own people (the prison's prisoners): freed with the map
      if (D.geoLight && !(this.geoBuf && this.geoBuf.id === level)) { this.geoBuf = null; try { const r = await fetch(D.geoLight); if (r.ok === false) throw new Error(r.status); this.geoBuf = { id: level, b: await r.arrayBuffer() }; } catch (e) { console.warn('baked rooms', e); } }   // without it: the old light
      this.mapModels = Object.keys(D.models || {});
      this.mapFiles = [D.terrain, D.bld, ...(D.props || []).map(pr => pr.file), ...Object.values(D.models || {})].filter(Boolean);
      this.mapLevel = level; this.mapKeys = ['map_' + level, ...(D.bld ? ['bld_' + level] : []), ...(D.props || []).map(pr => 'prop_' + pr.model)];
    } catch (e) {   // a map that fails to load must not leave the part that did load in the atlas (it starved the next map of textures)
      console.error(e); this.dropPrefabs(['map_' + level, ...(D.bld ? ['bld_' + level] : []), ...(D.props || []).map(pr => 'prop_' + pr.model), ...Object.keys(D.models || {})]);
      if (this.intro && this.intro.level === level) this.introEnd();   // its film too
      this.say('COULD NOT LOAD ' + LV.name); this.enterDojo(); return;
    }
    this.clearLevel(); this.mode = 'mission'; this.missionAt = performance.now(); this.paused = false; this.menu.show(false); this.abil = new Abilities(this.heroId); if (this.body && this.bodyRig !== (this.hero.rig || 'hero') && this.prefabs[this.hero.rig || 'hero']) this.makeBody();
    this.levelId = level; this.levelDef = D; this.night = !!(night && D.night); const SK = this.night ? D.night : D;   // the sky, haze and sun of the time of day this.rifleFound = false; this.pool = this.hero.pool || 0; this.dpGunsFound = false; this.dpVictim = null; this.crouched = false;   // John Mcellans: back to the pistol only, standing
    this.world = new World({ hf: this.hfs[level] }); const L = LV.build(this.world, seed); this.L = L; this.missionSeed = seed;
    for (const pf of [].concat(this.prefabs['map_' + level])) { const t = this.engine.scene.instantiate(pf).root; t.parent = this.levelRoot; this.bakeMats(t); this.glossMap(t); this.mapRoot = t; this.noteMapTex(t); if (D.hide) { const cut = o => { for (const c of o.children.slice()) if (D.hide.test(c.name || '')) c.destroy(); else cut(c); }; cut(t); } }   /* hide: parts of the model this map leaves out (the Jungle's long road, in PvP) */
    if (D.backdrop) this.buildBackdrop(this.night && D.backdrop.night ? { backdrop: { ...D.backdrop, tex: D.backdrop.night } } : D); /* (21 Dec) the night panorama on a night run */ this.barrage = D.barrage ? this.makeBarrage(D.barrage) : null;   // the Battlefield's painted, burning skyline
    for (const pr of D.props || []) { const pf = this.prefabs['prop_' + pr.model]; if (!pf) continue; const o = this.gfx.node(this.levelRoot, 'prop-' + pr.model); o.setPositionWorld(pr.pos); o.setRotationWorld(qyaw(pr.yaw || 0)); const pi = this.engine.scene.instantiate(pf).root; pi.parent = o; this.bakeMats(pi); this.noteMapTex(pi); }
    // parked cars (You Can't Hide's car pack), in two levels of detail: the full car (7,000 triangles, 7 draws) only within
    // CAR_NEAR of you; further off a 600-triangle copy in one draw (models/cars_lo.glb, tools/cars_lo.py), which the city has
    // baked into its map already (D.carsBaked). this.lods: what lodTick shows near you ({ o, x, z, near: true }) or far ({ near: false })
    this.lods = []; this.lodT = 0;
    const one = (pf, c, name) => { const o = this.gfx.node(this.levelRoot, name), inst = this.engine.scene.instantiate(pf).root; inst.parent = o; for (const ch of inst.children.slice()) if (ch.name !== c.kind) ch.destroy(); o.setPositionWorld(c.pos); o.setRotationWorld(qyaw(c.yaw)); return o; };
    // (a level can bring its own cars: D.carModels names its two models in D.models - Future City's hover cars, tools/fcar_make.py)
    const CM = D.carModels, carHi = CM ? this.prefabs[CM.hi] : this.prefabs.cars, carLo = CM ? this.prefabs[CM.lo] : this.prefabs.cars_lo;
    if (carHi) for (const c of L.cars || []) {
      const o = one(carHi, c, 'car-' + c.kind); if (!CM) this.carGloss(o); this.lods.push({ o, x: c.pos[0], z: c.pos[2], near: true });
      if (!D.carsBaked && carLo) this.lods.push({ o: one(carLo, c, 'carlo-' + c.kind), x: c.pos[0], z: c.pos[2], near: false });
    }
    // the city's buildings: each a full 3D copy of its kit building (static/assets/city_bld.glb, one per kind) within BLD_NEAR of
    // its centre, beyond that its picture box (the map's node 'ct-bldg-<pb#>', tools/city_bake.py)
    if (D.buildings && this.prefabs['bld_' + level]) {
      const pics = {}; const walkP = o => { const m = /^ct-bldg-(pb\d+)$/.exec(o.name || ''); if (m) (pics[m[1]] = pics[m[1]] || []).push(o); o.children.forEach(walkP); }; walkP(this.mapRoot);
      for (const [kind, x, y, z, yaw, pb, cx, cz] of D.buildings) {
        const o = this.gfx.node(this.levelRoot, 'bld-' + pb), inst = this.engine.scene.instantiate(this.prefabs['bld_' + level]).root; inst.parent = o; this.bakeMats(inst); this.noteMapTex(inst);
        const keep = '-bld-' + kind; const prune = n => { for (const k of n.children.slice()) { if ((k.name || '').endsWith(keep)) continue; if (k.children.some(q => (q.name || '').endsWith(keep))) prune(k); else k.destroy(); } }; prune(inst);
        o.setPositionWorld([x, y, z]); o.setRotationWorld(qyaw(yaw));
        this.lods.push({ o, x: cx, z: cz, near: true, r: BLD_NEAR });
        for (const p of pics[pb] || []) this.lods.push({ o: p, x: cx, z: cz, near: false, r: BLD_NEAR });
      }
    }
    // a level's towers in two levels of detail (Future City: tools/futurecity_make.py): its nodes 'fc-near-<id>-...' within lodNear metres
    // of the tower's walls (D.lodBoxes[id]: x0, z0, x1, z1), 'fc-far-<id>-...' (the baked blocks) beyond
    if (D.lodBoxes) {
      const r = D.lodNear || BLD_NEAR, walkL = o => { const m = /^fc-(near|far)-(\w+?)-/.exec(o.name || ''); if (m && D.lodBoxes[m[2]]) { this.lods.push({ o, box: D.lodBoxes[m[2]], near: m[1] === 'near', r }); return; } o.children.forEach(walkL); };
      walkL(this.levelRoot);   // the map and its props (the full models are in files of their own)
    }
    this.fcShine(this.levelRoot);
    for (const l of this.lods) { setActive(l.o, false); l.on = false; }
    if (LV.trees) this.plantTrees(TREES, this.L.floorY);
    // (mapMats: pieces added in code that wear one of the map's own materials: { kind: the name of a node that has it })
    const own = k => { const re = D.mapMats && D.mapMats[k]; let m = null; const find = o => { if (re.test(o.name || '')) for (const c of o.getComponents('mesh')) if (c.material) { m = c.material; return; } for (const c of o.children) if (!m) find(c); }; if (re && this.mapRoot) find(this.mapRoot); return m; };
    this.drawGeo(L.geo, k => own(k) || this.mat[k === 'loose' ? 'metal' : k], this.geoBuf && this.geoBuf.id === level ? this.geoBuf.b : null);
    this.engine.scene.clearColor = SK.sky; this.levelSky = SK.sky.slice(); this.sunShadows(true, D.sunShadow);
    this.mission = new Mission(L.def, this.world, seed);
    // (invade) the host takes in the invaders already in the room; an invader waits for his terrorist (out of sight, not at the heroes' start)
    if (this.net.online && this.net.isHost && !this.invader) for (const P of this.net.peers.values()) if (P.role === 'enemy' && !this.mission.invJoin(P.id)) this.net.send({ t: 'invFull', to: P.id });
    if (this.invader) { this.invader.e = -1; this.p.alive = false; } this.roomInfo();   /* the lobby: a mission is on (invaders can find it) */
    for (const g of Object.values(this.guns)) g.reset();
    // terrorists with rifles, hostages
    this.enemyChars = this.mission.enemies.map(e => {
      const kind = this.prefabs[e.model] ? e.model : 'thug', c = this.prefabs[kind] ? this.lodChar(kind) : null;
      // the NPC rifle (11k triangles, 32 draws) within NPC_NEAR; beyond, its far copy in the same frame (1,900 triangles, 1 draw: rifle_far.glb, tools/prop_lo.py)
      const gun = gunModel(this.gfx, this.prefabs.rifleLo || this.prefabs.rifle, RIFLE, this.levelRoot), gm = gun.children[0], gunHi = gm && gm.children[0];
      let gunFar = null; if (gm && this.prefabs.rifleFar) { const inst = this.engine.scene.instantiate(this.prefabs.rifleFar).root, t = inst.getTransformLocal(new Float32Array(8)); inst.parent = gm; inst.setTransformLocal(t); gunFar = inst; setActive(gunFar, false); }
      return { c, gun, gunHi, gunFar, gunNear: true };
    });
    this.hostageChars = this.mission.hostages.map((h, i) => { const md = (this.mission.def.hostages[i] || {}).model, k = md && this.prefabs[md] ? md : this.prefabs.hostage ? 'hostage' : 'boss'; return this.prefabs[k] ? this.lodChar(k) : null; });
    this.hostageRag = [];
    this.hostageVo = this.mission.hostages.map(() => ({ cry: 4 + this.r() * 8, pled: false, dead: false, freed: false }));
    this.charges = this.mission.charges.map((c, i) => {
      const o = this.gfx.node(this.levelRoot, 'charge'); o.setPositionWorld(c.pos); o.setRotationWorld(qyaw(c.yaw));
      if (!c.plant && !(this.mission.def.charges[i] || {}).lock && this.prefabs.bomb) {   // the bomb (heedongq, CC BY 4.0): lying on the ground; the city's carry three wires to cut across its front
        o.setPositionWorld([c.pos[0], c.pos[1] - 0.16, c.pos[2]]); const b = this.engine.scene.instantiate(this.prefabs.bomb).root; b.parent = o;
        const led = this.gfx.draw(o, new Geo().box([-0.02, 0.176, 0.07], [0.02, 0.19, 0.1], 1), this.mat.ledR), ok = this.gfx.draw(o, new Geo().box([-0.02, 0.176, 0.07], [0.02, 0.19, 0.1], 1), this.mat.ledG); setActive(ok, false);
        const wires = c.wires ? WIRE_X.map((x, w) => {
          const m = this.mat['wire' + w], top = this.gfx.draw(o, new Geo().box([x - 0.01, 0.168, 0.04], [x + 0.01, 0.186, 0.142], 1).box([x - 0.01, 0.125, 0.124], [x + 0.01, 0.186, 0.142], 1), m);
          const mid = this.gfx.draw(o, new Geo().box([x - 0.01, 0.07, 0.124], [x + 0.01, 0.125, 0.142], 1), m), bot = this.gfx.draw(o, new Geo().box([x - 0.01, 0.02, 0.124], [x + 0.01, 0.07, 0.142], 1).box([x - 0.01, 0.02, 0.06], [x + 0.01, 0.034, 0.142], 1), m);
          return { top, mid, bot };
        }) : null;
        return { o, led, ok, wires, bomb: true };
      }
      const T = (this.mission.def.charges[i] || {}).table;
      if (c.plant && T && this.prefabs.bomb) {   // a table with the bomb on it (the Battlefield's tower and depot, 17 Dec, Jordan): hold grip on it to set it off
        o.setPositionWorld([c.pos[0], T.y + T.top, c.pos[2]]);
        const wd = this.gfx.color([0.3, 0.24, 0.17, 1], { key: 'table' }), w = T.w / 2, d = T.d / 2;
        const g = new Geo().box([-w, -0.05, -d], [w, 0, d], 1); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box([sx * (w - 0.06) - 0.03, -T.top, sz * (d - 0.06) - 0.03], [sx * (w - 0.06) + 0.03, -0.05, sz * (d - 0.06) + 0.03], 1);
        this.gfx.draw(o, g, wd); const b = this.engine.scene.instantiate(this.prefabs.bomb).root; b.parent = o; b.setPositionLocal([0, 0, 0]);
        const led = this.gfx.draw(o, new Geo().box([-0.02, 0.176, 0.07], [0.02, 0.19, 0.1], 1), this.mat.ledR), ok = this.gfx.draw(o, new Geo().box([-0.02, 0.176, 0.07], [0.02, 0.19, 0.1], 1), this.mat.ledG); setActive(ok, false); setActive(led, false);
        return { o, led, ok, table: true };
      }
      this.gfx.draw(o, new Geo().box([-0.22, -0.16, -0.08], [0.22, 0.16, 0.08], 1).box([-0.2, -0.12, 0.08], [-0.08, 0.12, 0.14], 1).box([0.08, -0.12, 0.08], [0.2, 0.12, 0.14], 1), this.mat.charge);
      const led = this.gfx.draw(o, new Geo().box([-0.03, 0.1, 0.08], [0.03, 0.14, 0.13], 1), this.mat.ledR); const ok = this.gfx.draw(o, new Geo().box([-0.03, 0.1, 0.08], [0.03, 0.14, 0.13], 1), this.mat.ledG); setActive(ok, false);
      return { o, led, ok };
    });
    if (this.prefabs.heli) {
      // (20 Dec, Jordan) 1.5x: the Sketchfab file shrinks itself to 0.63 at its root, so it came in ~10 m long (a Huey is ~16 m); skids stay at the base
      this.heli = this.gfx.node(this.levelRoot, 'heli'); const h = this.engine.scene.instantiate(this.prefabs.heli).root; h.parent = this.heli; h.setScalingLocal([HELI_SCALE, HELI_SCALE, HELI_SCALE]); setActive(this.heli, false);
      // the main and tail rotors spin, as in You Can't Hide (casino-gfx.js): the model's own Top_Rotor / Back_Rotor nodes, unrotated, at their hubs
      const part = n => (h.findByNameRecursive ? h.findByNameRecursive(n)[0] : null) || null;
      this.heliRotor = part('Top_Rotor'); this.heliTail = part('Back_Rotor'); this.heliSpin = 0;
    }
    const idx = this.net.online ? [this.net.id, ...this.net.peers.keys()].sort().indexOf(this.net.id) : 0;
    this.spawn(L.start, L.startYaw, Math.max(0, idx));
    this.lodT = 0; this.lodTick(0);   // the cars and ground floors round where you start
    this.ambient = SK.ambient || AMBIENT; this.sunToward = !this.night && SK.sun && SK.sun.dir ? norm(SK.sun.dir.map(v => -v)) : null; this.sunT = 0; this.charging = false; this.sunDir(SK.sun.dir); this.sunLight(SK.sun.set ? SK.sun : null); this.tuneMaterials([SK.sky[0], SK.sky[1], SK.sky[2], SK.fog]);
    if (LV.lamps) this.cityLights(this.night, D);   // a map whose street lamps and windows light up at night
    // a map's own sound, everywhere on it (the Battlefield's war music, and the battle under it): looping, fading in. The music
    // follows the MUSIC setting; the rest always plays
    if (D.loops) { const lv = D.id; this.sfx.load(D.loops.map(l => l.name)).then(() => { if (this.levelId !== lv || this.mode !== 'mission') return;
      for (const l of D.loops) { if (l.music && !this.opts.music) continue; const h = this.sfx.bgLoop(l.name, l.gain); if (h) (this.levelLoops = this.levelLoops || []).push(h); } }).catch(() => {}); }
    if (D.music) this.sfx.load([D.music.name]).then(() => { if (this.levelId === D.id && this.mode === 'mission' && !this.music) this.music = this.sfx.loop(D.music.name, D.music.pos, D.music.gain || 1, D.music.ref || 6); });   // the club's DJ set
    if (this.mp) this.say(LV.name); else this.say(D.title); if (!this.mp) setTimeout(() => this.say(D.brief || `DISARM ${L.def.charges.length} CHARGES - FREE ${L.def.hostages.length} HOSTAGES`), 3500);
    this.sfx.hum(false);
  }
  // Imported models come in with no ambient light and every material has black fog at full density by default:
  // set both for everything in the scene (fog per level: none indoors, a light haze in the sky colour outside)
  // the map's materials arrive from glTF as plain Phong: give the shiny ones their highlights (objects are named 'dam-<material>')
  // Pines round the town: You Can't Hide's Grand Prix trees (tools/gp_trees.py), photo trees on crossed cards cut to the tree's
  // outline in geometry (this project's pipelines draw no alpha cut-outs), 9 m at scale 1. The low-poly pine (CC0) only stands in
  // if trees.glb is missing. Trunks are colliders.
  plantTrees(list, y0) {
    if (!list || !list.length || !(this.prefabs.trees || this.prefabs.pineLow)) return;
    const make = (pf, keep) => { const o = this.gfx.node(this.levelRoot, 'tree'), inst = this.engine.scene.instantiate(pf).root; inst.parent = o; if (keep) for (const ch of inst.children.slice()) if (ch.name !== keep) ch.destroy(); return o; };
    const cards = !!this.prefabs.trees;
    list.forEach(([x, z, s], i) => {
      const h = 9 * s, y = this.world.ground(x, z, y0 + 5); const gy = y === -Infinity ? y0 : y;
      let o = null;
      if (cards) o = make(this.prefabs.trees, i % 3 === 2 ? 'pine2' : 'pine1');
      if (o) { o.setPositionWorld([x, gy - 0.05, z]); o.setScalingLocal([h, h, h]); o.setRotationWorld(qyaw(i * 2.39)); }
      else if (this.prefabs.pineLow) { const k = h / 5.42; o = make(this.prefabs.pineLow); o.setPositionWorld([x, gy + 0.11 * k - 0.05, z]); o.setScalingLocal([k, k, k]); o.setRotationWorld(qyaw(i * 2.39)); }
      this.world.addBox([x - 0.2, gy - 0.3, z - 0.2], [x + 0.2, gy + 2.5, z + 0.2], 'trunk');
    });
    this.treeCards = cards;
  }
  // gloss for the car pack's materials by name: paint and glass shine, tyres don't
  carGloss(o) {
    const g = n => /^Glass/.test(n) ? [0.9, 96] : /^Body/.test(n) ? [0.6, 64] : /^Optics/.test(n) ? [0.8, 80] : /^Whee/.test(n) ? [0.05, 6] : [0.3, 24];
    const walk = x => { for (const m of x.getComponents('mesh')) if (m.material) Gfx.gloss(m.material, ...g(m.material.name || '')); x.children.forEach(walk); };
    walk(o);
  }
  // Future City's palette materials (tools/futurecity_make.py 'fc-...', its hover cars tools/fcar_make.py 'fcar-...'): shine by class,
  // as the model's own materials shine; 'glow-rrggbb' lit in that colour (its lamps, signs and the cars' lights)
  fcShine(root) {
    const S = { 'fc-gloss': [0.85, 90], 'fc-satin': [0.45, 40], 'fc-pal': [0.12, 12], 'fc-far': [0.5, 56], 'fc-ground': [0.1, 10],
      'fcar-paint': [0.8, 90], 'fcar-gloss': [0.95, 110], 'fcar-pal': [0.3, 24] }, done = new Set();
    const walk = o => {
      for (const m of o.getComponents('mesh')) {
        const mt = m.material, nn = /-(glow-[0-9a-f]{6}|gloss|satin|pal|far|ground)-\d+$/.exec(o.name || ''), n = mt && (mt.name || mt.srcName || (nn && (o.name || '').startsWith('fc-') ? 'fc-' + nn[1] : null));   // (this engine drops the names of imported materials: the map's pieces carry them in their own)
        // the glow round the cars' head and tail lights (tools/fcar_make.py halos): three see-through shells, each fainter
        const h = n && /^fcar-halo(\d)-([0-9a-f]{6})/.exec(n);
        if (h) { const M = this.haloMat(h[1], h[2]); if (M) m.material = M; continue; }
        if (!n || done.has(mt)) continue; done.add(mt);
        const k = /^(fcar|fc)-(glow-[0-9a-f]{6}|[a-z]+)/.exec(n); if (!k) continue;
        if (k[2].startsWith('glow-')) { const h = k[2].slice(5), f = k[1] === 'fcar' ? 1 : 0.85; Gfx.set(mt, 'emissiveColor', [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255 * f).concat(1)); Gfx.gloss(mt, 0.4, 32); }
        else { const g = S[k[1] + '-' + k[2]]; if (g) Gfx.gloss(mt, g[0], g[1]); }
      }
      o.children.forEach(walk);
    };
    walk(root);
  }
  haloMat(layer, hex) {
    const key = layer + hex; this.haloMats = this.haloMats || {}; if (key in this.haloMats) return this.haloMats[key];
    const M = this.gfx.newMat(['Phong Ghost']), a = [0, 0.5, 0.26, 0.12][+layer] || 0.12, c = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    if (M) { Gfx.set(M, 'diffuseColor', [...c, a]); Gfx.set(M, 'ambientColor', [...c, a]); Gfx.set(M, 'emissiveColor', [...c, a]); Gfx.set(M, 'specularColor', [0, 0, 0, a]); }
    return (this.haloMats[key] = M);
  }
  glossMap(root) {
    const G = { window: [0.9, 96], metal: [0.6, 48], water: [0.75, 72], water_far: [0.7, 64], wall: [0.22, 22], fence: [0.28, 24], orange: [0.35, 30], teal: [0.35, 30], purple: [0.35, 30],
      yellow: [0.15, 16], paint: [0.15, 16], asphalt: [0.02, 6], carpark: [0.02, 6], roof: [0.12, 14], trim: [0.1, 14], concrete: [0.03, 8], dam: [0.06, 10], trunk: [0.03, 6], tree: [0.05, 8], grass: [0.03, 6], rock: [0.05, 8], dirt: [0.03, 6] };
    const walk = o => { const k = (o.name || '').startsWith('dam-') ? o.name.slice(4) : null; if (k && G[k]) for (const m of o.getComponents('mesh')) if (m.material) Gfx.gloss(m.material, G[k][0], G[k][1]);
      if (k === 'far') for (const m of o.getComponents('mesh')) this.backdrop(m);
      for (const c of o.children) walk(c); };
    walk(root);
  }
  // the painted canyon ring round the dam (tools/dam_make.py): drawn unlit, so its sky meets the clear colour, and without haze
  backdrop(m) {
    try {
      if (!this.farMat) { let t = null; try { t = m.material.diffuseTexture || m.material.albedoTexture; } catch (e) { /* no texture parameter */ } if (t) this.farMat = this.gfx.screen(t); }
      if (this.farMat) { m.material = this.farMat; Gfx.set(this.farMat, 'fogColor', [0, 0, 0, 0]); }
    } catch (e) { console.warn('backdrop', e); }
  }
  // The city by day or night (tools/city_make.py): by night the buildings and the tower take their night pictures (unlit, so the
  // windows glow), the lamp heads glow, and their pools of light show on the road; four real lights follow you from lamp to lamp
  // (Quest can't afford one per lamp). By day the pools are hidden.
  cityLights(night, D) {
    const root = this.mapRoot; if (!root) return;
    const nodes = []; const walk = o => { nodes.push(o); o.children.forEach(walk); }; walk(root); for (const l of this.lods || []) if ((l.o.name || '').startsWith('bld-')) walk(l.o);   // and the 3D buildings
    const matOf = pre => { const o = nodes.find(n => (n.name || '').startsWith(pre)); const m = o && o.getComponents('mesh')[0]; return m && m.material; };
    const nightB = matOf('ct-bldg_night'), nightF = matOf('ct-facade_night'), lampOn = matOf('ct-lamp_on');
    const tex = m => { try { return m && (m.diffuseTexture || m.albedoTexture); } catch (e) { return null; } };
    const unlitB = nightB && tex(nightB) ? this.gfx.screen(tex(nightB)) : null, unlitF = nightF && tex(nightF) ? this.gfx.screen(tex(nightF)) : null;
    // at night the ground darker (the lamps lit it white-hot) and the buildings' faces a little brighter (they read as black slabs);
    // by day both as made. Materials are shared with later visits, so both ways are set every time.
    const GROUND = new Set(['asphalt', 'decals', 'concrete', 'marble', 'stfloor', 'clubfloor', 'planks', 'helipad']), WALLS = new Set(['brick', 'brickpale', 'metalcon', 'trim', 'trimdark', 'trimgreen', 'stwall', 'facade', 'hullwhite', 'hullblue', 'hullred', 'dark', 'clubwall']);
    // the street markings (crosswalks, lines: 'ct-decals', a picture with see-through gaps) were drawn opaque: their gaps black.
    // Swapped for the see-through textured pipeline (Phong Ghost Textured), the road showing through.
    for (const o of nodes) if ((o.name || '').startsWith('ct-decals')) for (const m of o.getComponents('mesh')) {
      const src = m.material; this.decalMats = this.decalMats || new Map(); if (!src || [...this.decalMats.values()].includes(src)) continue;
      const key = src._index !== undefined ? src._index : src; let dm = this.decalMats.get(key);   // one see-through copy per source material
      if (!dm) { const t = tex(src); if (!t) continue; dm = this.gfx.newMat(['Phong Ghost Textured']); if (!dm) break; Gfx.set(dm, 'diffuseTexture', t); Gfx.set(dm, 'specularColor', [0, 0, 0, 1]); Gfx.set(dm, 'shininess', 2); this.decalMats.set(key, dm); }
      m.material = dm;
    }
    const seenM = new Set();
    for (const o of nodes) for (const m of o.getComponents('mesh')) {
      const mt = m.material, key = mt && (mt._index !== undefined ? mt._index : mt); if (!mt || seenM.has(key)) continue; seenM.add(key);
      const nm = ((o.name || '').match(/^ct-([a-z_]+?)(-|$)/) || [])[1]; if (!nm) continue;
      if (GROUND.has(nm)) Gfx.set(mt, 'diffuseColor', night ? [0.42, 0.42, 0.45, 1] : [1, 1, 1, 1]);
      if (WALLS.has(nm)) { this.ambTuned.delete(key); Gfx.set(mt, 'ambientColor', this.bakedAmb(mt, night ? [0.3, 0.29, 0.31, 1] : this.ambient || AMBIENT)); }   // (18 Dec: 0.2 -> 0.3, the buildings readable away from the lamps)
    }
    for (const o of nodes) {
      const n = o.name || '';
      if (n.startsWith('ct-glassg')) {   // glass (the tower lobby's): see-through, day and night
        if (!this.glassMat) { this.glassMat = this.gfx.newMat(['Phong Ghost']); if (this.glassMat) { Gfx.set(this.glassMat, 'diffuseColor', [0.62, 0.78, 0.88, 0.34]); Gfx.set(this.glassMat, 'ambientColor', [0.55, 0.68, 0.78, 0.34]); Gfx.set(this.glassMat, 'specularColor', [0.9, 0.9, 0.9, 0.34]); Gfx.set(this.glassMat, 'shininess', 60); } }
        for (const m of o.getComponents('mesh')) if (this.glassMat) m.material = this.glassMat;   // (no see-through material: the panes stay as made, pale blue-grey)
        continue;
      }
      if (n.startsWith('ct-pool-')) {   // the pools of light: three stacked discs each (tools/city_make.py lamp), one faint see-through colour (no texture: its picture went missing with the atlas full and the discs drew solid white)
        setActive(o, night);
        if (!this.poolMat) { this.poolMat = this.gfx.newMat(['Phong Ghost']); if (this.poolMat) { Gfx.set(this.poolMat, 'diffuseColor', [1, 0.8, 0.5, 0.09]); Gfx.set(this.poolMat, 'ambientColor', [1, 0.8, 0.5, 0.09]); Gfx.set(this.poolMat, 'specularColor', [0, 0, 0, 0.09]); } }
        for (const m of o.getComponents('mesh')) if (this.poolMat) m.material = this.poolMat; else setActive(o, false);
      }
      if (n.startsWith('ct-glow')) for (const m of o.getComponents('mesh')) if (m.material) {   // neon signs, the club's screens and dance floor: lit day and night
        this.glowUnlit = this.glowUnlit || new Map(); if (!this.glowUnlit.has(m.material)) { const t = tex(m.material); this.glowUnlit.set(m.material, t ? this.gfx.screen(t) : null); } const u = this.glowUnlit.get(m.material); if (u) m.material = u; }
      if (n.startsWith('pr-lamp-') || n.startsWith('pr-screen-')) for (const m of o.getComponents('mesh')) if (m.material) { const on = night || n.startsWith('pr-screen-'); Gfx.set(m.material, 'emissiveColor', on ? (n.startsWith('pr-screen-') ? [0.1, 0.45, 0.25, 1] : [1, 0.88, 0.6, 1]) : [0, 0, 0, 1]); }   // the prison's lamps (lit at night) and control-room screens
      if (!night) continue;
      for (const m of o.getComponents('mesh')) {
        if (n.startsWith('ct-bldg-') && unlitB) m.material = unlitB;
        else if (n.startsWith('ct-facade-') && unlitF) m.material = unlitF;
        else if (n.startsWith('ct-lamp-') && lampOn) { m.material = lampOn; Gfx.set(lampOn, 'emissiveColor', [1, 0.85, 0.55, 1]); }
        else if (n.startsWith('ct-lit-') && m.material) { this.litUnlit = this.litUnlit || new Map(); if (!this.litUnlit.has(m.material)) { const t = tex(m.material); this.litUnlit.set(m.material, t ? this.gfx.screen(t) : null); } const u = this.litUnlit.get(m.material); if (u) m.material = u; }   // ground-floor windows glow
      }
    }
    this.cityLamps = null;
    if (night && D.lamps) {
      this.cityLamps = { pos: D.lamps.concat(D.intLamps || []), lights: [0, 1, 2, 3].map(() => { const o = this.gfx.node(this.levelRoot, 'streetlight'); const l = o.addComponent('light', { lightType: 0 }); if (l) { l.intensity = 1.2; l.color = [1, 0.82, 0.55]; } o._l = l; return o; }), t: 0, nStreet: D.lamps.length };   // softer than before: they blew the ground out
    }
  }
  // levels of detail (cars, the city's ground floors): every 0.3 s, near ones within their radius (cars CAR_NEAR), far ones beyond
  lodTick(dt) {
    if (!this.lods || !this.lods.length || !this.p) return; this.lodT -= dt; if (this.lodT > 0) return; this.lodT = 0.3;
    const f = this.p.feet || this.p.body || [0, 0, 0];
    for (const l of this.lods) {
      const r = l.r || (this.levelDef && this.levelDef.carNear) || CAR_NEAR, b = l.box, d2 = b ? Math.max(b[0] - f[0], 0, f[0] - b[2]) ** 2 + Math.max(b[1] - f[2], 0, f[2] - b[3]) ** 2 : (l.x - f[0]) ** 2 + (l.z - f[2]) ** 2, inside = l.inside = d2 < (l.inside ? (r + Math.min(4, r / 4)) ** 2 : r * r);   // 4 m of slack once inside: no flicker at the edge (a near / far pair stays in step)
      const on = l.near ? inside : !inside; if (on !== l.on) { l.on = on; setActive(l.o, on); }
    }
  }
  // the tower's lifts (city): stand in a car for 1.5 s, the doors close and you step out at the other end (a cut: no ride to be sick on).
  // The level's links work the same way: John Mcellans' vent (a ladder up onto a lift's roof, riding the roof up the shaft, a grille
  // dropping him into the boss's office): crawl: only a hero who crawls (John Mcellans), crouched; sneak: tells the host to leave the
  // guards up there unaware of him until a shot is fired.
  liftTick(dt) {
    const p = this.p; if (!p || !p.alive || this.paused) return; const f = p.feet, D = this.levelDef; let ride = null;
    const inside = (a, half, h = 1.5) => Math.abs(f[0] - a[0]) < half[0] && Math.abs(f[2] - a[2]) < half[1] && Math.abs(f[1] - a[1]) < h;
    for (const l of D.lifts || []) for (const [a, b] of [[l.down, l.up], [l.up, l.down]]) if (inside(a, l.half)) ride = { a, b, t: 1.5, msg: b[1] > a[1] ? 'GOING UP - TOP FLOOR' : 'GOING DOWN - LOBBY', snd: 'ui_1' };
    const crawler = !!(this.hero.crawl && this.crouched && !this.morphFrom);
    for (const l of D.links || []) {
      if (l.crawl && !crawler) continue;
      if (l.climb && this.input.xr && D.climbs) continue;   // a ladder you climb with your hands in the headset (climbTick)
      if (inside(l.a, l.half, l.h || 0.6)) ride = { a: l.a, b: l.b, t: l.t || 1, msg: l.msg, snd: 'clink_1', sneak: l.sneak };
      else if (l.both && inside(l.b, l.half, l.h || 0.6)) ride = { a: l.b, b: l.a, t: l.t || 1, msg: l.back || l.msg, snd: 'clink_1' };
    }
    const L = this.lift || (this.lift = { t: 0, armed: true });
    if (!ride) { L.t = 0; L.armed = true; return; }
    if (!L.armed && ride.b === L.came) return;   // just arrived: step out before going back (onward from here is fine: the ladder to the roof ride)
    if (L.ride !== ride.a) { L.ride = ride.a; L.t = 0; }
    if (L.t === 0) { this.sfx.play(ride.snd, this.headWorld(), 0.5); if (ride.msg) this.say(ride.msg); }
    if ((L.t += dt) < ride.t) return;
    const d = [0, 1, 2].map(k => ride.b[k] - ride.a[k]);
    p.feet = p.feet.map((v, k) => v + d[k]); p.body = p.body.map((v, k) => v + d[k]); p.air = 0; p.vy = 0; this.placeRig(true);
    L.armed = false; L.t = 0; L.came = ride.a; L.ride = null; this.sfx.play('unlock', this.headWorld(), 0.6);
    if (ride.sneak) { if (this.net.isHost) { if (this.mission) this.mission.work('sneak', 0, this.net.id || 'me', 0.1); } else this.net.send({ t: 'work', k: 'sneak', id: 0, dt: 0.1 }); }
  }
  // the GP-T800's solar charging: is the sun on him? (a ray from his head toward the sun, checked twice a second)
  inSun() {
    if (this.sunT > 0) return !!this.sunLit; this.sunT = 0.5;
    const h = this.headWorld(), d = this.sunToward; this.sunLit = !!(this.world && this.world.los(h, [h[0] + d[0] * 80, h[1] + d[1] * 80, h[2] + d[2] * 80])); return this.sunLit;
  }
  // A death goes limp (ragdoll.js, after You Can't Hide's): the death clip plays for 0.2 s, then the body falls on as a ragdoll with
  // the clip's speed, pushed the way the shot went (kind: anim.js deathKind; kv: a push of its own, m/s: the death punch, a throw).
  // Only within 30 m and at most RAG_MAX moving at once; otherwise the clip plays out. o keeps the state (the terrorist's, hostage's
  // or friend's record); y: where he stands (the model is kept over his hips, so it isn't culled away from them).
  ragDeath(o, c, t, kind, yaw, dt, d, kv = null, y = 0) {
    if (!c) return;
    if (o.rag) { o.rag.tick(dt); const hp = o.rag.get(0); c.place([hp[0], y, hp[2]], yaw); c.applyRag(i => o.rag.get(i)); return; }
    c.dieAnim(t, kind);
    if (o.ragTried || !c.ragOk || !c.ragOk() || !this.world) return;
    const now = c.ragPoints();
    if (t < 0.2 || d > 30 || ragsBusy(this.rags || [])) { o.ragPrev = now; o.ragPrevT = t; if (t > 0.6) o.ragTried = true; return; }
    o.ragTried = true;
    const r = o.rag = new Rag(now, this.world, { prev: o.ragPrev, dtPrev: Math.max(1 / 120, t - (o.ragPrevT ?? t - 1 / 72)), fs: c.ragFs() });
    if (kv) r.hit(RAG_CHEST, kv, Math.hypot(kv[0], kv[1], kv[2]));
    else { const f = forward(yaw), rt = right(yaw), side = kind % 4, dir = side === 0 ? scale(f, -1) : side === 1 ? f : side === 2 ? scale(rt, -1) : rt; r.hit(RAG_CHEST, dir, 2.2); if (kind >= 4) r.hit(RAG_HEAD, dir, 3); }
    (this.rags || (this.rags = new Set())).add(r);
  }
  // the four real street lights: on the lamps nearest you (every half second)
  cityLampsTick(dt) {
    const C = this.cityLamps; if (!C || !this.p) return; C.t -= dt; if (C.t > 0) return; C.t = 0.5;
    const f = this.p.feet || this.p.body || [0, 0, 0];
    const near = C.pos.map(p => [p, (p[0] - f[0]) ** 2 + (p[2] - f[2]) ** 2 + 9 * (p[1] - 3 - f[1]) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, C.lights.length);
    near.forEach(([p], i) => { C.lights[i].setPositionWorld([p[0], p[1] - 0.6, p[2]]); const l = C.lights[i]._l; if (l) try { l.intensity = C.pos.indexOf(p) >= C.nStreet ? 0.6 : 1.2; } catch (e) { /* mock */ } });   // ceiling lights hang lower: dimmer
  }
  bakedAmb(mt, A) { const k = m => m._index !== undefined ? m._index : m, up = this.bakedMats && [...this.bakedMats.values()].some(b => b && k(b) === k(mt)) ? BAKED_UP[this.levelId] || 1.3 : 1; return [A[0] * up, A[1] * up, A[2] * up, 1]; }
  // models added since the last frame (28 Dec, Jordan: "some players stay shaded" in matches: each hero has a near and a far model, and the
  // one made when he first crossed that distance never got the level's light). Only the new pieces are walked
  tuneFresh() { const L = this.gfx.news; if (!L || !L.length || !this.fog) return; this.gfx.news = []; for (const o of L) { try { this.tuneMaterials(this.fog, o); } catch (e) { /* taken away again already */ } } if (this.abil.thermalT > 0) this.thermalT = 0; }
  tuneMaterials(fog, only = null) {
    const seen = new Set(), walk = o => { for (const c of o.children) { for (const m of c.getComponents('mesh')) { const mt = m.material; if (!mt) continue; const k = mt._index !== undefined ? mt._index : mt; if (seen.has(k)) continue; seen.add(k);
      // ambient: imported materials come with none; we give them the level's (dim at night) and keep track of them, so a later day
      // or night visit sets them again
      try { if (mt.hasParameter('fogColor')) mt.setFogColor(fog); if (mt.hasParameter('ambientColor')) { const a = mt.ambientColor; if ((a && a[0] + a[1] + a[2] < 0.01) || this.ambTuned.has(k)) { this.ambTuned.add(k); mt.setAmbientColor(this.bakedAmb(mt, this.ambient || AMBIENT)); } } } catch (e) { /* pipeline without these */ } } walk(c); } };
    this.ambTuned = this.ambTuned || new Set();
    if (only) walk({ children: [only] }); else { walk(this.engine.scene); this.gfx.news = []; } this.fog = fog; if (this.farMat) Gfx.set(this.farMat, 'fogColor', [0, 0, 0, 0]); if (this.beaconMat) Gfx.set(this.beaconMat, 'fogColor', [0, 0, 0, 0]);   // the down beacon: seen across the map
    for (const m of this.skyMats || []) Gfx.set(m, 'fogColor', [0, 0, 0, 0]);   // the painted skyline and what hits it: their haze is painted in
  }
  sunLight(L) {   // a level's sun colour and strength (the jungle at dusk); null: the scene's own
    const sun = (this.engine.scene.findByName('Sun') || [])[0], l = sun && sun.getComponent('light'); if (!l) return;
    try { if (!this.sunDefault) this.sunDefault = { color: Array.from(l.color || [1, 1, 1]), intensity: l.intensity }; const v = L || this.sunDefault; l.color = v.color.slice(0, 3); l.intensity = v.intensity; } catch (e) { console.warn('sun light', e); }
  }
  sunDir(dir) { const sun = (this.engine.scene.findByName('Sun') || [])[0]; if (sun) sun.setRotationWorld(qlook(norm(dir))); }
  // Sun shadows. The scene's shadow range was 40 m: anything outside it casts no shadow, so the turbine hall's 24 m-high roof let the
  // sun light the walls inside ("bleeding"). Outdoors the range covers the whole building around you, split into cascades so the
  // shadows near you stay sharp. (Thicker walls wouldn't help: nothing beyond the range was casting at all.)
  // A level can ask for less (D.sunShadow { range, cascades }): the prison is one round building, one cascade covers it, and every
  // cascade draws the whole scene again for the shadow map.
  // The Battlefield's skyline (17 Dec, Jordan): a painted panorama (tools/battlefield_sky.py) on a dome round the map - its foot
  // below the horizon, up over your head to the top: it is the whole sky. Unlit (Flat), no haze (it's painted in). The image's
  // rows are by elevation (B.rows: [degrees, row]), the dome's rings on the same knots; it wraps B.repeat times round. The
  // texture is kept (canvas textures are never freed from the atlas: one copy, reused on every visit).
  async buildBackdrop(D) {
    const B = D.backdrop, lv = this.levelId, root = this.levelRoot;
    if (!this.skyTex || this.skyTexUrl !== B.tex) {
      try { const im = new Image(); im.src = B.tex; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0);
        if (this.skyTex && this.skyTex.destroy) try { this.skyTex.destroy(); } catch (e) { /* gone */ }   // (21 Dec) four panoramas now: the last map's gives its texels back
        this.skyTex = this.gfx.canvasTexture(c); this.skyTexUrl = B.tex; } catch (e) { console.warn('skyline', e); return; }
    }
    if (this.levelId !== lv || this.levelRoot !== root || !this.skyTex) return;
    const g = new Geo(), N = B.segs, per = N / B.repeat, R = B.r, ring = B.rows.map(([e, row]) => [e * Math.PI / 180, 1 - row / B.H]);   // (canvases upload bottom row first: v up)
    for (let k = 0; k < N; k++) {
      const a0 = k / N * 2 * Math.PI, a1 = (k + 1) / N * 2 * Math.PI, ui = 2 / 2048, U = u => ui + u * (1 - 2 * ui), u0 = U((k % per) / per), u1 = U((k % per + 1) / per);   // (inset 2 texels: at the wrap the atlas bled its neighbour in - a black seam up the sky, 17 Dec)
      for (let j = 0; j < ring.length - 1; j++) {
        const [e0, v0] = ring[j], [e1, v1] = ring[j + 1], P = (a, e) => [R * Math.cos(e) * Math.sin(a), R * Math.sin(e), R * Math.cos(e) * Math.cos(a)];
        g.quad(P(a1, e0), P(a0, e0), P(a0, e1), P(a1, e1), 1, [u1, v0, u0, v0, u0, v1, u1, v1]);   // (facing in)
      }
    }
    const m = this.gfx.screen(this.skyTex); if (!m) return; this.skyMats = this.skyMats || []; this.skyMats.push(m); Gfx.set(m, 'fogColor', [0, 0, 0, 0]);
    this.gfx.draw(root, g, m, 'skyline');
  }
  // Bombs and missiles on the skyline (17 Dec, Jordan): every few seconds a strike somewhere round it - a missile streaking down
  // out of the sky, or a carpet of bombs marching along the city - each a flash, a fireball, then smoke rising and spreading, drawn as
  // see-through discs just in front of the dome (each disc its own material: it fades). A distant boom a moment later.
  makeBarrage(B) {
    const R0 = B.r + 6;   // (the burning buildings' smoke: just behind the strikes)
    const fan = new Geo(), n = 20; for (let i = 0; i < n; i++) { const a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832, c = [0, 0, 0], p0 = [Math.cos(a0), Math.sin(a0), 0], p1 = [Math.cos(a1), Math.sin(a1), 0]; fan.quad(c, p0, p1, p1, 1, [0.5, 0.5, 0, 0, 1, 0, 1, 0]); }
    const disc = this.gfx.mesh(fan.finish()), mats = this.skyMats = this.skyMats || [];
    const mk = (col) => { const m = this.gfx.newMat(['Phong Ghost']); if (!m) return null; Gfx.set(m, 'diffuseColor', [...col, 0]); Gfx.set(m, 'ambientColor', [...col, 0]); Gfx.set(m, 'emissiveColor', [...col, 0]); Gfx.set(m, 'specularColor', [0, 0, 0, 0]); Gfx.set(m, 'fogColor', [0, 0, 0, 0]); mats.push(m); return m; };
    const part = (par, col, dz) => { const o = this.gfx.node(par, 'fx'); const m = mk(col); if (m) o.addComponent('mesh', { mesh: disc, material: m }); o.setPositionLocal([0, 0, dz]); setActive(o, false); return { o, m, col }; };
    const blast = () => { const o = this.gfx.node(this.levelRoot, 'strike'); return { o, t: -1, flash: [part(o, [1, 0.95, 0.75], 1.2), part(o, [1, 0.75, 0.35], 1.0)],
      fire: [part(o, [1, 0.62, 0.18], 0.8), part(o, [1, 0.4, 0.1], 0.6), part(o, [0.85, 0.22, 0.06], 0.4)], smoke: [part(o, [0.11, 0.07, 0.06], 0.3), part(o, [0.2, 0.11, 0.08], 0.2), part(o, [0.3, 0.15, 0.1], 0.1)] }; };
    const missile = () => { const o = this.gfx.node(this.levelRoot, 'missile'); return { o, t: -1, trail: [0, 1, 2, 3, 4, 5].map(i => part(o, i ? [1, 0.55 + 0.05 * i, 0.3] : [1, 1, 0.85], 0.5 - i * 0.05)) }; };
    // the buildings that keep burning (17 Dec, Jordan: "smoke rising from the buildings"): a flickering fire at each one's foot and
    // a column of smoke puffs rising from it, spreading and thinning, drifting with the wind - each puff loops round
    const r = rng(77), cols = Array.from({ length: B.columns || 9 }, (_, i) => {
      const a = (i + r() * 0.7) / (B.columns || 9) * 6.2832, up = 0.6 + r() * 3, o = this.gfx.node(this.levelRoot, 'burning');
      const fire = [part(o, [1, 0.55, 0.15], 0.5), part(o, [1, 0.8, 0.35], 0.6)], puffs = Array.from({ length: 7 }, (_, k) => part(o, [0.13 + r() * 0.06, 0.08, 0.07], 0.4 - k * 0.04));
      return { o, a, up, fire, puffs, T: 9 + r() * 5, wind: 0.8 + r() * 1.2, seed: r() * 10 };
    });
    for (const c of cols) { const p = [R0 * Math.sin(c.a), R0 * Math.tan(c.up * Math.PI / 180), R0 * Math.cos(c.a)]; c.o.setPositionWorld(p); c.o.setRotationWorld(qyaw(Math.atan2(-p[0], -p[2]))); }
    return { B, blasts: Array.from({ length: 10 }, blast), missiles: Array.from({ length: 3 }, missile), next: 1, queue: [], cols, clock: 0 };
  }
  barrageTick(dt) {
    const X = this.barrage, B = X.B, R = B.r, eye = this.headWorld ? this.headWorld() : [0, 1.6, 0];
    const at = (a, up) => [R * Math.sin(a), R * Math.tan(up * Math.PI / 180), R * Math.cos(a)];
    const place = (o, p) => { o.setPositionWorld(p); o.setRotationWorld(qyaw(Math.atan2(-p[0], -p[2]))); };   // facing the map's middle
    const boom = (p, delay) => setTimeout(() => { if (this.barrage === X) this.sfx.play(['boom_1', 'boom_2'], [eye[0] + (p[0] - eye[0]) * 0.18, 20, eye[2] + (p[2] - eye[2]) * 0.18], 0.55, 0.6 + Math.random() * 0.2); }, delay * 1000);
    const fire = (a, up, big) => { const b = X.blasts.find(q => q.t < 0); if (!b) return; b.t = 0; b.big = big; const p = at(a, up); b.p = p; place(b.o, p); b.lean = (Math.random() - 0.5) * 0.4; boom(p, Math.hypot(p[0] - eye[0], p[2] - eye[2]) / 343 * 0.35 + 0.3); };
    // what's due: queued bombs, and the next strike
    X.next -= dt;
    if (X.next <= 0) {
      X.next = B.every[0] + Math.random() * (B.every[1] - B.every[0]); const a = Math.random() * 6.2832, up = B.up[0] + Math.random() * (B.up[1] - B.up[0]);
      if (Math.random() < 0.6) { const m = X.missiles.find(q => q.t < 0); if (m) { m.t = 0; m.T = 1.1 + Math.random() * 0.8; m.a = a; m.up = up; m.from = [a + (Math.random() - 0.5) * 0.25, 28 + Math.random() * 14]; } else fire(a, up, true); }
      else { const n = 4 + ((Math.random() * 4) | 0), da = (Math.random() < 0.5 ? -1 : 1) * (0.025 + Math.random() * 0.02); for (let i = 0; i < n; i++) X.queue.push({ t: i * (0.22 + Math.random() * 0.15), a: a + da * i, up: B.up[0] + Math.random() * 3 }); }
    }
    for (let i = X.queue.length - 1; i >= 0; i--) { const q = X.queue[i]; if ((q.t -= dt) <= 0) { fire(q.a, q.up, false); X.queue.splice(i, 1); } }
    // missiles: a bright head and a fading trail along their dive
    for (const m of X.missiles) {
      if (m.t < 0) { continue; } m.t += dt; const k = m.t / m.T;
      if (k >= 1) { m.t = -1; for (const p of m.trail) setActive(p.o, false); fire(m.a, m.up, true); continue; }
      m.trail.forEach((p, i) => { const kk = Math.max(0, k - i * 0.035), a = m.from[0] + (m.a - m.from[0]) * kk, up = m.from[1] + (m.up - m.from[1]) * kk * kk, q = at(a, up);
        place(p.o, [q[0] * (0.985 + i * 0.0005), q[1] * 0.985, q[2] * (0.985 + i * 0.0005)]); const s = (i ? 2.6 - i * 0.25 : 3.2);
        p.o.setScalingLocal([s, s, 1]); Gfx.set(p.m, 'diffuseColor', [...p.col, i ? 0.55 - i * 0.08 : 0.95]); Gfx.set(p.m, 'ambientColor', [...p.col, i ? 0.55 - i * 0.08 : 0.95]); setActive(p.o, true); });
    }
    // the burning buildings: fire flickering, smoke puffs rising up each column on a loop (staggered), growing and thinning
    X.clock += dt;
    for (const c of X.cols) {
      const fl = 0.55 + 0.25 * Math.sin(X.clock * 9 + c.seed) + 0.15 * Math.sin(X.clock * 23 + c.seed * 3);
      c.fire.forEach((p, i) => { setActive(p.o, true); const s = (i ? 4 : 7) * (0.85 + 0.2 * fl); p.o.setScalingLocal([s, s * 0.8, 1]); Gfx.set(p.m, 'diffuseColor', [...p.col, (i ? 0.7 : 0.45) * fl]); Gfx.set(p.m, 'ambientColor', [...p.col, (i ? 0.7 : 0.45) * fl]); Gfx.set(p.m, 'emissiveColor', [...p.col, (i ? 0.7 : 0.45) * fl]); });
      c.puffs.forEach((p, k) => {
        const u = ((X.clock / c.T + k / c.puffs.length) % 1), z = p.o.getPositionLocal()[2], a = Math.min(1, u / 0.12) * (1 - u) * 0.62, s = 7 + u * 30;
        setActive(p.o, true); p.o.setPositionLocal([c.wind * u * u * 40 + Math.sin(u * 7 + c.seed) * 2, 2 + u * 75, z]); p.o.setScalingLocal([s, s * 0.85, 1]);
        Gfx.set(p.m, 'diffuseColor', [...p.col, a]); Gfx.set(p.m, 'ambientColor', [...p.col, a]); Gfx.set(p.m, 'emissiveColor', [...p.col, a]);
      });
    }
    // the strikes: flash (0.4 s), fireball (2 s), smoke (12 s: rising, spreading, thinning)
    for (const b of X.blasts) {
      if (b.t < 0) continue; b.t += dt; const t = b.t, S = b.big ? 1.25 : 0.85;
      const set = (p, alpha, r, dy = 0, dx = 0) => { if (alpha <= 0.005) { setActive(p.o, false); return; } setActive(p.o, true); p.o.setScalingLocal([r * S, r * S, 1]); const z = p.o.getPositionLocal()[2]; p.o.setPositionLocal([dx * S, dy * S, z]);
        Gfx.set(p.m, 'diffuseColor', [...p.col, alpha]); Gfx.set(p.m, 'ambientColor', [...p.col, alpha]); Gfx.set(p.m, 'emissiveColor', [...p.col, alpha]); };
      b.flash.forEach((p, i) => set(p, t < 0.4 ? (1 - t / 0.4) * (i ? 0.55 : 0.95) : 0, (i ? 26 : 14) * Math.min(1, t / 0.08 + 0.3)));
      b.fire.forEach((p, i) => set(p, t < 2.2 ? Math.min(1, t / 0.12) * (1 - t / 2.2) * [0.9, 0.6, 0.35][i] : 0, [6, 10, 15][i] * (0.5 + Math.min(1, t / 0.6)), t * 3));
      b.smoke.forEach((p, i) => set(p, t > 0.3 && t < 12 ? Math.min(1, (t - 0.3) / 1.2) * (1 - t / 12) * [0.75, 0.5, 0.3][i] : 0, [9, 14, 20][i] * (0.6 + t * 0.22), 6 + t * (4.5 + i * 0.6), b.lean * t * 6));
      if (t >= 12) { b.t = -1; for (const p of [...b.flash, ...b.fire, ...b.smoke]) setActive(p.o, false); }
    }
  }
  sunShadows(on, o = null) {
    const sun = (this.engine.scene.findByName('Sun') || [])[0], l = sun && sun.getComponent('light'); if (!l) return;
    l.shadows = on; const S = Object.assign({}, SUN_SHADOW, o || {});
    if (on) { try { l.shadowRange = S.range; l.cascadeCount = S.cascades; } catch (e) { console.warn('sun shadow settings', e); } }
  }
  spawn(starts, yaw, i = 0) {
    const s = starts[i % starts.length]; this.p.feet = s.slice(); this.p.body = s.slice(); this.p.yaw = yaw; this.p.hp = this.startHp; this.bleeding = false; this.power = this.hero.power ? this.hero.power.time : null; this.p.alive = true; this.p.pitch = 0;
    this.placeRig(true);
  }

  // ---------- menu ----------
  // As You Can't Hide: four doors off the main page. LOBBY (quick play with strangers, a room for friends with its code, who's in),
  // MISSIONS (the drill and the missions; a mission opens its map: areas, the way through and the exit), SETTINGS, DEV.
  menuMain() {
    const M = this.menu, online = this.net.online, host = this.net.isHost;
    M.page = 'main'; M.title = 'DANGER BACK: NEVER LOOK BACK'; M.sub = this.mp ? `IN PVP MATCH ${this.mp.code}` : online ? `CO-OP ROOM ${this.net.code}  -  ${this.net.peers.size + 1}/3 HEROES${host ? '  -  YOU ARE HOST' : ''}` : 'SOLO  -  OPEN THE LOBBY TO PLAY WITH OTHERS';
    M.info = ['TRIGGER: SHOOT / SELECT   GRIP: GRAB, DISARM, FREE   B/Y: DROP MAG   STICK CLICK: SWAP GUN', `HERO: ${this.hero.name} ${this.hero.tag}  (GRIP A HERO IN THE HERO WING TO SWITCH)`];
    M.setItems([
      ...this.playNow(),
      { id: 'lobby', label: 'LOBBY', note: this.mp ? 'YOUR PVP MATCH' : online ? `ROOM ${this.net.code}  ${this.net.peers.size + 1}/3` : 'FRIENDS AND STRANGERS' },
      { id: 'missions', label: 'MISSIONS', note: online && !host ? 'THE HOST PICKS' : 'THE DRILL AND ALL SIX MISSIONS' },
      { id: 'pvp', label: 'PVP', note: this.fullGame() ? 'UP TO 16 PLAYERS AND BOTS' : 'FREE: 16 PLAYERS AND BOTS' },
      ...(this.fullGame() ? [] : [{ id: 'fullgame', label: 'UNLOCK THE FULL GAME', note: (this.unlock ? this.unlock.price : 'US$14.99') + '  -  5 MISSIONS, 6 HEROES' }]),
      { id: 'settings', label: 'SETTINGS', half: true },
      { id: 'credits', label: 'CREDITS', half: true },
      { id: 'fb', label: 'FEEDBACK & IDEAS', half: true },   // (DEV is inside: 17 Dec, Jordan - out of regular players' way)
      { id: 'discord', label: 'JOIN OUR DISCORD', half: true },
    ]); M.draw(); this.hidePreview();
  }
  // PLAY NOW (30 Dec): the next mission you haven't finished, one press away
  playNow() {
    if (this.mp || (this.net.online && !this.net.isHost)) return []; const lv = Object.keys(MISSIONS).find(k => this.prog.mapOpen(k) && !this.prog.done.has(k)); if (!lv || !LEVELS[lv]) return [];
    return [{ id: 'go:' + lv, label: 'PLAY NOW', note: LEVELS[lv].L.title, big: true }];
  }
  // A web page from the menu (22 Dec, the Discord invite), as in You Can't Hide: in the headset it opens on the trigger's release (the
  // session's 'select' event, which the browser counts as your own action), in its own window beside the game; VR keeps running
  linkOpen(url) { this.link = { url, t: performance.now() }; if (!(this.engine.xr && this.engine.xr.session)) this.linkSelect(); }
  linkSelect() {
    const L = this.link; this.link = null; if (!L || performance.now() - L.t > 3000) return; let w = null; try { w = window.open(L.url, '_blank'); if (w) w.opener = null; } catch (e) { /* blocked */ }
    this.menu.status = w ? 'OPENING IN ITS OWN WINDOW: THE GAME KEEPS RUNNING' : 'ON YOUR PHONE: ' + L.url.replace('https://', ''); if (this.menu.page === 'main') this.menu.draw();
  }
  fullGame() { return !this.unlock || this.unlock.full() || this.prog.all; }
  // the full game's page (17 Dec): what it adds, BUY (Meta's own purchase dialog), RESTORE (ask Meta again)
  menuFull(status = '') {
    const M = this.menu, U = this.unlock; this.steps.step('full'); this.fullFrom = M.page === 'fullgame' ? this.fullFrom : M.page; M.page = 'fullgame'; M.title = 'THE FULL GAME'; M.sub = 'FULL GAME: THE WHOLE CREW  -  ' + (U ? U.price : 'US$14.99'); this.hidePreview();
    M.info = ['FREE: THE DOJO, THE JUNGLE BASE, PVP ON THE CAVE, RAMON, JOHN MCELLANS AND ETHAN PREY', 'ADDS: THE DAM, DOWNTOWN, THE PRISON, FUTURE CITY, THE FUTURE BATTLEFIELD, SIX MORE HEROES TO UNLOCK, AND 3 MORE PVP MAPS'];
    const store = !!(U && U.store);
    M.setItems(this.fullGame() ? [{ id: 'fullback', label: 'YOU HAVE THE FULL GAME', note: 'BACK' }] : [
      { id: 'buyfull', label: 'BUY  ' + (U ? U.price : 'US$14.99'), note: store ? 'ONE PURCHASE, YOURS TO KEEP' : 'ONLY IN THE APP FROM THE META HORIZON STORE', disabled: !store },
      { id: 'restorefull', label: 'RESTORE PURCHASE', note: 'ALREADY BOUGHT IT? CHECK AGAIN', disabled: !(U && U.app) },
      { id: 'fullback', label: 'BACK', note: '' },
    ]); M.status = status; M.draw();
  }
  menuLobby() {
    if (this.mp) return this.menuPvp();
    const M = this.menu, N = this.net, online = N.online, host = N.isHost; M.page = 'lobby'; M.title = 'LOBBY'; this.hidePreview();
    if (!online) {
      M.sub = 'UP TO 3 HEROES  -  ROOMS ARE OPEN TO STRANGERS UNLESS THE HOST CLOSES THEM';
      M.setItems([
        { id: 'quick', label: 'QUICK PLAY', note: 'JOIN STRANGERS (OR OPEN A ROOM)' },
        { id: 'host', label: 'START A ROOM', note: 'FRIENDS JOIN WITH ITS CODE' },
        { id: 'join', label: 'JOIN WITH A CODE', note: 'A FRIEND\'S ROOM' },
        ...(this.invadeOn() ? [{ id: 'invade', label: 'PLAY AS AN ENEMY', note: 'JUMP INTO SOMEONE\'S MISSION AS A TERRORIST' }] : []),
        { id: 'main', label: '< BACK' },
      ]);
    } else {
      M.sub = `ROOM ${N.code}  -  ${N.peers.size + 1}/3 HEROES${host ? '  -  YOU ARE HOST' : ''}`;
      const me = { id: N.id, name: this.hero.name }, all = [me, ...N.peers.values()];
      M.setItems([
        ...all.map(p => ({ id: 'noop', label: (p.id === N.id ? 'YOU: ' : '') + (p.id === N.id ? this.hero.name : (p.hero && HEROES[p.hero] ? HEROES[p.hero].name : p.name || 'HERO')), note: p.id === N.host ? 'HOST' : '', disabled: true })),
        { id: 'noop', label: 'ROOM CODE: ' + N.code, note: 'GIVE IT TO FRIENDS', disabled: true },
        { id: 'open', label: 'STRANGERS CAN JOIN: ' + (N.open ? 'YES' : 'NO'), note: host ? 'HOST SWITCH' : 'THE HOST DECIDES', disabled: !host },
        { id: 'missions', label: 'MISSIONS', note: host ? 'PICK ONE: EVERYONE GOES' : 'THE HOST PICKS' },
        { id: 'leave', label: 'LEAVE ROOM' },
        { id: 'main', label: '< BACK' },
      ]);
    }
    M.draw();
  }
  // progression on the Worker: fetched once (merged in), sent after every mission finished
  async syncProgress(put = false) {
    store.set('progress', this.prog.data());
    if (typeof fetch !== 'function' || !this.pid) return;
    try {
      const r = await fetch('/api/progress/' + this.pid, put ? { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(this.prog.data()) } : undefined);
      if (r && r.ok) { this.prog.merge(await r.json()); store.set('progress', this.prog.data()); }
    } catch (e) { /* offline: the headset's copy stands, sent next time */ }
  }
  // The player's own account (17 Dec, Jordan): installed from the Meta Horizon Store, the game asks Horizon OS who's signed in
  // (the Digital Goods service's getLoggedInUserId: needs the app's Data Use Checkup to grant User ID) and keeps the save under
  // that account ('meta<id>' on the Worker), so it follows the player to any headset. This headset's own save is merged into it
  // first. In the browser, or with no grant, the headset's own id stays (as before). (Steam: its account id, once there's a
  // Steam build.)
  async linkAccount() {
    const W = globalThis; if (typeof W.getDigitalGoodsService !== 'function') return;
    try {
      const svc = await W.getDigitalGoodsService('https://quest.meta.com/billing'), id = svc && svc.getLoggedInUserId ? String(await svc.getLoggedInUserId() || '') : '';
      if (!/^[0-9]{4,32}$/.test(id) || /^0+$/.test(id)) return;
      const acct = 'meta' + id.padStart(12, '0'); if (this.pid === acct) return;
      if (store.get('acct') && store.get('acct') !== acct) { this.prog = new Progress(null); this.prog.all = !!store.get('unlockAll', false); }   // someone else signed in on this headset: not the last player's unlocks
      this.pid = acct; store.set('acct', acct); await this.syncProgress(true);   // (PUT merges on the Worker: this headset's unlocks join the account's)
      if (this.mode === 'dojo') { this.platesRefresh && this.platesRefresh(); this.menuRefresh(); }
    } catch (e) { /* no store install / no grant: the headset's own save */ }
  }
  // a mission won (everyone in the room who finishes it): what it opened
  progressWin(level) {
    const got = this.prog.complete(level); this.syncProgress(true);
    const words = [...got.maps.map(n => 'MISSION OPEN: ' + n), ...got.heroes.map(h => 'NEW HERO: ' + ((HEROES[h] && HEROES[h].name) || h))];
    if (words.length) setTimeout(() => this.say(words.join('   ')), 2500);
    return got;
  }
  menuMissions() {
    const M = this.menu, online = this.net.online, host = this.net.isHost; M.page = 'missions'; M.title = 'MISSIONS'; this.hidePreview();
    M.sub = online ? (host ? 'YOU ARE HOST: EVERYONE IN THE ROOM GOES WITH YOU' : 'THE HOST PICKS THE MISSION') : 'SOLO';
    M.setItems([
      { id: 'drill', label: 'TRAINING DRILL', note: this.opts.best !== null ? 'BEST ' + this.opts.best : 'HERE IN THE DOJO' },
      ...Object.values(LEVELS).filter(LV => !LV.dev).map(LV => { const open = this.prog.mapOpen(LV.L.id); return { id: 'mis:' + LV.L.id, label: LV.L.title, disabled: !open && !(online && !host), note: open ? Math.round(LV.L.time / 60) + ' MIN  -  MAP' : 'LOCKED: ' + this.prog.mapLock(LV.L.id) }; }),   // maps still being built (dev: true) only under DEV; locked ones greyed (the host's progress decides)
      { id: 'main', label: '< BACK' },
    ]); M.draw();
  }
  // a mission's page: its brief, START, and its map beside the terminal (static/assets/maps/<id>.json, tools/map_preview.mjs)
  async menuMission(id) {
    const LV = LEVELS[id]; if (!LV) return; const L = LV.L, M = this.menu, online = this.net.online, host = this.net.isHost;
    M.page = 'mission:' + id; M.title = L.title; M.sub = L.brief || '';
    M.setItems([
      { id: 'go:' + id, label: 'START MISSION', disabled: online && !host, note: online ? (host ? 'EVERYONE IN THE ROOM GOES' : 'THE HOST STARTS') : Math.round(L.time / 60) + ' MIN' },
      ...(L.night ? [{ id: 'tod:' + id, label: this.nightPick ? 'TIME: NIGHT' : 'TIME: DAY', disabled: online && !host, note: 'STREET LIGHTS AND LIT WINDOWS AT NIGHT' }] : []),
      { id: 'missions', label: '< BACK' },
    ]); M.draw();
    this.previews = this.previews || {};
    if (!this.previews[id]) { try { const r = await fetch('assets/maps/' + id + '.json'); this.previews[id] = JSON.parse(new TextDecoder().decode(await r.arrayBuffer())); } catch (e) { console.warn('map preview', e); return; } }
    if (this.menu.page !== 'mission:' + id || !this.mapBoard) return;
    this.mapBoard.draw(this.previewData(L, this.previews[id])); this.placeBoard(this.mapBoard); this.mapBoard.show(true);
  }
  previewData(L, P) {
    const objectives = (L.brief || '').split(' - ').filter(Boolean).map(text => ({ text, plain: true }));
    objectives.push({ text: 'GET EVERYONE OUT AT THE LZ (EXIT)', plain: true });
    return { title: L.title + '  -  MAP', bounds: P.bounds, boxes: P.boxes.map(b => ({ min: [b[0], 0, b[1]], max: [b[2], 1, b[3]], walk: !!b[4] })), road: P.road, lines: P.lines, lz: P.lz, start: P.start,
      route: P.route, areas: P.areas, charges: [], hostages: [], targets: [], team: [], me: null, objectives, preview: true,
      footer: `${Math.round(L.time / 60)} MIN   -   ${L.chargeWord || 'CHARGES'} AND HOSTAGES ARE PLACED DIFFERENTLY EVERY RUN` };
  }
  hidePreview() { if (this.mapBoard && this.mode === 'dojo') this.mapBoard.show(false); }
  menuSettings() {
    const M = this.menu; M.page = 'settings'; M.title = 'SETTINGS'; M.sub = 'KEPT ON THIS HEADSET'; this.hidePreview();
    M.setItems([
      { id: 'turn', label: 'TURNING: ' + (this.opts.turn === 'snap' ? 'SNAP 30' : 'SMOOTH') },
      { id: 'music', label: 'DOJO MUSIC: ' + (this.opts.music ? 'ON' : 'OFF') },
      ...(this.opts.music ? [{ id: 'musvol-', label: 'MUSIC  -   ' + '#'.repeat(this.opts.musicVol / 10) + '.'.repeat(10 - this.opts.musicVol / 10) + '  ' + this.opts.musicVol + '%', note: 'QUIETER' },
        { id: 'musvol+', label: 'MUSIC  +   ' + '#'.repeat(this.opts.musicVol / 10) + '.'.repeat(10 - this.opts.musicVol / 10) + '  ' + this.opts.musicVol + '%', note: 'LOUDER' }] : []),
      ...(this.invadeOn() ? [{ id: 'invaders', label: 'ALLOW INVADERS: ' + (this.opts.invaders !== false ? 'ON' : 'OFF'), note: 'OTHER PLAYERS AS TERRORISTS IN YOUR MISSIONS' }] : []),
      { id: 'vig', label: 'COMFORT VIGNETTE: ' + (this.opts.vignette ? 'ON' : 'OFF'), note: 'DARKER EDGES WHILE YOU MOVE, ANY HERO' },
      { id: 'fit', label: 'BODY FIT', note: 'MOVE YOUR BODY AND GEAR' },
      { id: 'counts', label: 'PLAY COUNTS: ' + (this.opts.counts ? 'ON' : 'OFF'), note: 'NO NAME OR ID: HOW FAR PLAYERS GET, TO MAKE THE GAME BETTER' },
      { id: 'moves', label: 'YOUR HERO\'S MOVES', note: this.hero.name },
      { id: 'main', label: '< BACK' },
    ]); M.draw();
  }
  menuDev() {
    const M = this.menu; M.page = 'dev'; M.title = 'DEV'; M.sub = 'TOOLS FOR BUILDING THE GAME'; this.hidePreview();
    M.setItems([
      { id: 'pvp:frames', label: 'PVP FRAME TEST', note: 'HOW FAST EACH MAP RUNS WITH 16 HEROES' },
      { id: 'ped', label: 'PEDESTALS', note: 'HERO DETAIL, TEXTURE ATLAS' },
      { id: 'unlockall', label: 'UNLOCK EVERYTHING: ' + (this.prog.all ? 'ON' : 'OFF'), note: 'EVERY MISSION AND HERO ON THIS HEADSET (TESTING)' },
      { id: 'baked', label: 'BAKED LIGHT: ' + (this.opts.baked !== false ? 'ON' : 'OFF'), note: this.opts.baked !== false && this.bakeBad ? this.bakeBad + ': SHOWING THE OLD LIGHT' : 'THE DOJO NOW, MAPS FROM THEIR NEXT START (ONLY THIS HEADSET)' },
      { id: 'resetprog', label: 'RESET MY PROGRESS', note: 'BACK TO A NEW PLAYER: ONLY THE JUNGLE (TESTING)' },
      ...(INVADE_ON ? [] : [{ id: 'invtest', label: 'INVADERS (TEST): ' + (this.opts.invTest ? 'ON' : 'OFF'), note: 'PLAY AS AN ENEMY ON THIS HEADSET BEFORE IT\'S ON FOR EVERYONE' }]),
      { id: 'kbtest', label: 'KEYBOARD TEST', note: 'WHY THE QUEST KEYBOARD GIVES NO TEXT' },
      { id: 'devlock', label: 'LOCK DEV', note: 'ASK FOR THE PIN AGAIN ON THIS HEADSET' },
      { id: 'main', label: '< BACK' },
    ]); M.draw();
  }
  // DEV > PEDESTALS: how much detail the heroes on the dojo's pedestals show, with the texture atlas readout (every texture shares one
  // 67 M texel atlas, never freed: full what you try here stays loaded into the missions until the game restarts)
  menuPed() {
    const M = this.menu, P = this.opts.ped, A = this.atlasUse(), names = { lo: 'LIGHT  10K TRIANGLES, 512 PX', mid: 'MID  30K TRIANGLES, 512 PX', full: 'FULL  THE PLAYED MODEL, 1024 PX' };
    M.page = 'ped'; M.title = 'PEDESTALS'; M.sub = 'HERO DETAIL ON THE PEDESTALS - WALK UP TO THEM TO SEE IT';
    M.info = [A === null ? 'TEXTURE ATLAS: (NO TABLE)' : `TEXTURE ATLAS ~${A.toFixed(1)} OF ${ATLAS_M.toFixed(0)} M TEXELS USED (${Math.round(A / ATLAS_M * 100)}%)${A > ATLAS_M * 0.85 ? ' - TIGHT' : ''}`,
      'MID AND LIGHT COST THE SAME TEXTURE; FULL ADDS ~1 M EACH AND STAYS UNTIL THE GAME RESTARTS'];
    M.setItems([
      { id: 'ped:tier', label: 'NEAR DETAIL: ' + names[P.tier], note: 'TAP TO CHANGE' },
      { id: 'ped:near', label: 'DETAILED AT ONCE: ' + P.near, note: 'TAP: 1-9' },
      { id: 'ped:dist', label: 'DETAIL WITHIN: ' + P.dist + ' M', note: 'TAP: 3-15 M' },
      { id: 'dev', label: '< BACK' },
    ]); M.draw();
  }
  async pedChange(what) {
    const P = this.opts.ped;
    if (what === 'tier') P.tier = { lo: 'mid', mid: 'full', full: 'lo' }[P.tier] || 'mid';
    if (what === 'near') P.near = P.near % 9 + 1;
    if (what === 'dist') P.dist = { 3: 5, 5: 8, 8: 12, 12: 15, 15: 3 }[P.dist] || 5;
    store.set('ped2', P); this.menuPed();
    if (what === 'tier') { this.menu.status = 'LOADING...'; this.menu.draw(); for (const H of Object.values(HEROES)) if (H.rig && !H.hidden && RIGS[H.rig]) await this.pedTierLoad(H.rig); this.needTune = true; this.addDisplays(); this.menu.status = ''; this.menuPed(); }
  }
  // the page you're on, drawn again (the room changed)
  menuRefresh() {
    const pg = this.menu.page;
    if (pg === 'lobby') this.menuLobby(); else if (pg === 'missions') this.menuMissions(); else if (pg.startsWith('mission:')) this.menuMission(pg.slice(8)); else if (pg === 'settings') this.menuSettings(); else if (pg === 'dev') this.menuDev(); else if (pg === 'credits') this.menuCredits(); else if (pg === 'ped') this.menuPed(); else if (pg === 'main') this.menuMain();
  }
  // BODY FIT (as You Can't Hide): slide your own body forward/back and up/down under the headset, and the vest and belt gear with
  // the places you grab it; 2 cm a press, kept on this headset
  menuFit() {
    const M = this.menu, F = this.opts.fit, cm = v => (v >= 0 ? '+' : '') + Math.round(v * 100) + ' CM';
    M.page = 'fit'; M.title = 'BODY FIT'; M.sub = 'LOOK DOWN AT YOURSELF, THEN NUDGE THE BODY UNTIL IT SITS RIGHT';
    M.info = [`BODY  BACK ${cm(F.d)}  UP ${cm(F.up)}     GEAR  FORWARD ${cm(F.gear)}  UP ${cm(F.gup)}`, 'GEAR MOVES THE RIFLE, PISTOL AND MAGAZINE POUCH, AND WHERE YOU GRAB THEM'];
    M.setItems([['BODY BACK', 'back'], ['BODY FORWARD', 'fwd'], ['BODY UP', 'up'], ['BODY DOWN', 'down'], ['GEAR FORWARD', 'nfwd'], ['GEAR BACK', 'nback'], ['GEAR UP', 'gup'], ['GEAR DOWN', 'gdown'], ['RESET', 'reset'], ['DONE', 'done']].map(([label, k]) => ({ id: 'fit:' + k, label }))); M.draw();
  }
  fitStep(k) {
    const F = this.opts.fit;
    if (k === 'reset') Object.assign(F, { d: 0, up: 0, gear: 0, gup: 0 });
    else { const [key, dv] = { fwd: ['d', -0.02], back: ['d', 0.02], up: ['up', 0.02], down: ['up', -0.02], nfwd: ['gear', 0.02], nback: ['gear', -0.02], gup: ['gup', 0.02], gdown: ['gup', -0.02] }[k]; F[key] = Math.round(clamp(F[key] + dv, -0.2, 0.3) * 100) / 100; }
    store.set('fit', F);
  }
  // DEV is locked to the game's creators (17 Dec, Jordan): a keypad for the PIN, checked by the Worker (/api/dev); right once and
  // this headset keeps DEV open (DEV > LOCK DEV closes it again)
  // CREDITS: the studio, the artists whose models we use (CREDITS.md), the sounds; and, at the bottom, DEV for the game's creators
  menuCredits() {
    const M = this.menu; M.page = 'credits'; M.title = 'CREDITS'; M.sub = 'A BRECCIASTUDIO GAME  -  BUILT WITH WONDERLAND ENGINE'; this.hidePreview(); M.info = [];
    const rows = []; for (let i = 0; i < CREDIT_ARTISTS.length; i += 6) rows.push(CREDIT_ARTISTS.slice(i, i + 6).join(', '));
    M.setItems([
      ...rows.map((r, i) => ({ id: 'noop', label: (i ? '' : 'MODELS: ') + r, disabled: true })),
      { id: 'noop', label: 'SOUND AND MUSIC: KENNEY, FREE FIREARM SOUND LIBRARY, PIXABAY ARTISTS (ABSOUNDS, NASTELBOM, DENNISH18)', disabled: true },
      { id: 'film', label: 'WATCH THE OPENING FILM', note: 'HOW THE CREW SPLIT UP' },
      { id: 'dev', label: 'DEV', note: 'CREATORS ONLY' },
      { id: 'main', label: '< BACK' },
    ]); M.draw();
  }
  menuDevLock() {
    const M = this.menu; M.page = 'devlock'; M.title = 'DEV: CREATORS ONLY'; M.sub = 'PIN: ' + (this.devPin ? '*'.repeat(this.devPin.length) : '_');
    M.setItems([...'1234567890'.split('').map(c => ({ id: 'p' + c, label: c, cell: true })), { id: 'pback', label: '<', cell: true }, { id: 'pok', label: 'OK', cell: true }, { id: 'cancel', label: 'X', cell: true }]); M.draw();
  }
  async devUnlock() {
    const pin = this.devPin; this.menu.status = 'CHECKING...'; this.menuDevLock(); let ok = false;
    try { const r = await fetch('/api/dev', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin }) }); const j = r && r.ok ? await r.json() : null; ok = !!(j && j.ok); if (ok && j.ticket) store.set('devTicket', j.ticket); /* what PvP's server asks for */ } catch (e) { /* offline: stays locked */ }
    if (this.menu.page !== 'devlock') return;
    this.devPin = ''; if (ok) { this.devOk = true; store.set('devOk', true); this.menu.status = ''; this.menuDev(); if (this.heroesDone) this.testHeroes(); } else { this.menu.status = 'WRONG PIN'; this.menuDevLock(); }
  }
  menuJoin() {
    const M = this.menu; M.page = 'join'; M.title = 'JOIN A ROOM'; M.sub = 'CODE: ' + (this.joinCode + '____').slice(0, 4).split('').join(' ');
    M.setItems([...CODE_CHARS.split('').map(c => ({ id: 'k' + c, label: c, cell: true })), { id: 'back', label: '<', cell: true }, { id: 'cancel', label: 'X', cell: true }]); M.draw();
  }
  menuPause() {
    if (this.mp) return this.menuPvpPause();
    if (this.invader) return this.menuInvader();
    if (this.arena) return this.menuArena();
    const M = this.menu, host = this.net.isHost; M.page = 'pause'; M.title = 'PAUSED'; M.sub = this.net.online ? 'THE MISSION KEEPS RUNNING IN CO-OP' : ((this.levelDef && this.levelDef.title) || 'THE DOJO');
    M.setItems([{ id: 'resume', label: 'RESUME' }, { id: 'map', label: 'MAP & OBJECTIVES' }, { id: 'moves', label: 'YOUR HERO\'S MOVES' }, { id: 'restart', label: 'RESTART MISSION', disabled: !host }, { id: 'dojo', label: 'ABORT TO THE DOJO', disabled: this.net.online && !host }, { id: 'fb', label: 'FEEDBACK & IDEAS' }]); M.draw();
  }
  menuEnd(won, why) {
    this.endArgs = [won, why]; if (this.invader) return this.menuInvader(won, why);
    const M = this.menu, host = this.net.isHost; M.page = 'end'; M.title = won ? 'MISSION COMPLETE' : 'MISSION FAILED'; M.sub = why;
    const m = this.mission; M.info = m ? [`KILLS ${m.kills}   ${m.def.chargeWord || 'CHARGES'} ${m.charges.filter(c => !c.armed).length}/${m.charges.length}   HOSTAGES SAFE ${m.hostages.filter(h => h.safe).length}/${m.hostages.length}   TIME LEFT ${fmt(m.time)}`] : [];
    // (30 Dec) a win with the free game: what's next, and the way to it. Never after a failed mission
    const offer = won && !this.fullGame(); if (offer) { this.steps.step('offer'); M.info.push('NEXT WITH THE FULL GAME: THE DAM WITH JEAN-CLAUDE DAM, DOWNTOWN WITH WEST PIPES, THEN THREE MORE MISSIONS'); }
    M.setItems([...(offer ? [{ id: 'fullgame', label: 'KEEP GOING: THE FULL GAME', note: (this.unlock ? this.unlock.price : 'US$14.99') + '  -  5 MISSIONS, 6 HEROES', big: true }] : []), { id: 'restart', label: 'PLAY AGAIN', disabled: !host }, { id: 'dojo', label: 'BACK TO THE DOJO', disabled: this.net.online && !host }, { id: 'fb', label: 'FEEDBACK & IDEAS', note: 'TELL US WHAT YOU THOUGHT' }]); M.draw();
    this.menuFront(); M.show(true);
  }
  // ---- playing as a terrorist (invade): an invader joins a stranger's mission in play, as Ramon's body with his machine gun, inside
  // one of the terrorists. The host's mission (mission.js INVADE) moves him and decides his shots; he can't touch hostages or bombs
  invadeOn() { return INVADE_ON || !!this.opts.invTest; }
  invadeTick() {   // your terrorist on the host: his health is yours; if the host held you back (a wall, a kick, too fast), you go where he is
    const I = this.invader, m = this.mission, e = m && I.e >= 0 ? m.enemies[I.e] : null; if (!e) return;
    if (e.state === 'dead') { this.p.alive = false; return; }
    this.p.hp = Math.max(1, Math.round(this.maxHp * e.hp / (e.maxHp || 100)));
    if (distXZ(e.pos, this.p.body) > 2.5 || Math.abs(e.pos[1] - this.p.body[1]) > 1.5) { this.p.body = e.pos.slice(); this.p.feet = e.pos.slice(); this.placeRig && this.placeRig(); }
  }
  async invadeStart() {
    if (this.invader || this.mode !== 'dojo') return; this.say('LOOKING FOR A MISSION TO INVADE...');
    const code = await this.net.quick('enemy'); if (!code) { this.say('NO MISSIONS TO INVADE RIGHT NOW - TRY AGAIN SOON'); return; }
    this.invader = { e: -1, back: this.heroId, score: null, at: 0 }; this.dropRemotes();
    if (this.heroId !== 'rambo') this.setHero('rambo', true);
    this.net.connect(code, 'ENEMY', '', false, 'enemy'); this.menuMain();
  }
  invadeLeave(msg = 'YOU LEFT THEIR MISSION') {
    const I = this.invader; if (!I) return; this.invader = null; this.net.close(); this.dropRemotes(); this.say(msg);
    if (this.mode !== 'dojo') this.enterDojo(); if (I.back && I.back !== this.heroId) this.setHero(I.back, true);
  }
  menuInvader(won = null, why = '') {
    const M = this.menu, I = this.invader, sc = (I && I.score) || null; M.page = won === null ? 'pause' : 'end';
    M.title = won === null ? 'INVADING' : won ? 'THE HEROES WON' : 'THE HEROES LOST'; M.sub = won === null ? 'YOU ARE A TERRORIST IN SOMEONE ELSE\'S MISSION' : why || '';
    M.info = sc ? ['TIME ALIVE ' + fmt(sc.t || 0) + '   LIVES ' + (sc.lives || 0), 'HEROES DOWNED ' + (sc.downs || 0) + '   HITS ' + (sc.hits || 0)] : ['TAKE THE HEROES DOWN BEFORE THEY FINISH THE MISSION', 'YOU CAN\'T TOUCH HOSTAGES OR BOMBS. DOWN, YOU COME BACK AS ANOTHER TERRORIST'];
    M.setItems([...(won === null ? [{ id: 'resume', label: 'RESUME' }] : []), { id: 'invleave', label: 'LEAVE - BACK TO THE DOJO' }]); M.draw();
  }
  // the host's room settings for the lobby: open to strangers, invaders allowed (Settings), a mission in play
  roomInfo() { const N = this.net; if (!N.online || !N.isHost || this.invader) return; N.send({ t: 'open', open: N.open, inv: this.invadeOn() && this.opts.invaders !== false, live: this.mode === 'mission' }); }
  // FEEDBACK & IDEAS (21 Dec, Jordan: "I'd rather have people leave feedback in a helpful manner than leave 1 star reviews"), as in
  // You Can't Hide: from the main menu, the pause menu and the end of a mission. Pick a topic, type on the headset's own keyboard, SEND:
  // worker/index.js /api/feedback posts it to the game's Discord staff channel.
  // (28 Dec) On Jordan's headset the Quest's keyboard opened but its words never reached this game, so the menu has its own keyboard
  // (menuFbKeys); a headset where DEV > KEYBOARD TEST found a way that works uses the Quest's (keyboard.js)
  menuFeedback(from) {
    const M = this.menu, F = this.fb || (this.fb = { topic: 'idea', text: '', status: '', from: 'main' }); if (from) F.from = from;
    M.page = 'fb'; M.title = 'FEEDBACK & IDEAS'; M.sub = F.status || 'BUGS, IDEAS, MISSIONS OR HEROES YOU WANT: IT GOES STRAIGHT TO THE STUDIO'; this.hidePreview();   // (28 Dec: what happened, right under the title)
    const words = F.text ? F.text.split(/\s+/) : [], lines = []; let cur = '';
    for (const w of words) { if ((cur + ' ' + w).trim().length > 72) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } if (cur) lines.push(cur);
    const top = [F.text ? 'YOUR MESSAGE (' + F.text.length + '/500):' : 'YOUR MESSAGE: NOTHING YET - PICK TYPE A MESSAGE', ...lines.slice(0, 4).map(l => '  ' + l), ...(lines.length > 4 ? ['  ...'] : []),
      'SENT WITHOUT YOUR NAME: WE READ EVERY ONE, BUT CAN\'T ANSWER HERE. PLEASE LEAVE OUT PERSONAL DETAILS.'];
    M.info = top.reverse();   // (the menu draws its info lines from the bottom up)
    const NAME = { idea: 'IDEA / FEATURE', bug: 'BUG', map: 'MISSION OR HERO REQUEST', other: 'OTHER' };
    M.setItems([{ id: 'fbtopic', label: 'TOPIC: ' + NAME[F.topic], note: 'TAP TO CHANGE' }, { id: 'fbtype', label: F.text ? 'CHANGE YOUR MESSAGE' : 'TYPE A MESSAGE', note: 'OPENS A KEYBOARD' }, { id: 'fbsend', label: 'SEND', disabled: (F.text || '').trim().length < 3 }, { id: 'fbback', label: 'BACK' }]); M.draw();
  }
  fbAct(id) {
    const F = this.fb || (this.fb = { topic: 'idea', text: '', status: '', from: 'main' }), TOP = ['idea', 'bug', 'map', 'other'];
    if (id === 'fbtopic') { F.topic = TOP[(TOP.indexOf(F.topic) + 1) % TOP.length]; return this.menuFeedback(); }
    if (id === 'fbback') { F.status = ''; if (F.from === 'end' && this.endArgs) return this.menuEnd(...this.endArgs); if (F.from === 'pause') return this.menuPause(); return this.menuMain(); }
    if (id === 'fbtype') {
      if (!(this.engine.xr && this.engine.xr.session) && typeof prompt === 'function') { const t = prompt('Your feedback or idea (up to 500 characters):', F.text); if (t != null) { F.text = t.slice(0, 500); F.status = ''; } return this.menuFeedback(); }
      const ses = this.engine.xr && this.engine.xr.session, way = store.get('kbWay', 0); if (this.fbOwn || !way || !ses || !ses.isSystemKeyboardSupported) return this.menuFbKeys();
      this.keys.open(way, F.text, ses, { canvas: this.engine.canvas, text: t => { F.text = t; F.status = ''; if (this.menu.page === 'fb') this.menuFeedback(); },
        done: t => { if (this.menu.page !== 'fb') return; F.text = t; F.status = ''; if (!t) { this.fbOwn = true; return this.menuFbKeys(); } F.status = 'NOT SENT YET - PICK SEND'; this.menuFeedback(); } });
      F.status = 'TYPE ON THE KEYBOARD, CLOSE IT, THEN PICK SEND'; return this.menuFeedback();
    }
    if (id.startsWith('fbk:')) { if (F.text.length < 500 && !(id === 'fbk: ' && (!F.text || F.text.endsWith(' ')))) F.text += id.slice(4); return this.menuFbKeys(); }
    if (id === 'fbdel') { F.text = F.text.slice(0, -1); return this.menuFbKeys(); }
    if (id === 'fbword') { F.text = F.text.replace(/\s*\S*\s*$/, ''); if (F.text) F.text += ' '; return this.menuFbKeys(); }
    if (id === 'fbdone') return this.menuFeedback();
    if (id === 'fbsend') {
      if ((F.text || '').trim().length < 3) { F.status = 'TYPE A MESSAGE FIRST'; return this.menuFeedback(); }
      if (F.busy) return; F.busy = true; F.status = 'SENDING...'; this.menuFeedback();
      const body = { topic: F.topic, text: F.text === F.text.toUpperCase() ? sentences(F.text) : F.text, map: this.mode === 'mission' ? this.levelId : 'dojo', hero: this.hero && this.hero.name, plat: this.unlock && this.unlock.store ? 'Quest app' : this.input.xr ? 'VR browser' : 'desktop', full: this.fullGame(), coop: !!(this.net.online && this.net.peers.size), where: F.from };
      const done = r => { F.busy = false; if (r && r.ok) { F.text = ''; F.status = 'SENT - THANK YOU! IT GOES STRAIGHT TO THE STUDIO'; this.sfx.play('ok'); }
        else F.status = r && r.why === 'slow' ? 'THAT IS A LOT AT ONCE - TRY AGAIN IN A FEW MINUTES' : r && r.why === 'off' ? 'FEEDBACK ISN\'T SWITCHED ON YET - SORRY!' : r && r.why === 'empty' ? 'TYPE A MESSAGE FIRST' : r && r.why === 'discord' ? 'OUR MESSAGE BOX ISN\'T ANSWERING (' + r.code + ') - TRY AGAIN LATER' : 'COULDN\'T SEND IT (NO CONNECTION?) - TRY AGAIN LATER';
        if (this.menu.page === 'fb') this.menuFeedback(); };
      return fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()).catch(() => ({ ok: false, why: 'net' })).then(done);
    }
  }
  // DEV > KEYBOARD TEST: each way of asking for the headset's keyboard; letters show here as they arrive. SEND THE RESULTS posts what
  // the browser did to the feedback channel
  menuKbTest() {
    const M = this.menu, T = this.kbT || (this.kbT = { r: {}, now: 0, live: '', msg: '' }), way = store.get('kbWay', 0);
    M.page = 'kbtest'; M.title = 'KEYBOARD TEST'; M.sub = T.now ? 'YOU TYPED: ' + (T.live || '(NOTHING HERE YET)') : T.msg || 'PICK A WAY, TYPE "TEST", CLOSE THE KEYBOARD. THEN THE NEXT ONE'; M.info = []; M.status = ''; this.hidePreview();
    M.setItems([...Object.entries(WAYS).map(([k, l]) => ({ id: 'kb:' + k, label: k + '  ' + l, note: T.r[k] ? (T.r[k].t ? 'WORKS: ' + T.r[k].t.slice(0, 14).toUpperCase() : 'NO TEXT CAME') + (way == k ? ' (IN USE)' : '') : '' })), { id: 'kbsend', label: 'SEND THE RESULTS TO DISCORD', disabled: !Object.keys(T.r).length }, { id: 'dev', label: '< BACK' }]); M.draw();
  }
  async kbAct(id) {
    const T = this.kbT, ses = this.engine.xr && this.engine.xr.session, back = () => { if (this.menu.page === 'kbtest') this.menuKbTest(); };
    if (id === 'kbsend') {
      T.msg = 'SENDING...'; back(); let ok = 0; const L = Object.entries(T.r);
      for (const [k, v] of L) { const r = await fetch('/api/kbtest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ way: +k, name: WAYS[k], n: v.t.length, log: v.log }) }).then(x => x.json()).catch(() => null); if (r && r.ok) ok++; }
      T.msg = ok === L.length ? 'SENT - THANK YOU' : `ONLY ${ok} OF ${L.length} SENT - TRY AGAIN IN A MINUTE`; return back();
    }
    const k = +id.slice(3); if (!ses || !ses.isSystemKeyboardSupported) { T.msg = 'NO HEADSET KEYBOARD HERE'; return back(); }
    T.now = k; T.live = ''; T.msg = ''; this.keys.open(k, '', ses, { canvas: this.engine.canvas, text: t => { T.live = t.toUpperCase().slice(0, 40); back(); },
      done: (t, raw, log) => { T.now = 0; T.r[k] = { t, log }; if (t && !store.get('kbWay', 0)) { store.set('kbWay', k); this.fbOwn = false; } T.msg = t ? `WAY ${k} WORKS: FEEDBACK USES IT NOW` : `WAY ${k}: NO TEXT CAME`; back(); } }); back();
  }
  menuFbKeys() {   // the keyboard on the menu: point the gun, pull the trigger
    const M = this.menu, F = this.fb, W = M.cw, gap = 8, rows = ['1234567890-', "QWERTYUIOP'", 'ASDFGHJKL,.', 'ZXCVBNM?!:/'], n = 11, kw = (W - 60 - gap * (n - 1)) / n, y0 = 232, kh = Math.min(74, (M.ch - y0 - 20 - gap * 4) / 5), at = (x, row, w) => ({ x, y: y0 + row * (kh + gap), w, h: kh }), out = [];
    M.page = 'fbkeys'; M.title = 'YOUR MESSAGE'; M.sub = ''; M.info = []; M.status = ''; this.hidePreview();
    rows.forEach((l, i) => l.split('').forEach((c, x) => out.push({ id: 'fbk:' + c, label: c, rect: at(30 + x * (kw + gap), i, kw) })));
    let x = 30; for (const [id, label, w] of [['fbdone', 'BACK', 1.6], ['fbword', 'DELETE WORD', 2.4], ['fbk: ', 'SPACE', 3], ['fbdel', 'DELETE', 1.8], ['fbsend', 'SEND', 2.2]]) { const pw = (W - 60 - gap * 4) * w / 11; out.push({ id, label, rect: at(x, 4, pw), disabled: id === 'fbsend' && F.text.trim().length < 3 }); x += pw + gap; }
    const lines = ['']; for (const w of F.text.split(' ')) { const l = lines[lines.length - 1], nx = l ? l + ' ' + w : w; if (nx.length > 50 && l) lines.push(w); else lines[lines.length - 1] = nx; } if (F.text.endsWith(' ') && lines[lines.length - 1]) lines[lines.length - 1] = lines[lines.length - 1].trimEnd() + ' ';
    lines[lines.length - 1] += '_'; M.body = F.text ? lines.slice(-3) : ['POINT AT THE KEYS AND PULL THE TRIGGER', '_']; M.setItems(out); M.draw();
  }
  menuFront() {   // bring the terminal in front of the player
    const h = this.headWorld(), f = forward(this.headYaw()); this.menu.place([h[0] + f[0] * 1.8, h[1] - 0.1, h[2] + f[2] * 1.8], this.headYaw());
  }
  pick(item) {
    if (!item) return; this.sfx.play('ui_1');
    const id = item.id;
    if (id === 'pvp' || id.startsWith('pvp:')) return this.pvpPick(id);
    if (id === 'drill') { this.drill.start(); this.drillShots = 0; this.say('DRILL: SHOOT THE TARGETS'); this.sfx.play('power_1'); }
    else if (id === 'main') { this.menu.status = ''; this.menuMain(); }
    else if (id === 'fb') this.menuFeedback(this.menu.page === 'end' ? 'end' : this.menu.page === 'pause' ? 'pause' : 'main');
    else if (id.startsWith('fb')) return this.fbAct(id);
    else if (id === 'kbtest') { this.kbT = null; store.set('kbWay', 0); this.menuKbTest(); }
    else if (id.startsWith('kb')) return this.kbAct(id);
    else if (id === 'lobby') this.menuLobby();
    else if (id === 'missions') this.menuMissions();
    else if (id === 'discord') this.linkOpen(DISCORD);
    else if (id === 'credits') this.menuCredits();
    else if (id === 'fullgame') this.menuFull();
    else if (id === 'fullback') { this.menu.status = ''; if (this.fullFrom === 'end' && this.mode === 'mission' && this.endArgs) this.menuEnd(...this.endArgs); else if (this.fullFrom === 'pvp') this.menuPvp(); else this.menuMain(); }
    else if (id === 'buyfull' || id === 'restorefull') { const U = this.unlock; if (!U) return; if (id === 'buyfull') this.steps.step('buy'); this.menuFull(id === 'buyfull' ? 'OPENING THE STORE...' : 'CHECKING...');
      (id === 'buyfull' ? U.buy() : U.restore()).then(ok => { this.platesRefresh(); if (ok) { if (id === 'buyfull') this.steps.step('bought'); this.say('FULL GAME UNLOCKED - THE DAM AND DOWNTOWN ARE OPEN'); this.sfx.play('power_1'); } if (this.menu.page === 'fullgame') this.menuFull(ok ? 'THANK YOU!' : id === 'buyfull' ? 'NOT BOUGHT' : 'NO PURCHASE FOUND ON THIS ACCOUNT'); })
        .catch(e => { if (this.menu.page === 'fullgame') this.menuFull(/abort|cancel/i.test(String(e && (e.name || e.message))) ? 'CANCELLED' : 'THE STORE DID NOT ANSWER - TRY AGAIN'); }); }
    else if (id === 'settings') this.menuSettings();
    else if (id === 'dev') { if (this.devOk || store.get('devOk', false)) this.menuDev(); else { this.devPin = ''; this.menu.status = ''; this.menuDevLock(); } }   // (locked: the creator's PIN first)
    else if (id === 'ped') this.menuPed();
    else if (id.startsWith('ped:')) this.pedChange(id.slice(4));
    else if (id.startsWith('mis:')) this.menuMission(id.slice(4));
    else if (id === 'quick') { this.menu.status = 'FINDING A ROOM...'; this.menu.draw(); this.net.quick().then(code => { if (this.net.online) return; this.net.connect(code || newCode(this.r), this.hero.name, this.heroId); this.menu.status = code ? 'JOINING ' + code + '...' : 'NO OPEN ROOM - OPENING ONE...'; this.menuLobby(); }); }
    else if (id === 'open') { if (this.net.online && this.net.isHost) { this.net.setOpen(!this.net.open); this.menuLobby(); } }
    else if (id.startsWith('go:') || id === 'dam' || id === 'jungle') { const lv = id.replace(/^go:/, ''); if (this.net.online && !this.net.isHost) return; if (!this.prog.mapOpen(lv)) { const why = this.prog.mapLock(lv); this.say('LOCKED: ' + why); if (why === 'FULL GAME') this.menuFull(); return; } const seed = 1 + ((this.r() * 1e6) | 0); const night = !!(LEVELS[lv] && LEVELS[lv].L.night && this.nightPick); if (this.net.online) this.net.send({ t: 'start', level: lv, seed, night }); if (this.mapBoard) this.mapBoard.show(false); this.enterMission(seed, lv, night); }
    else if (id === 'host') { this.net.connect(newCode(this.r), this.hero.name, this.heroId); this.menu.status = 'CONNECTING...'; this.menuLobby(); }
    else if (id === 'leave') { this.net.close(); this.dropRemotes(); this.menuLobby(); }
    else if (id === 'join') { this.joinPvp = false; this.joinCode = ''; this.menuJoin(); }
    else if (id[0] === 'k' && this.menu.page === 'join') { this.joinCode += id.slice(1); if (this.joinCode.length >= 4) { if (this.joinPvp) { this.joinPvp = false; this.pvpConnect(this.joinCode); return; } this.net.connect(this.joinCode, this.hero.name, this.heroId); this.menu.status = 'JOINING ' + this.joinCode + '...'; this.menuLobby(); } else this.menuJoin(); }
    else if (id === 'back') { this.joinCode = this.joinCode.slice(0, -1); this.menuJoin(); }
    else if (id[0] === 'p' && /^p\d$/.test(id) && this.menu.page === 'devlock') { if (this.devPin.length < 12) this.devPin += id.slice(1); this.menuDevLock(); }
    else if (id === 'pback') { this.devPin = this.devPin.slice(0, -1); this.menuDevLock(); }
    else if (id === 'pok') this.devUnlock();
    else if (id === 'invade') this.invadeStart();
    else if (id === 'invaders') { this.opts.invaders = this.opts.invaders === false; store.set('invaders', this.opts.invaders); this.roomInfo(); this.menuSettings(); }
    else if (id === 'arun') { this.arena.run = { i: -1, t: 0 }; this.arena.res = {}; this.arenaNext(); this.paused = false; this.menu.show(false); }
    else if (id === 'anum') { const N = [15, 11, 7, 0]; this.arenaCrowd(N[(N.indexOf(this.arena.n) + 1) % N.length]); this.arena.run = null; this.menuArena(); }
    else if (id === 'adet') { this.arena.det = this.arena.det === 'auto' ? 'light' : 'auto'; this.arena.run = null; this.arenaReset(); this.menuArena(); }
    else if (id === 'baked') { this.opts.baked = this.opts.baked === false; store.set('baked', this.opts.baked); if (this.mode === 'dojo') this.dojoLight(); this.menuDev(); }
    else if (id === 'invtest') { this.opts.invTest = !this.opts.invTest; store.set('invTest', this.opts.invTest); this.roomInfo(); this.menuDev(); }
    else if (id === 'invleave') this.invadeLeave();
    else if (id === 'resetprog') { this.prog = new Progress(null); this.prog.all = false; store.set('unlockAll', false); store.set('progress', this.prog.data());
      if (typeof fetch === 'function' && this.pid) fetch('/api/progress/' + this.pid, { method: 'DELETE' }).catch(() => {});   // the Worker's copy too (it never forgets otherwise)
      if (!this.prog.heroOpen(this.heroId)) this.setHero(START_HEROES[0]); this.platesRefresh(); this.menu.status = 'PROGRESS RESET'; this.menuDev(); }
    else if (id === 'devlock') { this.devOk = false; store.set('devOk', false); if (this.hero.hidden && !this.opts.heroTest) this.setHero(START_HEROES[0]); if (this.mode === 'dojo' && (this.displays || []).some(D => D.slot.test)) this.enterDojo(); else this.menuMain(); }   // their pedestals go too
    else if (id === 'cancel' && this.menu.page === 'devlock') this.menuCredits();
    else if (id === 'cancel') { if (this.joinPvp) { this.joinPvp = false; this.menuPvp(); } else this.menuLobby(); }
    else if (id === 'fit') this.menuFit();
    else if (id.startsWith('fit:')) { const k = id.slice(4); if (k === 'done') this.menuSettings(); else { this.fitStep(k); this.menuFit(); } }
    else if (id === 'unlockall') { this.prog.all = !this.prog.all; store.set('unlockAll', this.prog.all); this.platesRefresh(); this.menuDev(); }
    else if (id === 'music') { this.opts.music = !this.opts.music; store.set('music', this.opts.music);
      if (!this.opts.music && this.music && this.mode === 'dojo') { this.music.stop(); this.music = null; } else if (this.opts.music && this.mode === 'dojo') this.dojoMusic(); this.menuSettings(); }
    else if (id === 'musvol-' || id === 'musvol+') { const v = Math.round((this.opts.musicVol + (id === 'musvol+' ? 10 : -10)) / 10) * 10; this.opts.musicVol = Math.max(0, Math.min(100, v)); store.set('musicVol', this.opts.musicVol);
      if (this.music && this.music.gain && !this.musicDuck) this.music.gain(this.musicGain()); this.menuSettings(); }
    else if (id === 'counts') { this.opts.counts = !this.opts.counts; store.set('counts', this.opts.counts); this.menuSettings(); }
    else if (id === 'film') { this.introPrep(); if (this.introOn()) this.intro.xrT = 0; }
    else if (id === 'vig') { this.opts.vignette = !this.opts.vignette; store.set('vignette', this.opts.vignette); this.menuSettings(); }
    else if (id === 'turn') { this.opts.turn = this.opts.turn === 'snap' ? 'smooth' : 'snap'; store.set('turn', this.opts.turn); this.menuSettings(); }
    else if (id === 'moves') this.showMoves(true);
    else if (id === 'map') { if (this.movesBoard) this.movesBoard.show(false); this.showMap(); }
    else if (id === 'resume') { this.paused = false; this.menu.show(false); if (this.movesBoard) this.movesBoard.show(false); }
    else if (id === 'restart') { const seed = (this.r() * 1e6) | 0, lv = this.levelId || 'dam', night = !!this.night; if (this.net.online) this.net.send({ t: 'start', level: lv, seed, night }); this.enterMission(seed, lv, night); }
    else if (id.startsWith('tod:')) { this.nightPick = !this.nightPick; this.menuMission(id.slice(4)); }
    else if (id === 'dojo') { const first = this.menu.page === 'end' && !store.get('introSeen', false); if (this.net.online) this.net.send({ t: 'dojo' }); this.enterDojo(); if (first && this.input.xr) { store.set('introSeen', true); this.introPrep(); } }   // the opening film: after your first mission, not before it (30 Dec)
  }

  // ---------- co-op ----------
  netHandlers() {
    const N = this.net;
    N.on('status', s => { if (this.invader && (s === 'offline' || s === 'full')) { this.invadeLeave(s === 'full' ? 'THAT MISSION IS FULL - TRY AGAIN' : 'LOST THE CONNECTION'); return; } if (s === 'online') this.roomInfo();
      const was = this.netWas; this.netWas = s;
      this.menu.status = s === 'online' ? '' : s === 'full' ? 'ROOM FULL' : s === 'offline' ? '' : s === 'reconnecting' ? 'RECONNECTING...' : this.menu.status;
      if (this.mode === 'dojo' && this.menu.page !== 'join') this.menuRefresh();
      // (17 Dec) a dropped connection is said out loud, and tried again (net.js); friends' bodies go until they're back
      if (s === 'reconnecting') { if (was !== 'reconnecting') { this.dropRemotes(); this.say('CONNECTION LOST - RECONNECTING...'); } return; }
      if (s === 'online') { this.say(was === 'reconnecting' ? 'RECONNECTED - ROOM ' + N.code : N.isHost ? 'ROOM ' + N.code + ' OPEN' : 'JOINED ROOM ' + N.code); return; }
      if (s === 'offline' && (was === 'reconnecting' || was === 'online')) { this.dropRemotes(); this.say('CONNECTION LOST - YOU ARE ON YOUR OWN'); }
    });
    N.on('join', m => { if (m.role === 'enemy') { this.say('AN ENEMY PLAYER HAS INVADED'); if (N.isHost && this.mission && !this.mission.invJoin(m.id)) N.send({ t: 'invFull', to: m.id }); } else this.say('A HERO JOINED'); if (N.isHost && this.mode === 'mission') N.send({ t: 'start', level: this.levelId || 'dam', seed: this.missionSeed || 1, night: !!this.night, to: m.id }); if (this.mode === 'dojo') this.menuRefresh(); });
    N.on('leave', m => { if (N.isHost && this.mission && this.mission.inv.has(m.id)) { this.mission.invLeave(m.id); this.say('THE INVADER LEFT'); return; } const r = this.remotes.get(m.id); if (r) { this.dropRemoteVisual(r); this.remotes.delete(m.id); } this.say('A HERO LEFT'); if (this.mode === 'dojo') this.menuRefresh(); });
    N.on('roster', () => { if (this.mode === 'dojo') this.menuRefresh(); });
    N.on('p', m => { let r = this.remotes.get(m.f); if (!r) { r = { id: m.f, pose: m, show: null }; this.remotes.set(m.f, r); } r.pose = m; r.seen = performance.now(); });
    N.on('start', m => { if (m.f !== N.host) return; const lv = m.level || 'dam';
      // a guest without the full game can't follow the host into a mission it opens: back to the dojo, out of the room (17 Dec)
      if (MISSIONS[lv] && !this.prog.mapPaid(lv) && !this.invader) {   /* an invader may go anywhere (21 Dec, Jordan: free players can invade any mission) */
         this.say('THE HOST PICKED A FULL-GAME MISSION - UNLOCK IT IN THE MENU'); N.close(); this.dropRemotes(); if (this.mode !== 'dojo') this.enterDojo(); return; }
      this.enterMission(m.seed || 1, lv, !!m.night); });
    N.on('dojo', m => { if (m.f === N.host && this.mode !== 'dojo') this.enterDojo(); });
    N.on('s', m => { if (this.mission && !N.isHost && m.f === N.host) this.mission.applySnapshot(m.s); });
    N.on('ev', m => { if (!N.isHost) for (const e of m.list) this.onEvent(e, true); });
    N.on('spar', m => { if (m.to !== N.id || this.mode !== 'dojo') return; const sd = this.blockArm(); if (sd) { this.useBlock(sd); N.send({ t: 'spar-r', to: m.f, blocked: 1 }); return; }
      N.send({ t: 'spar-r', to: m.f }); this.pvp.them++; this.input.haptic(this.input.L, 0.8, 60); this.input.haptic(this.input.R, 0.8, 60); this.sfx.play('impact_2', null, 0.8); this.pvpCheck(); });
    N.on('spar-r', m => { if (m.to !== N.id || this.mode !== 'dojo') return; if (m.blocked) { this.say('BLOCKED'); this.sfx.play('impact_3', null, 0.6); return; } this.pvp.you++; this.pvpCheck(); });
    // an invader's move and shot (the host's mission checks them: mission.js invMove, invFire); a hero he downed; his score at the end
    N.on('ep', m => { if (!N.isHost || !this.mission || !Array.isArray(m.b)) return; const now = performance.now(), I = this.mission.inv.get(m.f); if (!I) return; this.mission.invMove(m.f, m.b.slice(0, 3), m.b[3], ((now - (I.lastEp || now - 66)) / 1000)); I.lastEp = now; });
    N.on('ef', m => { if (N.isHost && this.mission) this.mission.invFire(m.f, m.d, this.lastPlayers || []); });
    N.on('invDowned', m => { if (N.isHost && this.mission) this.mission.invDowned(m.pc); });
    N.on('invScore', m => { if (this.invader && m.to === N.id) { this.invader.score = m.sc; if (this.menu.page === 'end') this.menuInvader(...(this.endArgs || [false, ''])); } });
    N.on('invFull', m => { if (this.invader && m.to === N.id) this.invadeLeave('THAT MISSION HAS ENOUGH INVADERS - TRY AGAIN'); });
    N.on('hit', m => { if (N.isHost && this.mission) this.mission.hitEnemy(m.e, m.part, m.dmg, m.f, m.stun || 0, m.push || null, m.kv || null, !!m.m); });
    N.on('dance', m => this.remoteDance(m.f, !!m.on));
    N.on('splits', m => { const r = this.remotes.get(m.f); if (r) r.splitT = 0; });   // a friend's splits (Jean-Claude Dam): his model drops into them
    N.on('puff', m => { if (!Array.isArray(m.p) || m.p.length !== 3 || !m.p.every(Number.isFinite) || this.mode === 'menu') return; this.smokeAt(m.p, clamp(+m.s || 2.4, 1, 5), clamp(+m.l || 0.45, 0.2, 1)); if (typeof m.snd === 'string' && /^(kick_[12]|impact_[1-4])$/.test(m.snd)) this.sfx.play(m.snd, m.p, 0.9); });   // a friend's punch or kick landing: his dust and thud
    N.on('kick', m => { const r = this.remotes.get(m.f); if (r && r.show && r.show.c && r.show.c.kickLeg) r.show.c.kickLeg(); });   // a friend's karate kick: his model kicks
    N.on('hhit', m => { if (N.isHost && this.mission) this.mission.hitHostage(m.h, m.f); });
    N.on('noise', m => { if (N.isHost && this.mission) this.mission.heard(m.p, !!m.s, m.f); });
    N.on('work', m => { if (N.isHost && this.mission) this.mission.work(m.k, m.id, m.f, Array.isArray(m.dt) ? m.dt : Math.min(0.2, m.dt)); });
    N.on('dmg', m => this.hurt(m.amt));
    N.on('revive', () => { if (!this.p.alive && !this.hero.pair) { this.p.alive = true; this.p.hp = this.maxHp / 2; if (this.hero.power) this.power = Math.max(this.power || 0, 60); this.say('BACK ON YOUR FEET'); } });
    N.on('shot', m => { this.shotFx(m.o, m.h, m.w, false); this.sfx.play(WEAPONS[m.w] ? WEAPONS[m.w].sound : 'rifle_1', m.o, m.q ? 0.2 : 0.9); });
  }
  // a terrorist Policebot shot in a limb: `down` m lower than standing (on his knees). Gun dropped: it lies on the floor in front of him
  // and he clutches his arm; otherwise he aims it from where he is
  limbArms(e, ec, c, down) {
    const f = forward(e.yaw), r = right(e.yaw), at = (fw, side, up) => add(addScaled(addScaled(e.pos, f, fw), r, side), [0, up, 0]);
    if (e.disarmed) {
      ec.gun.setPositionWorld(at(0.55, 0.3, 0.06)); ec.gun.setRotationWorld(qmul(qlook(norm(add(f, scale(r, 0.8)))), qaxis([0, 0, 1], Math.PI / 2)));
      const pole = at(-0.6, 0, 0.9 - down); c.reach('R', at(0.16, 0.2, 0.98 - down), pole); c.reach('L', at(0.2, 0.17, 1.16 - down), pole); return;
    }
    const grip = at(0.3, 0.14, 1.33 - down), L = e.lastSeen ? norm(sub(e.lastSeen, grip)) : f, aim = L[0] * f[0] + L[2] * f[2] < 0.4 ? f : L;
    ec.gun.setPositionWorld(grip); ec.gun.setRotationWorld(qlook(aim)); c.holdGun(grip, gunPoint(ec.gun, RIFLE.fore));
  }
  // a terrorist's rifle shown or hidden (only when that changes: the rifle is 32 parts), the near or the far copy
  showGun(ec, on) {
    if (ec.shown === on) return; ec.shown = on; setActive(ec.gun, on);
    if (on && ec.gunFar && ec.gunHi) { setActive(ec.gunHi, ec.gunNear); setActive(ec.gunFar, !ec.gunNear); }
  }
  // a terrorist or hostage: full model within NPC_NEAR metres, the light copy (models/lo/, where there is one) beyond
  lodChar(kind) {
    const hi = new Character(this.gfx, this.prefabs[kind], kind, this.levelRoot), lp = this.prefabs['lo_' + kind];
    return new LodChar(hi, lp ? new Character(this.gfx, lp, kind, this.levelRoot) : null, NPC_NEAR);
  }
  // heroes on their pedestals: one per slot whose model has loaded (the rest load in the background and step up when they arrive)
  // Level of detail: every pedestal keeps a light copy (10k triangles) and, once it has loaded, the full hero; the two pedestals
  // nearest you within LOD_NEAR metres show the full one, the rest the light one (nine full heroes kept the dojo at 30 fps).
  addDisplays() {
    if (this.mode !== 'dojo') return;
    for (const sl of this.pedSlots()) {
      const H = HEROES[sl.id] || {}, rap = !!(RIGS[H.rig] || {}).raptor, lo = this.prefabs['lo_' + H.rig], T = this.opts.ped.tier, hi = rap ? this.prefabs[H.rig] /* one copy only */ : T === 'lo' ? null : T === 'mid' ? (this.prefabs['mid_' + H.rig] || null) : this.prefabs[H.rig];
      let D = this.displays.find(D => D.slot === sl);
      if (!D) {
        if (!lo && !hi) continue;
        const plate = new TextPanel(this.gfx, this.levelRoot, 1.4, 0.3, 512, 'nameplate', 'nameplate:' + sl.id); plate.place([sl.pos[0], 2.35, sl.pos[2]], sl.yaw + Math.PI);
        this.plates = this.plates || new Map(); this.plates.set(sl.id, plate); this.plateText(sl.id);
        this.addHeroScreen(sl);
        if (sl.test) { const st = new Geo(); st.cyl([0, 0, 0], 0.75, 0.25, 24); this.gfx.draw(this.levelRoot, st, this.mat.stone, 'pedestal:' + sl.id).setPositionWorld(sl.pos); this.world.addBox([sl.pos[0] - 0.7, 0, sl.pos[2] - 0.7], [sl.pos[0] + 0.7, 0.25, sl.pos[2] + 0.7], 'stone'); }   // (the nine's are part of the dojo)
        D = { slot: sl, lo: null, hi: null, c: null, near: false }; this.displays.push(D);   // no rifle on display: the full rifle is 116k triangles
      }
      const make = pf => { const c = new (rap ? Raptor : Character)(this.gfx, pf, H.rig, this.levelRoot); c.place([sl.pos[0], 0.25, sl.pos[2]], sl.yaw); c.setVisible(false); return c; };
      if (lo && !D.lo) D.lo = make(lo);
      if (D.hi && D.hiPf !== hi) { D.hi.root.destroy(); if (D.c === D.hi) D.c = null; D.hi = null; }   // the tier changed
      if (hi && !D.hi && hi !== lo) { D.hi = make(hi); D.hiPf = hi; }
      this.pickLod(D);
    }
    this.display = this.displays[0] ? this.displays[0].c : null;
    this.needTune = true;
  }
  // the pedestals this headset has: the nine, and with DEV open the heroes not released yet
  pedSlots() { return this.devOk ? DOJO.heroSlots.concat(DOJO.testSlots) : DOJO.heroSlots; }
  // DEV open: their models, one at a time (the Rapture has one copy only; Policebot his light one, then the near one)
  async testHeroes() {
    for (const sl of DOJO.testSlots) {
      const H = HEROES[sl.id], rig = H && H.rig, R = RIGS[rig]; if (!R || !H.hidden) continue;
      if (!R.raptor && this.prefabs['lo_' + rig] === undefined) { try { this.prefabs['lo_' + rig] = await this.engine.loadGLTF(R.file.replace('models/', 'models/lo/')); } catch (e) { this.prefabs['lo_' + rig] = null; } this.addDisplays(); }
      if (R.raptor) { if (!this.prefabs[rig]) try { this.prefabs[rig] = await this.engine.loadGLTF(R.file); } catch (e) { console.warn('no model', rig, e); } } else await this.pedTierLoad(rig);
      this.addDisplays();
    }
  }
  pickLod(D) {
    const c = (D.near && D.hi) || D.lo || D.hi; if (!c || c === D.c) return;
    if (D.c) D.c.setVisible(false); c.setVisible(true); D.c = c;
  }
  tickLod() {
    const head = this.headWorld(), by = this.displays.map(D => [D, Math.hypot(D.slot.pos[0] - head[0], D.slot.pos[2] - head[2])]).sort((a, b) => a[1] - b[1]);
    const PD = this.opts.ped; by.forEach(([D, d], i) => { D.near = i < PD.near && d < (D.near ? PD.dist + 0.75 : PD.dist); this.pickLod(D); });   // 0.75 m of slack so it doesn't flicker on the line
  }
  // the other heroes' models, one at a time after the game has started (about 2-4 MB each)
  async loadLightHeroes() {
    for (const H of Object.values(HEROES)) {
      if (H.hidden || !H.rig || !RIGS[H.rig] || this.prefabs['lo_' + H.rig] !== undefined) continue;
      // the pedestals show a light copy (10k triangles, 512 px: tools/hero_pack.py on the hero itself, in models/lo/); nine full
      // heroes at once kept the dojo at 30 frames a second. The full one is what you play.
      try { this.prefabs['lo_' + H.rig] = await this.engine.loadGLTF(RIGS[H.rig].file.replace('models/', 'models/lo/')); } catch (e) { this.prefabs['lo_' + H.rig] = null; /* no light copy: the full one */ }
      this.addDisplays(); await this.quiet();
    }
  }
  async loadHeroes() {
    // (18 Dec, Jordan: "the LOD doesn't change sometimes even when I'm up really close") every light copy first, so every pedestal
    // has a hero quickly; then the near copies one at a time, the hero nearest you each time (it was one after another in a fixed
    // order, light and full together: walking up to the eighth pedestal you waited for the seven before it)
    for (;;) {
      await this.quiet(); const head = this.headWorld(), want = (this.displays || []).map(D => [D, HEROES[D.slot.id] && HEROES[D.slot.id].rig]).filter(([D, rig]) => rig && RIGS[rig] && !this.pedTierHas(rig))
        .sort((a, b) => Math.hypot(a[0].slot.pos[0] - head[0], a[0].slot.pos[2] - head[2]) - Math.hypot(b[0].slot.pos[0] - head[0], b[0].slot.pos[2] - head[2]));
      if (!want.length) break;
      const rig = want[0][1]; await this.pedTierLoad(rig); (this.pedTried = this.pedTried || new Set()).add(rig + ':' + this.opts.ped.tier); this.addDisplays();
    }
    if (this.devOk) await this.testHeroes();
    // (the full heroes otherwise load only when someone plays them, wantHero)
    // the terrorists rigged like the heroes (tools/auto_rig.py), for Ethan Prey's disguise: his own arms and what his friends see
    for (const k of ['hero_thug', 'hero_gunman']) if (!this.prefabs[k]) { try { this.prefabs[k] = await this.engine.loadGLTF(RIGS[k].file); } catch (e) { console.error('disguise model failed', k, e); } }
  }
  // the pedestals' near copy by DEV > PEDESTALS: LIGHT (10k triangles, 512 px), MID (30k triangles, 512 px: models/mid/, the same
  // texture cost as the light one) or FULL (the hero you play: 1024 px, and it stays in the texture atlas until the game restarts)
  pedTierHas(rig) {   // this tier's near copy is in (or was tried and failed)
    const T = this.opts.ped.tier; if (this.pedTried && this.pedTried.has(rig + ':' + T)) return true;
    return T === 'lo' || (T === 'mid' ? this.prefabs['mid_' + rig] !== undefined : !!this.prefabs[rig]);
  }
  async pedTierLoad(rig) {
    const T = this.opts.ped.tier;
    if (T === 'mid' && this.prefabs['mid_' + rig] === undefined) { try { this.prefabs['mid_' + rig] = await this.engine.loadGLTF(RIGS[rig].file.replace('models/', 'models/mid/')); } catch (e) { this.prefabs['mid_' + rig] = null; } }
    if (T === 'full' && !this.prefabs[rig]) { try { this.prefabs[rig] = await this.engine.loadGLTF(RIGS[rig].file); } catch (e) { /* the light one */ } }
  }
  // the texture atlas: what's loaded so far against its 67 M texels (estimate: the models' own textures; panels and canvases on top)
  atlasUse() { if (!this.texels) return null; let t = this.gfx.canvasTexels || 0; for (const f of this.loadedFiles || []) { const v = this.texels[f.replace(/^\.?\//, '')]; t += (typeof v === 'number' ? v : v ? (v.texels ?? v.total ?? 0) : 0); } return t / 1e6; }   // models + the canvases (panels, signs)
  // a hero's full model, loaded the first time someone plays him (you, Castor's borrowed face, a friend); until then the stand-in
  wantHero(rig) {
    if (!rig || !RIGS[rig] || this.prefabs[rig] || (this.heroLoading = this.heroLoading || new Set()).has(rig)) return;
    this.heroLoading.add(rig);
    this.engine.loadGLTF(RIGS[rig].file).then(pf => { this.prefabs[rig] = pf; this.needTune = true; if (this.hero.rig === rig || (this.bodyRig && this.bodyRig !== rig && this.hero.rig === rig)) this.makeBody(); if (this.mode === 'dojo') this.addDisplays(); })
      .catch(e => { console.error('hero model failed', rig, e); });
  }
  get hero() { return HEROES[this.heroId] || HEROES.jcvd; }
  get startHp() { const H = this.morphFrom ? HEROES[this.morphFrom] : this.hero; return H.startHp || this.maxHp; }   // West Pipes starts at 100 and heals up to 200
  get maxHp() { const H = this.morphFrom ? HEROES[this.morphFrom] : this.hero; return H.hp || 100; }   // Castor keeps his own health in any face
  // your own body: the chosen hero's model (head hidden, arms that stretch to your controllers)
  makeBody() {
    if (this.body) { this.body.root.destroy(); this.body = null; }
    const dgr = this.abil && this.abil.dg && 'hero_' + this.abil.dg, rig = (dgr && this.prefabs[dgr] && dgr) || this.hero.rig || 'hero', pf = this.prefabs[rig] || this.prefabs.hero; if (!pf) return;   // Ethan Prey in disguise: a terrorist's body
    if (!this.prefabs[rig]) this.wantHero(rig);
    this.bodyRig = rig; this.body = new (RIGS[rig] && RIGS[rig].raptor && this.prefabs[rig] ? Raptor : Character)(this.gfx, pf, this.prefabs[rig] ? rig : 'hero'); this.body.hideHead(); this.body.stretchArms = true; this.needTune = true;
  }
  // become another hero (gripping him on his pedestal): body, abilities and name change; remembered on the headset
  // a pedestal's name plate: his name and tagline, or what opens him (locked)
  plateText(id) { const p = this.plates && this.plates.get(id), H = HEROES[id] || {}; if (!p) return; p.set([H.name || id.toUpperCase(), this.prog.heroOpen(id) ? (H.tag || '') : 'LOCKED: ' + this.prog.heroLock(id)], { center: true }); p.flush(); }
  platesRefresh() { for (const id of (this.plates || new Map()).keys()) this.plateText(id); }
  setHero(id, morph = false) {   // morph: Castor taking on a hero for a while (keeps his health; nothing saved, no moves board)
    if (!HEROES[id] || id === this.heroId) return false;
    if (!morph) { this.morphFrom = null; this.morphT = 0; this.morphCool = 0; }
    if (this.danceT > 0) { this.danceT = 0; this.danceSend(false); } if (this.grab) this.letGo([0, 0, 0]); this.dpArmed = null; this.dpHold = 0; this.splitT = null; this.invulnT = 0;   // Jean-Claude Dam's music, hold and armed fist end with him
    const hp = this.p.hp; this.heroId = id; if (!morph) store.set('hero', id); this.abil = new Abilities(id); this.makeBody(); this.swapLongGun(); this.swapSidearm(); this.gunsLater(); this.p.air = 0; this.p.vy = 0; this.p.hp = morph ? Math.min(hp, this.maxHp) : this.startHp; this.power = this.hero.power && !this.morphFrom ? this.hero.power.time : null; if (this.cloakBtn) setActive(this.cloakBtn, false); if (this.heatBtn) setActive(this.heatBtn, false);
    if (morph) return true;
    this.pool = this.hero.pool || 0;   // John Mcellans' spare pistol rounds
    if (this.mp && this.mp.net) this.mp.net.raw({ t: 'hero', hero: id }); this.say('YOU ARE ' + this.hero.name); if (this.mode === 'dojo' && ['main', 'lobby', 'settings'].includes(this.menu.page)) this.menuRefresh(); this.showMoves(); return true;
  }
  // the moves board: your hero's abilities and how to do them, in front of you (beside the menu when the menu is up); it goes
  // away when you walk off (3 m) or start a mission
  // a hero's film on his wall screen: a video drawn frame by frame onto a 16:9 panel across the screen (as the intro film does), its
  // texture given back when it stops; the dojo music ducked while it plays. No video in this browser (tests): false, the moves show
  heroFilmStart(id, scr) {
    if (typeof document === 'undefined' || !document.createElement) return false;
    const v = document.createElement('video'); if (!v || !('play' in v)) return false;
    v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.src = HERO_FILMS[id]; v.volume = 0.85;
    const P = new Panel(this.gfx, this.levelRoot, HERO_SCREEN.w, HERO_SCREEN.h, 1024, 'hero-film');   /* the whole screen face: the films are 16:9 too */
    P.place(scr.pos, scr.yaw); const c = P.g; c.fillStyle = '#000'; c.fillRect(0, 0, P.cw, P.ch); P.dirty = true; P.flush();
    const F = this.heroFilm = { id, v, P, t0: performance.now(), lastCt: -1, ended: false };
    v.onended = () => { F.ended = true; }; v.onerror = () => { F.ended = true; };
    v.play().catch(() => { v.muted = true; v.play().catch(() => { F.ended = true; }); });
    return true;
  }
  heroFilmTick() {
    const F = this.heroFilm, v = F.v, ct = v.currentTime, now = performance.now();
    if (ct !== F.lastCt && v.readyState >= 2) { F.lastCt = ct; try { F.P.g.drawImage(v, 0, 0, F.P.cw, F.P.ch); F.P.dirty = true; F.P.flush(); } catch (e) { /* frame not ready */ } }
    if (v.paused && !v.ended && !F.ended && now - (F.kick || 0) > 500 && now - F.t0 > 500) { F.kick = now; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); }   // the headset paused it
    if (F.ended || now - F.t0 > ((v.duration || 12) + 4) * 1000) { const id = F.id; this.heroFilmEnd(); if (this.heroScreenOn === id && this.heroScreen) { this.heroScreen.show(true); this.heroScreen.flush(); } }   // then his moves
  }
  heroFilmEnd() {
    const F = this.heroFilm; if (!F) return; this.heroFilm = null;
    try { F.v.pause(); F.v.removeAttribute('src'); F.v.load(); } catch (e) { /* gone */ }
    try { F.P.obj.destroy(); if (F.P.tex && F.P.tex.destroy) F.P.tex.destroy(); } catch (e) { /* gone */ }   // its texels back to the atlas
  }
  // the black wall screen beside a pedestal: a dark frame flat on the wall and a black face; the shared panel sits on the face when on
  addHeroScreen(sl) {
    const S = Object.assign({}, HERO_SCREEN, sl.wall ? { wallZ: -sl.wall } : null), q = qyaw(sl.yaw + Math.PI), at = v => add(sl.pos, qrot(q, v));
    const fr = new Geo(); fr.box([-S.w / 2 - 0.06, -S.h / 2 - 0.06, -S.depth], [S.w / 2 + 0.06, S.h / 2 + 0.06, 0], 1);
    const face = new Geo(); face.box([-S.w / 2, -S.h / 2, 0], [S.w / 2, S.h / 2, 0.008], 1);
    const dk = this.gfx.color([0.06, 0.05, 0.05, 1], { key: 'ring-howto-dark' }), bl = this.gfx.color([0.004, 0.005, 0.006, 1], { key: 'hero-screen-off' });
    const c = at([S.x, S.y, S.wallZ + S.depth]);
    for (const [g, m, n] of [[fr, dk, 'frame'], [face, bl, 'face']]) { const o = this.gfx.draw(this.levelRoot, g, m, 'hero-screen-' + n + ':' + sl.id); o.setPositionWorld(c); o.setRotationWorld(q); }
    this.heroScreens.set(sl.id, { pos: at([S.x, S.y, S.wallZ + S.depth + 0.015]), yaw: sl.yaw + Math.PI });
  }
  // (20 Dec, Jordan) gripping any hero on his pedestal opens his board beside him: the one you are, one you switch to, or a locked one
  // (with what unlocks him), so every hero's moves can be read in the dojo
  showMoves(besideMenu = false, id = null) {
    const B = this.movesBoard; if (!B) return;
    const hid = id || this.heroId, H = HEROES[hid] || this.hero, lock = id && !this.prog.heroOpen(hid) ? this.prog.heroLock(hid) : null;
    const line = lock ? (lock === 'FULL GAME' ? 'IN THE FULL GAME  -  MENU > UNLOCK THE FULL GAME' : 'LOCKED: ' + lock) : hid === this.heroId ? 'YOUR MOVES  -  WALK AWAY TO CLOSE' : 'HIS MOVES  -  WALK AWAY TO CLOSE';
    B.set(H.name + '  ' + (H.tag || ''), line, heroMoves(hid));
    const h = this.headWorld(), y = this.headYaw(), f = forward(y), r = right(y), off = besideMenu ? 2.5 : 0.75, d = besideMenu ? 1.9 : 1.5;
    let pos = add(addScaled(addScaled(h, f, d), r, off), [0, besideMenu ? -0.1 : -0.25, 0]);
    const sl = !besideMenu && this.mode === 'dojo' ? this.pedSlots().find(s => s.id === (id || this.morphFrom || this.heroId)) : null;
    const scr = sl && distXZ(sl.pos, this.p.body) < 5 && this.mode === 'dojo' && this.heroScreen && this.heroScreens && this.heroScreens.get(sl.id);
    if (scr) {   // at his pedestal: on his wall screen (the floating board stays shut)
      const P = this.heroScreen; P.set(H.name + '  ' + (H.tag || ''), line, heroMoves(hid)); P.place(scr.pos, scr.yaw); this.heroScreenOn = sl.id;
      B.show(false); this.movesAt = this.p.body.slice();
      // his film first (open heroes only), his moves after it; gripping him again while it plays skips to the moves
      const playing = this.heroFilm && this.heroFilm.id === sl.id; this.heroFilmEnd();
      if (!lock && !playing && HERO_FILMS[sl.id] && this.heroFilmStart(sl.id, scr)) { P.show(false); return; }
      P.show(true); P.flush(); return;
    }
    B.place(pos, yawOf(norm(sub([h[0], 0, h[2]], [pos[0], 0, pos[2]]))) + Math.PI); B.show(true); B.flush(); this.movesAt = this.p.body.slice();
  }
  // the map board beside the pause menu (pause menu > MAP & OBJECTIVES); redrawn twice a second while it's up
  mapData() {
    const m = this.mission, L = this.levelDef || DAM, W = this.world; if (!m || !W) return null;
    const boxes = this.planCache && this.planCache.w === W && this.planCache.n === W.boxes.length ? this.planCache.boxes : (this.planCache = { w: W, n: W.boxes.length, boxes: planBoxes(W.boxes) }).boxes;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; const grow = (x, z) => { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); };
    for (const b of boxes) { grow(b.min[0], b.min[2]); grow(b.max[0], b.max[2]); } for (const p of [m.def.lz, ...(L.start || []), ...m.hostages.map(h => h.pos), ...m.charges.map(c => c.pos)]) if (p) grow(p[0], p[2]);
    const tg = m.def.charges, word = m.def.chargeWord || 'CHARGES', done = c => !c.armed || c.boomed;
    const objectives = [];
    const locks = tg.map((c, i) => [c, i]).filter(([c]) => c.lock); for (const [c, i] of locks) objectives.push({ text: (c.label || 'CONTROL').replace(/ - .*$/, '') + ' - TAKE IT BACK', done: !m.charges[i].armed });   // a control panel (the prison's)
    if (locks.length) { const b = m.charges.filter((c, i) => !tg[i].lock); objectives.push({ text: `DISARM THE BOMBS (${b.filter(c => !c.armed).length}/${b.length})`, done: b.every(c => !c.armed) }); }
    else if (tg.some(c => c.label)) tg.forEach((c, i) => objectives.push({ text: (c.label || 'TARGET').replace(/ - PLANT C4$/, '') + ' - PLANT ' + word, done: done(m.charges[i]) }));
    else objectives.push({ text: `DISARM THE BOMBS (${m.charges.filter(c => !c.armed).length}/${m.charges.length})`, done: m.charges.every(c => !c.armed) });
    objectives.push({ text: `FREE THE HOSTAGES (${m.hostages.filter(h => h.freed || h.safe).length}/${m.hostages.length})`, done: m.hostages.every(h => h.freed || h.safe || h.dead) });
    const hvts = m.enemies.filter(e => e.hvt); if (hvts.length) objectives.push({ text: (m.def.hvtTask || 'KILL THE BUSINESSMAN') + (hvts.every(e => e.state === 'dead') ? '' : m.def.hvtPower ? ` (${Math.max(0, Math.round(hvts[0].hp / hvts[0].maxHp * 100))}% POWER)` : ` (${Math.max(0, Math.round(hvts[0].hp))} HP)`), done: hvts.every(e => e.state === 'dead') });
    objectives.push({ text: 'GET EVERYONE TO THE LZ', done: m.phase === 'won' });
    const short = c => (c.label || '').split(' ').slice(0, 2).join(' ');
    return { title: (L.title || 'MISSION') + '  -  MAP', bounds: [x0 - 5, z0 - 5, x1 + 5, z1 + 5], boxes, road: (L.road || (L.points && L.points.road)) || null, lz: m.def.lz,
      charges: m.charges.map((c, i) => ({ pos: c.pos, done: done(c), short: short(tg[i] || {}) })), hostages: m.hostages, objectives, lines: L.mapLines || null,
      targets: m.enemies.filter(e => e.hvt).map(e => ({ pos: e.pos, dead: e.state === 'dead', label: m.def.hvtLabel || 'BUSINESSMAN' })),
      team: [...this.remotes.values()].filter(r => r.pose).map(r => ({ pos: r.pose.b })), me: { pos: this.p.body, yaw: this.p.yaw + (this.bodyYaw !== undefined ? 0 : 0) },
      footer: `TIME LEFT ${fmt(Math.max(0, m.time))}   KILLS ${m.kills}   -   PICK RESUME TO CLOSE` };
  }
  showMap() {
    const B = this.mapBoard, d = this.mapData(); if (!B || !d) return;
    B.draw(d); this.placeBoard(B); B.show(true); this.mapT = 0.5;
  }
  placeBoard(B) {   // ahead and to the left of you, turned to face you
    const h = this.headWorld(), y = this.headYaw(), f = forward(y), r = right(y), pos = add(addScaled(addScaled(h, f, 1.85), r, -2.0), [0, -0.1, 0]);
    B.place(pos, yawOf(norm(sub([h[0], 0, h[2]], [pos[0], 0, pos[2]]))) + Math.PI);
  }
  // the hand editor's SAVE: this hero's hand kept on this headset (null: forget it, the server has it now)
  saveHandsLocal(rig, data) { const L = store.get('handsLocal', {}); if (data) L[rig] = data; else delete L[rig]; store.set('handsLocal', L); if (data) HANDSET[rig] = data; }
  dropRemoteVisual(r) { if (r.mark) this.pvpMarkDrop(r); if (r.shows) { const S = r.shows, on = r.show; r.shows = null; for (const k in S) if (S[k] !== on) { r.show = S[k]; this.dropRemoteVisual(r); } r.show = on; } if (r.show) { r.show.c && r.show.c.root.destroy(); r.show.gun && r.show.gun.destroy(); r.show.dual && r.show.dual.destroy(); r.show.tw && r.show.tw.root.destroy(); r.show = null; } }
  dropRemotes() { for (const r of this.remotes.values()) this.dropRemoteVisual(r); this.remotes.clear(); }

  // ---------- player ----------
  // Either hand can draw either gun from its holster; the hand holding it is the gun hand until it's holstered again.
  get gunSide() { return this._gunSide || 'R'; }
  set gunSide(s) { this._gunSide = s; }
  get gunHand() { return this.gunSide === 'R' ? this.input.R : this.input.L; }
  get offHand() { return this.gunSide === 'R' ? this.input.L : this.input.R; }
  rootQuat() { return qyaw(this.p.yaw); }
  // tracking space -> world: the play space stands on your feet, lifted by a kick's hop and by flight (the rig is placed the same way)
  // how far the play space is lowered: John Mcellans crouched; Jean-Claude Dam in the splits (down 0.3 s, held, back up 0.35 s)
  viewDrop() { return (this.crouched ? CROUCH_DROP : 0) + SPLIT_DROP * splitsAmount(this.splitT, this.hero.deathPunch && this.hero.deathPunch.splits); }
  toWorld(local) { const w = add(this.p.feet, qrot(this.rootQuat(), local)); w[1] += this.hopY() + (this.p.air || 0) - this.viewDrop(); return w; }   // crouched (John Mcellans): the whole play space lower
  headLocal() { return this.input.xr ? this.input.head.pos : [0, DESK_EYE, 0]; }
  headWorld() { return this.toWorld(this.headLocal()); }
  headQuat() { return this.input.xr ? qmul(this.rootQuat(), this.input.head.quat) : qmul(qyaw(this.p.yaw), qaxis([1, 0, 0], this.p.pitch)); }
  headYaw() { return yawOf(norm(((f) => [f[0], 0, f[2]])(qrot(this.headQuat(), [0, 0, -1])))); }
  ray(h) {    // world pose of a controller's pointing ray (menus, wrist panel); falls back to the grip pose
    if (!h.ray) return this.hand(h);
    return { pos: this.toWorld(h.ray.pos), quat: qmul(this.rootQuat(), h.ray.quat), on: h.on };
  }
  hand(h) {   // world pose of a controller (desktop: fake hands in front of the camera)
    if (this.input.xr) return { pos: this.toWorld(h.pos), quat: qmul(this.rootQuat(), h.quat), on: h.on, trigger: h.trigger, squeeze: h.squeeze };
    const q = this.headQuat(), hp = this.headWorld(), isGun = h === this.gunHand;
    return { pos: add(hp, qrot(q, isGun ? [0.16, -0.2, -0.38] : [-0.12, -0.24, -0.62])), quat: q, on: true };
  }
  // height of the kick's hop this frame (up to 15 cm, a smooth arc over the kick)
  hopY() { return this.hopT > 0 ? 0.15 * Math.sin(Math.PI * (1 - this.hopT / KICK_T)) : 0; }
  placeRig(teleport = false) {
    const hy = this.hopY() + (this.p.air || 0) - this.viewDrop(); this.rig.player.setPositionWorld(hy ? [this.p.feet[0], this.p.feet[1] + hy, this.p.feet[2]] : this.p.feet); this.rig.player.setRotationWorld(this.rootQuat());
    if (this.rig.cam) { this.rig.cam.setPositionLocal([0, DESK_EYE, 0]); this.rig.cam.setRotationLocal(qaxis([1, 0, 0], this.p.pitch)); }
    void teleport;
  }
  locomotion(dt) {
    const I = this.input, xr = I.xr, moveStick = this.opts.hand === 'R' ? I.L.stick : I.R.stick, turnStick = this.opts.hand === 'R' ? I.R.stick : I.L.stick;
    // where the body is: under the head. Room-scale walking into a wall pushes the play space back.
    const hl = this.headLocal(), headXZ = this.toWorld([hl[0], 0, hl[2]]);
    const H = this.crouched ? CROUCH_H : 1.7, res = this.world.move(this.p.body, headXZ[0] - this.p.body[0], headXZ[2] - this.p.body[2], 0.25, H);
    this.p.feet[0] += res[0] - headXZ[0]; this.p.feet[2] += res[2] - headXZ[2]; this.p.body = res;
    let mx = 0, mz = 0; const hy = this.headYaw(), f = forward(hy), r = right(hy);
    if (xr) { const s = moveStick; if (Math.hypot(s[0], s[1]) > 0.15) { mx = f[0] * -s[1] + r[0] * s[0]; mz = f[2] * -s[1] + r[2] * s[0]; } }
    else {
      const k = c => I.key(c) ? 1 : 0, fw = k('KeyW') - k('KeyS'), sd = k('KeyD') - k('KeyA'); mx = f[0] * fw + r[0] * sd; mz = f[2] * fw + r[2] * sd;
      this.p.yaw -= I.mouse.dx * 0.0025; this.p.pitch = clamp(this.p.pitch - I.mouse.dy * 0.0025, -1.4, 1.4);
    }
    // sprint burst: click the move stick (desktop: Shift); it drains a meter and stops when you let go of the stick
    const moveHand = this.opts.hand === 'R' ? I.L : I.R, l = Math.hypot(mx, mz);
    const boost = this.abil.sprint(dt, this.p.alive && (xr ? I.pressed(moveHand, 'stickBtn') : I.keyPressed('ShiftLeft') || I.keyPressed('ShiftRight')), this.p.alive && l > 0.3);
    let sp = this.p.alive ? SPEED * boost * (this.hero.pace || 1) * this.woundSpeed() * (this.crouched ? 0.5 : 1) : this.mp && !this.mp.down ? 0 : 0.4;
    // John Mcellans: crouch (off-hand B / Y, desktop X) to fit through the vents; no standing up under a low ceiling
    if (this.hero.crawl && this.p.alive && (xr ? I.pressed(this.offHand, 'b') : I.keyPressed('KeyX'))) this.setCrouch(!this.crouched);
    // flight (Neo): hold B on the right controller (desktop: Space); fly where you look with the stick, hover without it; let go and you fall
    const P_ = this.p; P_.air = P_.air || 0; P_.vy = P_.vy || 0;
    const flying = this.abil.fly(dt, this.p.alive && (xr ? I.down(I.R, 'b') : I.key('Space')), P_.air <= 0.001);
    if (flying) {
      const F = this.hero.fly, f3 = qrot(this.headQuat(), [0, 0, -1]), stickF = xr ? -moveStick[1] : (I.key('KeyW') ? 1 : 0) - (I.key('KeyS') ? 1 : 0);
      sp = F.speed; P_.vy = 0; P_.air = clamp(P_.air + f3[1] * stickF * F.speed * dt + (P_.air < 0.4 ? 1.5 * dt : 0), 0, this.mode === 'dojo' ? 3.4 : 9);   // a little lift off the ground
    } else if (P_.air > 0 && !this.climb) { P_.vy -= 9.8 * dt; P_.air += P_.vy * dt; }   // (coming down: the landing is worked out below, on the floor under you)
    const aloft = ((P_.air || 0) !== 0 || flying) && !this.climb;
    if (l > 1e-3 && !this.climb && !aloft) { const k = sp * dt * Math.min(1, l) / l, b = this.world.move(this.p.body, mx * k, mz * k, 0.25, H); this.p.feet[0] += b[0] - this.p.body[0]; this.p.feet[2] += b[2] - this.p.body[2]; this.p.stepAcc += distXZ(b, this.p.body); this.p.body = b; }
    // in the air (Key Neo flying, or falling): you move at your real height - walls there stop you, a floor's edge below doesn't -
    // and whatever floor is under you is where you come down: a balcony, a roof, a deck (17 Dec, Jordan: he couldn't land on the
    // pavilions' balconies - the air was counted from the street under him, so he always came down to the street)
    if (aloft) {
      let F = this.p.body[1] + P_.air, [x, , z] = this.p.body;
      if (l > 1e-3) {
        const k = sp * dt * Math.min(1, l) / l, n = Math.max(1, Math.ceil(Math.hypot(mx * k, mz * k) / 0.2));
        for (let i = 0; i < n; i++) for (const [ddx, ddz] of [[mx * k / n, mz * k / n], [mx * k / n, 0], [0, mz * k / n]]) {
          if (!ddx && !ddz) continue; if (this.world.blockedAt(x + ddx, z + ddz, F, 0.25, H)) continue; x += ddx; z += ddz; break;
        }
      }
      const g = this.world.ground(x, z, F), gy = Number.isFinite(g) ? g : this.p.body[1];
      this.p.feet[0] += x - this.p.body[0]; this.p.feet[2] += z - this.p.body[2];
      if (F <= gy + 0.001) { this.p.body = [x, gy, z]; P_.air = 0; P_.vy = 0; if (!flying) this.sfx.play(['step_concrete_1', 'step_concrete_2'], this.p.body, 0.6); }
      else { this.p.body = [x, gy, z]; P_.air = F - gy; }
    }
    this.p.feet[1] = this.p.body[1];
    if (this.p.stepAcc > 0.62) { this.p.stepAcc = 0; this.sfx.play(this.mode === 'dojo' ? ['step_wood_1', 'step_wood_2', 'step_wood_3', 'step_wood_4'] : ['step_concrete_1', 'step_concrete_2', 'step_concrete_3', 'step_concrete_4'], this.p.body, 0.35); }
    // turning around the head
    if (xr) {
      let turn = 0;
      if (this.opts.turn === 'snap') { if (Math.abs(turnStick[0]) > 0.7) { if (!this.snapped) { turn = -Math.sign(turnStick[0]) * SNAP; this.snapped = true; } } else if (Math.abs(turnStick[0]) < 0.3) this.snapped = false; }
      else if (Math.abs(turnStick[0]) > 0.2) turn = -turnStick[0] * 2.2 * dt;
      if (turn) { const before = this.headWorld(); this.p.yaw += turn; const after = this.headWorld(); this.p.feet[0] += before[0] - after[0]; this.p.feet[2] += before[2] - after[2]; }
    }
    this.placeRig();
  }
  // Climbing a ladder hand over hand (D.climbs: the prison's roof hatch; Jordan, 17 Dec): grip with a hand within 0.4 m of the
  // rungs and pull - you rise as the hand comes down (either hand, or both: hand over hand). The stick doesn't walk while you hang
  // on. Let go with both and you drop. At the top you step off onto the roof; from the roof, reach down and grip the ladder to go down.
  climbTick(dt) {
    const D = this.levelDef, I = this.input, p = this.p;
    if (!D || !D.climbs || !I.xr || !p || !p.alive || this.mode !== 'mission' || this.paused) { this.climb = null; return; }
    let C = this.climb;
    for (const sd of ['L', 'R']) {
      const h = I[sd];
      if (C && C.hands[sd] !== undefined) { if (h.squeeze < 0.35) delete C.hands[sd]; continue; }
      if (!I.pressed(h, 'squeeze') || (h === this.gunHand && this.gunId && !C)) continue;   // the gun hand's grip holsters unless you're already on
      const w = this.hand(h).pos;
      for (const L of D.climbs) {
        if (Math.hypot(w[0] - L.at[0], w[2] - L.at[2]) > 0.4 || w[1] < L.y0 + 0.2 || w[1] > L.y1 + 1.0) continue;
        if (!C) {
          C = this.climb = { L, hands: {} };
          const fy = p.body[1] + (p.air || 0);
          if (fy > L.y1 - 0.5) {   // from the roof: down into the hatch, at the same height
            const d = [L.bottom[0] - p.body[0], 0, L.bottom[2] - p.body[2]];
            p.feet = [p.feet[0] + d[0], L.y0, p.feet[2] + d[2]]; p.body = [L.bottom[0], L.y0, L.bottom[2]]; p.air = fy - L.y0;
          }
          p.vy = 0; this.sfx.play('clink_1', w, 0.5);
        }
        C.hands[sd] = h.pos[1]; I.haptic(h, 0.4, 25); break;
      }
    }
    if (!C) return;
    if (!Object.keys(C.hands).length) { this.climb = null; return; }   // let go: you fall (locomotion's gravity)
    let dy = 0, n = 0; for (const sd in C.hands) { dy += I[sd].pos[1] - C.hands[sd]; C.hands[sd] = I[sd].pos[1]; n++; }
    const L = C.L, top = L.y1 - L.y0; p.vy = 0; p.air = clamp((p.air || 0) - dy / n, 0, top + 0.2);
    if (p.air >= top - 0.05) {   // over the top: step off onto the roof
      const d = [L.top[0] - p.body[0], 0, L.top[2] - p.body[2]];
      p.feet = [p.feet[0] + d[0], L.y1, p.feet[2] + d[2]]; p.body = [L.top[0], L.y1, L.top[2]]; p.air = 0; p.vy = 0;
      this.climb = null; this.sfx.play(['step_concrete_1', 'step_concrete_2'], p.body, 0.6); this.say('ON THE ROOF'); this.placeRig(true);
    }
  }
  // John Mcellans: hits slow him, from full speed to `slowest` m/s at 100 damage
  woundSpeed() { const U = this.hero.unkillable; if (!U || this.morphFrom || this.mode !== 'mission') return 1; const k = clamp((this.maxHp - this.p.hp) / 100, 0, 1); return 1 - k * (1 - U.slowest / SPEED); }
  setCrouch(on) {
    if (!on && this.world && this.world.blockedAt(this.p.body[0], this.p.body[2], this.p.body[1], 0.25, 1.7)) { this.say('NO ROOM TO STAND'); this.sfx.play('error', this.headWorld(), 0.4); return; }
    this.crouched = on; this.sfx.play('clink_1', this.headWorld(), 0.3); if (on) this.say('CROUCHED'); this.placeRig();
  }
  // what a punch or kick can land on: the terrorists on a mission, the wooden dummies in the dojo
  strikeTargets() {
    if (this.mode === 'mission' && this.mission) return this.mission.enemies;
    if (this.mode !== 'dojo') return [];
    const list = (this.dummies || []).slice();
    if (this.spar && this.spar.over <= 0) list.push(this.spar.partner);
    // friends standing in the ring (when you are in it too) can be hit: first to 3 (no damage)
    if (this.spar && this.spar.inRing(this.p.body)) for (const r of this.remotes.values()) if (r.pose && r.pose.b && this.spar.inRing(r.pose.b)) list.push({ id: 'p:' + r.id, remote: r.id, pos: r.pose.b.slice(0, 3), alive: true });
    return list;
  }
  // karate kick: the trigger of the hand without the gun (desktop: F). Lands on the nearest terrorist in front within reach.
  // A trigger pulled while that hand grips (a fist, the fore-grip, a magazine) is no kick, so the kick waits 0.1 s to be sure.
  tryKick(dt) {
    const I = this.input, OH = this.offHand;
    if (!this.p.alive || this.hero.kick === null) { this.kickArm = 0; return; }
    let go = false;
    if (I.xr) {
      if (I.pressed(OH, 'trigger') && OH.squeeze < 0.3 && !this.heldMag && !this.support && !this.rackG && !(this.dual && this.dual.out)) this.kickArm = 0.1;   // Castor's second pistol: that trigger fires it
      if (this.kickArm > 0) { if (OH.squeeze > 0.5) this.kickArm = 0; else if ((this.kickArm -= dt) <= 0) { this.kickArm = 0; go = true; } }
    } else go = I.keyPressed('KeyF');
    // the boot lands at full extension, a quarter second in
    if (this.kickLand && (this.kickLand.t -= dt) <= 0) {
      const k = this.kickLand; this.kickLand = null;
      if (k.target.alive !== false) { I.haptic(OH, 1, 70); this.landStrike(k, k.finish ? 'kick_2' : 'kick_1'); if (k.finish) this.say('COMBO!'); }
    }
    if (!go) return;
    const k = this.abil.kick(this.p.body, this.headYaw(), this.strikeTargets()); if (!k) return;
    if (this.body) this.body.kickLeg();
    if (this.net.online) this.net.send({ t: 'kick' });   // his friends see the leg go out too
    if (this.opts.hop !== false) this.hopT = KICK_T;   // a little hop off the standing leg
    if (!k.target) { this.sfx.play('click', this.p.body, 0.3); return; }
    this.kickLand = { ...k, t: 0.25 };
  }
  // punches: close an empty hand into a fist (grip + trigger) and swing it into a terrorist (desktop: G punches straight ahead).
  // Fist speed comes from the controller's motion in the play space, so walking or sprinting into someone is not a punch.
  tryPunch(dt) {
    const I = this.input; this.fistLast = this.fistLast || {};
    for (const side of ['L', 'R']) {
      const h = I[side], last = this.fistLast[side]; this.fistLast[side] = I.xr ? h.pos.slice() : null;
      if (!I.xr || !last || !this.p.alive || dt <= 0) continue;
      const busy = h === this.gunHand ? !!this.gunId : !!(this.heldMag || this.support || this.rackG || (this.dual && this.dual.out) || this.offBlade);
      if (busy || (!this.hero.claws && (h.squeeze < 0.5 || h.trigger < 0.5))) continue;   /* The Rapture's claws are always out */
      const vel = qrot(qyaw(this.p.yaw), scale(sub(h.pos, last), 1 / dt));
      const W = this.hand(h), fist = add(W.pos, qrot(W.quat, [0, 0, -0.06]));
      const k = this.abil.punch(side, fist, vel, this.strikeTargets());
      if (k && (this.dpArmed === side || this.dpArmed === 'any')) this.deathPunch(k, vel);
      if (k) { I.haptic(h, 1, 50); this.landStrike(k, 'impact_' + (1 + (k.combo % 4))); }
    }
    if (this.hero.dart || this.hero.cloak || this.hero.disguise) this.predator(dt);   // (Jean-Claude Dam's dance has no wrist button: it starts with his left hand held up)
    if (this.hero.grab) this.grabTick(dt);
    this.ledgeTick(dt);
    if (this.hero.deathPunch) this.deathPunchTick(dt);
    this.danceTick(dt); if (this.music && this.music.gain && this.mode === 'dojo') { const duck = !!(this.dancers && this.dancers.size) || !!this.heroFilm; /* dancing, or a hero's film on his wall screen */ if (duck !== this.musicDuck) { this.musicDuck = duck; this.music.gain(duck ? Math.min(0.05, this.musicGain()) : this.musicGain()); } }
    this.faceOff(dt); this.bulletTime();
    // West Pipes' sword: the edge swung through terrorists (desktop: G or a click slashes straight ahead)
    if (this.swordTick(dt)) return;
    // Rambo's knife: the blade tip driven into a terrorist (desktop: G or a click with the knife out stabs straight ahead)
    const kn = this.knifeOut && this.gunObj.pistol, tip = kn ? gunPoint(kn, KNIFE.tip) : null, lastTip = this.tipLast; this.tipLast = tip && I.xr ? qrot(qconj(qyaw(this.p.yaw)), sub(tip, this.toWorld([0, 0, 0]))) : null;
    if (tip && this.p.alive && dt > 0) {
      let k = null;
      if (I.xr && lastTip) { const v = qrot(qyaw(this.p.yaw), scale(sub(this.tipLast, lastTip), 1 / dt)), T = this.strikeTargets(); k = this.abil.stab(tip, v, T) || this.abil.stab(gunPoint(kn, KNIFE.mid), v, T); }   // (mid: someone so close the point is already past him)
      else if (!I.xr && (I.keyPressed('KeyG') || I.mouse.clicked)) { const f = forward(this.headYaw()), hw = this.headWorld(); k = this.abil.stab([hw[0] + f[0] * 0.6, hw[1] - 0.3, hw[2] + f[2] * 0.6], scale(f, 4), this.strikeTargets()); }
      if (k) { I.haptic(this.gunHand, 1, 60); this.landStrike(k, 'impact_2'); if (k.target.alive === false || this.mode === 'mission') this.say('KNIFE KILL'); }
      return;
    }
    if (!I.xr && I.keyPressed('KeyG') && this.p.alive) {
      const f = forward(this.headYaw()), hw = this.headWorld(), fist = [hw[0] + f[0] * 0.55, hw[1] - 0.35, hw[2] + f[2] * 0.55];
      const k = this.abil.punch('R', fist, scale(f, 4), this.strikeTargets());
      if (k && this.dpArmed) this.deathPunch(k, scale(f, 4));
      if (k) this.landStrike(k, 'impact_1');
    }
  }
  // the sword's edge (world): points from the guard to the tip, and how fast each moved since last frame (kept in play-space terms,
  // so turning and walking don't count as a swing). Also kept for blocking bullets (hurt).
  swordEdge(dt) {
    const o = this.swordOut && this.gunObj.rifle; if (!o || !this.input.xr) { this.edgeLast = null; this.edge = null; return null; }
    const F = [0.2, 0.45, 0.7, 0.85, 1], b = SWORD.base, t = SWORD.tip, inv = qconj(qyaw(this.p.yaw)), org = this.toWorld([0, 0, 0]);
    const pts = F.map(f => gunPoint(o, [b[0] + (t[0] - b[0]) * f, b[1] + (t[1] - b[1]) * f, b[2] + (t[2] - b[2]) * f])), loc = pts.map(p => qrot(inv, sub(p, org)));
    const last = this.edgeLast; this.edgeLast = loc;
    const vels = last && dt > 0 ? loc.map((p, i) => qrot(qyaw(this.p.yaw), scale(sub(p, last[i]), 1 / dt))) : pts.map(() => [0, 0, 0]);
    const tipSp = Math.hypot(...vels[vels.length - 1]);
    this.edge = { pts, vels, tipSp, fast: tipSp >= this.hero.sword.block ? 0.12 : Math.max(0, ((this.edge && this.edge.fast) || 0) - dt) };   // fast: a swing just now (bullets in the next 0.12 s still meet it)
    return this.edge;
  }
  swordTick(dt) {
    if (!this.swordOut || !this.p.alive) { this.swordEdge(dt); return false; }
    const I = this.input, E = this.swordEdge(dt); let cuts = [];
    if (E && dt > 0) cuts = this.abil.slash(E.pts, E.vels, this.strikeTargets());
    else if (!I.xr && (I.keyPressed('KeyG') || I.mouse.clicked)) { const f = forward(this.headYaw()), hw = this.headWorld(), rt = right(this.headYaw()); cuts = this.abil.slash([0.4, 0.7, 1.0].map(k => [hw[0] + f[0] * k, hw[1] - 0.35, hw[2] + f[2] * k]), [0, 1, 2].map(() => scale(rt, -4)), this.strikeTargets()); }
    for (const k of cuts) { I.haptic(this.swordHand, 1, 60); this.landStrike(k, 'impact_2'); if (k.target.alive === false) this.say('SWORD KILL'); }
    return true;
  }
  // a terrorist's bullet from o toward at: does the swinging sword stop it? (the path passes within `guard` of the edge; the edge
  // moving fast, or moving fast a moment ago)
  swordBlocks(o, at) {
    const E = this.edge, S = this.hero.sword; if (!S || !E || !this.swordOut || !(E.fast > 0) || !o || !at) return null;
    const a = E.pts[0], b = E.pts[E.pts.length - 1], hit = segSeg(o, at, a, b);
    return hit.d <= S.guard ? hit.p : null;
  }
  // Castor's FACE OFF: the purple button on his left wrist (touched with the right hand; desktop M) turns him into a random hero for
  // morph.time s, then back, then morph.recharge s before the next. The button stays on his wrist (counting down) whoever he is.
  // Neo: the green stud on top of the left wrist (touch it with the right hand; desktop V) - 10 s where bullets stop short of him, then 20 s to recharge
  bulletTime() {
    const I = this.input, S = this.hero.stop;
    if (!S) { if (this.stopBtn) setActive(this.stopBtn, false); return; }
    let tap = false;
    if (I.xr) {
      const A = this.hand(I.L), btn = add(addScaled(A.pos, qrot(A.quat, [0, 0, -1]), -0.05), qrot(A.quat, [0, 0.045, 0]));
      if (!this.stopBtn) { const G = this.gfx, m = G.mesh(new Geo().box([-0.5, -0.25, -0.5], [0.5, 0.25, 0.5], 1).finish()); this.stopBtn = G.node(null, 'stop-button'); this.stopBtnM = this.stopBtn.addComponent('mesh', { mesh: m, material: G.glow([0.1, 1, 0.45, 1]) }); this.stopBtnMats = { ready: G.glow([0.1, 1, 0.45, 1]), on: G.glow([0.85, 1, 0.9, 1]), wait: G.glow([0.03, 0.22, 0.1, 1]) }; }
      setActive(this.stopBtn, this.p.alive); this.stopBtn.setPositionWorld(btn); this.stopBtn.setRotationWorld(A.quat); this.stopBtn.setScalingLocal([0.028, 0.028, 0.028]);
      this.stopBtnM.material = this.abil.stopping ? this.stopBtnMats.on : this.abil.stopCool > 0 ? this.stopBtnMats.wait : this.stopBtnMats.ready;
      const tr = I.R.tracked, tip = tr ? this.toWorld(tr.tips[1]) : null, near = tip ? dist(tip, btn) < 0.035 : dist(this.hand(I.R).pos, btn) < 0.07;
      if (near && !this.wS) tap = true; this.wS = near;
    } else tap = I.keyPressed('KeyV');
    if (!tap || !this.p.alive || this.abil.stopping) return;
    if (this.abil.stopCool > 0) { this.sfx.play('click', this.headWorld(), 0.4); return; }
    this.abil.stopT = S.time; this.sfx.play('power_1', this.headWorld(), 0.7); this.say('BULLET TIME - ' + S.time + ' S'); this.input.haptic(this.input.L, 0.6, 60);
  }
  faceOff(dt) {
    const I = this.input, base = this.morphFrom ? HEROES[this.morphFrom] : this.hero, M = base && base.morph;
    if (!M) { if (this.morphBtn) setActive(this.morphBtn, false); return; }
    if (this.morphCool > 0) this.morphCool = Math.max(0, this.morphCool - dt);
    if (this.morphFrom && (this.morphT -= dt) <= 0 || (this.morphFrom && !this.p.alive)) { const back = this.morphFrom; this.morphFrom = null; this.setHero(back, true); this.morphCool = M.recharge; this.sfx.play('power_2', this.headWorld(), 0.6); this.say('BACK TO ' + HEROES[back].name); return; }
    let tap = false;
    if (I.xr) {
      const A = this.hand(I.L), btn = add(addScaled(A.pos, qrot(A.quat, [0, 0, -1]), -0.05), qrot(A.quat, [0, 0.045, 0.03]));
      if (!this.morphBtn) { const G = this.gfx, m = G.mesh(new Geo().box([-0.5, -0.25, -0.5], [0.5, 0.25, 0.5], 1).finish()); this.morphBtn = G.node(null, 'morph-button'); this.morphBtnM = this.morphBtn.addComponent('mesh', { mesh: m, material: G.glow([0.75, 0.2, 1, 1]) }); this.morphBtnMats = { ready: G.glow([0.75, 0.2, 1, 1]), on: G.glow([1, 0.8, 1, 1]), wait: G.glow([0.2, 0.05, 0.25, 1]) }; }
      setActive(this.morphBtn, this.p.alive); this.morphBtn.setPositionWorld(btn); this.morphBtn.setRotationWorld(A.quat); this.morphBtn.setScalingLocal([0.028, 0.028, 0.028]);
      this.morphBtnM.material = this.morphFrom ? this.morphBtnMats.on : this.morphCool > 0 ? this.morphBtnMats.wait : this.morphBtnMats.ready;
      const tr = I.R.tracked, tip = tr ? this.toWorld(tr.tips[1]) : null, near = tip ? dist(tip, btn) < 0.035 : dist(this.hand(I.R).pos, btn) < 0.07;
      if (near && !this.wM) tap = true; this.wM = near;
    } else tap = I.keyPressed('KeyM');
    if (!tap || this.morphFrom || !this.p.alive) return;
    if (this.morphCool > 0) { this.sfx.play('click', this.headWorld(), 0.4); return; }
    const pool = Object.keys(HEROES).filter(k => k !== this.heroId && !HEROES[k].morph && !HEROES[k].hidden), pick = pool[Math.floor(this.r() * pool.length)];
    const from = this.heroId; this.morphFrom = from; this.morphT = M.time; this.setHero(pick, true); this.morphFrom = from;
    this.sfx.play('power_1', this.headWorld(), 0.7); this.say('FACE OFF: ' + this.hero.name + ' FOR ' + M.time + ' S');
  }
  // The Predator's gestures. Cloak: tap a wrist with the other hand (desktop C). Darts: hold both grips (a red dot where you look) and pull a trigger (desktop: click),
  // one flies where that hand points. Both are silent.
  predator(dt) {
    const I = this.input; this.tapCool = Math.max(0, (this.tapCool || 0) - dt); this.dartLast = this.dartLast || {};
    if (!this.p.alive) return;
    let tap = false, heat = false;
    if (I.xr) {
      // the cloak button on the left wrist (a glowing stud on top of the wrist: red ready, cyan cloaked, dim charging): touch it with
      // the right hand (fingertip when hand tracking). Tapping the right wrist with the left hand still works too.
      const A = this.hand(I.L), btn = add(addScaled(A.pos, qrot(A.quat, [0, 0, -1]), -0.05), qrot(A.quat, [0, 0.045, 0]));
      if (!this.cloakBtn) { const G = this.gfx, m = G.mesh(new Geo().box([-0.5, -0.25, -0.5], [0.5, 0.25, 0.5], 1).finish()); this.cloakBtn = G.node(null, 'cloak-button'); this.cloakBtnM = this.cloakBtn.addComponent('mesh', { mesh: m, material: G.glow([1, 0.1, 0.05, 1]) }); this.cloakBtnMats = { ready: G.glow([1, 0.1, 0.05, 1]), on: G.glow([0.2, 0.95, 1, 1]), wait: G.glow([0.25, 0.05, 0.03, 1]) }; }
      setActive(this.cloakBtn, true); this.cloakBtn.setPositionWorld(btn); this.cloakBtn.setRotationWorld(A.quat); this.cloakBtn.setScalingLocal([0.028, 0.028, 0.028]);
      this.cloakBtnM.material = this.hero.dance ? (this.danceT > 0 ? this.cloakBtnMats.on : (this.danceCool || 0) > 0 ? this.cloakBtnMats.wait : this.cloakBtnMats.ready) : this.hero.disguise ? (this.abil.disguised ? this.cloakBtnMats.on : this.abil.dgCool > 0 ? this.cloakBtnMats.wait : this.cloakBtnMats.ready) : this.abil.cloaked ? this.cloakBtnMats.on : this.abil.cloakCharge >= 0.999 ? this.cloakBtnMats.ready : this.cloakBtnMats.wait;
      const tr = I.R.tracked, tip = tr ? this.toWorld(tr.tips[1]) : null, nearL = tip ? dist(tip, btn) < 0.035 : dist(this.hand(I.R).pos, btn) < 0.08;
      if (nearL && !this.wL && this.tapCool <= 0) tap = true; this.wL = nearL;
      // heat vision: the orange stud on the right wrist, touched with the left hand: 10 s of thermal (again: off early)
      const B = this.hand(I.R), btnR = add(addScaled(B.pos, qrot(B.quat, [0, 0, -1]), -0.05), qrot(B.quat, [0, 0.045, 0]));
      if (!this.heatBtn) { const G = this.gfx, m = G.mesh(new Geo().box([-0.5, -0.25, -0.5], [0.5, 0.25, 0.5], 1).finish()); this.heatBtn = G.node(null, 'heat-button'); this.heatBtnM = this.heatBtn.addComponent('mesh', { mesh: m, material: G.glow([1, 0.55, 0.05, 1]) }); this.heatBtnMats = { ready: G.glow([1, 0.55, 0.05, 1]), on: G.glow([1, 0.95, 0.6, 1]) }; }
      setActive(this.heatBtn, !!this.hero.thermal); this.heatBtn.setPositionWorld(btnR); this.heatBtn.setRotationWorld(B.quat); this.heatBtn.setScalingLocal([0.028, 0.028, 0.028]);
      this.heatBtnM.material = this.abil.thermalT > 0 ? this.heatBtnMats.on : this.heatBtnMats.ready;
      const tl = I.L.tracked, tipL = tl ? this.toWorld(tl.tips[1]) : null, nearR = tipL ? dist(tipL, btnR) < 0.035 : dist(this.hand(I.L).pos, btnR) < 0.08;
      if (nearR && !this.wR && this.tapCool <= 0 && this.hero.thermal) heat = true; this.wR = nearR;
    } else { tap = I.keyPressed('KeyC'); heat = I.keyPressed('KeyT'); }
    if (heat) { this.tapCool = 0.6; const on = !(this.abil.thermalT > 0); this.abil.thermalT = on ? this.hero.thermal.time : 0; this.thermalT = 0; this.sfx.play(on ? 'power_1' : 'power_2', this.headWorld(), 0.5); this.say(on ? 'HEAT VISION' : 'NORMAL VISION'); }
    if (this.abil.thermalT <= 0 && this.thermalOn) this.thermalT = 0;   // ran out: back to normal now
    if (tap && this.hero.disguise) { this.tapCool = 0.6; this.toggleDisguise(); }
    if (tap && this.hero.cloak) { this.tapCool = 0.6; const on = this.abil.toggleCloak(); this.sfx.play(on ? 'power_1' : 'power_2', this.headWorld(), 0.6); this.say(on ? 'CLOAKED' : this.abil.cloakCharge < 0.999 ? 'CLOAK CHARGING' : 'CLOAK OFF'); if (I.xr) { I.haptic(I.L, 0.6, 60); I.haptic(I.R, 0.6, 60); } }
    this.cloakLook(this.abil.cloaked);
    if (!this.hero.dart || (this.mode !== 'mission' && this.mode !== 'dojo')) return;
    // a cannon on each wrist: hold that hand's grip and a laser runs along the forearm (elbow to wrist) out of the wrist, a red dot
    // where it lands; that hand's trigger fires a dart down it. Not when a terrorist is within reach of that hand: that's a claw slash.
    this.predDots = this.predDots || {}; this.predBeams = this.predBeams || {};
    for (const s of ['L', 'R']) {
      const h = I[s], aiming = I.xr && h.on !== false && h.squeeze > 0.5 && this.p.alive;
      if (!this.predDots[s]) { const G = this.gfx, m = G.mesh(new Geo().box([-0.5, -0.5, -0.5], [0.5, 0.5, 0.5], 1).finish()), mb = G.mesh(new Geo().box([-0.0015, -0.0015, -1], [0.0015, 0.0015, 0], 1).finish());
        this.predDots[s] = G.node(null, 'pred-dot-' + s); this.predDots[s].addComponent('mesh', { mesh: m, material: G.glow([1, 0.05, 0.05, 1]) });
        this.predBeams[s] = G.node(null, 'pred-beam-' + s); this.predBeams[s].addComponent('mesh', { mesh: mb, material: G.glow([1, 0.05, 0.05, 1]) }); }
      setActive(this.predDots[s], aiming); setActive(this.predBeams[s], aiming);
      if (!aiming) continue;
      const Bd = this.body, fo = Bd && Bd.b['fore' + s], ha = Bd && Bd.b['hand' + s]; let o, d;
      if (fo && ha) { const wp = ha.getPositionWorld([0, 0, 0]); d = norm(sub(wp, fo.getPositionWorld([0, 0, 0]))); o = add(addScaled(wp, d, 0.03), [0, 0.03, 0]); }
      else { const R = this.ray(h); d = qrot(R.quat, [0, 0, -1]); o = addScaled(add(R.pos, qrot(R.quat, [0, 0.04, 0])), d, 0.02); }
      const hit = this.raycastShot(o, d, this.hero.dart.range), t = hit ? hit.t : this.hero.dart.range, at = addScaled(o, d, t - 0.02);
      this.predDots[s].setPositionWorld(at); const r = Math.max(0.015, t * 0.006); this.predDots[s].setScalingLocal([r, r, r]);
      this.predBeams[s].setPositionWorld(o); this.predBeams[s].setRotationWorld(qlook(d)); this.predBeams[s].setScalingLocal([1, 1, Math.max(0.01, t - 0.02)]);
      if (!I.pressed(h, 'trigger')) continue;
      const hp_ = this.hand(h).pos, close = this.mission && this.mission.enemies.some(e => e.alive && e.state !== 'off' && dist([e.pos[0], e.pos[1] + 1.2, e.pos[2]], hp_) < 1.3);
      if (close) continue;
      if (this.abil.dart(s)) { this.fireDart(o, d); I.haptic(h, 0.7, 40); if (this.abil.reloadOn(s) > 0) this.say((s === 'L' ? 'LEFT' : 'RIGHT') + ' ARM OUT OF DARTS - ' + this.hero.dart.reload + ' S'); }
      else if (this.abil.reloadOn(s) > 0) this.sfx.play('click', o, 0.5);
    }
    this.predDot = this.predDots.R; this.predBeam = this.predBeams.R;
    if (!I.xr && I.mouse.clicked && I.mouse.locked && this.abil.dart()) { const hq = this.headQuat(), d = qrot(hq, [0, 0, -1]); this.fireDart(addScaled(this.headWorld(), d, 0.3), d); }
  }
  // Ethan Prey: the wrist button puts on one of the map's terrorists (a random one's look), or takes it off
  toggleDisguise() {
    const was = this.abil.disguised, models = this.mp && this.mission ? [...this.mp.pl.values()].filter(q => this.pvpFoe(q.slot) && q.hero !== 'raptor').map(q => q.hero) : this.mission ? [...new Set(this.mission.enemies.filter(e => e.state !== 'dead' && !e.hvt).map(e => e.model))].filter(k => this.prefabs[k]) : ['thug', 'gunman'].filter(k => this.prefabs[k]);
    if (was) { this.dropDisguise('DISGUISE OFF'); return; }
    if (!this.abil.toggleDisguise(models)) { this.sfx.play('error', this.headWorld(), 0.5); this.say(this.abil.dgCool > 0 ? 'DISGUISE IN ' + Math.ceil(this.abil.dgCool) + ' S' : 'NO ONE TO COPY'); return; }
    this.makeBody(); this.sfx.play('power_1', this.headWorld(), 0.6); this.say(this.mp ? 'THEY SEE ' + (HEROES[this.abil.dg] || this.hero).name + ' - UNTIL YOU HIT SOMEONE' : 'DISGUISED: STAY ' + this.hero.disguise.see + ' M FROM THEM'); if (this.input.xr) { this.input.haptic(this.input.L, 0.6, 60); this.input.haptic(this.input.R, 0.6, 60); }
  }
  dropDisguise(msg) { if (!this.abil.breakDisguise()) return; this.makeBody(); this.sfx.play('power_2', this.headWorld(), 0.6); this.say(msg + ' - ' + this.hero.disguise.cool + ' S TO RECHARGE'); }
  // Cloaked, your own arms and body turn to the cloak's look: dark glass with a hard white sheen that ripples, like the film's
  // distortion. (Real see-through needs a transparent material type in the project, which it doesn't have: those draw white.)
  cloakLook(on) {
    const B = this.body; if (!B) return;
    if (!this.cloakMat) { this.cloakMat = this.gfx.newMat(['Phong Opaque', 'Physical Opaque']); this.needTune = true; }
    const M = this.cloakMat; if (on && M) { const t = performance.now() / 1000, k = 0.03 + 0.02 * Math.sin(t * 7); Gfx.set(M, 'diffuseColor', [k, k * 1.2, k * 1.4, 1]); Gfx.set(M, 'ambientColor', [0.01, 0.012, 0.015, 1]); Gfx.set(M, 'specularColor', [1, 1, 1, 1]); Gfx.set(M, 'shininess', 70 + 30 * Math.sin(t * 3)); Gfx.set(M, 'roughnessFactor', 0.05); }
    if (!!on === !!B.cloakOn) return; B.cloakOn = !!on;
    const walk = o => { for (const m of o.getComponents('mesh')) { if (on) { m._mat = m.material; if (M) m.material = M; } else if (m._mat) { m.material = m._mat; m._mat = null; } } o.children.forEach(walk); };
    walk(B.root); this.needTune = true;
  }
  // The hand editor's see-through look: every mesh of your own body swaps to a blended copy of its material (same texture, 35%
  // opaque), so the ghost skeleton and the finger dots show through his hands. Needs the "Phong Ghost" pipelines in the project.
  // The Predator sees in thermal: everything cold turns dark blue (its own texture still shows through, darkly), anything alive
  // (terrorists, hostages, other heroes, the pedestal heroes, your own arms) glows red-orange. Done by recolouring materials (the
  // project has no post-processing): cold materials get a blue tint, warm meshes swap to a hot material. Off: all put back.
  thermal(on) {
    const G = this.gfx, S = this.engine.scene;
    if (!on && !this.thermalOn) return;
    if (on && !this.hotMat) {
      this.hotMat = G.newMat(['Phong Opaque', 'Physical Opaque']);
      if (this.hotMat) { Gfx.set(this.hotMat, 'diffuseColor', [1, 0.45, 0.08, 1]) || Gfx.set(this.hotMat, 'albedoColor', [1, 0.45, 0.08, 1]); Gfx.set(this.hotMat, 'ambientColor', [0.85, 0.12, 0.04, 1]); Gfx.set(this.hotMat, 'specularColor', [0.3, 0.3, 0.1, 1]); }
      this.thermalSaved = new Map();
    }
    // warm: every character's meshes
    const warm = new Set(), add_ = c => { if (c && c.root) warm.add(c.root); };
    for (const ec of this.enemyChars || []) if (ec && ec.c) { add_(ec.c.hi); add_(ec.c.lo); }
    for (const c of this.hostageChars || []) if (c) { add_(c.hi); add_(c.lo); }
    for (const D of this.displays || []) { add_(D.lo); add_(D.hi); }
    for (const r of (this.remotes || new Map()).values()) if (r.show) add_(r.show.c);
    add_(this.sparChar); add_(this.body);
    const cool = [0.07, 0.15, 0.55, 1], coolAmb = [0.02, 0.04, 0.13, 1];
    const walk = (o, hot) => {
      hot = hot || warm.has(o);
      for (const m of o.getComponents('mesh')) {
        if (on) {
          if (hot) { if (this.hotMat && m.material !== this.hotMat && m.material !== this.cloakMat) { m._preThermal = m.material; m.material = this.hotMat; } continue; }
          const mt = m.material; if (!mt || mt === this.hotMat || this.thermalSaved.has(mt)) continue;
          let d = null, a = null; try { d = mt.hasParameter('diffuseColor') ? Array.from(mt.diffuseColor) : null; a = mt.hasParameter('ambientColor') ? Array.from(mt.ambientColor) : null; } catch (e) { /* flat / unlit: left alone */ }
          if (!d) continue; this.thermalSaved.set(mt, { d, a });
          Gfx.set(mt, 'diffuseColor', cool); if (a) Gfx.set(mt, 'ambientColor', coolAmb);
        } else if (m._preThermal) { m.material = m._preThermal; m._preThermal = null; }
      }
      for (const c of o.children) walk(c, hot);
    };
    for (const c of S.children) walk(c, false);
    if (on && !this.thermalOn) { this.thermalSky = (this.levelSky || Array.from(S.clearColor)).slice(); this.thermalFog = this.fog; S.clearColor = [0.0, 0.01, 0.04, 1]; }
    if (!on) { for (const [mt, v] of this.thermalSaved) { Gfx.set(mt, 'diffuseColor', v.d); if (v.a) Gfx.set(mt, 'ambientColor', v.a); } this.thermalSaved.clear(); if (this.thermalSky) S.clearColor = this.thermalSky; }
    if (on !== !!this.thermalOn && this.fog) {   // the haze goes dark blue and thin (its 4th number is the density: 1 hid everything past ~10 m)
      const f = on ? [0.0, 0.01, 0.05, Math.min(0.003, (this.thermalFog || this.fog)[3] || 0.003)] : this.thermalFog || this.fog; this.tuneMaterials(f); if (!on) this.fog = this.thermalFog || this.fog; }
    if (on && this.hotMat) Gfx.set(this.hotMat, 'fogColor', [0, 0, 0, 0]);   // the living glow through any haze, as far as you can see
    this.thermalOn = on;
  }
  fireDart(o, d) {
    const D = this.hero.dart, hit = this.raycastShot(o, d, D.range), hp = addScaled(o, d, hit ? hit.t : D.range);
    this.sfx.play('snip_1', o, 0.8); this.shotFx(o, hp, 'dart', true);
    if (this.net.online) this.net.send({ t: 'shot', o: o.map(r3), h: hp.map(r3), w: 'dart' });
    if (!hit) return;
    if (hit.kind === 'enemy') {
      const dmg = D.dmg * (hit.part === 'head' ? D.headMul : 1); this.sfx.play('impact_1', hp, 0.6);
      if (this.net.isHost || !this.net.online) this.mission.hitEnemy(hit.id, hit.part, dmg, this.net.id || 'me'); else this.net.send({ t: 'hit', e: hit.id, part: hit.part, dmg });
    } else if (hit.kind === 'hostage') { if (this.net.isHost || !this.net.online) this.mission.hitHostage(hit.id, 'me'); else this.net.send({ t: 'hhit', h: hit.id }); }
    else if (hit.kind === 'target') { const t = this.targets[hit.id]; t.hits++; if (!t.mover) { t.up = false; t.downT = 2.5; } }
  }
  // friend sparring: first to 3 hits
  sendWork(kind, id, dt = 0) { if (this.invader) return false; if (this.net.isHost || !this.net.online) return this.mission.work(kind, id, this.net.id || 'me', dt); this.net.send({ t: 'work', k: kind, id, dt }); return null; }
  // the boss hanging off the roof: grip near his hands to catch him (desktop: H near the edge). Holding him, his weight drags you
  // toward the edge; pull (hand up and back toward you, about a metre of pulling; desktop: hold S) and he's back on the roof,
  // captured; open your hand (desktop: let go of H) and he falls. Hold on past LEDGE.hold s and you both go (mission.js ledgeTick)
  ledgeTick(dt) {
    const m = this.mission, I = this.input; if (this.mode !== 'mission' || !m || !this.p.alive) { this.ledgeHold = null; return; }
    const B = m.enemies.find(e => e.ledge && e.alive), H = this.ledgeHold;
    if (!H) {
      if (!B || B.ledge.by) return;
      const S = m.ledgeSpot(B, B.ledge.side); let side = null;
      if (I.xr) { for (const sd of ['L', 'R']) { const h = I[sd]; if (h === this.gunHand && this.gunId) continue; if (h.squeeze > 0.6 && dist(this.hand(h).pos, S.top) < 0.5) side = sd; } }
      else if (I.keyPressed('KeyH') && distXZ(this.p.body, S.top) < 1.8) side = 'R';
      if (side) { this.ledgeHold = { id: B.id, side, t: 0, pull: 0, last: null, n: S.n, said: 0 }; this.sendWork('ledge-grab', B.id); this.say('GOT HIM - PULL HIM UP (HAND UP AND BACK) OR LET GO'); I.haptic(I[side], 1, 120); }
      return;
    }
    if (!B || B.id !== H.id) return;   // the host decides what happened (events)
    H.t += dt; const h = I[H.side], hp = I.xr ? this.hand(h).pos : null;
    const keep = I.xr ? h.squeeze > 0.35 : I.key('KeyH');
    if (!keep) { this.ledgeHold = null; this.sendWork('ledge-drop', H.id); this.say('YOU LET HIM GO'); return; }
    if (I.xr) { if (H.last && dt > 0) { const v = scale(sub(hp, H.last), 1 / dt); H.pull += (Math.max(0, -(v[0] * H.n[0] + v[2] * H.n[2])) + Math.max(0, v[1])) * dt * 0.7; } H.last = hp.slice(); I.haptic(h, 0.35, 20); }
    else if (I.key('KeyS')) H.pull += 0.35 * dt;
    // his weight drags you toward the edge (the parapet stops your feet; it's the pull you feel)
    const b = this.world.move(this.p.body, H.n[0] * 0.18 * dt, H.n[2] * 0.18 * dt, 0.25, 1.7); this.p.feet[0] += b[0] - this.p.body[0]; this.p.feet[2] += b[2] - this.p.body[2]; this.p.body = b;
    if ((H.said -= dt) <= 0) { H.said = 1; this.say('PULL HIM UP OR LET GO  ' + Math.max(0, Math.ceil(LEDGE.hold - H.t)) + ' S'); }
    if (H.pull >= 1) { this.ledgeHold = null; this.sendWork('ledge-up', H.id); }
  }
  // BLOCK: a forearm held across your face (the hand 8-50 cm in front of your eyes, from a little above them to the chin, not far to
  // the side) when a punch lands. Returns the arm that blocks ('L'/'R', one not cooling down) or null. Desktop: hold B.
  blockArm() {
    const I = this.input, C = this.blockCool || { L: 0, R: 0 };
    if (!this.p.alive || !this.hero.block) return null;
    if (!I.xr) return I.key('KeyB') ? (C.L <= 0 ? 'L' : C.R <= 0 ? 'R' : null) : null;
    const h = this.headWorld(), f = forward(this.headYaw()), r = right(this.headYaw());
    for (const sd of ['L', 'R']) {
      if (C[sd] > 0) continue;
      const d = sub(this.hand(I[sd]).pos, h), along = d[0] * f[0] + d[2] * f[2], side = d[0] * r[0] + d[2] * r[2];
      if (along > 0.08 && along < 0.5 && d[1] > -0.35 && d[1] < 0.12 && Math.abs(side) < 0.35) return sd;
    }
    return null;
  }
  useBlock(sd) {
    this.blockCool = this.blockCool || { L: 0, R: 0 }; this.blockCool[sd] = this.hero.block.cool; const I = this.input, at = I.xr ? this.hand(I[sd]).pos : this.headWorld();
    this.sfx.play('impact_3', at, 0.9); I.haptic(I[sd], 1, 70); this.say('BLOCKED  -  ' + (sd === 'L' ? 'LEFT' : 'RIGHT') + ' ARM BACK IN ' + this.hero.block.cool + ' S'); this.blocks = (this.blocks || 0) + 1;
  }
  // a terrorist's (or the boss's) punch reached you: blocked, or it hurts (and a boss's shoves you back)
  takePunch(dmg, from, push = 0) {
    const sd = this.blockArm(); if (sd) { this.useBlock(sd); return true; }
    const I = this.input; I.haptic(I.L, 1, 90); I.haptic(I.R, 1, 90); this.sfx.play(['impact_1', 'impact_2'], this.headWorld(), 1);
    this.hurt(dmg, from, this.headWorld(), true);
    if (push && from && this.world) { const d = norm([this.p.body[0] - from[0], 0, this.p.body[2] - from[2]]), b = this.world.move(this.p.body, d[0] * push, d[2] * push, 0.25, 1.7); this.p.feet[0] += b[0] - this.p.body[0]; this.p.feet[2] += b[2] - this.p.body[2]; this.p.body = b; this.placeRig(); }
    return false;
  }
  pvpCheck() {
    const P = this.pvp; if (P.you < SPAR.pvpWin && P.them < SPAR.pvpWin) return;
    this.say(P.you >= SPAR.pvpWin ? 'YOU WIN THE BOUT' : 'YOUR FRIEND WINS THE BOUT'); P.you = 0; P.them = 0;
  }
  // a punch or kick that landed: on a dummy only the thud; on a terrorist damage, stun and knock back (the host runs the mission)
  // ---------- Jean-Claude Dam ----------
  // GRAB: the grip of an empty hand (not a fist: no trigger) on a terrorist's chest takes him by the collar; he hangs from that hand
  // as a human shield (his friends' bullets hit him). Let go: a throw at the hand's speed (above 2.5 m/s) knocks down every terrorist
  // he hits; slower, he drops. Desktop: H grabs the nearest in front, H again throws him ahead.
  grabTick(dt) {
    const I = this.input, m = this.mission, G = this.grab; this.grabLast = this.grabLast || {};
    if (this.mode === 'dojo' && this.spar && this.p.alive) return this.sparGrabTick(dt);
    if (this.mode !== 'mission' || !m || !this.p.alive) { if (G) this.letGo([0, 0, 0]); return; }
    if (G) {
      const e = m.enemies[G.id]; G.t += dt; this.grabWarn(G, dt);
      if (!e || (G.t > 1 && e.held !== (this.net.id || 'me') && !(this.net.isHost || !this.net.online ? false : true))) { this.grab = null; return; }
      const hp = I.xr ? this.hand(I[G.side]).pos : addScaled(add(this.headWorld(), [0, -0.35, 0]), forward(this.headYaw()), 0.55);
      if (G.last && dt > 0) { const v = scale(sub(hp, G.last), 1 / dt); G.v = G.v ? G.v.map((x, k) => x + (v[k] - x) * Math.min(1, dt * 18)) : v; }
      G.last = hp.slice(); G.pos = hp;
      const rel = I.xr ? I[G.side].squeeze < 0.35 : I.keyPressed('KeyH');
      if (rel) this.letGo(I.xr ? scale(G.v || [0, 0, 0], 1.35) : add(scale(forward(this.headYaw()), 9), [0, 2.5, 0]));
      return;
    }
    const near = hp => { let best = null, bd = I.xr ? 0.55 : 1.6; for (const e of m.enemies) { if (!e.alive || e.held || e.thrown || e.state === 'off') continue; const d = dist(hp, [e.pos[0], e.pos[1] + 1.3, e.pos[2]]); if (d < bd) { bd = d; best = e; } } return best; };
    if (I.xr) for (const side of ['L', 'R']) {
      const h = I[side], was = this.grabLast[side] || 0; this.grabLast[side] = h.squeeze;
      const busy = h === this.gunHand ? !!this.gunId : !!(this.heldMag || this.support || this.rackG || (this.dual && this.dual.out) || this.offBlade);
      if (busy || was >= 0.5 || h.squeeze < 0.5 || h.trigger > 0.4) continue;
      const e = near(this.hand(h).pos); if (e) { this.takeHold(e, side); I.haptic(h, 0.8, 60); break; }
    } else if (I.keyPressed('KeyH')) { const e = near(addScaled(add(this.headWorld(), [0, -0.35, 0]), forward(this.headYaw()), 0.6)); if (e) this.takeHold(e, 'R'); }
  }
  // 3 s before a grabbed man breaks loose (GRAB_HOLD s, the host's call: mission.js heldTick): the warning, a shake in that hand
  grabWarn(G, dt) { if (G.t - dt < GRAB_HOLD - 3 && G.t >= GRAB_HOLD - 3) { this.say('HE\'S BREAKING LOOSE - 3 S'); if (this.input.xr) this.input.haptic(this.input[G.side], 0.7, 200); } }
  // the dojo's sparring partner: grab it like a terrorist (practice for the human shield and the throw); it hangs from your hand, breaks
  // loose after GRAB_HOLD s; let go while swinging and it flies (a point to you when it lands), slower and it drops (spar.js)
  sparGrabTick(dt) {
    const I = this.input, S = this.spar, P = S.partner, G = this.grab;
    if (G) {
      if (!G.spar) { this.grab = null; return; }
      G.t += dt; this.grabWarn(G, dt);
      if (!P.held) { this.grab = null; return; }   // it broke loose (tickSpar says so)
      const hp = I.xr ? this.hand(I[G.side]).pos : addScaled(add(this.headWorld(), [0, -0.35, 0]), forward(this.headYaw()), 0.55);
      if (G.last && dt > 0) { const v = scale(sub(hp, G.last), 1 / dt); G.v = G.v ? G.v.map((x, k) => x + (v[k] - x) * Math.min(1, dt * 18)) : v; }
      G.last = hp.slice(); G.pos = hp; S.holdAt(hp);
      const rel = I.xr ? I[G.side].squeeze < 0.35 : I.keyPressed('KeyH');
      if (rel) this.letGo(I.xr ? scale(G.v || [0, 0, 0], 1.35) : add(scale(forward(this.headYaw()), 9), [0, 2.5, 0]));
      return;
    }
    if (P.held || P.fly || S.over > 0) return;
    const chest = [P.pos[0], P.pos[1] + 1.3, P.pos[2]], take = side => { if (!S.grab()) return; this.grab = { spar: true, side, t: 0, last: null, v: null }; this.sfx.play('impact_1', chest, 0.7); this.say('GOT IT - ' + GRAB_HOLD + ' S BEFORE IT BREAKS LOOSE'); };
    if (I.xr) for (const side of ['L', 'R']) {
      const h = I[side], was = this.grabLast[side] || 0; this.grabLast[side] = h.squeeze;
      const busy = h === this.gunHand ? !!this.gunId : !!(this.heldMag || this.support || this.rackG || (this.dual && this.dual.out) || this.offBlade);
      if (busy || was >= 0.5 || h.squeeze < 0.5 || h.trigger > 0.4) continue;
      if (dist(this.hand(h).pos, chest) < 0.55) { take(side); I.haptic(h, 0.8, 60); break; }
    } else if (I.keyPressed('KeyH') && dist(addScaled(add(this.headWorld(), [0, -0.35, 0]), forward(this.headYaw()), 0.6), chest) < 1.6) take('R');
  }
  takeHold(e, side) { if (this.invader || this.mp) return;   /* nobody drags a real player about */
    this.grab = { id: e.id, side, t: 0, last: null, v: null }; this.sfx.play('impact_1', add(e.pos, [0, 1.3, 0]), 0.7); this.say('GOT HIM - A HUMAN SHIELD - ' + GRAB_HOLD + ' S');
    if (this.net.isHost || !this.net.online) this.mission.work('grab', e.id, this.net.id || 'me', 0); else this.net.send({ t: 'work', k: 'grab', id: e.id, dt: 0 });
  }
  letGo(v) {
    const G = this.grab; if (!G) return; this.grab = null; const vv = v.map(x => Math.round(x * 100) / 100);
    if (G.spar) { if (this.spar) this.spar.release(vv, G.pos ? G.pos[1] : 1.35); if (Math.hypot(v[0], v[2]) >= SPAR.throwV) this.say('THROWN'); return; }
    if (this.net.isHost || !this.net.online) this.mission.work('throw', G.id, this.net.id || 'me', vv); else this.net.send({ t: 'work', k: 'throw', id: G.id, dt: vv });
    if (Math.hypot(v[0], v[2]) >= 2.5) this.say('THROWN');
  }
  // the held or thrown terrorist on screen: a ragdoll hanging by the chest from the holder's hand, flying on when let go, getting up
  // again once he's back on his feet (alive and no longer dazed)
  heldRag(e, ec, c, dt) {
    const me = this.net.id || 'me', held = e.held, flying = e.thrown || e.thrownC, down = (e.stun > 0) || e.down;
    if (held && e.alive) {
      let hp = null;
      if (held === me && this.grab && this.grab.pos) hp = this.grab.pos;
      else { const r = this.remotes.get(held); if (r && r.pose && r.pose.gs) hp = (r.pose.gs === 'L' ? r.pose.l : r.pose.r).slice(0, 3); }
      if (!hp) hp = [e.pos[0], e.pos[1] + 1.35, e.pos[2]];
      if (!ec.rag && c && c.ragOk && c.ragOk()) { ec.rag = new Rag(c.ragPoints(), this.world, { fs: c.ragFs() }); (this.rags || (this.rags = new Set())).add(ec.rag); ec.ragTried = true; }
      if (ec.rag) { ec.rag.setPin(hp); ec.heldPin = true; ec.rag.tick(dt); const h0 = ec.rag.get(0); c.place([h0[0], e.pos[1], h0[2]], e.yaw); c.applyRag(i => ec.rag.get(i)); return true; }
      return false;
    }
    if (ec.rag && e.alive) {
      if (flying || down) { ec.rag.setPin(null); ec.heldPin = false; ec.rag.tick(dt); const h0 = ec.rag.get(0); c.place([h0[0], e.pos[1], h0[2]], e.yaw); c.applyRag(i => ec.rag.get(i)); return true; }
      this.rags.delete(ec.rag); ec.rag = null; ec.ragTried = false;   // on his feet again: back to the animation
      if (c && c.resetPose) { c.place(e.pos, e.yaw); c.resetPose(); }   // every bone up off the floor first (the clips only move the legs: the spine, arms and head stayed folded as the ragdoll left them)
    }
    return false;
  }
  // THE SPLITS (Jean-Claude Dam): tap the off-hand B / Y (as John Mcellans crouches; desktop J) and he drops into the splits (the
  // view down to the floor and back up, his body in the splits: Character.splits; his friends see it too): his next punch, either
  // hand, is the DEATH PUNCH (kills outright, sends the body flying), and he's untouchable for `invuln` s (nothing hurts him: bullets,
  // blasts, fists). `cool` s from the splits before the next. Unused, the death punch goes when the untouchable time runs out.
  deathPunchTick(dt) {
    if (this.dpVictim && (this.dpVictim.t -= dt) <= 0) this.dpVictim = null;   // a kill within 3 s of the death punch landing is his (it may come back from the host)
    const I = this.input, D = this.hero.deathPunch; this.dpCool = Math.max(0, (this.dpCool || 0) - dt);
    if (this.splitT !== null && this.splitT !== undefined && (this.splitT += dt) > D.splits) this.splitT = null;
    if (this.invulnT > 0) {
      const was = this.invulnT; this.invulnT = Math.max(0, this.invulnT - dt);
      if (was > 5 && this.invulnT <= 5) this.say('UNTOUCHABLE: 5 S LEFT');
      if (!this.invulnT) { this.say(this.dpArmed ? 'UNTOUCHABLE OVER - THE DEATH PUNCH WENT UNUSED' : 'UNTOUCHABLE OVER'); this.dpArmed = null; }
    }
    if (!this.p.alive) return;
    if (!(I.xr ? I.pressed(this.offHand, 'b') : I.keyPressed('KeyJ'))) return;
    if (this.dpCool > 0) { this.sfx.play('click', this.headWorld(), 0.4); this.say('THE SPLITS IN ' + Math.ceil(this.dpCool) + ' S'); return; }
    this.doSplits();
  }
  doSplits() {
    const D = this.hero.deathPunch; this.splitT = 0; this.dpArmed = 'any'; this.invulnT = D.invuln; this.dpCool = D.cool;
    this.sfx.play('power_1', this.headWorld(), 0.8); this.say('THE SPLITS - DEATH PUNCH READY - UNTOUCHABLE ' + D.invuln + ' S');
    if (this.input.xr) { this.input.haptic(this.input.L, 1, 120); this.input.haptic(this.input.R, 1, 120); }
    if (this.net.online) this.net.send({ t: 'splits' });
  }
  deathPunch(k, vel) {
    const D = this.hero.deathPunch, h = Math.hypot(vel[0], vel[2]) || 1;
    k.dmg = 1000; k.kv = [vel[0] / h * D.fling, D.lift, vel[2] / h * D.fling]; k.stun = 0; if (k.target && k.target.id !== undefined) this.dpVictim = { id: k.target.id, t: 3 }; this.dpArmed = null; this.say('DEATH PUNCH');
  }
  // DANCE (Jean-Claude Dam): hold your left hand up in the air (above your head) for 3 s and the music starts for everyone (the
  // terrorists near you hear it and come looking); while you dance - head and both hands moving - you heal; still 3 s, it stops.
  // (Desktop, for the tests: hold M to dance.)
  toggleDance() {
    const D = this.hero.dance;
    if (this.danceT > 0) { this.danceT = 0; this.danceCool = D.cool; this.danceSend(false); this.say('MUSIC OFF'); return; }
    if ((this.danceCool || 0) > 0) { this.say('MUSIC IN ' + Math.ceil(this.danceCool) + ' S'); return; }
    this.danceT = D.time; this.danceIdle = 0; this.danceNoise = 0; this.danceSend(true); this.say('DANCE TO HEAL');
  }
  danceSend(on) { if (this.net.online) this.net.send({ t: 'dance', on }); this.remoteDance('me', on); }
  remoteDance(id, on) {
    this.dancers = this.dancers || new Map(); const old = this.dancers.get(id); if (old && old.h) old.h.stop(); this.dancers.delete(id);
    if (!on || !this.sfx) return;
    const at = id === 'me' ? this.headWorld() : (() => { const r = this.remotes.get(id); return r && r.pose ? r.pose.b.slice(0, 3) : this.headWorld(); })();
    const d = { h: null, t: 0 }; this.dancers.set(id, d);
    // the music may still be loading: only start it if this same dance is still on when it arrives
    this.sfx.load(['club_music']).then(() => { if (this.dancers.get(id) !== d || d.h) return; d.h = this.sfx.loop('club_music', at, 1.0, 5); }).catch(() => {});
  }
  danceTick(dt) {
    const D = this.hero.dance, I = this.input; this.danceCool = Math.max(0, (this.danceCool || 0) - dt);
    for (const [id, d] of this.dancers || []) { const r = id === 'me' ? null : this.remotes.get(id); const at = id === 'me' ? this.headWorld() : r && r.pose ? r.pose.b.slice(0, 3) : null; if (d.h && at && d.h.at) d.h.at(at);
      // the host lets the terrorists hear every dancer's music (a shot's worth of noise every second)
      if (at && this.mission && this.mode === 'mission' && (this.net.isHost || !this.net.online) && (d.t = (d.t || 0) - dt) <= 0) { d.t = 1; this.mission.heard(at, false, id === 'me' ? (this.net.id || 'me') : id); } }
    if (!D) return;
    if (!this.p.alive) { if (this.danceT > 0) this.toggleDance(); this.danceRaise = 0; return; }
    // how much he dances: head bobbing and both hands moving (in the play space: walking with the stick doesn't count)
    const pts = I.xr ? [this.input.head ? this.input.head.pos : null, I.L.pos, I.R.pos] : null, last = this.danceLast; this.danceLast = pts && pts.map(p => p && p.slice());
    let e = 0;
    if (pts && last && dt > 0) { const sp = pts.map((p, i) => p && last[i] ? Math.hypot(p[0] - last[i][0], p[1] - last[i][1], p[2] - last[i][2]) / dt : 0); e = Math.min(1, sp[0] / D.head) * 0.4 + Math.min(1, Math.min(sp[1], sp[2]) / D.hands) * 0.6; }
    else if (!I.xr) e = I.key('KeyM') ? 1 : 0;   // desktop: hold M to dance
    this.danceE = (this.danceE || 0) + (e - (this.danceE || 0)) * Math.min(1, dt * 3);
    // the music: started by a raised left hand (below); still for D.stop s (or D.time s of music) and it stops
    const dancing = this.danceE > 0.55 && !this.dpArmed;
    this.danceIdle = dancing ? 0 : (this.danceIdle || 0) + dt;
    if (!(this.danceT > 0)) {   // the music starts when he holds his left hand up in the air (above his head) for D.raise s
      const up = I.xr ? this.hand(I.L).pos[1] - this.headWorld()[1] > DANCE_UP : I.key('KeyM');
      if (!up) { this.danceRaise = 0; return; }
      if ((this.danceCool || 0) > 0) { if (!(this.danceRaise > 0)) this.say('MUSIC IN ' + Math.ceil(this.danceCool) + ' S'); this.danceRaise = 1e-3; return; }
      this.danceRaise = (this.danceRaise || 0) + dt; if (I.xr && Math.floor(this.danceRaise * 2) !== Math.floor((this.danceRaise - dt) * 2)) I.haptic(I.L, 0.2 + 0.2 * this.danceRaise, 30);
      if (this.danceRaise >= D.raise) { this.danceRaise = 0; this.toggleDance(); } return;
    }
    this.danceT -= dt; if (this.danceT <= 0 || this.danceIdle >= D.stop) { this.danceT = 0; this.danceCool = D.cool; this.danceSend(false); this.say('THE MUSIC STOPS'); return; }
    if (this.danceE > 0.55 && this.p.hp < this.maxHp) { this.p.hp = Math.min(this.maxHp, this.p.hp + D.heal * dt); if (Math.floor(this.p.hp / 10) !== Math.floor((this.p.hp - D.heal * dt) / 10)) this.say('HEALING  HP ' + Math.round(this.p.hp)); }
  }
  landStrike(k, sound) { if (this.invader) return;
    const t = k.target, at = [t.pos[0], t.pos[1] + 1.2, t.pos[2]];
    this.sfx.play(sound, at, 1);
    // (21 Dec, Jordan: "hard to see if your punch or kick lands") a burst of dust where it connects: on the front of him, toward you,
    // chest height for a punch or a cut, a little lower and bigger for a kick, biggest for the combo finisher
    { const kick = /^kick/.test(sound), d = sub([this.p.body[0], 0, this.p.body[2]], [t.pos[0], 0, t.pos[2]]), n = len(d) > 0.01 ? scale(d, 0.3 / len(d)) : [0, 0, 0];
      const at2 = [t.pos[0] + n[0], t.pos[1] + (kick ? 1.0 : 1.3), t.pos[2] + n[2]], sz = k.finish ? 4.2 : kick ? 3.2 : 2.4, life = k.finish ? 0.6 : 0.45;
      this.smokeAt(at2, sz, life);
      if (this.net.online) this.net.send({ t: 'puff', p: at2.map(v => Math.round(v * 100) / 100), s: sz, l: life, snd: sound }); }   // (21 Dec, Jordan) his friends see the dust and hear the blow too
    if (t.spar && this.spar) { this.spar.hit(k); if (this.spar.over > 0) this.say(this.spar.label()); return; }
    if (t.remote) { this.net.send({ t: 'spar', to: t.remote }); return; }   // he decides whether he blocked it ('spar-r': the point is yours)
    if (this.mode !== 'mission' || !this.mission) return;
    const me = this.net.id || 'me';
    if (this.net.isHost || !this.net.online) this.mission.hitEnemy(t.id, 'body', k.dmg, me, k.stun, k.push, k.kv || null, true);
    else this.net.send({ t: 'hit', e: t.id, part: 'body', dmg: k.dmg, stun: k.stun, push: k.push, kv: k.kv || undefined, m: 1 });   // m: a punch or kick (only those hurt a hand-to-hand boss)
  }
  hurt(amt, o = null, at = null, melee = false) { if (this.invader || this.mp) return;   /* PvP: the server keeps everyone's health */   /* an invader's health is his terrorist's, on the host */
    if (!this.p.alive || this.mode !== 'mission') return;
    if (this.invulnT > 0) return;   // Jean-Claude Dam after the splits: untouchable
    const bp = this.swordBlocks(o, at);
    if (bp) { this.sfx.play('impact_3', bp, 0.9); this.input.haptic(this.swordHand, 0.8, 40); this.smokeAt(bp, 0.8, 0.4); this.blocked = (this.blocked || 0) + 1; return; }   // West Pipes: the blade took it
    if (this.hero.power && !this.morphFrom) { this.sfx.play('impact_3', this.headWorld(), 0.5); return; }
    if (this.hero.runProof && this.abil.sprinting && !melee) { this.sfx.play('impact_3', this.headWorld(), 0.4); return; }   // Jean-Claude Dam running: bullets and blasts miss him (a punch still lands - Jordan, 15 Dec)
    if (this.abil.stopping) { this.sfx.play('impact_3', this.headWorld(), 0.35); return; }   // Neo's bullet time: they stop short of him   // GP-T800: bullets ping off (not Castor wearing his face)
    if (this.hero.bleed && !this.morphFrom && amt > 0.05 && !this.bleeding) { this.bleeding = true; this.say('YOU ARE BLEEDING - KILL TO HEAL'); }
    this.p.hp -= amt; this.sfx.play(['hurt_1', 'hurt_2', 'hurt_3'], null, 0.8); this.input.haptic(this.input.L, 0.9, 80); this.input.haptic(this.input.R, 0.9, 80);
    if (this.p.hp <= 0 && this.hero.unkillable && !this.morphFrom) { if (this.p.hp + amt > 0) this.say(this.hero.killHeal ? 'DOWN TO A CRAWL - KILL TO RECOVER' : 'DOWN TO A CRAWL - FREE A HOSTAGE'); this.p.hp = 0; return; }   // John Mcellans: never down, just slower
    if (this.p.hp <= 0 && this.hero.pair && this.twin) { this.corpse(this.p.body, this.bodyYaw ?? this.headYaw()); this.p.hp = 0; this.twinSwap(true); this.say('ONE OF YOU IS DEAD - YOU ARE THE LAST'); return; }
    if (this.p.hp <= 0) { this.p.hp = 0; this.p.alive = false; this.say(this.hero.pair ? 'BOTH RAPTORS ARE DEAD' : this.net.online && this.net.peers.size ? 'YOU ARE DOWN - A TEAMMATE CAN REVIVE YOU' : 'YOU ARE DOWN'); }
  }

  // ---------- weapons (handling ported from You Can't Hide) ----------
  // The rifle hangs across your front and the pistol sits on the gun-side hip; grip with the empty gun hand at one to draw it,
  // grip again with the gun in hand to put it back. Magazines come from the pouch on the other side of the belt. All offsets are
  // from the head, -z forward, turned with the body (You Can't Hide's RIG / HOLSTER_ROT), mirrored for a left-handed player.
  bodyPt(off) { const m = this.opts.hand === 'R' ? 1 : -1, h = this.headWorld(), F = this.opts.fit; return add(add(h, qrot(qyaw(this.bodyYaw ?? this.headYaw()), [off[0] * m, 0, off[2] + this.bodyBack() - F.gear])), [0, off[1] + F.up + F.gup, 0]); }
  // You Can't Hide's SELF_BACK: your own body sits a little behind your eyes, and up to 25 cm further back as you look down (real eyes
  // swing forward over the chest), so looking down shows your chest and gear, not the inside of the collar. The gear moves with it.
  bodyBack() { const f = qrot(this.headQuat(), [0, 0, -1]); return 0.05 + this.opts.fit.d + 0.25 * Math.max(0, -f[1]); }
  holsterPose(id) {
    const m = this.opts.hand === 'R' ? 1 : -1, y = qyaw(this.bodyYaw ?? this.headYaw());
    if (id === 'rifle' && this.longSpec().sword) return { pos: this.bodyPt(HOLSTER.back), quat: qmul(y, qmul(qaxis([0, 0, 1], -0.45 * m), qaxis([1, 0, 0], -1.57))) };   // the sword: hilt over the shoulder, blade down across the back
    const r = id === 'rifle' ? qmul(qaxis([0, 0, 1], 0.25 * m), qaxis([0, 1, 0], 1.45 * m)) : qaxis([1, 0, 0], -1.5);
    return { pos: this.bodyPt(HOLSTER[id]), quat: qmul(y, r) };
  }
  gunSpec(id = this.gunId) { return id === 'pistol' ? this.sideSpec() : this.longSpec(); }
  // the 'pistol' slot: the pistol, or the hero's own sidearm (Rambo: the knife)
  sideSpec(hero = this.hero) { return hero.sidearm === 'knife' && this.prefabs.knife ? KNIFE : hero.sidearm === 'deagle' && this.prefabs.deagle ? DEAGLE : hero.sidearm === 'silver' && this.prefabs.silver ? SILVER : hero.sidearm === 'smg' && this.prefabs.smg ? SMG : hero.sidearm === 'spistol' ? SPISTOL : PISTOL; }
  // someone else's weapon in a 16-player match: its light copy (24 Dec, Jordan: their guns were heavier than they were; tools/gun_lo.py),
  // once arenaLoad has it. Yours, and everyone's in co-op, stay full.
  gunPf(key, other) { return (other && this.arena && this.prefabs['ag_' + key]) || this.prefabs[key]; }
  sideModel(hero = this.hero, parent = null) { const sp = this.sideSpec(hero), pf = k => this.gunPf(k, !!parent); return gunModel(this.gfx, pf(sp === KNIFE ? 'knife' : sp === DEAGLE ? 'deagle' : sp === SILVER ? 'silver' : sp === SMG ? 'smg' : 'pistol'), sp, parent, sp === SPISTOL ? [this.prefabs.pistol_supp] : []); }
  sideGunId(hero = this.hero) { return hero.sidearm === 'deagle' || hero.sidearm === 'silver' || hero.sidearm === 'smg' ? hero.sidearm : 'pistol'; }   // the gun state in the 'pistol' slot (the knife keeps the pistol's)
  // the other hand's own gun (dualGun), made or dropped with the hero: Castor's second gold pistol, West Pipes' SMG (his sword in the
  // gun hand, the SMG in the other at the same time)
  // what the hand without the gun holds, for friends to see: [x, y, z, qx, qy, qz, qw, kind] (kind 0 a pistol, 1 the SMG, 2 the sword)
  offWeapon() {
    const o = this.dual && this.dual.out ? this.dual.obj : this.offBlade ? this.gunObj.rifle : null; if (!o) return undefined;
    return [...o.getPositionWorld([0, 0, 0]), ...o.getRotationWorld([0, 0, 0, 1])].map(r3).concat([this.offBlade && !(this.dual && this.dual.out) ? 2 : this.hero.dual === 'smg' ? 1 : 0]);
  }
  // a pistol put back on its hip comes out full: Castor's from nowhere; John Mcellans' from his spare rounds (this.pool), so only as
  // full as they allow. Returns how many went in.
  holsterRefill(G) {
    const need = G.def.magSize + 1 - G.rounds; if (need <= 0) return 0;
    if (!G.def.pool) { G.reset(); return need; }
    const got = G.addRounds(Math.min(need, Math.max(0, this.pool || 0))); this.pool = (this.pool || 0) - got; if (!got) this.say('NO SPARE ROUNDS - KILL FOR MORE'); return got;
  }
  makeDual() {
    if (this.dual) { this.dual.obj.destroy(); this.dual = null; }
    if (!this.hero.dual) return;
    const smg = this.hero.dual === 'smg' && this.prefabs.smg, spec = smg ? SMG : this.sideSpec();
    this.dual = { obj: smg ? gunModel(this.gfx, this.prefabs.smg, SMG) : this.sideModel(), spec, G: new Gun('pistol', smg ? 'smg' : this.sideGunId()), out: false, kick: 0, near: false }; setActive(this.dual.obj, false); this.gunSide = this.opts.hand;
  }
  // does this hero carry anything in that slot (GP-T800: no sidearm; Castor: no long gun)
  // no guns in hand at all: the Predator, or Jean-Claude Dam before his first death-punch kill
  unarmed() { return !!(this.hero.noGuns || (this.hero.dpGuns && !this.dpGunsFound) || this.inBossArena()); }
  // standing in a hand-to-hand boss's arena while he's alive: no guns for anyone there (mission.js bossTick)
  inBossArena() {
    const m = this.mode === 'mission' && this.mission; if (!m) return false; const p = this.p.body;
    for (const e of m.enemies) { const A = e.boss && e.alive && e.boss.arena; if (A && p[0] > A.x0 && p[0] < A.x1 && p[2] > A.z0 && p[2] < A.z1 && p[1] > A.y0 && p[1] < A.y1) return true; }
    return false;
  }
  hasSlot(k, hero = this.hero) { if (k === 'rifle' && hero === this.hero && hero.killRounds && !this.rifleFound) return false; if (hero === this.hero && hero.dpGuns && !this.dpGunsFound && (k === 'rifle' || k === 'pistol')) return false; return k === 'pistol' ? hero.sidearm !== 'none' : hero.primary !== 'none'; }   // John Mcellans: no rifle until his first kill
  get knifeOut() { return this.gunId === 'pistol' && this.sideSpec() === KNIFE; }
  get swordOut() { return (this.gunId === 'rifle' || this.offBlade) && this.longSpec() === SWORD; }   // in either hand (West Pipes: the other hand can hold it while the gun hand has the SMG)
  get bladeOut() { return this.knifeOut || (this.gunId === 'rifle' && this.longSpec() === SWORD); }   // a blade in the gun hand: it cuts (tryPunch), no shooting or magazines
  get swordHand() { return this.offBlade ? this.offHand : this.gunHand; }
  swapSidearm() {
    const was = this.gunObj.pistol, held = this.gunId === 'pistol'; if (was) was.destroy();
    this.gunObj.pistol = this.sideModel(); if (!held) setActive(this.gunObj.pistol, false); this.needTune = true;
    this.guns.pistol = new Gun('pistol', this.sideGunId());
    // Castor: a second gold pistol on the other hip, for the other hand
    this.makeDual();
    if (!this.hasSlot('rifle') && this.gunId === 'rifle') this.gunId = null;
  }
  // the long gun in the 'rifle' slot: the M4, or the hero's own (Rambo: the machine gun)
  longSpec(hero = this.hero) { return hero.primary === 'mg' && this.prefabs.mg ? MG : hero.primary === 'shotgun' && this.prefabs.shotgun ? SHOTGUN : hero.primary === 'sword' && this.prefabs.sword ? SWORD : RIFLE; }
  longModel(hero = this.hero, parent = null, lo = false) { const sp = this.longSpec(hero), pf = k => this.gunPf(k, lo); return gunModel(this.gfx, sp === MG ? pf('mg') : sp === SHOTGUN ? pf('shotgun') : sp === SWORD ? pf('sword') : (lo && pf('rifleLo')) || this.prefabs.rifle, sp, parent); }
  // a new hero's long gun: a fresh model and gun state in the rifle slot (holstered, full)
  swapLongGun() {
    const was = this.gunObj.rifle, held = this.gunId === 'rifle'; if (was) was.destroy();
    this.gunObj.rifle = this.longModel(); this.guns.rifle = new Gun('rifle', this.hero.primary);
    this.rifleMagNode = this.longSpec() === RIFLE && this.gunObj.rifle.findByNameRecursive ? (this.gunObj.rifle.findByNameRecursive('rifle-mag')[0] || null) : null;
    if (!held) setActive(this.gunObj.rifle, false);
    this.needTune = true;
  }
  gunPose() {
    const gh = this.hand(this.gunHand), oh = this.hand(this.offHand), spec = this.gunSpec(), xr = this.input.xr;
    // You Can't Hide: the gun follows the controller's grip pose; two-handed, it aims from the gun hand at a point 2 cm under the
    // support hand (which sits under the handguard), the gun hand only supplying "up"
    let q = gh.quat;
    if (this.support && this.gunId === 'rifle' && xr) {
      const up = qrot(gh.quat, [0, 1, 0]), d = sub(addScaled(oh.pos, up, -(spec.supportDrop ?? 0.02)), gh.pos);
      if (len(d) > 0.15) q = qlook(norm(d), up);
    } else if ((this.gunId === 'pistol' || spec.sword) && xr) {
      if (spec.roll) q = qmul(q, qaxis([0, 0, 1], this.gunSide === 'R' ? spec.roll : -spec.roll));   // turned about the pointing line (a knife straight up out of the fist: chars.js KNIFE)
      q = qmul(q, qaxis([1, 0, 0], spec.tilt));   // a controller is held steeper than a pistol grip (a sword: tilted up)
    }
    q = qmul(q, qaxis([1, 0, 0], this.kick));                                                // recoil: muzzle up, gun back into the hand
    const at = spec.hold && xr ? add(gh.pos, qrot(gh.quat, [this.gunSide === 'R' ? spec.hold[0] : -spec.hold[0], spec.hold[1], spec.hold[2]])) : gh.pos;   // where the handle sits in the palm
    return { pos: addScaled(at, qrot(q, [0, 0, 1]), this.kick * 0.25), quat: q, spec };
  }
  // what a hand is next to (the same lookup draws the green marker, so you grab exactly what is lit)
  zoneFor(isGunHand, pos) {
    const obj = this.gunId && this.gunObj[this.gunId], spec = this.gunSpec();
    if (isGunHand) {
      if (this.gunId) return null; let best = null, bd = 1e9;
      for (const id of ['rifle', 'pistol']) { if (!this.hasSlot(id)) continue; const d = dist(pos, this.holsterPose(id).pos), r = id === 'rifle' ? (this.longSpec().sword ? 0.25 : 0.22) : 0.2; if (d < r && d < bd) { bd = d; best = id; } }
      return best;
    }
    if (this.heldMag || this.support || this.rackG || this.hero.dual || this.hero.lock) return null;   /* Policebot: no magazines either */   // Castor: that hand has its own pistol, no magazines
    if (obj && spec.rack && !spec.knife && dist(pos, gunPoint(obj, spec.rack)) < 0.11) return 'rack';
    if (obj && spec.fore && this.gunId === 'rifle' && dist(pos, gunPoint(obj, spec.fore)) < (spec.pump ? 0.14 : 0.2)) return 'fore';
    if (dist(pos, this.bodyPt(HOLSTER.pouch)) < 0.17) return 'pouch';
    return null;
  }
  zonePos(z) { const obj = this.gunId && this.gunObj[this.gunId]; return z === 'rack' ? gunPoint(obj, this.gunSpec().rack) : z === 'fore' ? gunPoint(obj, this.gunSpec().fore) : z === 'pouch' ? this.bodyPt(HOLSTER.pouch) : this.holsterPose(z).pos; }
  nearWork(pos) { return (this.workSpots || []).some(p => dist(pos, p) < 0.5); }
  weapons(dt) {
    const I = this.input, xr = I.xr;
    if (this.unarmed()) {   // the Predator carries no guns: claws and darts (tryPunch); the hand editor needs both hands free
      this.gunId = null; this.offBlade = false; this.support = false; this.rackG = null; if (this.heldMag) { this.guns[this.heldMag].putBackMag(); this.heldMag = null; }
      for (const k of ['rifle', 'pistol']) setActive(this.gunObj[k], false); if (this.dual) { this.dual.out = false; setActive(this.dual.obj, false); }
      this.lockTick(dt, null, null); setActive(this.magObj, false); setActive(this.heldRifleMag, false); this.flashlight(null, null); this.reticleTick(null, null); this.zoneHint(null); this.magDrops(dt); return;
    }
    if (!xr && !this.gunId) this.gunId = this.hasSlot('rifle') ? 'rifle' : 'pistol';   // desktop: always a gun in hand
    const id = this.gunId, G = id && this.guns[id], obj = id && this.gunObj[id];
    this.kick *= Math.exp(-14 * dt);
    // guns: in the hand, or (VR) on the body
    if (id && !this.hasSlot(id)) this.gunId = null;   // GP-T800: the shotgun only; Castor: the pistols only
    for (const k of ['rifle', 'pistol']) {
      const o = this.gunObj[k], inHand = k === id, show = this.mode !== 'loading' && (inHand || (xr && this.mode !== 'boot')) && this.hasSlot(k);
      setActive(o, show); if (!show || inHand) continue;
      const hp = this.holsterPose(k); o.setPositionWorld(hp.pos); o.setRotationWorld(hp.quat);
    }
    if (this.offBlade && (!xr || id === 'rifle' || this.longSpec() !== SWORD)) this.offBlade = false;
    if (this.offBlade) { const o = this.hand(this.offHand); setActive(this.gunObj.rifle, true); this.gunObj.rifle.setPositionWorld(o.pos); this.gunObj.rifle.setRotationWorld(qmul(o.quat, qaxis([1, 0, 0], SWORD.tilt))); }   // West Pipes: the sword in the other hand
    if (this.rifleMagNode && this.gunObj.rifle.active) setActive(this.rifleMagNode, !!this.guns.rifle.hasMag);   // only with the rifle shown: for Castor (no long gun) this switched the hidden rifle's magazine off and on every frame, and the engine re-registered its mesh each time (Castor ran at 25 fps)
    this.magDrops(dt);
    let pose = null;
    if (obj) { pose = this.gunPose(); obj.setPositionWorld(pose.pos); obj.setRotationWorld(pose.quat); }
    const gh = this.hand(this.gunHand), oh = this.hand(this.offHand);
    this.flashlight(obj, pose); this.reticleTick(obj, pose);
    // grab zones: marker and name next to whichever hand is in one
    const offSword = xr && this.longSpec() === SWORD && !this.offBlade && id !== 'rifle' && !this.heldMag && dist(oh.pos, this.holsterPose('rifle').pos) < 0.25;   // West Pipes: either hand can take the sword
    const zg = xr ? this.zoneFor(true, gh.pos) : null, zh = xr && !id ? this.zoneFor(true, oh.pos) : null, zo = xr ? (offSword ? 'rifle' : this.offBlade ? null : (zh || this.zoneFor(false, oh.pos))) : null;   // empty-handed, the other hand can draw too
    if (zg !== this.zoneG && zg) I.haptic(this.gunHand, 0.25, 15); if (zo !== this.zoneO && zo) I.haptic(this.offHand, 0.25, 15); this.zoneG = zg; this.zoneO = zo;
    this.zoneHint(zo || zg);
    this.dualGun(dt); this.lockTick(dt, obj, pose);
    if (this.menuActive()) { if (G) G.held = xr ? I.down(this.gunHand, 'trigger') : I.mouse.down; return; }   // a menu press must not also fire
    if (xr) {
      // gun hand grip: holster the gun (unless working an objective with it), or draw the gun it is on
      if (I.pressed(this.gunHand, 'squeeze')) {
        if (id && !this.nearWork(gh.pos)) { if (G && G.def.holsterReload && G.rounds < G.def.magSize + 1 && this.holsterRefill(G)) this.sfx.play(G.def.magIn, gh.pos, 0.6); this.gunId = null; this.support = false; this.rackG = null; this.sfx.play('clink_1', gh.pos, 0.5); I.haptic(this.gunHand, 0.4, 30); return; }
        if (!id && zg && !(zg === 'rifle' && this.offBlade)) { this.gunId = zg; this.sfx.play('clink_1', gh.pos, 0.6); I.haptic(this.gunHand, 0.5, 30); return; }
      }
      // West Pipes: the other hand draws the sword from his back, or puts it back (grip again)
      if (I.pressed(this.offHand, 'squeeze') && (offSword || (this.offBlade && !this.nearWork(oh.pos)))) { this.offBlade = !this.offBlade; this.sfx.play('clink_1', oh.pos, 0.6); I.haptic(this.offHand, 0.5, 30); return; }
      if (!id && zh && !this.hero.dual && I.pressed(this.offHand, 'squeeze')) { const h = this.offHand; this.gunSide = this.gunSide === 'R' ? 'L' : 'R'; this.gunId = zh; this.sfx.play('clink_1', oh.pos, 0.6); I.haptic(h, 0.5, 30); return; }
      // support hand grip: charging handle, fore-grip, or a magazine from the pouch (West Pipes: SMG magazines)
      if (I.pressed(this.offHand, 'squeeze') && zo && !this.hero.dual && !this.offBlade) {
        I.haptic(this.offHand, 0.5, 30);
        if (zo === 'rack') this.rackG = { start: this.gunLocal(obj, oh.pos), done: false };
        else if (zo === 'fore') this.support = true;
        else if (zo === 'pouch') { const k = id && !this.bladeOut ? id : this.longSpec() === SWORD ? 'pistol' : 'rifle'; if (this.guns[k].takeMag()) { this.heldMag = k; this.sfx.play('clink_1', oh.pos, 0.5); } else this.sfx.play('error', oh.pos, 0.5); }
      }
      if (I.released(this.offHand, 'squeeze')) { this.support = false; this.rackG = null; if (this.heldMag) { this.guns[this.heldMag].putBackMag(); this.heldMag = null; } }
      // tap A / X on the support hand: weapon light
      if (I.pressed(this.offHand, 'a') && !this.hero.dual) { this.light = !this.light; this.sfx.play('click', oh.pos, 0.4); }
    } else {
      if (I.keyPressed('KeyQ') && this.hasSlot('pistol') && this.hasSlot('rifle')) { this.gunId = id === 'rifle' ? 'pistol' : 'rifle'; this.sfx.play('clink_1', pose.pos, 0.6); return; }
      if (I.keyPressed('KeyT')) { this.light = !this.light; this.sfx.play('click', pose.pos, 0.4); }
    }
    if (G && this.bladeOut) { if (this.heldMag) { this.guns[this.heldMag].putBackMag(); this.heldMag = null; } setActive(this.magObj, false); setActive(this.heldRifleMag, false); return; }   // the knife stabs (tryPunch)
    if (!G) { setActive(this.magObj, false); setActive(this.heldRifleMag, false); this.magDrops(dt); return; }
    // charging handle: pulled 4.5 cm back along the gun and let go chambers a round (a live one flies out)
    if (this.rackG && !this.rackG.done && this.gunLocal(obj, oh.pos)[2] - this.rackG.start[2] > 0.045) {
      this.rackG.done = true; G.rack(); this.sfx.play(G.def.rack, pose.pos, 0.8); I.haptic(this.offHand, 0.8, 50); I.haptic(this.gunHand, 0.4, 50);
    }
    // a magazine in the support hand goes in at the mag well
    if (this.heldMag) {
      const mo = this.heldMag === 'rifle' ? this.heldRifleMag : this.magObj; setActive(this.heldMag === 'rifle' ? this.magObj : this.heldRifleMag, false);
      setActive(mo, true); mo.setPositionWorld(oh.pos); mo.setRotationWorld(oh.quat); if (mo === this.magObj) this.magObj.setScalingLocal([0.8, 0.45, 0.65]);   // at the controller, as You Can't Hide
      if (this.heldMag === id && !G.hasMag && dist(oh.pos, gunPoint(obj, pose.spec.well)) < 0.1 && G.seatMag()) {
        this.heldMag = null; this.sfx.play(G.def.magIn, pose.pos); I.haptic(this.offHand, 0.8, 40); I.haptic(this.gunHand, 0.5, 40);
      }
    } else { setActive(this.magObj, false); setActive(this.heldRifleMag, false); }
    // gun hand buttons: A / X drops the magazine, B / Y releases the bolt; turn-stick click semi / auto (the move-stick click sprints).
    // Desktop: R reloads, V mode.
    if (G.def.holsterReload) { if (!xr && I.keyPressed('KeyR') && G.rounds < G.def.magSize + 1 && this.holsterRefill(G)) this.sfx.play(G.def.magIn, pose.pos); }   // gold pistols: no magazines (desktop: R refills)
    else if (xr ? I.pressed(this.gunHand, 'a') : I.keyPressed('KeyR')) {
      if (G.ejectMag()) { this.sfx.play(G.def.magOut, pose.pos); this.dropMag(id, obj, pose); I.haptic(this.gunHand, 0.4, 30); }
      if (!xr) this.deskReload = 1.1;
    }
    if (this.deskReload > 0) { this.deskReload -= dt; if (this.deskReload <= 0 && G.quickReload()) { this.sfx.play(G.def.magIn, pose.pos); this.sfx.play(G.def.rack, pose.pos, 0.6); } }
    if (xr && !G.def.holsterReload && I.pressed(this.gunHand, 'b') && !(this.hero.fly && this.gunHand === I.R) && G.release())   // Neo's B is flight: he releases the bolt by racking
      { this.sfx.play(G.def.rack, pose.pos, 0.7); I.haptic(this.gunHand, 0.6, 40); }
    if ((xr ? I.pressed(this.opts.hand === 'R' ? I.R : I.L, 'stickBtn') : I.keyPressed('KeyV')) && G.def.auto) { G.toggleMode(); this.sfx.play('click', pose.pos, 0.5); this.say(G.mode === 'auto' ? 'FULL AUTO' : 'SEMI AUTO'); }
    // the pump (You Can't Hide): the support hand on the fore-end slides it back along the barrel (3/4 of 9 cm) and forward again: that
    // stroke reloads both shells. Without a hand on the pump (or on desktop) an empty shotgun reloads itself in 2.4 s.
    if (G.def.pump) {
      if (this.support && xr) {
        const back = Math.max(0, Math.min(0.09, this.gunLocal(obj, oh.pos)[2] - pose.spec.fore[2]));
        if (!this.pumpBack && back > 0.0675) { this.pumpBack = true; this.sfx.play('click', pose.pos, 0.5); I.haptic(this.offHand, 0.5, 30); }
        else if (this.pumpBack && back < 0.018) { this.pumpBack = false; if (G.pumpReload()) { this.sfx.play(G.def.rack, pose.pos, 0.9); I.haptic(this.offHand, 0.8, 50); I.haptic(this.gunHand, 0.5, 40); } else this.sfx.play('click', pose.pos, 0.4); }
      } else this.pumpBack = false;
      if (G.rounds === 0 && G.spare > 0 && !(this.support && xr)) { if (!G.rl) G.rl = 2.4; G.rl -= dt; if (G.rl <= 0 && G.pumpReload()) this.sfx.play(G.def.rack, pose.pos, 0.9); } else if (G.rounds > 0) G.rl = 0;
    }
    // fire
    const down = xr ? I.down(this.gunHand, 'trigger') : I.mouse.down && I.mouse.locked;
    const n = this.p.alive ? G.trigger(down, dt) : 0;
    if (G.click) this.sfx.play('click', pose.pos, 0.7);
    for (let i = 0; i < n; i++) this.fire(obj, pose.spec, G);
    if (G.def.noReload && n && G.rounds === 0) this.say(this.sideSpec() === KNIFE ? 'OUT OF AMMO - DRAW YOUR KNIFE' : 'OUT OF AMMO');   // Rambo's MG: no reloads
  }
  // Castor's second gold pistol: on the hip on the other side; that hand grips there to draw it and grips again to put it back (it
  // comes back out full), and its trigger fires it. Desktop: the one pistol only.
  dualHolster() { const p = HOLSTER.pistol; return { pos: this.bodyPt([-p[0], p[1], p[2]]), quat: this.holsterPose('pistol').quat }; }
  dualGun(dt) {
    const D = this.dual; if (!D) return;
    const I = this.input, OH = this.offHand, oh = this.hand(OH);
    D.kick *= Math.exp(-14 * dt);
    if (!I.xr || this.mode === 'boot' || this.mode === 'loading') { D.out = false; setActive(D.obj, false); return; }
    setActive(D.obj, true);
    if (!D.out) {
      const hp = this.dualHolster(); D.obj.setPositionWorld(hp.pos); D.obj.setRotationWorld(hp.quat);
      const near = dist(oh.pos, hp.pos) < 0.2; if (near && !D.near) I.haptic(OH, 0.25, 15); D.near = near;
      if (near && I.pressed(OH, 'squeeze') && !this.menuActive()) { D.out = true; this.sfx.play('clink_1', oh.pos, 0.6); I.haptic(OH, 0.5, 30); }
      return;
    }
    const q = qmul(qmul(oh.quat, qaxis([1, 0, 0], D.spec.tilt)), qaxis([1, 0, 0], D.kick)), pos = addScaled(oh.pos, qrot(q, [0, 0, 1]), D.kick * 0.25);
    D.obj.setPositionWorld(pos); D.obj.setRotationWorld(q);
    if (I.pressed(OH, 'squeeze') && !this.nearWork(oh.pos)) {
      D.out = false; if (D.G.rounds < D.G.def.magSize + 1 && this.holsterRefill(D.G)) this.sfx.play(D.G.def.magIn, oh.pos, 0.6);
      this.sfx.play('clink_1', oh.pos, 0.5); I.haptic(OH, 0.4, 30); return;
    }
    if (this.menuActive()) { D.G.held = I.down(OH, 'trigger'); return; }
    const n = this.p.alive ? D.G.trigger(I.down(OH, 'trigger'), dt) : 0;
    if (D.G.click) this.sfx.play('click', pos, 0.7);
    for (let i = 0; i < n; i++) this.fire(D.obj, D.spec, D.G, OH, D);
  }
  gunLocal(obj, p) { return qrot(qconj(obj.getRotationWorld([0, 0, 0, 1])), sub(p, obj.getPositionWorld([0, 0, 0]))); }
  zoneHint(z) {
    const show = !!z && this.input.xr; setActive(this.zoneMark, show); this.zoneTag.show(show); if (!show) return;
    const p = this.zonePos(z), h = this.headWorld(); this.zoneMark.setPositionWorld(p);
    const G = this.guns[this.gunId || 'rifle'];
    const toEye = norm(sub(h, p)); this.zoneTag.place(add(addScaled(p, toEye, 0.07), [0, 0.08, 0]), yawOf(norm(sub([h[0], 0, h[2]], [p[0], 0, p[2]]))) + Math.PI);   // a little toward your eyes, so the gun cannot hide it
    this.zoneTag.set([{ rifle: this.longSpec() === MG ? 'MACHINE GUN' : this.longSpec() === SHOTGUN ? 'SHOTGUN' : this.longSpec() === SWORD ? 'SWORD' : 'RIFLE', pistol: this.sideSpec() === KNIFE ? 'KNIFE' : this.sideSpec() === SMG ? 'SMG' : 'PISTOL', pouch: 'MAGAZINE x' + G.reserve, rack: 'CHARGING HANDLE', fore: this.gunSpec().pump ? 'PUMP' : 'FOREGRIP' }[z]], { center: true }); this.zoneTag.flush();
  }
  // the weapon light: its lens glows while it is on (see boot for why no light is cast)
  flashlight(obj, pose) {
    const on = this.lensOn = !!(obj && pose && pose.spec.light && this.light && this.mode !== 'loading'); setActive(this.lens, on); if (!on) return;
    this.lens.setPositionWorld(gunPoint(obj, pose.spec.light)); this.lens.setRotationWorld(pose.quat);
  }
  // Red dot (You Can't Hide's holographic sight): only an eye that looks through the sight window sees it, over the point of aim.
  // Wonderland can't draw an object for one eye only (three.js has eye layers, You Can't Hide uses them), so each eye gets its own
  // dot 3.5 cm in front of it, on its line to the point of aim: that eye sees it on the target, while for the other eye it is
  // about 55 degrees off to the nose side, outside what that eye can see (the project's near plane is 3 cm, so it isn't clipped).
  // The point of aim is the first thing the bore line hits (terrorists and targets included), up to 50 m.
  reticleTick(obj, pose) {
    const RS = this.reticles; if (!RS) return;
    const xr = this.input.xr, W = pose && pose.spec.win; let any = false;
    const eyesW = xr && obj && W ? (this.input.eyes && this.input.eyes.length ? this.input.eyes : [this.input.head.pos]).map(e => this.toWorld(e)) : [];
    let P = null;
    RS.forEach((R, i) => {
      const e = eyesW[i]; let vis = false;
      if (e) { const l = this.gunLocal(obj, e); if (l[2] > W.z + 0.01 && l[2] <= 0.6) { const f = [0, W.y, -50], t = (W.z - l[2]) / (f[2] - l[2]), px = l[0] + (f[0] - l[0]) * t, py = l[1] + (f[1] - l[1]) * t; vis = Math.abs(px) < W.hx && Math.abs(py - W.y) < W.hy; } }
      setActive(R, vis); if (!vis) return; any = true;
      if (!P) { const o = gunPoint(obj, [0, W.y, W.z]), d = gunDir(obj), hit = this.raycastShot(o, d, 50); P = addScaled(o, d, hit ? Math.max(0.3, hit.t) : 50); }
      const dir = norm(sub(P, e)), k = 0.04;
      R.setPositionWorld(addScaled(e, dir, k)); R.setRotationWorld(qmul(qlook(dir), qaxis([1, 0, 0], Math.PI / 2))); R.setScalingLocal([k, k, k]);
    });
    this.reticleOn = any;
  }
  // No change to the near clipping plane here: lowering it during the session (WebXR updateRenderState depthNear, and the views'
  // near) the first time an eye looked through the sight turned the headset black until the session was restarted. The project's
  // near plane is 3 cm and the dot sits 4 cm from the eye, beyond it.
  fire(obj, spec, G, hand = this.gunHand, D = null) {   // D: Castor's second pistol (its own hand and recoil)
    if (G.def.pellets && !this.invader) return this.fireShotgun(obj, spec, G);
    const o = gunPoint(obj, spec.muzzle), d0 = gunDir(obj), s = G.def.spread * (this.support || !this.input.xr ? 1 : 1.8), LS = this.lock && this.hero.lock ? this.lockShot(addScaled(o, d0, spec.muzzle[2]), d0) : null;
    if (LS === 'hold') { G.addRounds(1); this.sfx.play('error', o, 0.4); if (!(this.holdSaid > performance.now())) { this.holdSaid = performance.now() + 3000; this.say('HOSTAGE IN THE WAY'); } return; }   /* Policebot: his gun won't fire through a hostage; the round stays in */
    const d = LS ? norm(sub(addScaled(addScaled(o, d0, spec.muzzle[2]), LS.d, LS.t), o)) : norm([d0[0] + (this.r() - 0.5) * 2 * s, d0[1] + (this.r() - 0.5) * 2 * s, d0[2] + (this.r() - 0.5) * 2 * s]);
    if (this.invader) { if (!this.p.alive || this.invader.e < 0) return; this.sfx.play(G.def.sound, o, 1); this.input.haptic(hand, 1, 50); this.kick += 0.07 * G.def.recoil; this.shotFx(o, addScaled(o, d, 40), this.gunId, true); this.net.send({ t: 'ef', d: d.map(r3) }); return; }   /* an invader: the host decides what it hit (mission.js invFire) */
    // the shot is traced from the back of the bore line (level with the grip), not the muzzle: point blank, the muzzle can already be
    // inside a terrorist, and a barrel poking through a wall must not shoot through it
    const back = -spec.muzzle[2], o0 = addScaled(o, d, -back), hit0 = this.raycastShot(o0, d, G.def.range + back), hit = LS ? { kind: 'enemy', id: LS.id, part: LS.part, t: Math.max(0.02, LS.t - back) } : hit0 && { ...hit0, t: hit0.t - back };
    if (hit && this.hero.lock && hit.part === 'limb') hit.part = 'leg';   /* his own aim at a leg counts the same */
    const hp = addScaled(o, d, hit ? Math.max(0.02, hit.t) : G.def.range);
    this.sfx.play(G.def.sound, o, spec.silent ? 0.22 : 1); this.input.haptic(hand, 1, 50); if (this.support && !D) this.input.haptic(this.offHand, 0.5, 40);
    const k_ = (this.support && !D ? 0.03 : 0.07) * G.def.recoil; if (D) D.kick += k_; else this.kick += k_; const w = D ? 'pistol' : this.gunId; this.shotFx(o, hp, w, true);
    if (this.net.online) this.net.send({ t: 'shot', o: o.map(r3), h: hp.map(r3), w, q: spec.silent ? 1 : 0 });
    if (this.mission) { const me = this.net.id || 'me'; if (this.net.isHost) this.mission.heard(o, !!spec.silent, me); else if (spec.silent || this.r() < 0.3) this.net.send({ t: 'noise', p: o.map(r3), s: spec.silent ? 1 : 0 }); }   // suppressed: heard only by terrorists who can see him
    if (!hit) return;
    if (hit.kind === 'enemy') {
      const dmg = G.def.dmg * (hit.part === 'head' ? G.def.headMul : hit.part === 'limb' ? 0.7 : 1);
      this.sfx.play(['impact_1', 'impact_2'], hp, 0.8);
      if (this.net.isHost) this.mission.hitEnemy(hit.id, hit.part, dmg, this.net.id || 'me'); else this.net.send({ t: 'hit', e: hit.id, part: hit.part, dmg });
    } else if (hit.kind === 'hostage') { if (this.net.isHost) this.mission.hitHostage(hit.id, 'me'); else this.net.send({ t: 'hhit', h: hit.id }); }
    else if (hit.kind === 'target') { const t = this.targets[hit.id]; this.sfx.play('kick_1', hp, 0.8); t.hits++; if (this.drill && this.drill.state === 'run') { if (this.drill.hit(hit.id)) this.say('HIT'); } else if (!t.mover) { t.up = false; t.downT = 2.5; } }
    else this.sfx.play(['impact_3', 'impact_4'], hp, 0.6);
    if (this.drill && this.drill.state === 'run') this.drill.shots++;
  }
  // Policebot's targeting (heroes.js lock): with his pistol in hand it holds one terrorist - the one nearest the barrel's line - until
  // he's down, out of its cone or out of sight; A / X on the gun hand (desktop V) moves to the next one along. A red bracket sits on
  // the limb the next shot goes for. Not in menus; bosses can't be locked (guns do nothing to them)
  lockTick(dt, obj, pose) {
    const L = this.hero.lock, m = this.mission, on = !!(L && obj && pose && m && this.p.alive && this.gunId === 'pistol' && !this.menuActive());
    if (!on) { this.lock = null; if (this.lockMark) setActive(this.lockMark, false); return; }
    const o = gunPoint(obj, pose.spec.muzzle), d = gunDir(obj), head = this.headWorld(), I = this.input;
    const sees = e => { const k = e.kneeling ? 0.45 : 0; return this.world.los(head, [e.pos[0], e.pos[1] + 1.25 - k, e.pos[2]]) || this.world.los(head, [e.pos[0], e.pos[1] + 0.6 - k * 0.5, e.pos[2]]); };
    const was = this.lock && this.lock.id; this.lockLook = (this.lockLook || 0) - dt;
    if (this.lock) { const e = m.enemies[this.lock.id], ok = e && lockables(L, o, d, [e], () => true, L.keep).length; if (!ok) this.lock = null; }
    if (this.lockLook <= 0) {   /* sight checks ten times a second, not every frame */
      this.lockLook = 0.1;
      if (this.lock) { this.lock.gone = sees(m.enemies[this.lock.id]) ? 0 : this.lock.gone + 0.1; if (this.lock.gone > L.lost) this.lock = null; }
      if (!this.lock) { const c = lockables(L, o, d, m.enemies, sees); if (c.length) this.lock = { id: c.reduce((a, b) => (b.c > a.c ? b : a)).id, gone: 0 }; }
    }
    if (I.xr ? I.pressed(this.gunHand, 'a') : I.keyPressed('KeyV')) {
      const c = lockables(L, o, d, m.enemies, sees, L.keep), i = this.lock ? c.findIndex(x => x.id === this.lock.id) : -1;
      if (c.length > (i >= 0 ? 1 : 0)) this.lock = { id: c[(i + 1) % c.length].id, gone: 0 };
    }
    if (this.lock && this.lock.id !== was) { this.sfx.play('ui_1', head, 0.35); I.haptic(this.gunHand, 0.35, 25); }
    if (!this.lockMark) this.lockMark = this.gfx.draw(null, new Geo().ring([0, 0, 0], 0.07, 0.085, 4).ring([0, 0, 0], 0, 0.012, 12), this.mat.laser, 'lock-on');
    setActive(this.lockMark, !!this.lock); if (!this.lock) return;
    const e = m.enemies[this.lock.id], P = pickLimb(e, o, d)[0]; this.lock.at = P.at;
    const v = sub(P.at, head), l = len(v), n = norm(v), at = addScaled(head, n, Math.max(0.3, l - 0.3)), k = Math.max(1, l / 6);   /* just in front of him, and never smaller than it looks at 6 m */
    this.lockMark.setPositionWorld(at); this.lockMark.setRotationWorld(qmul(qlook(n), qaxis([1, 0, 0], Math.PI / 2))); this.lockMark.setScalingLocal([k, k, k]);
  }
  // where a locked shot goes: { d, t, part } to the first limb with a clear line, 'hold' with a hostage in the way (it won't fire
  // through one), null with a wall in the way (the shot then flies where the barrel points)
  lockShot(o, d) {
    const e = this.lock && this.mission && this.mission.enemies[this.lock.id]; if (!e || !e.alive) return null; let hold = false;
    for (const P of pickLimb(e, o, d)) {
      const v = sub(P.at, o), t = len(v), u = norm(v), w = this.world.ray(o, u, t); if (w && w.t < t - 0.12) continue;
      if (this.mission.hostages.some(h => !h.dead && !h.safe && hitPerson(o, u, h.pos, h.yaw, h.freed ? 'stand' : 'kneel', t))) { hold = true; continue; }
      return { d: u, t, part: P.part, id: this.lock.id };
    }
    return hold ? 'hold' : null;
  }
  // the shotgun: pellets in a cone, each hurting less past `near` m down to nothing at `far`; hits on one terrorist add up
  fireShotgun(obj, spec, G) {
    const D = G.def, o = gunPoint(obj, spec.muzzle), d0 = gunDir(obj), back = -spec.muzzle[2], up = Math.abs(d0[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    const ux = norm(cross(d0, up)), uy = cross(ux, d0), dmgTo = new Map(); let any = null;
    for (let k = 0; k < D.pellets; k++) {
      const a = this.r() * Math.PI * 2, r = Math.sqrt(this.r()) * D.spread, d = norm(add(d0, add(scale(ux, Math.cos(a) * r), scale(uy, Math.sin(a) * r))));
      const o0 = addScaled(o, d, -back), h0 = this.raycastShot(o0, d, D.range + back), hit = h0 && { ...h0, t: h0.t - back }, hp = addScaled(o, d, hit ? Math.max(0.02, hit.t) : D.range);
      if (k < 3) this.shotFx(o, hp, this.gunId, true); if (!hit) continue; any = any || hp;
      const fall = hit.t <= D.near ? 1 : Math.max(0, 1 - (hit.t - D.near) / (D.far - D.near));
      if (hit.kind === 'enemy' && fall > 0) { const e = dmgTo.get(hit.id) || { dmg: 0, part: hit.part, at: hp }; e.dmg += D.dmg * fall * (hit.part === 'head' ? D.headMul : 1); e.n = (e.n || 0) + 1; if (hit.part === 'head') { e.part = 'head'; e.nh = (e.nh || 0) + 1; } dmgTo.set(hit.id, e); }
      else if (hit.kind === 'hostage' && fall > 0) { if (this.net.isHost) this.mission.hitHostage(hit.id, 'me'); else this.net.send({ t: 'hhit', h: hit.id }); }
      else if (hit.kind === 'target') { const t = this.targets[hit.id]; t.hits++; if (this.drill && this.drill.state === 'run') this.drill.hit(hit.id); else if (!t.mover) { t.up = false; t.downT = 2.5; } }
    }
    this.sfx.play(D.sound, o, 1); this.sfx.play(D.sound, o, 0.8); this.input.haptic(this.gunHand, 1, 90); if (this.support) this.input.haptic(this.offHand, 0.7, 60);
    this.kick += (this.support ? 0.05 : 0.1) * D.recoil;
    if (this.net.online) this.net.send({ t: 'shot', o: o.map(r3), h: (any || addScaled(o, d0, 6)).map(r3), w: this.gunId });
    if (this.mission) { if (this.net.isHost) this.mission.heard(o); else this.net.send({ t: 'noise', p: o.map(r3) }); }
    for (const [id, e] of dmgTo) { this.sfx.play(['impact_1', 'impact_2'], e.at, 0.8); if (this.net.isHost) this.mission.hitEnemy(id, e.part, e.dmg, this.net.id || 'me'); else this.net.send({ t: 'hit', e: id, part: e.part, dmg: e.dmg, ...(this.mp ? { n: e.n, nh: e.nh || 0, at: e.at.map(r3) } : null) }); }
    if (this.drill && this.drill.state === 'run') this.drill.shots++;
  }
  // nearest thing a bullet hits: world, terrorists, hostages, dojo targets
  raycastShot(o, d, range) {
    const w = this.world.ray(o, d, range); let best = w ? { t: w.t, kind: 'world' } : null; const near = h => (!best || h.t < best.t);
    if (this.mission) {
      this.mission.enemies.forEach((e, i) => { if (!e.alive) return; const h = e.lie ? hitLying(o, d, e.pos, e.lieYaw || 0, range) : hitPerson(o, d, e.pos, e.yaw, e.kneeling ? 'kneel' : 'stand', range); if (h && near(h)) best = { t: h.t, kind: 'enemy', id: i, part: h.part }; });
      this.mission.hostages.forEach((hs, i) => { if (hs.dead || hs.safe) return; const h = hitPerson(o, d, hs.pos, hs.yaw, hs.freed ? 'stand' : 'kneel', range); if (h && near(h)) best = { t: h.t, kind: 'hostage', id: i }; });
    }
    if (this.mode === 'dojo' && this.targets) this.targets.forEach((tg, i) => {
      if (tg.rise < 0.6) return; const p = tg.o.getPositionWorld([0, 0, 0]);
      if (Math.abs(d[2]) < 1e-6) return; const t = (p[2] - o[2]) / d[2]; if (t <= 0) return; const x = o[0] + d[0] * t - p[0], y = o[1] + d[1] * t - p[1];
      if (inSilhouette(x, y) && near({ t }))   // only the figure counts: past the shoulder or beside the head is a miss
        best = { t, kind: 'target', id: i };
    });
    return best;
  }
  shotFx(o, h, w, mine) {
    const dir = sub(h, o), l = len(dir); if (l < 1e-3) return; const q = qlook(scale(dir, 1 / l));
    const tr = this.take('tracer', 0.06); if (tr) { tr.o.setPositionWorld(o); tr.o.setRotationWorld(q); tr.o.setScalingLocal([1, 1, l]); }
    const fl = this.take('flash', 0.045); if (fl) { fl.o.setPositionWorld(o); fl.o.setRotationWorld(q); }
    this.smokeAt(h, 1, 0.6);   // (was a beige cube)
    void w; void mine;
  }
  // a dropped magazine falls out of the mag well and lies on the floor for a while (at most 8)
  dropMag(id, obj, pose) {
    const o = id === 'rifle' ? this.looseMag() : this.gfx.draw(null, new Geo().box([-0.014, -0.05, -0.03], [0.014, 0, 0.03], 1), this.mat.mag, 'dropped-mag');
    const q = obj.getRotationWorld([0, 0, 0, 1]), p = id === 'rifle' && pose.spec === RIFLE ? gunPoint(obj, [0, 0.06, -0.14]) : gunPoint(obj, pose.spec.well);   // the M4's split magazine, or the well (Rambo's drum on top)
    o.setPositionWorld(p); o.setRotationWorld(q); this.drops.push({ o, v: qrot(q, [0, -1.2, 0]), t: 0, rest: false });
    if (this.drops.length > 8) this.drops.shift().o.destroy();
  }
  magDrops(dt) {
    for (const d of this.drops) {
      d.t += dt; if (d.rest) continue;
      d.v[1] -= 9.8 * dt; const p = addScaled(d.o.getPositionWorld([0, 0, 0]), d.v, dt), g = this.world ? this.world.ground(p[0], p[2], p[1] + 0.3) : -Infinity;
      if (isFinite(g) && p[1] <= g + 0.02) { p[1] = g + 0.02; d.rest = true; d.o.setRotationWorld(qmul(qyaw(d.t * 7), qaxis([0, 0, 1], Math.PI / 2))); this.sfx.play('clink_1', p, 0.35); }
      d.o.setPositionWorld(p);
    }
    while (this.drops.length && this.drops[0].t > 40) this.drops.shift().o.destroy();
  }
  dropFx(p) { const pf = this.take('puff', 0.6); if (pf) { pf.o.setPositionWorld(p); pf.o.setScalingLocal([0.4, 1.4, 0.8]); pf.fall = 0; } }
  // A hit's smoke (17 Dec, Jordan: the beige cube where a shot or a blow landed): a few soft grey see-through discs facing you,
  // spreading, drifting up and fading out. Each disc has its own material (its fade); size s: 1 a bullet's, more for a blast.
  smokePool(n) {
    const fan = new Geo(), k = 16; for (let i = 0; i < k; i++) { const a0 = i / k * 6.2832, a1 = (i + 1) / k * 6.2832, c = [0, 0, 0], p0 = [Math.cos(a0), Math.sin(a0), 0], p1 = [Math.cos(a1), Math.sin(a1), 0]; fan.quad(c, p0, p1, p1, 1, [0.5, 0.5, 0, 0, 1, 0, 1, 0]); }
    const disc = this.gfx.mesh(fan.finish());
    return Array.from({ length: n }, () => {
      const o = this.gfx.node(null, 'smoke'), parts = [0, 1, 2].map(i => {
        const p = this.gfx.node(o, 'smoke-part'), m = this.gfx.newMat(['Phong Ghost']), g = [0.62, 0.6, 0.57][i];
        if (m) { Gfx.set(m, 'diffuseColor', [g, g, g * 0.97, 0]); Gfx.set(m, 'ambientColor', [g * 0.8, g * 0.8, g * 0.78, 0]); Gfx.set(m, 'specularColor', [0, 0, 0, 0]); p.addComponent('mesh', { mesh: disc, material: m }); }
        return { o: p, m, g, off: [(i - 1) * 0.35, (i % 2) * 0.25, i * 0.01] };
      });
      setActive(o, false); return { o, t: 0, smoke: true, parts, life: 0.7, s: 1 };
    });
  }
  smokeAt(p, s = 1, life = 0.7) { if (s <= 1 && dist(p, this.headWorld()) < 0.35) return; const it = this.take('smoke', life); if (!it) return; it.life = life; it.s = s; it.o.setPositionWorld(p); it.at = p.slice(); this.smokeTick(it); }   // (none in your own eyes)
  smokeTick(it) {
    const k = 1 - it.t / it.life, h = this.headWorld(), r = 0.05 * it.s * (1 + 2.2 * k), a = 0.45 * (1 - k) * Math.min(1, k * 8 + 0.3);
    it.o.setPositionWorld([it.at[0], it.at[1] + 0.12 * it.s * k, it.at[2]]); const to = sub(h, it.at); if (len(to) > 0.05) it.o.setRotationWorld(qlook(scale(to, -1 / len(to))));   // (qlook aims -z: the discs' drawn side, +z, has to face you - 17 Dec it faced away: only its shadow showed)
    for (const P of it.parts) { P.o.setPositionLocal(P.off.map((v, i) => i < 2 ? v * r : -v)); P.o.setScalingLocal([r, r, 1]); if (P.m) Gfx.set(P.m, 'diffuseColor', [P.g, P.g, P.g * 0.97, a]), Gfx.set(P.m, 'ambientColor', [P.g * 0.8, P.g * 0.8, P.g * 0.78, a]); }
  }
  take(kind, life) { const pool = this.pools[kind], it = pool.find(x => x.t <= 0) || pool[0]; it.t = life; setActive(it.o, true); it.fall = undefined; return it; }
  tickFx(dt) { for (const pool of Object.values(this.pools)) for (const it of pool) if (it.t > 0) { it.t -= dt; if (it.smoke && it.t > 0) this.smokeTick(it); if (it.fall !== undefined) { it.fall += dt; it.o.translateWorld([0, -dt * it.fall * 9.8, 0]); } if (it.t <= 0) setActive(it.o, false); } }

  // ---------- objectives ----------
  interact(dt) {
    if (!this.mission || !this.p.alive) { this.label.show(false); this.workSpots = []; return; }
    const hands = this.input.xr ? [this.input.L, this.input.R].map(h => ({ h, ...this.hand(h) })) : [{ h: null, ...this.hand(this.offHand) }];
    const holding = h => this.input.xr ? this.input.down(h, 'squeeze') : this.input.key('KeyF');
    const reach = this.input.xr ? 0.6 : 1.6, head = this.headWorld();   // VR: a hand within 0.6 m (0.45 was a stretch over a table)
    let shown = null; const spots = this.workSpots = [];
    const check = (kind, id, pos, prog, txt, lab = null) => {   // lab: where the label goes, if not just above the spot
      spots.push(pos);
      const near = hands.some(H => dist(this.input.xr ? H.pos : head, pos) < reach);
      if (dist(head, pos) < 3) shown = shown || { pos, lab, prog, txt: near ? (kind === 'cut' ? txt + ' HOLD GRIP' : 'HOLD GRIP') : txt };
      if (near && hands.some(H => (this.input.xr ? dist(H.pos, pos) < reach : true) && holding(H.h))) {
        if (this.net.isHost) this.mission.work(kind, id, this.net.id || 'me', dt);
        else { const k = kind + id; this.workAcc[k] = (this.workAcc[k] || 0) + dt; if (this.workAcc[k] > 0.1) { this.net.send({ t: 'work', k: kind, id, dt: this.workAcc[k] }); this.workAcc[k] = 0; } }
        if (this.r() < dt * 6) this.sfx.play(kind === 'disarm' ? (this.mission.def.charges[id] && this.mission.def.charges[id].plant ? 'click' : 'snip_1') : 'unlock', pos, 0.4);
      }
    };
    this.mission.charges.forEach((c, i) => {
      if (!c.armed) return;
      if (!c.wires) { check('disarm', i, c.pos, c.prog, this.mission.def.charges[i].label || 'CHARGE - DISARM'); return; }
      // the wires: only the one nearest your hand (or, without VR, the one nearest where you look) can be cut
      const yq = qyaw(c.yaw), wp = WIRE_X.map(x => add([c.pos[0], c.pos[1] - 0.16, c.pos[2]], qrot(yq, [x, 0.1, 0.13])));
      const aimAt = this.input.xr ? null : addScaled(head, qrot(this.headQuat(), [0, 0, -1]), Math.max(0.3, dist(head, c.pos)));
      let best = -1, bd = Infinity; for (let w = 0; w < 3; w++) { if (c.cut[w]) continue; const d = this.input.xr ? Math.min(...hands.map(H => dist(H.pos, wp[w]))) : dist(aimAt, wp[w]); if (d < bd) { bd = d; best = w; } }
      const clue = c.clue ? ` - THE NOTE SAYS ${WIRES[c.right]}` : ' - WHICH ONE?';
      if (best < 0) return;
      if (this.input.xr ? bd < 0.18 : dist(head, c.pos) < 1.8) check('cut', i * 3 + best, wp[best], c.cprog[best], `${WIRES[best]} WIRE${c.clue ? (best === c.right ? ' (THE NOTE)' : ' (NOT THE NOTE)') : '?'}`);
      else if (dist(head, c.pos) < 3) { spots.push(c.pos); shown = shown || { pos: add(c.pos, [0, 0.1, 0]), prog: 0, txt: 'BOMB: 3 WIRES' + clue }; }
    });
    this.mission.hostages.forEach((h, i) => { if (!h.freed && !h.dead) check('free', i, add(h.pos, [0, 0.9, 0]), h.prog, 'HOSTAGE - FREE', add(h.pos, [0, 2.1, 0])); });   // grip at his chest; the label over his head (it was inside him)
    // revive a downed teammate
    for (const r of this.remotes.values()) {
      if (!r.pose || r.pose.alive !== false || (this.mp ? !r.pvpDown || this.pvpFoe(r.pvpSlot) : (HEROES[r.pose.hk] || {}).pair)) continue; const bp = r.rag ? r.rag.get(0) : r.pose.b, hp = [bp[0], (r.beacon ? r.beacon.getPositionWorld([0, 0, 0])[1] : bp[1]) + 0.35, bp[2]];   // his body on the ground, not his head in his room
      if (dist(head, hp) < 4) shown = shown || { pos: hp, prog: (r.revive || 0) / 2, txt: 'TEAMMATE DOWN - HOLD GRIP TO REVIVE' };
      if (hands.some(H => dist(this.input.xr ? H.pos : head, hp) < (this.input.xr ? 0.7 : 2.2) && holding(H.h))) { r.revive = (r.revive || 0) + dt; if (this.mp) { if (!((r.revT = (r.revT || 0) - dt) > 0)) { r.revT = 0.15; this.mp.net.raw({ t: 'rev', e: r.pvpSlot }); } r.revive = Math.min(2, r.revive); } /* a match: the server counts, and brings him back */ else if (r.revive > 2) { r.revive = 0; this.net.send({ t: 'revive', to: r.id }); this.say('TEAMMATE REVIVED'); } } else if (this.mp) r.revive = 0;
    }
    if (shown) { this.label.show(true); this.label.place(shown.lab || add(shown.pos, [0, 0.35, 0]), yawOf(norm(sub([head[0], 0, head[2]], [shown.pos[0], 0, shown.pos[2]]))) + Math.PI); this.label.set([shown.txt], { bar: shown.prog, center: true }); }
    else this.label.show(false);
  }

  // ---------- mission events ----------
  onEvent(e, remote = false) {
    const m = this.mission;
    if (e.t === 'eshot' && m) {
      const en = m.enemies[e.e]; if (!(this.invader && e.pc === this.net.id)) { this.sfx.play(['rifle_1', 'rifle_2'], e.o, 0.9, 0.92); this.shotFx(e.o, e.to, 'rifle', false); }   /* (an invader's own shot he's already drawn) */
      const up = this.p.alive; if (e.hit && e.hit === (this.net.id || 'me')) this.hurt(e.dmg, e.o, e.to); else if (e.hit && e.hit === (this.net.id || 'me') + '~t') this.twinHurt(e.dmg);
      if (e.pc && up && !this.p.alive && !this.invader) { if (this.net.isHost) m.invDowned(e.pc); else this.net.send({ t: 'invDowned', pc: e.pc }); }   /* an invader downed you: his score */   // a client gets this shot in the host's event list ('ev') and takes the damage here (the host also sending 'dmg' hit clients twice)
      void en;
    } else if (e.t === 'possess' && this.invader && e.pc === this.net.id) {   // your (new) terrorist
      const I = this.invader; I.e = e.e; this.p.body = e.pos.slice(); this.p.feet = e.pos.slice(); this.p.yaw = e.yaw + Math.PI; this.p.alive = true; this.p.hp = this.maxHp; this.placeRig && this.placeRig();
      if (this.hasSlot && this.hasSlot('rifle')) this.gunId = 'rifle'; this.say(I.lives ? 'BACK IN - ANOTHER TERRORIST' : 'YOU ARE A TERRORIST - TAKE DOWN THE HEROES'); I.lives = (I.lives || 0) + 1;
    } else if (e.t === 'invDown' && this.invader && e.pc === this.net.id) { this.invader.e = -1; this.p.alive = false; this.say('DOWN - BACK AS ANOTHER TERRORIST IN 3'); }
    else if (e.t === 'say') this.say(e.msg);
    else if (e.t === 'kill' && e.fell) { if (this.ledgeHold && this.ledgeHold.id === e.e) this.ledgeHold = null; const en = this.mission && this.mission.enemies[e.e]; if (en) en.fell = true; this.say('HE FELL'); }
    else if (e.t === 'ledge') { this.say('HE\'S OVER THE EDGE - GRAB HIM!'); this.sfx.play('impact_2', m && m.enemies[e.e] ? m.enemies[e.e].pos : null, 1); }
    else if (e.t === 'ledgeGrab') { if (e.by !== (this.net.id || 'me') && this.ledgeHold && this.ledgeHold.id === e.e) this.ledgeHold = null; }   // someone else got him first
    else if (e.t === 'captured') { this.ledgeHold = null; this.say('PULLED UP - CAPTURED'); this.sfx.play(['cuff_1', 'cuff_2'], m && m.enemies[e.e] ? m.enemies[e.e].pos : null, 1); }
    else if (e.t === 'ledgeOver') { this.ledgeHold = null; if (e.by === (this.net.id || 'me')) { this.p.hp = 0; this.p.alive = false; this.say('HE PULLED YOU OVER THE EDGE'); } }
    else if (e.t === 'boss') { this.say('HAND TO HAND: NO GUNS  -  ' + e.hp + ' HEALTH'); this.sfx.play('power_1', m && m.enemies[e.e] ? m.enemies[e.e].pos : null, 0.8); }
    else if (e.t === 'bblock') {   // the boss blocked your punch: a knock, and the tip the first time
      if (e.by === (this.net.id || 'me')) this.sfx.play('impact_3', this.headWorld(), 0.7);
      if (e.by === (this.net.id || 'me') && !(this.blockSaid > 0)) { this.blockSaid = 6; this.say('HE BLOCKS FROM THE FRONT: HIT HIM AS HE WINDS UP, OR FROM BEHIND'); } }
    else if (e.t === 'immune') { if (e.by === (this.net.id || 'me') && !(this.immuneSaid > 0)) { this.immuneSaid = 3; this.say('GUNS DO NOTHING TO HIM: FISTS AND FEET'); } }
    else if (e.t === 'ewind') { const en = m && m.enemies[e.e]; if (en) { en.punchT = (en.melee || MELEE).wind; this.sfx.play('ui_1', en.pos, 0.3); } }
    else if (e.t === 'epunch') { const en = m && m.enemies[e.e], ec = this.enemyChars && this.enemyChars[e.e]; if (ec) { ec.strikeT = 0.25; if (en && en.boss) ec.punchSide = ec.punchSide === 'L' ? 'R' : 'L'; } if (en) en.punchT = 0; if (e.to === (this.net.id || 'me') + '~t') this.twinHurt(e.dmg); if (e.to === (this.net.id || 'me') && en) this.takePunch(e.dmg, [en.pos[0], en.pos[1] + 1.4, en.pos[2]], e.push || 0); }
    else if (e.t === 'unmask') { if (e.id === (this.net.id || 'me')) this.dropDisguise('SEEN THROUGH'); }
    else if (e.t === 'kill') {
      if (this.hero.killRounds && this.hero.sidearm === 'silver' && e.by === (this.net.id || 'me') && this.p.alive) { this.pool = (this.pool || 0) + this.hero.killRounds; this.say('+' + this.hero.killRounds + ' PISTOL ROUNDS'); }   // John Mcellans: the dead man's rounds, for his pistols
      else if (this.hero.killRounds && e.by === (this.net.id || 'me') && this.p.alive) {   // (a rifle scavenger: the dead man's rifle, then his rounds)
        const R = this.guns.rifle; if (!this.rifleFound) { this.rifleFound = true; R.mag = 0; R.chamber = false; R.reserve = 0; R.loose = 0; this.say('PICKED UP A RIFLE'); }
        R.addLoose(this.hero.killRounds); this.say('+' + this.hero.killRounds + ' RIFLE ROUNDS');
      }
      if (this.hero.dpGuns && e.by === (this.net.id || 'me') && this.p.alive && this.dpVictim && this.dpVictim.id === e.e) {   // Jean-Claude Dam: a death-punch kill
        this.dpVictim = null; const R = this.guns.rifle;
        if (!this.dpGunsFound) { this.dpGunsFound = true; for (const G of [this.guns.rifle, this.guns.pistol]) if (G) { G.reset(); G.reserve = 0; } this.say('GUNS UNLOCKED: A MAGAZINE EACH'); }
        else { R.addLoose(this.hero.dpGuns.rounds); this.say('+' + this.hero.dpGuns.rounds + ' RIFLE ROUNDS'); }
      }
      if (e.by === (this.net.id || 'me') && this.abil.disguised) this.dropDisguise('DISGUISE BLOWN');   // Ethan Prey: a kill gives him away
      this.sfx.play(['hurt_1', 'hurt_2'], m && m.enemies[e.e] ? m.enemies[e.e].pos : null, 0.7);
      if (this.hero.killAmmo && e.by === (this.net.id || 'me') && this.p.alive && this.guns.rifle.def.noReload) { const n = this.guns.rifle.addRounds(this.hero.killAmmo); if (n) this.say('+' + n + (n === 1 ? ' ROUND' : ' ROUNDS')); }   // Ramon: every kill feeds the belt (full: nothing)
      if (this.hero.power && !this.morphFrom && e.by === (this.net.id || 'me') && this.p.alive) { this.power += this.hero.power.kill; this.say('+' + this.hero.power.kill + ' S POWER'); }
      { const KH = (this.morphFrom ? HEROES[this.morphFrom] : this.hero).killHeal; if (KH && e.by === (this.net.id || 'me') && this.p.alive && this.p.hp < this.maxHp) { this.p.hp = Math.min(this.maxHp, this.p.hp + KH); this.say('+' + KH + ' HEALTH'); } }   // Castor Trays: a kill heals him, in any face
      if (this.hero.bleed && e.by === (this.net.id || 'me') && this.p.alive) { this.p.hp = Math.min(this.maxHp, this.p.hp + this.hero.bleed.heal); if (this.bleeding) this.say('BLEEDING STOPPED'); this.bleeding = false; }   // the Predator heals on a kill
    }
    else if (e.t === 'limb') { const en = m && m.enemies[e.e]; if (en) { this.sfx.play(e.part === 'arm' ? 'clink_1' : 'impact_2', en.pos, 0.9); this.sfx.play(['hurt_1', 'hurt_2'], en.pos, 0.5); } }   // Policebot: a gun dropped, or a man on his knees
    else if (e.t === 'shout') { /* the terrorist spotted someone */ }
    else if (e.t === 'disarmed') this.sfx.play('ok', m && m.charges[e.id].pos);
    else if (e.t === 'thrown') { const ec = this.enemyChars && this.enemyChars[e.e]; if (ec && ec.rag) { ec.rag.setPin(null); ec.rag.launch(e.v); } if (m && m.enemies[e.e] && !this.net.isHost) m.enemies[e.e].held = null; }
    else if (e.t === 'grab') { if (m && m.enemies[e.e]) m.enemies[e.e].held = e.by; }
    else if (e.t === 'loose') { if (m && m.enemies[e.e]) m.enemies[e.e].held = null; if (e.by === (this.net.id || 'me')) { if (this.grab && this.grab.id === e.e) this.grab = null; this.say('HE BROKE LOOSE'); this.sfx.play('impact_2', m && m.enemies[e.e] ? m.enemies[e.e].pos : null, 0.8); } }   // GRAB_HOLD s in your grip
    else if (e.t === 'snip') this.sfx.play('snip_1', m && m.charges[e.id] ? m.charges[e.id].pos : null, 1);
    else if (e.t === 'freed') { this.sfx.play('unlock', m && m.hostages[e.id].pos); if (this.hero.unkillable && e.by === (this.net.id || 'me') && this.p.alive && this.p.hp < this.maxHp) { this.p.hp = this.maxHp; this.say('BACK ON YOUR FEET'); } }
    else if (e.t === 'boom' && m) {   // planted C4 went off: the blast, a big flash, the target gone (tickMission hides it), close by hurts
      this.sfx.play('boom_1', e.pos, 1); this.sfx.play('boom_2', e.pos, 1);
      this.smokeAt(add(e.pos, [0, 1.5, 0]), 60, 3);   // a cloud of smoke (was a beige 5 m cube)
      const d = dist(this.p.body, e.pos); if (d < 12) { this.input.haptic(this.input.L, 1, 250); this.input.haptic(this.input.R, 1, 250); if (d < 6) this.hurt(Math.round(60 * (1 - d / 6))); }
    }
    else if (e.t === 'won' || e.t === 'lost') {
      this.steps.step(e.t); const got = e.t === 'won' && this.levelId ? this.progressWin(this.levelId) : null; this.say(e.msg); this.sfx.play(e.t === 'won' ? 'ok' : ['boom_1', 'boom_2']);
      // the films after a win, full view, one after another, then the mission's end menu (headset only, never while another plays):
      //  - (18 Dec, Jordan's ending film) the Battlefield won: the crew walks away from the explosion (once a launch)
      //  - (20 Dec, Jordan) each hero this win unlocked for you: his ability film (only the first time he unlocks, so once ever)
      const fin = () => this.menuEnd(e.t === 'won', e.msg), films = [];
      if (e.t === 'won' && this.input.xr && !this.introOn()) {
        if (this.levelId === ENDING_FILM.after && !(this.filmsSeen && this.filmsSeen.has('ending'))) { (this.filmsSeen = this.filmsSeen || new Set()).add('ending'); films.push(ENDING_FILM.src); }
        for (const h of (got && got.heroes) || []) if (HERO_FILMS[h]) films.push(HERO_FILMS[h]);
      }
      const lvl = this.levelId, next = () => {
        if (!films.length || !this.input.xr || this.mode !== 'mission' || this.levelId !== lvl) return fin();
        this.introPrep(films.shift(), lvl); if (this.introOn()) { this.intro.after = next; this.intro.xrT = 0; } else next();
      };
      next();
    }
  }

  // ---------- the opening film ----------
  // (17 Dec, Jordan) The game's intro film (static/media/intro_game.mp4, his Firefly cut) plays once per launch, in VR, before the
  // dojo. As in You Can't Hide: a screen fixed in the room where you were looking when it started (turning your head doesn't move
  // it), in a dark box that hides the dojo, and any trigger skips it (after its first second). No stutter: the whole file is
  // downloaded first (played from memory, not streamed), and it only starts once the dojo, every hero's model and the film are
  // loaded, plus a second for the first frames to settle; nothing else runs while it plays. The dojo music waits, silent.
  // Mission films (18 Dec, Jordan's Firefly cuts, MISSION_FILMS): the same player, the first time each mission is loaded in a
  // launch; held until the map is in, then shown while the mission waits (nothing runs, as for the intro), and you arrive (the
  // terrorists' grace, missionAt) when it ends.
  introPrep(src = 'media/intro_game.mp4', level = null) {
    if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) { this.intro = null; return; }
    const v = document.createElement('video'); v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
    const I = this.intro = { v, state: 'load', url: null, t0: 0, settle: 0, xrT: 0, root: null, level };
    fetch(src).then(r => r.ok ? r.blob() : Promise.reject(new Error('HTTP ' + r.status)))
      .then(b => { if (I.state === 'done') return; I.url = URL.createObjectURL(b); v.src = I.url; v.load(); })
      .catch(e => { console.warn('intro film', e); this.introEnd(); });
    v.onerror = () => { console.warn('intro film: cannot play'); this.introEnd(); };
  }
  introOn() { return !!(this.intro && this.intro.state !== 'done'); }
  // the room fixed where you are and the way you face now: a dark box 5 m across, the screen 2.2 m ahead, the hint under it
  introPlace() {
    const I = this.intro, G = this.gfx;
    if (!I.root) {
      I.root = G.node(null, 'intro'); const R = 2.6, g = new Geo(), rx = (p, a) => [p[0], p[1] * Math.cos(a) - p[2] * Math.sin(a), p[1] * Math.sin(a) + p[2] * Math.cos(a)], ry = (p, a) => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)];
      const front = [[-R, -R, -R], [R, -R, -R], [R, R, -R], [-R, R, -R]];   // facing in, toward you; the other five turned from it
      for (const f of [p => p, p => ry(p, Math.PI / 2), p => ry(p, Math.PI), p => ry(p, -Math.PI / 2), p => rx(p, Math.PI / 2), p => rx(p, -Math.PI / 2)]) g.quad(...front.map(f), 1);
      G.draw(I.root, g, G.glow([0, 0, 0, 1]), 'intro-dark');
      I.screen = new Panel(G, I.root, 2.4, 1.35, 1280, 'intro-film'); I.screen.obj.setPositionLocal([0, 0.05, -2.2]);
      const c = I.screen.g; c.fillStyle = '#000'; c.fillRect(0, 0, I.screen.cw, I.screen.ch); I.screen.dirty = true; I.screen.flush();
      I.hint = new TextPanel(G, I.root, 0.9, 0.1, 512, 'intro-hint'); I.hint.obj.setPositionLocal([0, -0.78, -2.15]);
    }
    I.root.setPositionWorld(this.headWorld()); I.root.setRotationWorld(qyaw(this.headYaw()));
  }
  introHint(t) { const I = this.intro; if (I.hintText === t) return; I.hintText = t; I.hint.set([t], { center: true, bg: 'rgba(0,0,0,1)', color: '#9a9a9a' }); I.hint.flush(); }
  // while it's up: your hands, guns and the dojo's menu out of the way; the dojo music silent
  introHide() {
    if (this.body) this.body.setVisible(false);
    for (const o of [...Object.values(this.gunObj || {}), this.laser, this.lens, this.zoneMark, ...(this.reticles || []), ...(this.dual ? [this.dual.obj || this.dual] : [])]) if (o && o.name !== undefined) setActive(o, false);
    for (const p of [this.menu, this.zoneTag, this.wrist, this.hudBars, this.banner, this.label, this.movesBoard]) if (p && p.show) p.show(false);
    // the dojo itself switched off (17 Dec: the floor showed under the screen): everything in the scene but the film's room and you;
    // each object switched off is remembered and switched back on after, so what was already hidden stays hidden. Walked every
    // frame while it waits (heroes still arriving), once more when it starts, never while it plays (no frame spikes)
    if (this.intro.state === 'load' || !this.intro.blanked) this.introBlank();
    if (this.music && this.intro.musicFor !== this.music) { this.intro.musicFor = this.music; this.music.gain(0); this.musicDuck = true; }   // musicDuck: the dojo's own ducking puts it back after
  }
  introBlank() {
    const I = this.intro, keep = new Set([I.root, this.rig && this.rig.player].filter(Boolean)); I.off = I.off || new Set();
    const walk = o => { if (keep.has(o)) return; try { if (o.active) { o.active = false; I.off.add(o); } for (const c of o.children) walk(c); } catch (e) { /* destroyed */ } };
    for (const o of this.engine.scene.children || []) walk(o);
    if (!I.blanked) { I.blanked = true; this.engine.scene.clearColor = [0, 0, 0, 1]; }
  }
  introUnblank() {
    const I = this.intro; for (const o of I.off || []) try { if (!o.destroyed) o.active = true; } catch (e) { /* destroyed */ } I.off = null;
    if (I.blanked) this.engine.scene.clearColor = (this.levelSky || DOJO.sky).slice();
  }
  // true while the film (or its wait) holds the frame; only in the headset: the game is VR-only, the film waits for the session
  introTick(dt) {
    const I = this.intro; if (!I || I.state === 'done' || !this.input.xr) return false;
    const now = performance.now(), In = this.input, trig = In.pressed(In.L, 'trigger') || In.pressed(In.R, 'trigger') || In.keyPressed('Space') || In.keyPressed('Escape');
    if (!I.xrT) { I.xrT = now; this.introPlace(); }
    this.introHide();
    if (I.state === 'load') {
      const ready = I.v.readyState >= 4 && (I.level ? this.mode === 'mission' && this.levelId === I.level : this.mode === 'dojo');
      if (trig || now - I.xrT > 45000) { this.introEnd(); return false; }   // skipped while it loads, or it never arrived
      this.introHint('LOADING...   TRIGGER: SKIP');
      if (!ready) { I.settle = 0; return true; }
      if (!I.settle) I.settle = now; if (now - I.settle < 1000) return true;
      // go: placed again where you look now (the headset may have just gone on), from the start, with its sound (muted if the
      // browser won't play sound yet)
      this.introPlace(); this.introBlank(); I.state = 'play'; I.t0 = now; I.frames = 0; const v = I.v; v.currentTime = 0; v.volume = 0.9; v.muted = false;
      v.onended = () => { I.ended = true; };
      if (v.requestVideoFrameCallback) { const cb = () => { if (I.state !== 'play') return; I.newFrame = true; v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb); } else I.newFrame = true;
      v.play().catch(() => { v.muted = true; v.play().catch(() => this.introEnd()); });
      this.introHint('');
      return true;
    }
    // playing: each new frame of the film onto the screen
    // (17 Dec: froze on one picture) the video's frame callback rides the page's own animation loop, which the browser pauses in
    // the headset, so it can stop firing: a new picture is also drawn whenever the film's clock has moved on, and the film is
    // started again if the browser paused it before the end
    const v = I.v, ct = v.currentTime;
    if (I.newFrame || !v.requestVideoFrameCallback || ct !== I.lastCt) { I.newFrame = false; I.lastCt = ct; try { I.screen.g.drawImage(v, 0, 0, I.screen.cw, I.screen.ch); I.screen.dirty = true; I.screen.flush(); I.frames++; } catch (e) { /* frame not ready */ } }
    if (v.paused && !v.ended && !I.ended && now - (I.kick || 0) > 500) { I.kick = now; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); }
    if (now - I.t0 > 1000) this.introHint('TRIGGER: SKIP');
    if ((trig && now - I.t0 > 1000) || I.ended || now - I.t0 > ((v.duration || 40) + 3) * 1000) { this.introEnd(); return false; }
    return true;
  }
  introEnd() {
    const I = this.intro; if (!I || I.state === 'done') return; I.state = 'done';
    try { I.v.pause(); I.v.removeAttribute('src'); I.v.load(); } catch (e) { /* gone */ }
    if (I.url) URL.revokeObjectURL(I.url);
    this.introUnblank();
    if (I.root) I.root.destroy(); I.root = null;
    for (const P of [I.screen, I.hint]) if (P && P.tex && P.tex.destroy) try { P.tex.destroy(); } catch (e) { /* gone */ }   // their 1 M texels back to the atlas
    I.screen = I.hint = null; I.v = null;
    if (this.mode === 'dojo' && !this.menuHeld && this.menu) this.menu.show(true);   // the menu back on its stand
    if (this.wrist) this.wrist.show(true);   // the wrist panel back (17 Dec: introHide hid it and nothing showed it again)
    if (I.level && this.mode === 'mission' && this.levelId === I.level && !I.after) this.missionAt = performance.now();   // you arrive now, not when the map loaded
    if (I.after) { const f = I.after; I.after = null; f(); }   // the ending film: the end menu after it
  }

  // ---------- frame ----------
  modal() { return this.menu.visible && (this.mode === 'loading' || this.paused || !!(this.mission && (this.mission.phase === PHASE.WON || this.mission.phase === PHASE.LOST))); }
  menuActive() { return this.modal() || (this.menu.visible && this.aimingMenu); }
  tick(dt) {   // (the frame test also times the game's own code: arenaTick)
    const t0 = performance.now(); this.tickAll(dt); if (this.arena && !this.arena.pvp && this.arena.W && !(this.arena.wait > 0)) { const W = this.arena.W; W.push(performance.now() - t0); if (W.length > 1200) W.shift(); }
  }
  tickAll(dt) {
    this.frameDt = dt; if (this.input.xr) { this.screenRate(dt); this.dynres.tick(dt); }
    const I = this.input; I.update();
    if (this.mode === 'boot') { I.endFrame(); return; }
    if (this.introTick(dt)) { I.endFrame(); return; }   // the opening film: nothing else runs while it plays
    // the menu button (left controller): the menu in front of you with your hero's moves beside it; again, both go
    if (this.mode === 'mission' && (I.pressed(I.L, 'menu') || I.keyPressed('Escape') || I.keyPressed('KeyP'))) { this.paused = !this.paused; if (this.paused) { this.menuPause(); this.menuFront(); this.menu.show(true); this.showMoves(true); } else { this.menu.show(false); if (this.movesBoard) this.movesBoard.show(false); } }
    else if (this.mode === 'dojo' && I.pressed(I.L, 'menu')) {
      if (this.menuHeld) { this.menuHeld = false; if (this.movesBoard) this.movesBoard.show(false); const m = DOJO.menu; this.menu.place(m.pos, Math.PI / 2); this.menuMain(); }   // back on its stand
      else { this.menuHeld = true; this.menuMain(); this.menuFront(); this.menu.show(true); this.showMoves(true); }
    }
    this.climbTick(dt);
    this.locomotion(dt);
    this.pointer();
    if (this.cityLamps) this.cityLampsTick(dt);
    if (this.lods && this.mode === 'mission') this.lodTick(dt);
    if (this.barrage && this.mode === 'mission') this.barrageTick(dt);
    if (this.levelDef && (this.levelDef.lifts || this.levelDef.links) && this.mode === 'mission') this.liftTick(dt);
    if (this.mode !== 'loading') this.weapons(dt);
    if (this.hero.regen && !this.mp && this.mode === 'mission' && this.p.alive && !this.paused && this.p.hp < this.maxHp) this.p.hp = Math.min(this.maxHp, this.p.hp + dt * (this.hero.regen.amount || 1) / this.hero.regen.every);   // West Pipes heals 2 every 10 s
    if (this.bleeding && this.hero.bleed && !this.mp && this.mode === 'mission' && this.p.alive && !this.paused) { this.p.hp -= this.hero.bleed.rate * dt; if (this.p.hp <= 0) this.hurt(0.01); }
    if (this.movesBoard && this.movesBoard.visible && this.movesAt && distXZ(this.p.body, this.movesAt) > 3) this.movesBoard.show(false);
    if (this.heroScreenOn && this.heroScreen && this.movesAt && distXZ(this.p.body, this.movesAt) > 3) { this.heroScreen.show(false); this.heroScreenOn = null; this.heroFilmEnd(); }
    if (this.heroFilm) this.heroFilmTick();   // walked off: the screen goes black
    if (this.mapBoard && this.mapBoard.visible && this.mode === 'dojo') { if (!this.menu.page.startsWith('mission:')) this.mapBoard.show(false); }
    else if (this.mapBoard && this.mapBoard.visible) { if (!this.menu.visible || this.mode !== 'mission') this.mapBoard.show(false); else if ((this.mapT -= dt) <= 0) { this.mapT = 0.5; const d = this.mapData(); if (d) this.mapBoard.draw(d); } }
    this.blockCool = this.blockCool || { L: 0, R: 0 }; for (const sd of ['L', 'R']) this.blockCool[sd] = Math.max(0, this.blockCool[sd] - dt); if (this.immuneSaid > 0) this.immuneSaid -= dt; if (this.blockSaid > 0) this.blockSaid -= dt;
    this.abil.tick(dt); if (this.hopT > 0) this.hopT = Math.max(0, this.hopT - dt); if ((this.mode === 'mission' || this.mode === 'dojo') && !this.paused) { this.tryKick(dt); this.tryPunch(dt); }
    this.twinTick(dt); this.arenaTick(dt); if (this.mp) this.pvpTick(dt);
    if (this.mode === 'mission' && this.mission) this.tickMission(dt);
    // GP-T800's power: runs down in a mission; at zero he shuts down (down, a teammate can revive him: he comes back with a minute)
    if (this.hero.power && !this.mp && !this.morphFrom && this.mode === 'mission' && this.p.alive && !this.paused) {   /* (PvP: no power clock) */
      if (this.power === undefined || this.power === null) this.power = this.hero.power.time;
      const mv = this.powerAt ? distXZ(this.p.feet, this.powerAt) / Math.max(dt, 1e-4) : 0; this.powerAt = this.p.feet.slice();   // walking (stick or room-scale) burns power twice as fast, running twice that again
      this.powerMoving = mv > 0.4 && mv < 20; const was = this.power;
      // standing still in the sun (by day, nothing overhead between him and it) he charges: 20 s of power for every 5 s he keeps still, up to full
      this.stillT = this.powerMoving ? 0 : (this.stillT || 0) + dt;
      const sunny = this.stillT > 0.5 && this.sunToward && this.power < this.hero.power.time && (this.sunT = (this.sunT || 0) - dt) !== null && this.inSun();
      if (sunny) { this.power = Math.min(this.hero.power.time, this.power + dt * 4); if (!this.charging) { this.charging = true; this.say('CHARGING IN THE SUN'); this.sfx.play('power_1', this.headWorld(), 0.3); } }
      else { this.charging = false; this.power -= dt * (this.powerMoving ? (this.abil.sprinting ? 4 : 2) : 1); }
      if (was > 30 && this.power <= 30) this.say('POWER LOW - 30 S');
      if (this.power <= 0) { this.power = 0; this.p.hp = 0; this.p.alive = false; this.sfx.play('power_2', this.headWorld(), 0.8); this.say(this.net.online && this.net.peers.size ? 'POWER FAILURE - A TEAMMATE CAN REVIVE YOU' : 'POWER FAILURE'); }
    }
    if (this.mode === 'dojo') this.tickDojo(dt);
    this.interact(dt);
    this.poseBody(dt); this.poseRemotes(dt); this.tickFx(dt); this.hud(dt);
    this.menu.update(dt); this.menu.flush(); this.wrist.flush(); this.banner.flush(); this.label.flush();
    const h = this.headWorld(); this.sfx.listener(h, qrot(this.headQuat(), [0, 0, -1]), qrot(this.headQuat(), [0, 1, 0]));
    this.netTick(dt);
    if (this.needTune && this.fog) { this.needTune = false; this.tuneMaterials(this.fog); this.thermalT = 0; }
    this.tuneFresh(); this.thermalT = (this.thermalT ?? 0) - dt; if (this.thermalT <= 0) { this.thermalT = 2; this.thermal(!!this.hero.thermal && this.abil.thermalT > 0 && (this.mode === 'mission' || this.mode === 'dojo')); }
    I.endFrame();
  }
  pointer() {   // laser from the gun hand (or the screen centre on desktop) at the terminal
    const I = this.input; setActive(this.laser, false); this.aimingMenu = false;
    if (!this.menu.visible) return;
    const h = I.xr ? this.ray(this.gunHand) : { pos: this.headWorld(), quat: this.headQuat() }, d = qrot(h.quat, [0, 0, -1]);
    const px = this.menu.hit(h.pos, d), click = I.xr ? I.pressed(this.gunHand, 'trigger') : I.mouse.clicked && I.mouse.locked;
    this.aimingMenu = !!px && px.t < 12;
    if (!this.modal() && !this.aimingMenu) { this.menu.pointer(null, false); return; }
    if (I.xr) { setActive(this.laser, true); this.laser.setPositionWorld(h.pos); this.laser.setRotationWorld(h.quat); this.laser.setScalingLocal([1, 1, px ? px.t : 3]); }
    const item = this.menu.pointer(px, click);
    if (item) this.pick(item);
  }
  tickDojo(dt) {
    if (this.input.xr) this.steps.step('menu');
    const D = this.drill; D.update(dt);
    this.moverT = (this.moverT || 0) + dt;   // game time, not the wall clock (the tests run faster than real time; a hitch doesn't jump it)
    this.targets.forEach((t, i) => {
      if (t.downT > 0) { t.downT -= dt; if (t.downT <= 0 && D.state !== 'run') t.up = true; }
      t.rise += ((t.up ? 1 : 0) - t.rise) * Math.min(1, dt * 10);
      if (t.mover) { const M = DOJO.mover, x = (M.x0 + M.x1) / 2 + Math.sin(this.moverT * M.speed / ((M.x1 - M.x0) / 2)) * (M.x1 - M.x0) / 2; t.o.setPositionWorld([x, 0.5, M.z]); }
      t.board.setRotationLocal(qaxis([1, 0, 0], -(1 - t.rise) * Math.PI / 2)); void i;
    });
    if (D.state === 'done' && !this.drillShown) { this.drillShown = true; const s = D.score(); if (this.opts.best === null || s > this.opts.best) { this.opts.best = s; store.set('best', s); } this.say(`DRILL ${D.hits}/10 IN ${D.t.toFixed(1)} S - SCORE ${s}`); this.menuRefresh(); for (const t of this.targets) t.up = true; }
    if (D.state === 'run') this.drillShown = false;
    if (this.displays && this.displays.length) this.tickLod();
    for (const D of this.displays || []) {   // each hero stands relaxed on his pedestal, arms at his sides, turning a little
      const y = D.slot.yaw + Math.sin(performance.now() / 3000 + D.slot.pos[0]) * 0.35, base = [D.slot.pos[0], 0.25, D.slot.pos[2]];
      if (D.c && D.c.raptor) { D.c.place(base, D.slot.yaw); D.c.animate(dt); continue; }   // (4 m long: he breathes, he doesn't turn)
      D.c.place(base, y); D.c.legs(0, false); D.c.armsDown();
    }
    // grip a hero on his pedestal (an empty hand within reach of his chest) to become him
    for (const D of this.displays || []) {
      const rap = !!(D.c && D.c.raptor), fw = rap ? forward(D.slot.yaw) : null, chest = rap ? [D.slot.pos[0] + fw[0] * 0.8, 1.35, D.slot.pos[2] + fw[2] * 0.8] : [D.slot.pos[0], 1.55, D.slot.pos[2]], near = rap ? 0.9 : 0.7;   // the Rapture: his shoulders and neck
      // without a headset (desktop E): the hero on the nearest pedestal within 1.8 m
      if (!this.input.xr && this.input.keyPressed('KeyE') && D === this.nearPed(1.8)) {
        if (!this.prog.heroOpen(D.slot.id)) { const why = this.prog.heroLock(D.slot.id); this.say(why === 'FULL GAME' ? ((HEROES[D.slot.id] || {}).name || '') + ' IS IN THE FULL GAME - MENU > UNLOCK THE FULL GAME' : 'LOCKED: ' + why); this.showMoves(false, D.slot.id); }
        else if (!this.setHero(D.slot.id)) this.showMoves(false, D.slot.id);
      }
      for (const h of [this.input.L, this.input.R]) if (this.input.pressed(h, 'squeeze') && (h !== this.gunHand || !this.gunId) && dist(this.hand(h).pos, chest) < near) {
        if (!this.prog.heroOpen(D.slot.id)) { const why = this.prog.heroLock(D.slot.id); this.say(why === 'FULL GAME' ? ((HEROES[D.slot.id] || {}).name || '') + ' IS IN THE FULL GAME - MENU > UNLOCK THE FULL GAME' : 'LOCKED: ' + why + ' TO PLAY ' + ((HEROES[D.slot.id] || {}).name || '')); this.sfx.play('click', chest, 0.5); this.showMoves(false, D.slot.id); continue; }
        if (!this.setHero(D.slot.id)) this.showMoves(false, D.slot.id);   // already him: just his board
      }
    }
    this.tickSpar(dt);
  }
  nearPed(r) { let best = null, bd = r; for (const D of this.displays || []) { const d = distXZ(this.p.body, D.slot.pos); if (d < bd) { bd = d; best = D; } } return best; }
  // the sparring partner: squares up, throws telegraphed punches, staggers when you land one
  tickSpar(dt) {
    const S = this.spar; if (!S) return;
    for (const e of S.update(dt, { head: this.headWorld(), body: this.p.body, block: () => this.blockArm() })) {
      if (e.t === 'blocked') this.useBlock(e.side);
      if (e.t === 'swing') this.sfx.play('ui_1', S.partner.pos, 0.25);
      else if (e.t === 'hitYou') { this.sfx.play('impact_3', this.headWorld(), 0.9); this.input.haptic(this.input.L, 1, 90); this.input.haptic(this.input.R, 1, 90); }
      else if (e.t === 'round') this.say(S.label());
      else if (e.t === 'loose') { if (this.grab && this.grab.spar) this.grab = null; this.say('IT BROKE LOOSE'); this.sfx.play('impact_2', S.partner.pos, 0.6); }
      else if (e.t === 'thrown') { this.sfx.play('impact_3', S.partner.pos, 0.9); this.say(S.over > 0 ? S.label() : 'THROWN - A POINT TO YOU   ' + S.label()); }
    }
    const P = S.partner, c = this.sparChar;
    // held or thrown: a ragdoll hanging by the chest from your hand (as a grabbed terrorist: heldRag), flying when let go, then up again
    if (c && (P.held || P.fly || this.sparRag && this.sparRag.rag)) {
      const sh = this.sparRag = this.sparRag || { rag: null }, me = this.net.id || 'me';
      const e = { held: P.held ? me : null, alive: true, thrown: P.fly, thrownC: null, stun: P.stun, down: false, pos: P.pos, yaw: P.yaw };
      if (this.heldRag(e, sh, c, dt)) return;
    }
    if (c) {
      c.place(P.pos, P.yaw); c.animate(dt, RING.h, { parts: 'legs', aim: false });
      // guard up; the punching hand drives at your head through the wind-up and strike; staggered: arms drop a little
      const f = forward(P.yaw), r = right(P.yaw), sh = add(P.pos, [0, 1.45, 0]), SW = SPAR.windup + SPAR.strike;
      for (const [s, sg] of [['L', -1], ['R', 1]]) {
        let T = add(addScaled(addScaled(sh, f, 0.32), r, sg * 0.14), [0, P.stun > 0 ? -0.35 : 0.05, 0]);
        if (P.swing > 0 && P.hand === s && P.punchAt) { const u = 1 - P.swing / SW, k = u < 0.75 ? -0.15 * (u / 0.75) : (u - 0.75) / 0.25; T = k < 0 ? addScaled(T, f, k) : add(T, scale(sub(P.punchAt, T), Math.min(1, k) * 0.85)); }
        c.reach(s, T, add(add(sh, scale(r, sg * 0.6)), [0, -0.6, 0]));
      }
    }
    if (this.ringHowto) { const keep = ['PUNCH', 'CLAWS', 'KICK', 'BLOCK', 'HUMAN SHIELD'], rows = heroMoves(this.heroId).filter(r => keep.includes(r[0])).sort((p, q) => keep.indexOf(p[0]) - keep.indexOf(q[0]));
      this.ringHowto[0].set('HOW TO FIGHT', this.hero.name + '  -  EMPTY HAND: NO GUN IN IT', rows); for (const b of this.ringHowto) { b.dirty = b.dirty || this.ringHowto[0].dirty; b.flush(); } }
    if (this.ringBoard) { const P2 = this.pvp, txt = this.remotes.size && (P2.you || P2.them) ? [S.label(), `BOUT  YOU ${P2.you} - ${P2.them} FRIEND`] : [S.label(), 'STEP INTO THE RING']; this.ringBoard.set(txt, { center: true }); this.ringBoard.flush(); }
  }
  tickMission(dt) {
    if (!this.mp && !this.introOn()) { this.steps.step('arrive'); if (performance.now() - this.missionAt > 3e5) this.steps.step('five'); }
    const m = this.mission, N = this.net;
    if (N.isHost) {
      // (17 Dec: shot while still loading in) a hero isn't a target until he's been in the mission ARRIVE s: the host's own start,
      // and each friend from his first pose in this mission (a friend still loading isn't sent as in the mission at all)
      const now = performance.now(), ARRIVE = this.arriveMs ?? (typeof document !== 'undefined' ? 6000 : 0);   // (headless tests: none unless set)
      for (const r of this.remotes.values()) { if (r.pose && r.pose.mode === 'mission') { if (!r.inAt || r.inFor !== this.missionAt) { r.inAt = now; r.inFor = this.missionAt; } } else r.inAt = 0; }
      const players = [{ id: N.id || 'me', head: this.headWorld(), feet: [this.p.body[0], this.p.body[1] + (this.p.air || 0), this.p.body[2]], alive: this.p.alive, ghost: now - (this.missionAt || 0) < ARRIVE, hold: this.grab ? this.grab.id : null, hand: this.grab ? this.grab.pos : null, cloak: this.abil.cloaked ? this.hero.cloak.see : 0, disguise: this.abil.disguised ? this.hero.disguise.see : 0 }];
      for (const r of this.remotes.values()) if (r.pose && performance.now() - r.seen < 3000) players.push({ id: r.id, head: r.pose.h.slice(0, 3), feet: r.pose.b.slice(0, 3), alive: r.pose.alive !== false, ghost: !r.inAt || now - r.inAt < ARRIVE, hold: r.pose.gi ?? null, hand: r.pose.gs ? (r.pose.gs === 'L' ? r.pose.l : r.pose.r).slice(0, 3) : null, cloak: r.pose.ck ? 1.5 : 0, disguise: r.pose.dg ? (HEROES[r.pose.hk] && HEROES[r.pose.hk].disguise ? HEROES[r.pose.hk].disguise.see : 4) : 0 });
      if (this.twin) players.push({ ...players[0], id: players[0].id + '~t', head: add(this.twin.pos, [0, 1.6, 0]), feet: this.twin.pos.slice(), alive: true, hold: null, hand: null, twin: true });   // a raptor's twin: shot at like anyone
      for (const r of this.remotes.values()) if (r.pose && r.pose.tw && performance.now() - r.seen < 3000) players.push({ id: r.id + '~t', head: add(r.pose.tw.slice(0, 3), [0, 1.6, 0]), feet: r.pose.tw.slice(0, 3), alive: true, ghost: !r.inAt || now - r.inAt < ARRIVE, hold: null, hand: null, cloak: 0, disguise: 0, twin: true });
      this.lastPlayers = players; const evs = m.update(dt, players).slice();
      for (const e of evs) this.onEvent(e);
      if (N.online && m.inv.size && evs.some(e => e.t === 'won' || e.t === 'lost')) for (const [pid, I] of m.inv) N.send({ t: 'invScore', to: pid, sc: { ...I.score, t: Math.round(I.score.t) } });   /* each invader's score for his end screen */
      if (N.online && evs.length) N.send({ t: 'ev', list: evs.filter(e => e.t !== 'shout').map(e => e.o ? { ...e, o: e.o.map(r3), to: e.to.map(r3) } : e) });
    } else m.tickClient(dt);
    if (this.invader) this.invadeTick(dt);
    // terrorists
    const head = this.headWorld();
    m.enemies.forEach((e, i) => {
      const ec = this.enemyChars[i]; if (!ec) return; const c = ec.c, d = dist(head, e.pos); let far = d > 70; if (c) c.lod(d);
      if (this.invader && i === this.invader.e) { if (c) c.setVisible(false); this.showGun(ec, false); return; }   /* the terrorist you're inside (invade): you see through his eyes */
      // a level of walls between floors (D.hideUnseen, the prison): one you can't see isn't drawn or posed. Checked a few times a
      // second each (staggered); close by, or while he falls, always shown
      if (this.levelDef && this.levelDef.hideUnseen && !far) {
        ec.seeT = (ec.seeT || (i % 8) * 0.04) - dt;
        if (ec.seeT <= 0) { ec.seeT = 0.3; const q = e.pos; ec.unseen = d > 6 && !this.world.los(head, [q[0], q[1] + 1.5, q[2]]) && !this.world.los(head, [q[0], q[1] + 0.4, q[2]]); }
        if (ec.unseen && !(e.state === 'dead' && (e.deadT || 0) < 4) && !e.held && !e.boss) far = true;
      }
      if (ec.gunFar && ec.gunHi) { const nearG = d < (ec.gunNear ? NPC_NEAR + 1 : NPC_NEAR); if (nearG !== ec.gunNear) { ec.gunNear = nearG; if (ec.shown) { setActive(ec.gunHi, nearG); setActive(ec.gunFar, !nearG); } } }
      if (c) { c.setVisible(e.state !== 'off' && (!far || e.state === 'dead')); if (far || e.state === 'off') { this.showGun(ec, false); return; } c.place(e.pos, e.yaw); }
      if (e.kneeling && c && e.alive && !e.held && !e.thrown && !e.thrownC && !ec.rag) {   // shot in the leg (Policebot): down on his knees, still shooting unless he dropped his gun
        c.place(add(e.pos, [0, -(c.len.legL ? c.len.legL[1] * 0.92 + 0.1 : 0.5), 0]), e.yaw); c.kneel(); this.showGun(ec, true); this.limbArms(e, ec, c, 0.45); return;
      }
      if (e.captured && c) { this.showGun(ec, false); c.kneel(); c.handsOnHead(); return; }   // pulled back up off the ledge: on his knees
      if (e.state === 'dead' && e.fell && e.boss && c) { ec.ragTried = true; c.place(e.pos, e.yaw); c.dieAnim(Math.min(e.deadT, 3), 0); this.showGun(ec, false); return; }   // off the roof (mission.js): the fall, then his death where he lands
      // (18 Dec, Jordan: one held and shot hung dead, upright in the air) the ragdoll that hung from your hand keeps its pin when he
      // dies in your grip: let it go, so his body drops
      if (e.state === 'dead' && ec.rag && ec.heldPin) { ec.rag.setPin(null); ec.heldPin = false; }
      if (e.state === 'dead') { this.ragDeath(ec, c, e.deadT, e.dk || 0, e.yaw, dt, d, e.kv, e.pos[1]); this.showGun(ec, false); return; }
      if ((e.held || ec.rag) && c && this.heldRag(e, ec, c, dt)) { this.showGun(ec, false); return; }
      if (e.boss && c && e.ledge) {   // over the edge: hanging by his hands from the parapet (one in your hand once you've caught him)
        this.showGun(ec, false); const S = m.ledgeSpot(e, e.ledge.side), rr = [-S.n[2], 0, S.n[0]], pole = add(e.pos, scale(S.n, 0.6));
        c.animate(dt, e.pos[1], { parts: 'legs', aim: false, air: true });
        const me = this.net.id || 'me', H = this.ledgeHold, rp = e.ledge.by && e.ledge.by !== me ? this.remotes.get(e.ledge.by) : null;
        const held = H && H.id === e.id ? this.hand(this.input[H.side]).pos : rp && rp.pose ? rp.pose.r.slice(0, 3) : null;
        c.reach('L', held || addScaled(S.top, rr, 0.25), pole); c.reach('R', addScaled(S.top, rr, -0.25), pole); return;
      }
      if (e.boss && c && e.boss.fly && e.pos[1] > e.boss.arena.floor + 0.25) {   // Key Neo in the air (mission.js flyTick): legs trailing; swooping, both fists ahead
        this.showGun(ec, false); c.animate(dt, e.pos[1], { parts: 'legs', aim: false, air: true });
        if (e.punchT > 0) { const f = forward(e.yaw), rr = right(e.yaw), tip = [e.pos[0] + f[0] * 0.9, e.pos[1] + 1.25, e.pos[2] + f[2] * 0.9], pole = [e.pos[0] - f[0], e.pos[1] + 2.5, e.pos[2] - f[2]];
          c.reach('L', addScaled(tip, rr, 0.15), pole); c.reach('R', addScaled(tip, rr, -0.15), pole); }
        else c.fistsUp(0, 0, 'R');
        return;
      }
      if (e.boss && c) {   // a hand-to-hand boss: no rifle, fists up, the punching fist drawn back then driven in
        this.showGun(ec, false); ec.strikeT = Math.max(0, (ec.strikeT || 0) - dt);
        const pk = e.punchT > 0 ? clamp(1 - e.punchT / (e.melee || MELEE).wind, 0, 1) : 0, st = ec.strikeT / 0.25;
        c.animate(dt, e.pos[1], { parts: 'legs', aim: false }); c.fistsUp(pk, st, ec.punchSide || 'R'); return;
      }
      this.showGun(ec, true);
      if (e.disarmed && c) { c.animate(dt, e.pos[1], { parts: 'legs', aim: false }); this.limbArms(e, ec, c, 0); return; }
      const f = forward(e.yaw), r = right(e.yaw), alert = e.state === 'alert'; ec.strikeT = Math.max(0, (ec.strikeT || 0) - dt);
      const pk = e.punchT > 0 ? clamp(1 - e.punchT / (e.melee || MELEE).wind, 0, 1) : 0, st = ec.strikeT / 0.25;   // wind-up 0..1, strike 1..0
      const grip = add(addScaled(addScaled(e.pos, f, (alert ? 0.3 : 0.22) - 0.2 * pk + 0.45 * st), r, 0.14), [0, (alert ? 1.33 : 1.08) + 0.12 * pk, 0]);
      let aim = alert && e.lastSeen ? norm(sub(e.lastSeen, add(grip, [0, 0.1, 0]))) : norm(add(f, [0, alert ? 0 : -0.55, 0]));
      if (alert && Math.abs(aim[0] * f[0] + aim[2] * f[2]) < 0.4) aim = f;
      if (pk > 0 || st > 0) aim = norm(add(f, [0, 0.9 * Math.max(pk, st), 0]));   // butt forward: the muzzle tips up
      ec.gun.setPositionWorld(grip); ec.gun.setRotationWorld(qlook(aim));
      if (c) { c.animate(dt, e.pos[1], { parts: 'legs', aim: alert }); c.holdGun(grip, gunPoint(ec.gun, RIFLE.fore)); }
    });
    // hostages
    m.hostages.forEach((h, i) => {
      const c = this.hostageChars[i]; if (!c) return; c.lod(dist(head, h.pos)); c.setVisible(!h.safe); if (h.safe) return;
      this.hostageVoice(i, h, c, dt, head);
      c.place(h.dead ? h.pos : h.freed ? h.pos : add(h.pos, [0, -(c.len.legL ? c.len.legL[1] * 0.92 : 0.45), 0]), h.yaw);
      if (h.dead) { h.deadT = (h.deadT || 0) + dt; this.ragDeath(this.hostageRag[i] || (this.hostageRag[i] = {}), c, h.deadT, 0, h.yaw, dt, dist(head, h.pos), null, h.pos[1]); }
      else if (h.freed) { c.animate(dt, h.pos[1], { parts: 'legs', aim: false }); c.armsDown(); }
      else { c.kneel(); c.handsOnHead(); }
    });
    // charges blink until disarmed
    m.charges.forEach((c, i) => {
      const v = this.charges[i]; if (!v) return;
      if (c.plant) { if (c.boomed && !v.gone) { v.gone = true; const nd = m.def.charges[i].node, t = nd && this.mapRoot && this.mapRoot.findByNameRecursive ? this.mapRoot.findByNameRecursive(nd)[0] : null; if (t) setActive(t, false); }
        if (v.table) { setActive(v.o, !c.boomed); setActive(v.led, !c.armed && !c.boomed && performance.now() % (c.fuse < 4 ? 200 : 600) < (c.fuse < 4 ? 100 : 300)); return; }   // the table and its bomb: there till it goes off, blinking once set
        setActive(v.o, !c.armed && !c.boomed); if (!c.armed && !c.boomed) { setActive(v.ok, false); setActive(v.led, performance.now() % (c.fuse < 4 ? 200 : 600) < (c.fuse < 4 ? 100 : 300)); } return; }
      setActive(v.ok, !c.armed); setActive(v.led, c.armed && (performance.now() % 1000 < 500));
      if (v.wires) v.wires.forEach((W, w) => setActive(W.mid, !c.cut[w]));
    });
    // extraction chopper
    if (this.heli) {   // def.heliAt: where it hovers when the LZ has no room to land (the prison's roof walkway)
      const show = m.phase === PHASE.EXTRACT || m.phase === PHASE.WON; setActive(this.heli, show);
      if (show) { const k = clamp(1 - m.extractT / 8, 0, 1), lz = m.def.heliAt || m.def.lz; this.heli.setPositionWorld([lz[0] - k * 30, lz[1] + 0.05 + k * k * 45, lz[2] + k * 20]); this.heli.setRotationWorld(qyaw(-Math.PI / 2 + k * 0.6));
        this.heliSpin += dt; const a = this.heliSpin * HELI_RPS[0] * 2 * Math.PI, b = this.heliSpin * HELI_RPS[1] * 2 * Math.PI;
        if (this.heliRotor) this.heliRotor.setRotationLocal([0, Math.sin(a / 2), 0, Math.cos(a / 2)]);       // main rotor: about the mast (model up)
        if (this.heliTail) this.heliTail.setRotationLocal([Math.sin(b / 2), 0, 0, Math.cos(b / 2)]); }  // tail rotor: about the boom's side axis
    }
    this.exfilNag(m);
  }
  // (18 Dec, Jordan) every objective done: tell everyone, with a sound, how far and which way the helicopter is, again every 20 s
  // until you're there (the mission's own "chopper inbound" line came and went too easily)
  exfilNag(m) {
    if (m.phase !== PHASE.EXTRACT || !this.p.alive || !m.def.lz) { this.exfilT = null; return; }
    const f = this.p.feet || this.headWorld(), lz = m.def.lz, dx = lz[0] - f[0], dz = lz[2] - f[2], d = Math.hypot(dx, dz);
    if (d < 6) { this.exfilT = performance.now(); return; }   // there: the chopper's on its way, nothing to nag
    const now = performance.now(); if (this.exfilT !== null && this.exfilT !== undefined && now - this.exfilT < 20000) return;
    const first = this.exfilT === null || this.exfilT === undefined; this.exfilT = now;
    this.say((first ? 'ALL OBJECTIVES DONE - ' : '') + `GET TO THE HELICOPTER: ${Math.round(d)} M ${compass(dx, dz)}`);
    if (first && this.sfx) this.sfx.play('ok');
  }
  // the hostages' voices (You Can't Hide's): a plea when you come near, sobbing while they wait, the cuffs coming off and a relieved
  // sigh when freed, a cry when hit. Recorded clips (a man's or a woman's), the words through text-to-speech.
  hostageVoice(i, h, c, dt, head) {
    const V = this.hostageVo && this.hostageVo[i]; if (!V) return; const fem = !!(c.hi && c.hi.rig && c.hi.rig.female) || !!(c.rig && c.rig.female), g = fem ? 'f' : 'm', mouth = add(h.pos, [0, h.freed ? 1.55 : 1.0, 0]), d = dist(head, mouth);
    if (h.dead) { if (!V.dead) { V.dead = true; this.sfx.play('vo_c_die_' + g + '_1', mouth, 1.4); } return; }
    if (h.freed) { if (!V.freed) { V.freed = true; this.sfx.play(['cuff_1', 'cuff_2'], mouth, 0.9); this.sfx.play('vo_c_sigh_' + g + '_1', mouth, 1.2); if (d < 12) this.sfx.say(['Thank you!', 'Oh thank God.', 'Thank you, thank you!'][i % 3], fem ? 1.4 : 0.9); } return; }
    if (!V.pled && d < 9) { V.pled = true; V.cry = 7 + this.r() * 5; this.sfx.play('vo_c_help_' + g + '_1', mouth, 1.3); this.sfx.say(['Please help us!', "Please, don't let them hurt us!", 'Over here! Help!'][i % 3], fem ? 1.4 : 0.9); return; }
    if (d < 16 && (V.cry -= dt) <= 0) { V.cry = 8 + this.r() * 7; this.sfx.play('vo_c_cry_' + g + '_' + (1 + ((this.r() * (fem ? 4 : 3)) | 0)), mouth, 1.0); }
  }
  poseBody(dt = 1 / 72) {
    if (!this.body) return; const xr = this.input.xr; this.body.setVisible(xr && this.mode !== 'boot');
    if (!xr) return;
    if (this.body.raptor) { this.poseRaptor(dt); return; }
    // the floor you're standing on, or flying above: Neo's flight lifts it (the body stayed on the ground while the view flew)
    const h = this.headWorld(), air = this.p.air || 0, base = this.p.body[1] + this.hopY() + air, crouch = clamp(h[1] - base, 0.6, 1.75), y = this.bodyYaw = this.turnBody();
    this.body.place(addScaled([h[0], base - (1.7 - crouch) + this.opts.fit.up, h[2]], forward(y), -this.bodyBack()), y); this.body.animate(dt, base, { parts: 'legs', stride: 0.5, still: air > 0.05, air: air > 0.05, fly: air > 0.05 && !!this.abil.flying, aim: !!this.gunId });   // your own legs: the clips (or You Can't Hide's gait)
    { const sw = splitsAmount(this.splitT, this.hero.deathPunch && this.hero.deathPunch.splits); if (sw > 0 && this.body.splits) this.body.splits(sw, base); }   // Jean-Claude Dam in the splits
    const gs = this.gunSide, os = gs === 'R' ? 'L' : 'R', gun = this.gunId ? this.gunObj[this.gunId] : null, spec = this.gunSpec();
    const GH = this.gunHand, OH = this.offHand, empty = h => ({ i: Math.max(0.05, h.trigger * 0.95), g: 0.08 + h.squeeze * 0.87, t: h.squeeze > 0.5 ? 0.55 : 0.1 });
    const offPose = this.offBlade ? { i: 0.9, g: 0.95, t: 0.85, grip: true } : this.dual && this.dual.out ? { i: 0.3 + 0.5 * OH.trigger, g: 0.95, t: 0.85, grip: true } : this.heldMag ? POSE.mag : this.rackG ? POSE.pinch : empty(OH);
    this.poseHands(this.body, y, gs, os, gun, spec, this.hand(GH), this.hand(OH), this.support && this.gunId === 'rifle', this.gunId === 'pistol',
      { gun: { i: 0.3 + 0.5 * GH.trigger, g: 0.95, t: 0.85, grip: true }, gunEmpty: empty(GH), off: offPose }, this.frameDt || 1 / 72)
  }
  // You Can't Hide: the body faces between where you look and where your hands are (both hands out in front: halfway to them) and
  // catches up smoothly past 5 degrees, so turning to aim does not leave the support arm reaching across the chest.
  turnBody() {
    const hy = this.headYaw(); let want = hy;
    const L = this.hand(this.input.L), R = this.hand(this.input.R), h = this.headWorld();
    if (L.on && R.on) { const mx = (L.pos[0] + R.pos[0]) / 2 - h[0], mz = (L.pos[2] + R.pos[2]) / 2 - h[2]; if (mx * mx + mz * mz > 0.04) { const d = wrapAngle(yawOf([mx, 0, mz]) - hy); if (Math.abs(d) < 1.2) want = hy + d * 0.5; } }
    let b = this.bodyYaw ?? want; const d = wrapAngle(want - b); if (Math.abs(d) > 0.08) b += (d - Math.sign(d) * 0.08) * 0.15;
    return wrapAngle(b);
  }
  // Hands exactly as You Can't Hide: every hand is drawn at its own controller (the gun sits at the gun hand's controller and, two-
  // handed, aims at the support hand), never snapped onto the gun. With no controllers (the dojo display), stand-in controllers
  // are made from the gun: one at its grip with its rotation, one under the handguard.
  poseHands(c, yaw, gs, os, gun, spec, gh, off, twoHand, pistol = false, poses = {}, dt = 1 / 72) {
    if (!c.b.upL || !c.Y) return;
    const open = { i: 0.05, g: 0.08, t: 0.1 };
    let G = gh, O = off;
    if (gun && !gh) { const gq = gun.getRotationWorld([0, 0, 0, 1]); G = { pos: gun.getPositionWorld([0, 0, 0]), quat: pistol ? qmul(gq, qaxis([1, 0, 0], -spec.tilt)) : gq }; if (twoHand) O = { pos: gunPoint(gun, spec.supportDrop ? add(spec.fore, [0, 0.02, 0]) : [0, 0.02, -0.33]), quat: gq }; }
    // a hand on the gun (or holding a magazine or the charging handle) stretches as far as it must to stay on it
    const HOLD = 2.2, offHolds = (gun && twoHand) || !!this.heldMag || !!this.rackG;
    if (G) c.armYCH(gs, G.pos, G.quat, gun ? (spec.fist || poses.gun || POSE.gun) : (poses.gunEmpty || open), dt, gun ? HOLD : 1.3);
    if (O) c.armYCH(os, O.pos, O.quat, gun && twoHand ? POSE.fore : (poses.off || open), dt, offHolds ? HOLD : 1.3);
  }

  // ---------- the arena (levels/cave.js) and its 16-hero frame-rate test ----------
  // 15 heroes walk, aim and fire about you, drawn by the same code as real teammates (poseRemotes). What 16 on a headset needs:
  //  - models: the three nearest within ARENA.near metres show the detailed copy (30-60k triangles), everyone else the light one (15-47k), and past
  //    ARENA.tiny metres a 5k one (models/far/; 22 Dec: Jordan's first run, 16 heroes at 67 fps, the GPU at 91-98% whatever the sharpness)
  //  - bones: only heroes you can see are posed; past ARENA.half metres every second frame, past ARENA.third every third
  // The test steps through 0, 7, 11 and 15 of them and keeps the frame rate of each (pause menu, and on your wrist)
  // The whole game at 72 pictures a second (24 Dec, Jordan: "update the whole game so it runs at 72"): every map was tuned at 72, but his
  // headset had moved on to 90, which leaves each picture a fifth less time and cost the sharpness. Asked for as soon as the session is
  // on, the opening film included; if the headset moves off it later, asked again, three tries in all, 5 s apart.
  screenRate(dt) {
    const ses = this.engine.xr && this.engine.xr.session; if (!ses) return; let R = this.rate; if (!R || R.ses !== ses) R = this.rate = { ses, left: 3, wait: 0 };
    if ((R.wait -= dt) > 0) return; R.wait = 5; const hz = SCREEN_HZ, now = ses.frameRate; if (now && now !== this.dynres.hz) this.dynres.setRate(now);   // the sharpness is judged by the rate it really runs at
    if (!now || now === hz || !R.left) return;
    try { const L = ses.supportedFrameRates; if (!ses.updateTargetFrameRate || !L || !Array.from(L).includes(hz)) { R.left = 0; return; } R.left--; Promise.resolve(ses.updateTargetFrameRate(hz)).then(() => this.dynres.setRate(ses.frameRate || hz)).catch(() => {}); } catch (e) { R.left = 0; /* the headset keeps its own */ }
  }
  arenaTick(dt) {
    const on = !!(this.levelDef && this.levelDef.arena && this.mode === 'mission'); this.dynres.steady = on; if (!on) { if (this.arena) this.arenaEnd(); return; }
    if (this.mp) { if (!this.arena) { this.arena = { pvp: true, n: 0, det: 'auto', res: {}, run: null, got: [], T: [], wait: 0 }; this.arenaLoad(); } return; }   // a match: the models only
    if (!this.arena) { this.arena = { n: 0, det: 'auto', res: {}, run: { i: -1, t: 0 }, got: [], T: [], wait: 0 }; this.arenaLoad(); }
    const A = this.arena, now = performance.now(); if (this.paused || !A.ready) return;
    if (A.crowd) { const shots = A.crowd.tick(Math.min(dt, 0.05)); for (const b of A.crowd.bots) { let r = this.remotes.get(b.id); if (!r) this.remotes.set(b.id, r = { id: b.id, show: null }); r.pose = A.crowd.pose(b); r.seen = now; } for (const s of shots) { this.shotFx(s.o, s.h, s.w, false); this.sfx.play(WEAPONS[s.w].sound, s.o, 0.7); } }
    // the frame rate: frames shown over the time they took, and the slowest one in twenty
    if (A.wait > 0) A.wait -= dt; else if (dt > 0 && dt < 0.5) { A.T.push(dt); if (A.T.length > 1200) A.T.shift(); }
    if ((A.showT = (A.showT || 0) - dt) <= 0 && A.T.length > 20) { A.showT = 0.5; const s = A.T.slice().sort((a, b) => b - a), sum = s.reduce((a, b) => a + b, 0), k = Math.max(1, Math.floor(s.length / 20)); A.fps = Math.round(s.length / sum); A.low = Math.round(k / s.slice(0, k).reduce((a, b) => a + b, 0)); A.sharp = Math.round(this.dynres.scale * 100); const w = (A.W || []).slice().sort((a, b) => b - a), j = Math.max(1, Math.floor(w.length / 20)); if (w.length) { A.work = w.reduce((a, b) => a + b, 0) / w.length; A.peak = w.slice(0, j).reduce((a, b) => a + b, 0) / j; } }
    if (A.run) { A.run.t += dt; if (A.run.t > 15) { A.res[A.n + ' ' + A.det] = { n: A.n, det: A.det, fps: A.fps, low: A.low, sharp: A.sharp, hz: Math.round(this.dynres.hz), work: A.work || 0, peak: A.peak || 0 }; this.arenaNext(); } }
  }
  arenaNext() {
    const A = this.arena, STEPS = [[0, 'auto'], [7, 'auto'], [11, 'auto'], [15, 'auto'], [15, 'light']]; A.run.i++; A.run.t = 0; const s = STEPS[A.run.i];
    if (!s) { A.run = null; this.say('TEST DONE - PAUSE TO SEE THE RESULTS'); return; }
    A.det = s[1]; this.arenaCrowd(s[0]); this.say(`TEST ${A.run.i + 1} OF ${STEPS.length}: ${s[0] + 1} PLAYERS${s[1] === 'light' ? ', LIGHT MODELS' : ''}`);
  }
  arenaReset() { const A = this.arena; A.T = []; A.W = []; A.wait = 4; A.fps = 0; A.low = 0; }   // 4 s to settle before it counts
  arenaCrowd(n) {
    const A = this.arena; for (const [id, r] of [...this.remotes]) if (id.startsWith('bot:')) { this.dropRemoteVisual(r); this.remotes.delete(id); }
    const ids = Object.keys(HEROES).filter(k => !HEROES[k].hidden), near = this.levelDef.points.filter(p => Math.hypot(p[0] - this.levelDef.points[0][0], p[2] - this.levelDef.points[0][2]) < 42); A.n = n; A.crowd = n ? new Crowd(this.world, near, ids, n, this.r) : null; this.arenaReset();
  }
  // the detailed copies of the heroes in it, loaded with the map and let go with it
  async arenaLoad() {
    const A = this.arena; if (!A.pvp) this.say('LOADING 15 HEROES'); while (this.arena === A && Object.values(HEROES).some(H => !H.hidden && this.prefabs['lo_' + H.rig] === undefined)) await new Promise(r => setTimeout(r, 200)); if (this.arena !== A) return;   /* the light copies come with the dojo */
    for (const [k, f] of Object.entries(ARENA_GUNS)) { try { const pf = await this.engine.loadGLTF('assets/models/arena/' + f + '.glb'); if (this.arena !== A) { try { pf.destroy(); } catch (e) { /* gone */ } return; } this.prefabs['ag_' + k] = pf; A.got.push('ag_' + k); } catch (e) { console.warn('no light copy', f, e); } }
    for (const r of this.remotes.values()) for (const q of new Set([r.show, ...Object.values(r.shows || {})])) if (q) { q.w = null; q.dualKind = null; }   // anyone already here swaps to them
    for (const H of Object.values(HEROES)) { if (H.hidden || this.prefabs['mid_' + H.rig]) continue; try { const pf = await this.engine.loadGLTF(RIGS[H.rig].file.replace('models/', 'models/mid/')); if (this.arena !== A) { if (pf && pf.destroy) try { pf.destroy(); } catch (e) { /* gone */ } return; } this.prefabs['mid_' + H.rig] = pf; A.got.push('mid_' + H.rig); } catch (e) { console.warn('no mid copy', H.rig, e); } }
    for (const H of Object.values(HEROES)) { if (H.hidden || !H.rig || this.prefabs['far_' + H.rig]) continue; try { const pf = await this.engine.loadGLTF(RIGS[H.rig].file.replace('models/', 'models/far/')); if (this.arena !== A) { try { pf.destroy(); } catch (e) { /* gone */ } return; } this.prefabs['far_' + H.rig] = pf; A.got.push('far_' + H.rig); } catch (e) { console.warn('no far copy', H.rig, e); } }
    A.ready = true; this.needTune = true; if (!A.pvp) this.arenaNext();
  }
  arenaEnd() {
    const A = this.arena; if (!A) return; this.arena = null; for (const [id, r] of [...this.remotes]) if (id.startsWith('bot:')) { this.dropRemoteVisual(r); this.remotes.delete(id); }
    if (A.got.length) this.dropPrefabs(A.got);
  }
  arenaRank() {
    const h = this.headWorld(), f = qrot(this.headQuat(), [0, 0, -1]); this.arenaFrame = (this.arenaFrame || 0) + 1; const L = [];
    let i = 0; for (const r of this.remotes.values()) { if (!r.pose || !r.pose.h) continue; const v = sub(r.pose.h, h); r.far = len(v); r.seenBy = r.far < 3 || (v[0] * f[0] + v[1] * f[1] + v[2] * f[2]) / r.far > 0.25; r.slot = i++; L.push(r); this.arenaSees(r, h); }
    L.sort((a, b) => a.far - b.far).forEach((r, k) => { r.close = k < (r.close ? ARENA.full + 1 : ARENA.full) && r.far < (r.close ? ARENA.near + 2 : ARENA.near); });
  }
  // a building (D.hideUnseen, PvP in the Prison): a player no line of sight reaches isn't drawn or posed: from your eyes to his head, chest,
  // feet and both his sides, 8 times a second, sooner than he can step out. Seen once, he stays 0.4 s; near you, or falling, always there
  arenaSees(r, h) {
    if (!this.levelDef.hideUnseen) { r.unseen = false; return; } if (((this.arenaFrame + r.slot) % 9) && r.unseen !== undefined) return;
    const P = r.pose, x = P.h[0], z = P.h[2], y = P.b[1], d = Math.max(0.01, r.far), sx = (h[2] - z) / d * 0.7, sz = (x - h[0]) / d * 0.7, see = q => this.world.los(h, q), now = performance.now();
    if (r.far < 5 || P.alive === false || see([x, y + 1.6, z]) || see([x, y + 1, z]) || see([x + sx, y + 1.3, z + sz]) || see([x - sx, y + 1.3, z - sz]) || see([x, y + 0.2, z])) r.sawT = now; r.unseen = now - (r.sawT || -1e9) > 400;
  }
  arenaModel(r, rig) { const P = this.prefabs, big = ARENA.heavy.includes(rig), T = big ? ARENA.tinyHeavy : ARENA.tiny; r.tiny = r.far > (r.tiny ? T - 2 : T); if (r.tiny && P['far_' + rig]) return 'far_' + rig; const mid = P['mid_' + rig] && 'mid_' + rig, lo = P['lo_' + rig] && 'lo_' + rig; return (r.close && !big && (!this.arena || this.arena.det === 'auto') ? mid || lo : lo || mid) || (P[rig] ? rig : null); }
  arenaRests(r) { if (!r.show.posed) { r.show.posed = true; return false; } return !r.seenBy || (r.far > ARENA.third ? (this.arenaFrame + r.slot) % 3 !== 0 : r.far > ARENA.half && (this.arenaFrame + r.slot) % 2 !== 0); }
  arenaLines() { const A = this.arena; return [`${A.n + 1} PLAYERS  ${A.det === 'auto' ? 'NEAR ONES DETAILED' : 'ALL LIGHT'}`, A.fps ? `${A.fps} FRAMES A SECOND  LOW ${A.low}` : A.ready ? 'SETTLING...' : 'LOADING...', `SHARPNESS ${A.sharp || 100}%${A.run ? `  TEST ${A.run.i + 1} OF 5` : ''}`]; }
  menuArena() {
    const M = this.menu, A = this.arena; M.page = 'pause'; M.title = 'FRAME TEST'; M.sub = Object.keys(A.res).length ? 'WANTED: 72 OR MORE. TELL CLAUDE THESE NUMBERS' : 'HOW MANY HEROES CAN THIS HEADSET DRAW?';
    M.setItems([{ id: 'resume', label: 'RESUME' }, { id: 'arun', label: 'RUN THE WHOLE TEST AGAIN', note: '75 SECONDS: LOOK ROUND SLOWLY', disabled: !A.ready }, { id: 'anum', label: 'PLAYERS: ' + (A.n + 1), note: 'TRY ONE NUMBER BY HAND', disabled: !A.ready }, { id: 'adet', label: 'NEAR HEROES: ' + (A.det === 'auto' ? 'DETAILED' : 'LIGHT'), disabled: !A.ready },
      ...Object.values(A.res).map((q, i) => ({ id: 'ares' + i, label: `${q.n + 1} PLAYERS${q.det === 'light' ? ' (LIGHT)' : ''}: ${q.fps}  LOW ${q.low}`, note: `SHARP ${q.sharp}%  CODE ${q.work.toFixed(1)} / ${q.peak.toFixed(1)} MS  AT ${q.hz}`, disabled: true })), { id: 'dojo', label: 'BACK TO THE DOJO' }]); M.draw();
  }

  // ---------- The Rapture (heroes.js raptor, twin.js, wle/raptor.js) ----------
  // your own raptor: his shoulders just behind your eyes (his head and neck hidden), his claws on your controllers
  poseRaptor(dt) {
    const B = this.body, h = this.headWorld(), y = this.bodyYaw = this.turnBody(), f = forward(y); this.shoulder = this.shoulder ?? 0.6;
    B.place(addScaled([h[0], this.p.body[1] + (this.p.air || 0), h[2]], f, -this.shoulder - 0.12), y); B.animate(dt); if (B.by.get('arm.001.L')) this.shoulder += (B.shoulderAhead() - this.shoulder) * Math.min(1, dt * 4);
    for (const s of ['L', 'R']) { const c = this.hand(this.input[s]); if (c.on !== false) B.reach(s, c.pos, c.quat); }
  }
  remoteRaptor(r, P, rig, dt) {
    if (!this.prefabs[rig]) { this.wantHero(rig); if (r.show) this.dropRemoteVisual(r); return; }
    if (r.show && r.show.rk !== rig) this.dropRemoteVisual(r);
    if (!r.show) { if (this.mode === 'loading') return; r.show = { rk: rig, c: new Raptor(this.gfx, this.prefabs[rig], rig, this.levelRoot) }; this.needTune = true; }
    const S = r.show, y = yawOf(norm(((f) => [f[0], 0, f[2]])(qrot(P.h.slice(3, 7), [0, 0, -1])))), at = [P.h[0], P.b[1], P.h[2]], k = Math.min(1, dt * 12);
    r.s = r.s ? lerp(r.s, at, k) : at; S.c.downT = P.alive === false ? S.c.downT + dt : 0; S.c.place(addScaled(r.s, forward(y), -0.7), y); S.c.animate(dt); if (P.alive !== false) { S.c.reach('L', P.l.slice(0, 3), P.l.slice(3, 7)); S.c.reach('R', P.r.slice(0, 3), P.r.slice(3, 7)); }
    if (P.tw && P.alive !== false) { if (!S.tw) { S.tw = new Raptor(this.gfx, this.prefabs[rig], rig, this.levelRoot); this.needTune = true; S.tp = P.tw.slice(0, 3); } S.tw.setVisible(true); S.tp = dist(S.tp, P.tw) > 4 ? P.tw.slice(0, 3) : lerp(S.tp, P.tw, k); S.tw.place(S.tp, P.tw[3]); S.tw.animate(dt); }
    else if (S.tw) S.tw.setVisible(false);
  }
  twinDrop() { if (this.twinChar) { this.twinChar.root.destroy(); this.twinChar = null; } this.twin = null; this.twinFor = null; if (this.twinMark) setActive(this.twinMark, false); }
  // the dead one: his body left where he fell
  corpse(pos, yaw) { const rig = this.hero.rig; if (!this.prefabs[rig]) return; const c = new Raptor(this.gfx, this.prefabs[rig], rig, this.levelRoot); c.place(pos.slice(), yaw); c.downT = 0.001; this.needTune = true; (this.corpses = this.corpses || []).push({ c, pos: pos.slice(), yaw, root: this.levelRoot }); this.sfx.play(['hurt_1', 'hurt_2'], pos, 1); }
  twinHurt(amt) {
    const T = this.twin; if (!T || this.mode !== 'mission') return; T.hp -= amt; this.sfx.play('hurt_2', T.pos, 0.6);
    if (T.hp > 0) { if (T.hp < 100 && !T.warned) { T.warned = true; this.say('YOUR TWIN IS BADLY HURT'); } return; }
    this.corpse(T.pos, T.yaw); const k = this.twinFor; this.twinDrop(); this.twinFor = k; this.say('YOUR TWIN IS DEAD');
  }
  // you become the other one: a blink of black, and you're standing where he stood, facing his way. died: the one you were is dead
  twinSwap(died = false) {
    const T = this.twin; if (!T) return; const w = T.swap(this.p.body, this.bodyYaw ?? this.headYaw(), this.p.hp), key = this.twinFor;
    this.p.hp = w.hp; this.p.alive = true; this.p.air = 0; this.p.vy = 0; this.climb = null; this.p.yaw += wrapAngle(w.yaw - this.headYaw()); this.p.body = w.pos.slice(); this.p.feet[1] = w.pos[1]; this.placeRig();
    const hl = this.headLocal(), at = this.toWorld([hl[0], 0, hl[2]]); this.p.feet[0] += w.pos[0] - at[0]; this.p.feet[2] += w.pos[2] - at[2]; this.placeRig(); this.bodyYaw = w.yaw; this.fistLast = {}; this.blinkT = 0.28;
    if (this.body && this.body.raptor) this.body.last = null; if (this.twinChar) this.twinChar.last = null;
    this.sfx.play('power_1', this.headWorld(), 0.5); this.input.haptic(this.input.L, 0.6, 60); this.input.haptic(this.input.R, 0.6, 60);
    if (died) { this.twinDrop(); this.twinFor = key; }
  }
  // what the pointed-at spot means as an order
  twinAim(o, d) {
    const m = this.mission, hit = this.raycastShot(o, d, 60), t = hit ? hit.t : 60, near = p => { const v = sub(p, o), a = dot(v, d); return a > 0 && a < t + 0.8 && len(sub(v, scale(d, a))) < Math.max(0.5, a * 0.05) ? a : null; };
    if (hit && hit.kind === 'enemy') { const e = m.enemies[hit.id]; return e.boss ? { no: 'NOT HIM - THAT ONE IS YOURS', at: e.pos } : { o: { k: 'kill', id: hit.id }, at: e.pos.slice(), say: 'TWIN: KILL HIM' }; }
    if (m) {
      for (const [i, h] of m.hostages.entries()) if (!h.freed && !h.dead && (near(add(h.pos, [0, 0.8, 0])) !== null || (hit && hit.kind === 'hostage' && hit.id === i))) return { o: { k: 'work', kind: 'free', id: i, at: h.pos.slice() }, at: h.pos.slice(), say: 'TWIN: FREE HIM' };
      for (const [i, c] of m.charges.entries()) if (c.armed && near(c.pos) !== null) { const g = this.world.ground(c.pos[0], c.pos[2], c.pos[1] + 0.3), at = [c.pos[0], Number.isFinite(g) ? g : c.pos[1], c.pos[2]];
        if (c.wires && !c.clue) return { no: 'TWIN: WHICH WIRE? FIND THE NOTE FIRST', at }; return { o: { k: 'work', kind: c.wires ? 'cut' : 'disarm', id: c.wires ? i * 3 + c.right : i, charge: i, at }, at, say: 'TWIN: STOP THAT BOMB' }; }
    }
    if (!hit) return null; const p = addScaled(o, d, Math.max(0.3, t - 0.5)), y = this.world.ground(p[0], p[2], p[1] + 0.4); return Number.isFinite(y) ? { o: { k: 'go', at: [p[0], y, p[2]] }, at: [p[0], y, p[2]], say: 'TWIN: GO THERE' } : null;
  }
  twinTick(dt) {
    this.blink(dt); for (const c of this.corpses || []) if (c.root === this.levelRoot && c.c.downT < 3) { c.c.downT += dt; c.c.place(c.pos, c.yaw); c.c.animate(dt); }
    if (this.corpses && this.corpses.length && this.corpses[0].root !== this.levelRoot) this.corpses = [];
    const on = this.hero.pair && !this.invader && !this.mp && (this.mode === 'mission' || this.mode === 'dojo'); if (!on) { if (this.twin || this.twinChar) this.twinDrop(); this.twinFor = null; return; }
    const key = this.mode === 'mission' ? this.mission : this.world;
    if (this.twinFor !== key) { this.twinDrop(); this.twinFor = key; const r = right(this.headYaw()), p = this.world.move(this.p.body, r[0] * 1.8, r[2] * 1.8, 0.3, 1.5); this.twin = new Twin(this.world, p, this.headYaw(), this.hero.hp); }
    const T = this.twin, I = this.input, rig = this.hero.rig; if (!T) return;
    if (!this.twinChar || this.twinRoot !== this.levelRoot) { if (this.prefabs[rig]) { this.twinChar = new Raptor(this.gfx, this.prefabs[rig], rig, this.levelRoot); this.twinRoot = this.levelRoot; this.needTune = true; } else this.wantHero(rig); }
    if (!this.paused && this.p.alive) {
      const m = this.mission, me = this.net.id || 'me', up = [this.p.body[0], this.p.body[1] + (this.p.air || 0), this.p.body[2]];
      const job = O => { if (!m) return false; if (O.kind === 'free') { const h = m.hostages[O.id]; return !!h && !h.freed && !h.dead; } const c = m.charges[O.charge]; return !!c && c.armed; };
      for (const a of T.tick(Math.min(dt, 0.05), { pos: up }, m ? m.enemies : [], job)) {
        if (a.say) this.say(a.say);
        if (a.work) { const k = 't' + a.work + a.id; this.workAcc[k] = (this.workAcc[k] || 0) + a.dt; if (this.workAcc[k] > 0.05) { this.sendWork(a.work, a.id, this.workAcc[k]); this.workAcc[k] = 0; if (this.r() < 0.12) this.sfx.play(a.work === 'free' ? 'unlock' : 'snip_1', T.pos, 0.4); } }
        if (a.hit !== undefined) { const e = m.enemies[a.hit], v = norm([e.pos[0] - T.pos[0], 0, e.pos[2] - T.pos[2]]), push = scale(v, 0.25); if (this.twinChar) this.twinChar.strike(); this.sfx.play('impact_2', e.pos, 1); this.smokeAt([e.pos[0] - v[0] * 0.3, e.pos[1] + 1.2, e.pos[2] - v[2] * 0.3], 2.4, 0.45);
          if (this.net.isHost || !this.net.online) m.hitEnemy(a.hit, 'body', 1000, me, 0, push, null, true); else this.net.send({ t: 'hit', e: a.hit, part: 'body', dmg: 1000, stun: 0, push, m: 1 }); }
      }
      if (!this.menuActive()) this.twinOrders(T);
    }
    if (this.twinChar) { this.twinChar.place(T.pos, T.yaw); this.twinChar.animate(dt); }
  }
  // Y (off hand B / Y) swaps; hold A / X on the gun hand and point, let go: an order; the off hand's A / X: stay or follow. Desktop: C, V, Z
  twinOrders(T) {
    const I = this.input, xr = I.xr;
    if (xr ? I.pressed(this.offHand, 'b') : I.keyPressed('KeyC')) { this.twinSwap(); return; }
    if (xr ? I.pressed(this.offHand, 'a') : I.keyPressed('KeyZ')) { const stay = T.order.k !== 'stay'; T.command(stay ? { k: 'stay', at: T.pos.slice() } : { k: 'follow' }); this.say(stay ? 'TWIN: STAY' : 'TWIN: FOLLOW ME'); this.sfx.play('ui_1', this.headWorld(), 0.4); }
    const hold = xr ? I.down(this.gunHand, 'a') : I.key('KeyV');
    if (hold) { const H = this.hand(this.gunHand), o = xr ? H.pos : this.headWorld(), d = norm(qrot(xr ? H.quat : this.headQuat(), [0, 0, -1])); this.twinPick = this.twinAim(o, d); }
    else if (this.twinPick) { const K = this.twinPick; this.twinPick = null; this.say(K.no || K.say); if (K.o) { T.command(K.o); this.sfx.play('ui_1', this.headWorld(), 0.5); I.haptic(this.gunHand, 0.5, 40); } else this.sfx.play('error', this.headWorld(), 0.4); }
    if (!this.twinMark) this.twinMark = this.gfx.draw(null, new Geo().ring([0, 0, 0], 0.32, 0.4, 24).ring([0, 0, 0], 0, 0.06, 12), this.mat.laser, 'twin-order');
    const K = this.twinPick; setActive(this.twinMark, !!K); if (K) this.twinMark.setPositionWorld(add(K.at, [0, 0.06, 0]));
  }
  // Comfort (VR): the edges of the view darkened while you move, with any hero, if SETTINGS > COMFORT VIGNETTE is on (off to start with:
  // 22 Dec, Jordan); and black for a moment as The Rapture swaps bodies
  blink(dt) {
    this.blinkT = Math.max(0, (this.blinkT || 0) - dt); const xr = this.input.xr, vg = xr && this.opts.vignette && !this.paused, v = this.blinkAt ? distXZ(this.p.body, this.blinkAt) / Math.max(dt, 1e-3) : 0; this.blinkAt = this.p.body.slice(); this.dim = (this.dim || 0) + ((vg && v > 1.2 && v < 20 ? 1 : 0) - (this.dim || 0)) * Math.min(1, dt * 6);
    const show = xr && (this.blinkT > 0 || this.dim > 0.02); if (!show) { if (this.blinkMesh) for (const o of this.blinkMesh) setActive(o, false); return; }
    if (!this.blinkMesh) { const mt = this.gfx.glow([0, 0, 0, 1]); if (this.fog) Gfx.set(mt, 'fogColor', [0, 0, 0, 0]); this.blinkMesh = [new Geo().ring([0, 0, 0], 0.36, 3, 48), new Geo().ring([0, 0, 0], 0, 3, 24)].map(g => this.gfx.draw(null, g, mt, 'blink')); }
    const q = this.headQuat(), h = this.headWorld(), f = qrot(q, [0, 0, -1]), black = this.blinkT > 0;
    setActive(this.blinkMesh[0], !black); setActive(this.blinkMesh[1], black); const o = this.blinkMesh[black ? 1 : 0], k = black ? 1 : 1 + (1 - this.dim) * 3;   /* the ring slides in from outside your view */
    o.setPositionWorld(addScaled(h, f, 0.5)); o.setRotationWorld(qmul(q, qaxis([1, 0, 0], Math.PI / 2))); o.setScalingLocal([k, 1, k]);
  }
  poseRemotes(dtF) {
    const AR = this.levelDef && this.levelDef.arena && this.mode === 'mission'; if (AR) this.arenaRank();
    for (const r of this.remotes.values()) {
      let dt = dtF;
      const P = r.pose; if (!P || !P.h) continue;
      if (HEROES[P.hk] && RIGS[HEROES[P.hk].rig] && RIGS[HEROES[P.hk].rig].raptor) { this.remoteRaptor(r, P, HEROES[P.hk].rig, dt); continue; }
      if (!r.show && this.prefabs.hero && this.mode !== 'loading') this.needTune = true;
      // (17 Dec, Jordan: friends looked low to each other) a friend is his hero's full model, loaded when he's first seen playing him;
      // the mid (or light) copy only stands in while it loads. Only the heroes someone is playing stay loaded (dropIdleHeroes)
      const HR = HEROES[P.hk] && HEROES[P.hk].rig, fk = HR && (this.prefabs[HR] ? HR : this.prefabs['mid_' + HR] ? 'mid_' + HR : this.prefabs['lo_' + HR] ? 'lo_' + HR : null);
      if (HR && !AR && !this.prefabs[HR]) this.wantHero(HR);
      const rk = AR && HR ? this.arenaModel(r, HR) || 'hero' : P.dg && this.prefabs['hero_' + P.dg] ? 'hero_' + P.dg : fk || 'hero', rig = (AR && HR && rk !== 'hero') || rk === fk ? HR : rk;   // P.dg: Ethan Prey disguised as that terrorist
      if (AR && r.show && r.show.rk !== rk) { const S = r.shows = r.shows || {}, o = r.show; S[o.rk] = o; o.c.setVisible(false); setActive(o.gun, false); if (o.dual) setActive(o.dual, false); r.show = S[rk] || null; if (r.show) r.show.posed = false; }   /* a 16-player match: his near and far models both kept, one shown (and posed at once, not left as it last was) */
      if (r.show && r.show.rk !== rk) this.dropRemoteVisual(r);   // a friend switched heroes
      if (!r.show && this.prefabs.hero && this.mode !== 'loading') r.show = { rk, c: Object.assign(new Character(this.gfx, this.prefabs[rk], rig, this.levelRoot), { stretchArms: true }), gun: P.w === 'pistol' ? this.sideModel(HEROES[P.hk] || HEROES.jcvd, this.levelRoot) : this.longModel(HEROES[P.hk] || HEROES.jcvd, this.levelRoot, true), w: P.w };
      if (!r.show) continue;
      if ((P.w === 'rifle' || P.w === 'pistol') && r.show.w !== P.w) { r.show.gun.destroy(); r.show.gun = P.w === 'pistol' ? this.sideModel(HEROES[P.hk] || HEROES.jcvd, this.levelRoot) : this.longModel(HEROES[P.hk] || HEROES.jcvd, this.levelRoot, true); r.show.w = P.w; }
      const c = r.show.c, head = P.h.slice(0, 3), y = yawOf(norm(((f) => [f[0], 0, f[2]])(qrot(P.h.slice(3, 7), [0, 0, -1]))));
      r.s = r.s ? lerp(r.s, head, Math.min(1, dt * 12)) : head.slice();
      const feetY = P.b[1], down = P.alive === false;
      c.place(addScaled([r.s[0], down ? feetY : feetY - (1.7 - clamp(r.s[1] - feetY, 0.6, 1.75)), r.s[2]], forward(y), -0.05), y);
      r.downT = down ? (r.downT || 0) + dt : 0;
      this.downBeacon(r, down && (!this.mp || (r.pvpDown && !this.pvpFoe(r.pvpSlot))), feetY, dt); const crawls = !this.mp || r.pvpDown;
      if (down) {
        r.wasDown = true; if (!r.show.folded) { r.show.folded = true; if (c.armsReal) c.armsReal(); }   // each model that lay on the ground is stood up again before it is next seen alive
        if (!crawls || !this.downCrawl(r, c, feetY, y, dt)) { if (r.rag && crawls) this.crawlDrag(r, feetY, dt); this.ragDeath(r, c, r.downT, 0, y, dt, dist(this.headWorld(), r.pose.b), null, feetY); }   // (no crawl clip: the ragdoll, dragged)
        setActive(r.show.gun, false); if (r.show.dual) setActive(r.show.dual, false); continue;
      }
      if (r.rag || r.ragTried || r.wasDown) { if (r.rag) this.rags.delete(r.rag); r.rag = null; r.ragTried = false; r.ragPrev = null; r.wasDown = false; r.crawlPin = null; r.crawlT = 0; r.crawlAt = null; r.crawlV = 0; r.crawlCT = 0; r.crawlYaw = undefined; }
      // revived: every bone back up, then the animation (it only moves the legs). In a match he has a near and a far model: only the one
      // on show at that moment used to stand up, so the other came back folded, arms stretched to the gun (22 Dec, Jordan's video)
      if (r.show.folded) { r.show.folded = false; if (c.resetPose) { c.place([r.pose.b[0], feetY, r.pose.b[2]], y); c.resetPose(); } }
      const unseen = (AR && r.unseen) || (P.ck && !(this.mp && (r.far ?? 99) < HEROES.predator.cloak.see)); c.setVisible(!unseen); if (unseen) {   /* PvP: a cloaked Apex shows within arm's reach */ setActive(r.show.gun, false); if (r.show.dual) setActive(r.show.dual, false); continue; }   // a cloaked Predator: unseen by his friends too
      if (AR) { r.held = (r.held || 0) + dt; if (this.arenaRests(r)) continue; dt = r.held; r.held = 0; }
      const armed = P.w === 'rifle' || P.w === 'pistol'; c.animate(dt, P.b[1], { parts: 'legs', aim: armed, fly: !!P.fl, air: !!P.fl }); setActive(r.show.gun, armed);
      if (r.splitT !== null && r.splitT !== undefined) { r.splitT += dt; const w = splitsAmount(r.splitT, HEROES.jcvd.deathPunch.splits); if (w > 0 && c.splits) c.splits(w, P.b[1]); else if (r.splitT > 2) r.splitT = null; }
      const gs = P.hand || 'R', os = gs === 'R' ? 'L' : 'R', gp = gs === 'R' ? P.r : P.l, op = os === 'R' ? P.r : P.l, gpose = P.g || gp;   // P.g: the gun's own pose (two-handed, tilted pistol)
      if (armed) { r.show.gun.setPositionWorld(gpose.slice(0, 3)); r.show.gun.setRotationWorld(gpose.slice(3, 7)); }
      if (P.d) {   // his other hand's gun, where his game has it
        const kind = P.d[7] === 1 && this.prefabs.smg ? 1 : P.d[7] === 2 ? 2 : 0, HH = HEROES[P.hk] || HEROES.jcvd; if (r.show.dual && r.show.dualKind !== kind) { r.show.dual.destroy(); r.show.dual = null; }
        if (!r.show.dual) { r.show.dual = kind === 1 ? gunModel(this.gfx, this.gunPf('smg', true), SMG, this.levelRoot) : kind === 2 ? this.longModel(HH, this.levelRoot, true) : this.sideModel(HH, this.levelRoot); r.show.dualKind = kind; this.needTune = true; }
        setActive(r.show.dual, true); r.show.dual.setPositionWorld(P.d.slice(0, 3)); r.show.dual.setRotationWorld(P.d.slice(3, 7));
      } else if (r.show.dual) setActive(r.show.dual, false);
      this.poseHands(c, y, gs, os, armed ? r.show.gun : null, P.w === 'pistol' ? this.sideSpec(HEROES[P.hk] || HEROES.jcvd) : this.longSpec(HEROES[P.hk] || HEROES.jcvd), { pos: gp.slice(0, 3), quat: gp.slice(3, 7) }, { pos: op.slice(0, 3), quat: op.slice(3, 7) }, !!P.th, P.w === 'pistol');
    }
  }
  netTick(dt) {
    const N = this.net; if (!N.online) return;
    this.netT += dt; this.snapT += dt;
    if (this.netT > 1 / 15) {
      this.netT = 0; if (this.invader) { if (this.mode === 'mission' && this.p.alive && this.invader.e >= 0) N.send({ t: 'ep', b: [r3(this.p.body[0]), r3(this.p.body[1]), r3(this.p.body[2]), r3(this.p.yaw)] }); }
      else { const h = this.headWorld(), hq = this.headQuat(), L = this.hand(this.input.L), R = this.hand(this.input.R);
      const moved = this.lastSent ? distXZ(this.lastSent, this.p.body) > 0.02 : false; this.lastSent = this.p.body.slice();
      N.send({ gi: this.grab ? this.grab.id : undefined, gs: this.grab ? this.grab.side : undefined, t: 'p', b: [r3(this.p.body[0]), r3(this.p.body[1] + (this.p.air || 0)), r3(this.p.body[2]), r3(this.p.yaw)], fl: this.abil.flying && (this.p.air || 0) > 0.05 ? 1 : undefined, h: [...h, ...hq].map(r3), l: [...L.pos, ...L.quat].map(r3), r: [...R.pos, ...R.quat].map(r3), d: this.offWeapon(),   // the other hand's own weapon (Castor's second pistol, West Pipes' sword beside his SMG)
        w: this.gunId || 'none', g: this.gunId ? [...this.gunObj[this.gunId].getPositionWorld([0, 0, 0]), ...this.gunObj[this.gunId].getRotationWorld([0, 0, 0, 1])].map(r3) : undefined, hand: this.gunSide, th: this.support && this.gunId === 'rifle' ? 1 : 0, alive: this.p.alive, mv: moved ? 1 : 0, mode: this.mode, hk: this.heroId, ck: this.abil.cloaked ? 1 : 0, dg: this.abil.dg || undefined, tw: this.twin ? [...this.twin.pos, this.twin.yaw].map(r3) : undefined }); }
    }
    if (N.isHost && this.mission && this.snapT > 0.1) { this.snapT = 0; N.send({ t: 's', s: this.mission.snapshot() }); }
  }
  hud(dt) {
    const L = this.hand(this.input.L), G = this.guns[this.gunId || 'rifle'];
    // cool-down bars at the top of your view (VR; a hero with something to show), following your head
    if (this.hudBars) {
      const rows = (this.mode === 'mission' || this.mode === 'dojo') && this.input.xr && this.p.alive ? this.abil.bars(this.hero.power && !this.morphFrom ? this.power : null) : [];
      const MB = (this.morphFrom ? HEROES[this.morphFrom] : this.hero).morph; if (MB && rows.length !== undefined && this.p.alive && (this.mode === 'mission' || this.mode === 'dojo') && this.input.xr) rows.push({ label: 'FACE', icon: 'face', color: '#b26bff', frac: this.morphFrom ? this.morphT / MB.time : 1 - (this.morphCool || 0) / MB.recharge, state: this.morphFrom ? 'on' : this.morphCool > 0 ? 'wait' : 'ready' });
      const ZB = this.mp && this.input.xr && this.pvpZoneBar(); if (ZB) rows.unshift(ZB);
      const show = rows.length > 1 || (rows.length === 1 && rows[0].state !== 'ready'); this.hudBars.show(show);
      if (show) { const q = this.headQuat(), h = this.headWorld(); const hb = this.hudBars.rowH * Math.min(rows.length, 7); this.hudBars.obj.setPositionWorld(add(h, qrot(q, [0, 0.43 - hb / 2, -0.8]))); this.hudBars.obj.setRotationWorld(qmul(q, qaxis([1, 0, 0], 0.48))); this.hudBars.draw(rows); }   // (17 Dec, Jordan: at ~28 degrees up, near the top of your view - 45 was out of it: it moves with your head, so looking up never reached it)
    }
    // wrist display over the left forearm (desktop: low left of the view)
    // VR: on the inside of the left wrist (15 Dec, Jordan: it sat on top, by the thumb): turn the palm up and read it, its face out
    // of the inner wrist, its top toward the fingers (WRIST_Q: panel x, y, z = the controller's -y, -z, +x)
    if (this.input.xr) { const W = this.ray(this.input.L); this.wrist.obj.setPositionWorld(add(W.pos, qrot(W.quat, [this.heroId === 'raptor' ? 0.105 : 0.045, -0.01, 0.12]))); this.wrist.obj.setRotationWorld(qmul(W.quat, WRIST_Q)); }
    else { const q = this.headQuat(); this.wrist.obj.setPositionWorld(add(this.headWorld(), qrot(q, [-0.2, -0.13, -0.45]))); this.wrist.obj.setRotationWorld(q); }
    let ammo = this.hero.dpGuns && !this.dpGunsFound ? 'NO GUNS: A DEATH-PUNCH KILL EARNS THEM' : this.hero.noGuns ? (this.hero.dart ? (this.bleeding ? 'BLEEDING  ' : '') + 'CLAWS + DARTS' : 'UNARMED' + (this.hero.morph ? '  FACE OFF ' + (this.morphCool > 0 ? Math.ceil(this.morphCool) + 'S' : 'READY') : '')) : this.knifeOut ? 'KNIFE' : this.swordOut ? 'SWORD' : this.gunId && G.def.pump ? `${G.def.name} ${G.rounds} + ${G.spare} RELOADS${G.rl > 0 ? ' LOADING' : ''}${this.hero.power && this.power !== null && this.power !== undefined ? '  POWER ' + fmt(this.power) : ''}` : this.gunId ? `${G.def.name} ${G.hasMag ? G.mag : '--'}${G.chambered ? '+1' : ''} / ${G.reserve} MAGS${G.def.auto ? (G.mode === 'auto' ? ' AUTO' : ' SEMI') : ''}${G.locked ? ' BOLT BACK' : ''}${this.light ? ' LIGHT' : ''}` : this.hero.power && this.power != null ? 'POWER ' + fmt(this.power) : 'HOLSTERED';
    if (this.hero.pair) ammo = this.mp ? 'CLAWS' : this.twin ? `TWIN  HP ${Math.ceil(this.twin.hp)}  ${{ follow: 'FOLLOWING', stay: 'STAYING', go: 'ON HIS WAY', kill: 'HUNTING', work: 'WORKING' }[this.twin.order.k]}` : 'TWIN DEAD';
    if (this.hero.lock && !this.hero.noGuns) ammo = `SILVER ${this.gunId === 'pistol' ? this.guns.pistol.rounds : '-'}  SPARE ${this.pool || 0}  ${this.gunId === 'pistol' ? (this.lock ? 'LOCKED ON' : 'NO TARGET') : 'HOLSTERED'}`;
    if (this.dual && !this.morphFrom) {   // Castor: both gold pistols, by hand (- = on the hip), and Face Off
      const main = this.gunId === 'pistol' ? this.guns.pistol.rounds : '-', off = this.dual.out ? this.dual.G.rounds : '-', gs = this.gunSide;
      ammo = this.hero.sidearm === 'silver' ? `SILVER  L ${gs === 'L' ? main : off}  R ${gs === 'R' ? main : off}  SPARE ${this.pool || 0}` : `GOLD  L ${gs === 'L' ? main : off}  R ${gs === 'R' ? main : off}  FACE OFF ${this.morphCool > 0 ? Math.ceil(this.morphCool) + 'S' : 'READY'}`;
    }
    if (this.mp && this.mode === 'mission') this.wrist.set(this.pvpLines(ammo), { color: this.p.hp < 0.35 * this.maxHp ? '#ff5544' : undefined });
    else if (this.arena) this.wrist.set(this.arenaLines(), {});
    else if (this.mission) { const m = this.mission; this.wrist.set([`${fmt(Math.max(0, m.time))}  HP ${Math.max(0, Math.round(this.p.hp))}`, `${m.def.chargeWord || 'CHARGES'} ${m.charges.filter(c => !c.armed).length}/${m.charges.length}  HOSTAGES ${m.hostages.filter(h => h.freed).length}/${m.hostages.length}${m.enemies.some(e => e.hvt) ? (m.enemies.some(e => e.hvt && e.state !== 'dead') ? '  BOSS UP' : '  BOSS DOWN') : ''}`, ammo, ...this.abil.labelLines()], { color: this.p.hp < 0.35 * this.maxHp ? '#ff5544' : undefined }); }
    else if (this.drill) { const D = this.drill; this.wrist.set([D.state === 'run' ? `DRILL ${D.hits}/10  ${D.t.toFixed(1)} S` : 'DOJO', `BEST ${this.opts.best === null ? '-' : this.opts.best}`, ammo, ...this.abil.labelLines()]); }   // the ability lines (meters and cool-downs) in the dojo too
    // banner in front of the head
    if (this.msgs.length) {
      // 2 m ahead, carried with your head (it trailed behind before and you walked through it); only its turn is smoothed. Up 2 s
      // (less with more waiting), then it folds away in the last 0.3 s
      const m = this.msgs[0]; m.t -= dt * (this.msgs.length > 1 ? 1.6 : 1); if (m.t <= 0) this.msgs.shift();
      const h = this.headWorld(), y0 = this.headYaw(); this.bannerYaw = this.bannerYaw === undefined || !this.banner.visible ? y0 : this.bannerYaw + wrapAngle(y0 - this.bannerYaw) * Math.min(1, dt * 6);
      const y = this.bannerYaw, pos = add(addScaled(h, forward(y), BANNER_D), [0, 0.3, 0]), k = clamp(m.t / 0.3, 0, 1);
      this.banner.show(m.t > 0); this.banner.place(pos, y); if (this.banner.obj.setScalingLocal) this.banner.obj.setScalingLocal([1, k, 1]);
      if (this.banner.shown !== m.text) { this.banner.set([m.text], { center: true }); this.banner.shown = m.text; }
    } else this.banner.show(false);
  }
  say(text) { if (this.msgs.length && this.msgs[this.msgs.length - 1].text === text) return; this.msgs.push({ text, t: BANNER_T }); if (this.msgs.length > 3) this.msgs.shift(); }
}
const r3 = v => Math.round(v * 1000) / 1000;
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// a direction on the map (x east, z south) as a compass point
const compass = (dx, dz) => ['NORTH', 'NORTH-EAST', 'EAST', 'SOUTH-EAST', 'SOUTH', 'SOUTH-WEST', 'WEST', 'NORTH-WEST'][((Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) % 8) + 8) % 8];
Object.assign(Game.prototype, PVP_METHODS);   // PvP (pvp.js)
export { qslerp };
