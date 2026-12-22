// Heroes and their special abilities. Each hero picks numbers for the shared abilities; game.js reads the input and calls these.
// Sprint: click the move stick (desktop: Shift) for a short burst of speed that drains a meter and recharges when you stop.
// Kick: pull the trigger of the hand without the gun (desktop: F) to kick the nearest terrorist in front of you: damage, a knock back
// and a short stun.
// Fly (Neo): hold B on the right controller (desktop: Space) to fly for up to `time` s: toward where you look with the move stick, hovering
// without it; let go and you fall. The meter refills on the ground.
// Punch: close an empty hand into a fist (grip + trigger) and swing it into a terrorist (desktop: G). Three punches drop one; two
// punches and then a kick on the same terrorist is a combo that finishes him. Pure logic here so the tests run it without the engine.
export const HEROES = {
  jcvd: {
    name: 'JEAN-CLAUDE DAM', tag: '"SPLITS THE GROIN"', rig: 'hero_jcdam',   // display name (rename before a store release), model
    sprint: { mult: 2.6, time: 6, recharge: 8, minStart: 0.25 },     // x walk speed, seconds of burst from full, seconds to refill, meter to start
    // (15 Dec, Jordan: faster and longer, was 2.1x for 2.5 s; and untouchable while he runs - runProof)
    kick: { range: 1.9, cone: 0.5, dmg: 55, cool: 1.1, stun: 1.6, push: 1.2 },   // cone: cos of the half angle (60 degrees)
    // punch: 34 damage (3 drop a terrorist at 100), fist at least `speed` m/s toward him and within `reach` m of his body,
    // `cool` s per hand; combo: two punches on one terrorist, then a kick within `combo` s, finishes him
    punch: { dmg: 34, speed: 1.6, reach: 0.32, cool: 0.35, stun: 0.5, push: 0.25, combo: 3 },
    noGuns: true,   // fists and feet only (15 Dec, Jordan: no guns at all; was dpGuns, guns earned by death-punch kills)
    deathPunch: { splits: 1.4, invuln: 15, cool: 20, fling: 7, lift: 2.5 },   // tap off-hand B / Y: the splits (`splits` s, down and up);
    // the next punch (either hand) kills; untouchable `invuln` s; `cool` s from the splits to the next (16 Dec, Jordan: was a hand held over the shoulder 3 s)
    dance: { time: 25, cool: 10, heal: 6, head: 0.25, hands: 0.7, raise: 3, stop: 3 },   // left hand held up in the air `raise` s: the music
    // (`time` s at most); dancing (head m/s, hands m/s) heals `heal`/s; still for `stop` s, it stops; `cool` s before it can start again
    runProof: true,   // bullets and blasts miss him while he runs; punches still land (Jordan, 15 Dec)
  },  // heroes still to be named and given their own abilities: the martial-arts kit for now (filled in below)
  rambo: { name: 'RAMON', tag: '"THE SPECIAL FORCES VETERAN"', rig: 'hero_rambo', base: true, primary: 'mg', sidearm: 'knife', hp: 150, killAmmo: 10,   // killAmmo: rounds back into the MG a kill (17 Dec: 1 -> 10, he still ran dry)   // hp: health (everyone else 100)   // primary: his long gun; sidearm: a knife instead of the pistol
    knife: { dmg: 1000, speed: 1.3, reach: 0.36, cool: 0.4 } },   // one stab kills: blade tip moving at least `speed` m/s into a terrorist, within `reach` m of his body
  // the cop who won't stay down: bullets never kill him, they slow him (to 1 m every 2 s at 100 damage) until he frees a hostage;
  // he starts with the pistol, finds a rifle on his first kill and takes 10 rounds from every kill after; a button crouches him
  // into the small vents and crawl holes only he fits through
  mcclane: { name: 'JOHN MCELLANS', tag: '"CHRISTMAS COP"', rig: 'hero_mcclane', base: true, unkillable: { slowest: 0.5 }, crawl: true,
    primary: 'none', sidearm: 'silver', dual: true, killRounds: 10, pool: 14 },   // 15 Dec (Jordan): two silver pistols, no rifle; `pool` spare rounds
    // to start, `killRounds` more off every kill; holstering a pistol refills it from them
  // the robot: takes no damage but runs on a power clock (5 minutes from full), each kill buys 30 s more (no cap; was 10 until 18 Dec); empty: he shuts down.
  // His only gun is a pump shotgun (deadly up close), no sidearm.
  t800: { name: 'GP-T800', tag: '"ROBOT SENT FROM THE FUTURE"', rig: 'hero_t800', base: true, primary: 'shotgun', sidearm: 'none', power: { time: 300, kill: 30 },
    sprint: { mult: 2.3, time: 10, recharge: 20, minStart: 0.3 } },   // the Predator's 10 s run (power: walking burns 2x, running 4x - game.js)
  // the face thief: unarmed and fragile (50 health), but the button on his left wrist turns him into a random hero for 20 s - their
  // look, guns and abilities (his own 50 health) - then 20 s before he can do it again
  noir: { name: 'CASTOR TRAYS', tag: '"IT\'S LIKE LOOKING IN THE MIRROR"', rig: 'hero_noir', base: true, primary: 'none', sidearm: 'deagle', dual: true, hp: 50, killHeal: 15,   // killHeal: health back for each kill, up to his 50 (17 Dec, Jordan)
      // dual: a gold pistol on each hip, one for each hand
    morph: { time: 20, recharge: 20 } },
  // the spy: the button on his left wrist turns him into one of the map's terrorists (to them, to his friends and in his own arms)
  // until a terrorist gets within `see` m of him or he kills one, then `cool` s until he can again; his suppressed pistol is heard
  // only by terrorists who can see him
  cruise: { name: 'ETHAN PREY', tag: '"OBJECTIVE IMPROBABLE"', rig: 'hero_cruise', base: true, primary: 'none', sidearm: 'spistol', disguise: { see: 4, cool: 30 } },
  // the human vampire: a sword on his back (two slashes kill; swung across a bullet's path it stops the bullet), an SMG on his hip
  // (50 rounds, full auto); starts with 100 health and heals 2 every 10 s, up to 200
  blade: { name: 'WEST PIPES', tag: '"HUMAN VAMPIRE"', rig: 'hero_blade', base: true, primary: 'sword', sidearm: 'smg', hp: 200, startHp: 100,   // the sword can be drawn by either hand: with the SMG in the gun hand, the other hand takes the sword
    sword: { dmg: 50, speed: 1.8, reach: 0.38, cool: 0.6, block: 1.2, guard: 0.09 },   // the edge moving at least `speed` m/s through a terrorist (within `reach` m of his middle), each terrorist hit again after `cool` s; it stops a bullet whose path passes within `guard` m of the blade while the tip moves at least `block` m/s
    regen: { every: 10, amount: 2 } },   // `amount` health back every `every` s, up to `hp`
  // the Predator: no guns. Cloak 10 s (tap a wrist with the other hand; a dart or a slash drops it), a 10 s run, darts from his
  // shoulder cannon (both grips to aim, a trigger fires), claws that kill in one slash (a fist swung into a terrorist). Shot, he bleeds until he kills again.
  predator: {
    name: 'APEX', tag: '"INTERGALACTIC PREDATOR"', rig: 'hero_predator', base: true, noGuns: true,
    sprint: { mult: 2.3, time: 10, recharge: 20, minStart: 0.3 },
    punch: { dmg: 1000, speed: 1.4, reach: 0.4, cool: 0.35, stun: 0, push: 0.2, combo: 3 },        // the claws: one slash kills
    cloak: { time: 10, recharge: 20, see: 1.5 },     // terrorists only see him within `see` m while cloaked
    dart: { dmg: 55, headMul: 2.5, cool: 0.6, range: 45, shots: 4, reload: 40 },   // a cannon on each wrist: hold that hand's grip to aim along the forearm (a laser), its trigger fires; 4 darts an arm, then 40 s to reload that arm
    bleed: { rate: 100 / 45, heal: 5 },              // HP a second once shot (dead in about 45 s from full), HP back per kill (and the bleeding stops)
    thermal: { time: 10 },                           // tap the right wrist (with the left hand): 10 s of heat vision
  },
  // Policebot (21 Dec, Jordan; not released yet - hidden: DEV > PLAY AS POLICEBOT only, no pedestal, never one of Castor's faces):
  // one silver pistol that locks on by itself and shoots arms and legs (pickLock / limbPoints below, game.js lockTick, mission.js LIMB)
  policebot: { name: 'POLICEBOT', tag: '"PART MAN, PART MACHINE, ALL PAPERWORK"', rig: 'hero_policebot', base: true, hidden: true, unkillable: { slowest: 0.5 }, sprint: null,   // (22 Dec, Jordan) he never runs, to level him off
    primary: 'none', sidearm: 'silver', killRounds: 4, killHeal: 20, pool: 14,
    lock: { range: 45, get: 0.87, keep: 0.77, lost: 0.6 } },   // locks a terrorist within `range` m and 30 degrees of the barrel (get: its cosine), keeps him to 40 degrees (keep) and `lost` s out of sight
  // The Rapture (22 Dec, Jordan; not released yet): a raptor and his twin. Always twice as fast as anyone else, claws that kill in one
  // slash, no guns, 300 health each and no way to get it back. You are one; the other follows you, hunts and takes orders (twin.js);
  // Y puts you in the other. One dies: you carry on as the other. Both: out for good, no revive
  raptor: { name: 'THE RAPTURE', tag: '"EXTINCT ONCE. NEVER AGAIN."', rig: 'hero_raptor', hidden: true, noGuns: true, hp: 300, pace: 2, pair: true, claws: true,
    sprint: null, kick: null, grab: false, block: null,
    punch: { dmg: 1000, speed: 1.5, reach: 0.55, cool: 0.3, stun: 0, push: 0.25, combo: 3 } },
  // Neo: everything the martial-arts hero has, and flight
  neo: {
    name: 'KEY NEO', tag: '"THE ONE"', rig: 'neo',
    sprint: { mult: 2.1, time: 2.5, recharge: 6, minStart: 0.25 },
    kick: { range: 1.9, cone: 0.5, dmg: 55, cool: 1.1, stun: 1.6, push: 1.2 },
    punch: { dmg: 34, speed: 1.6, reach: 0.32, cool: 0.35, stun: 0.5, push: 0.25, combo: 3 },
    fly: { time: 10, recharge: 8, speed: 4.5, minStart: 0.2 },   // seconds of flight from full, seconds to refill, m/s
    stop: { time: 10, recharge: 30 },   // bullet time: the green button on his left wrist - bullets stop short of him for 10 s, then 30 s to recharge
  },

};

// ---- Policebot's lock-on. Pure, so the tests run it ----
// the four limbs a locked shot can go for, where they are on a terrorist standing or down on his knees
export function limbPoints(e) {
  const y = e.yaw || 0, r = [Math.cos(y), 0, -Math.sin(y)], f = [-Math.sin(y), 0, -Math.cos(y)], k = !!e.kneeling, P = (side, up, fw) => [e.pos[0] + r[0] * side + f[0] * fw, e.pos[1] + up, e.pos[2] + r[2] * side + f[2] * fw];
  return [{ part: 'arm', at: P(0.24, k ? 0.8 : 1.25, 0.05) }, { part: 'arm', at: P(-0.24, k ? 0.8 : 1.25, 0.05) }, { part: 'leg', at: P(0.11, k ? 0.3 : 0.5, k ? 0.1 : 0) }, { part: 'leg', at: P(-0.11, k ? 0.3 : 0.5, k ? 0.1 : 0) }];
}
// the terrorists he could lock, left to right as he sees them: [{ id, c (cosine off the barrel), side }]. sees(e): in sight of him
export function lockables(L, o, d, enemies, sees, cone = L.get) {
  const out = [];
  enemies.forEach((e, id) => {
    if (!e.alive || e.boss || e.held || e.thrown || e.thrownC) return;
    const v = [e.pos[0] - o[0], e.pos[1] + (e.kneeling ? 0.6 : 1.0) - o[1], e.pos[2] - o[2]], l = Math.hypot(v[0], v[1], v[2]); if (l > L.range || l < 1e-3) return;
    const c = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l; if (c < cone || !sees(e)) return;
    out.push({ id, c, side: Math.atan2(d[0] * v[2] - d[2] * v[0], d[0] * v[0] + d[2] * v[2]) });
  });
  return out.sort((a, b) => a.side - b.side);
}
// the limb a shot goes for: the one nearest the barrel's line, one kind he hasn't hit yet first when they are close to even
export function pickLimb(e, o, d) {
  return limbPoints(e).map(p => { const v = [p.at[0] - o[0], p.at[1] - o[1], p.at[2] - o[2]], l = Math.hypot(v[0], v[1], v[2]) || 1, c = Math.min(1, (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l);
    return { ...p, w: Math.acos(c) + ((p.part === 'leg' ? e.kneeling : e.disarmed) ? 0.08 : 0) }; }).sort((a, b) => a.w - b.w);
}

// a hero without abilities of his own yet gets the martial-arts hero's
for (const h of Object.values(HEROES)) if (h.base) for (const k of ['sprint', 'kick', 'punch']) if (h[k] === undefined) h[k] = HEROES.jcvd[k];
// every hero can grab a terrorist: a human shield, and let go while swinging to throw him (game.js grabTick, mission.js THROW)
for (const h of Object.values(HEROES)) if (h.grab === undefined) h.grab = true;
// and block: a forearm across your face as a punch lands takes nothing; that arm then can't block for `cool` s (game.js blockArm)
export const BLOCK = { cool: 5 };
for (const h of Object.values(HEROES)) if (h.block === undefined) h.block = BLOCK;

// What a hero can do and how, for the moves board in the dojo and the pause menu: [name, how (VR), hint]. The third column held
// desktop keys; the game is headset-only (Jordan, 15 Dec), so only non-key hints (KEEP STILL) are kept. Built from his
// numbers, so a new hero or a changed ability shows up without touching the text.
export function heroMoves(id) {
  const h = HEROES[id] || HEROES.jcvd, out = [];
  if (h.pair) out.push(['SLASH', 'swing either hand through a terrorist: one slash kills', ''], ['ALWAYS RUNNING', `you move ${h.pace} times as fast as anyone else and never tire`, ''],
    ['THE TWIN', 'a second raptor follows you and hunts terrorists who come near. Press Y (B for left-handed) to become him, and again to come back', ''],
    ['ORDERS', 'hold A (X for left-handed) and point, then let go: a spot to go to, a terrorist to kill, a hostage to free, a bomb to stop (at half your speed). X (A for left-handed): stay or follow', ''],
    ['TWO LIVES', `${h.hp} health each, and nothing brings it back. If one dies you carry on as the other. If both die you are out: nobody can revive you`, '']);
  else if (h.noGuns) out.push(['NO GUNS', h.dart ? 'claws and darts only' : 'fists and feet only', '']);
  if (h.dual === true && h.sidearm === 'silver') out.push(['SILVER PISTOLS', `one on each side: grip with the hand on that side to draw it, grip again to put it back. Each hand fires its own (trigger). 7 rounds, a sidearm's punch (no one-shot kills). Holster a pistol to reload it from your spare rounds (${h.pool} to start)`, '']);
  if (h.lock) out.push(['ONE PISTOL', `a silver pistol on your hip, no attachments. 7 rounds and ${h.pool} spare; holster it to reload`, ''],
    ['TARGETING', 'draw the pistol and it locks onto a terrorist by itself; every shot goes to an arm or a leg. Press A (X for left-handed) for the next target', ''],
    ['DISABLE', 'a leg hit drops him to his knees, an arm hit makes him drop his gun for a few seconds, and 3 of them finish him', '']);
  if (h.dual === true && h.sidearm !== 'silver') out.push(['GOLD PISTOLS', 'a gold Desert Eagle on each hip: grip with the hand on that side to draw it, grip again to put it back. Each hand fires its own (trigger). 7 rounds, a body shot kills. No magazines: holster a pistol and it comes back out full', 'CLICK / R']);
  if (h.morph) out.push(['FACE OFF', `touch the purple button on your left wrist with your right hand: you become a random hero for ${h.morph.time} s - their look, guns and abilities, but still your ${h.hp} health. Then ${h.morph.recharge} s to recharge`, 'M']);
  if (h.hp && h.hp !== 100 && !h.startHp && !h.pair) out.push(['TOUGH', h.hp + ' health (everyone else 100)', '']);
  if (h.startHp) out.push(['VAMPIRE BLOOD', `starts with ${h.startHp} health and can heal up to ${h.hp}`, '']);
  if (h.power) out.push(['POWER', `bullets don't hurt you, but your power runs down: ${h.power.time / 60} minutes from full, every kill adds ${h.power.kill} s. At zero you shut down`, ''], ['SOLAR CHARGE', 'stand still in the sun (by day, out from under cover): 20 s of power for every 5 s, up to full', 'KEEP STILL']);
  if (h.primary === 'shotgun') out.push(['SHOTGUN', 'deadly up close (one shot within 5 m), useless past 15 m. 2 shells: cup the pump under the barrel with your other hand and slide it back and forward to reload both (10 reloads; or wait 2.4 s)', '']);
  if (h.primary === 'mg') out.push(['MACHINE GUN', `150 rounds on full auto, no reloading, every kill feeds ${h.killAmmo || 1} rounds back in (up to 150) - empty: the knife; free hand on the wooden handle on top`, '']);
  if (h.primary === 'sword') out.push(['SWORD', 'reach over your shoulder with either hand and grip to draw it from your back; swing it through a terrorist: two slashes kill. Swing it across the path of incoming bullets to stop them', 'G']);
  if (h.sidearm === 'smg') out.push(['SMG', 'on your hip like the pistol, magazines in the pouch: 50 rounds, full auto. With the SMG in one hand, reach over your shoulder with the other and grip: sword and SMG together. Put the sword back to reload', '']);
  if (h.killHeal && !h.unkillable) out.push(['KILLS HEAL HIM', `${h.killHeal} health back for every kill, up to his ${h.hp || 100} (in any face)`, '']);
  if (h.regen) out.push(['HEALING', `${h.regen.amount || 1} health back every ${h.regen.every} s, up to ${h.hp || 100}`, '']);
  if (h.sidearm === 'knife') out.push(['KNIFE', 'draw it from the hip like the pistol; drive the blade in: one stab kills, silent', 'G']);
  if (h.thermal) out.push(['HEAT VISION', `tap your right wrist (the orange button) with your left hand: ${h.thermal.time} s of thermal vision - the living glow`, 'T']);
  if (h.unkillable) out.push(['WON\'T STAY DOWN', `bullets can't kill you, but every hit slows you, down to 1 m every 2 s after 100 damage. ${h.killHeal ? `Every kill gives back ${h.killHeal} health, and freeing` : 'Freeing'} a hostage puts you back on your feet`, '']);
  if (h.dpGuns) out.push(['EARN YOUR GUNS', `no guns at first: your first death-punch kill gives you a rifle and a pistol (a magazine each), and every death-punch kill after that ${h.dpGuns.rounds} rifle rounds`, '']);
  if (h.block) out.push(['BLOCK', `hold a forearm across your face as a punch comes in: it does nothing to you, but that arm can't block again for ${h.block.cool} s (the other one still can)`, 'B']);
  if (h.killRounds) out.push(['SCAVENGER', h.sidearm === 'silver' ? `every kill gives you ${h.killRounds} pistol rounds` : `you start with the pistol; your first kill gives you a rifle, and every kill gives it ${h.killRounds} rounds`, '']);
  if (h.crawl) out.push(['CRAWL', 'press Y (B for left-handed) to crouch: you fit through the small vents and crawl holes into the buildings. Press again to stand up', 'X']);
  if (h.disguise) out.push(['DISGUISE', `touch the button on your left wrist: you become one of the terrorists on the map, to them and to your friends. It holds until a terrorist gets within ${h.disguise.see} m of you, you kill one, or one sees you shoot; then ${h.disguise.cool} s until you can again. Touch it again to drop it`, 'C']);
  if (h.sidearm === 'spistol') out.push(['SILENCED PISTOL', 'a suppressor on your pistol: only terrorists who can see you notice the shot', '']);
  if (h.cloak) out.push(['CLOAK', `touch the glowing button on your left wrist: ${h.cloak.time} s unseen (beyond ${h.cloak.see} m); a dart, slash or kick drops it; recharges in ${h.cloak.recharge} s`, 'C']);
  if (h.lock && !h.sprint) out.push(['NO RUNNING', 'too heavy to run: he only ever walks', '']);
  if (h.sprint) out.push([h.sprint.time >= 5 ? 'RUN' : 'SPRINT', `click the move stick while moving: ${h.sprint.time} s burst`, 'SHIFT']);
  if (h.stop) out.push(['STOP BULLETS', `touch the green button on your left wrist: no bullet touches you for ${h.stop.time} s, then ${h.stop.recharge} s to recharge`, 'V']);
  if (h.fly) out.push(['FLY', `hold B (right controller): up to ${h.fly.time} s, steer with the move stick, hover without it`, 'SPACE']);
  if (h.dart) out.push(['DARTS', `hold one hand's grip: a laser runs along that forearm from the wrist (line up elbow and wrist), a red dot where it lands; that hand's trigger fires (2 to the body or 1 to the head kills). ${h.dart.shots} darts on each arm, then ${h.dart.reload} s for that arm to reload`, 'CLICK']);
  if (h.grab) out.push(['HUMAN SHIELD', 'grip a terrorist by the chest with an empty hand (no trigger): hold him in front of you and his friends shoot him. He breaks loose after 5 s. Let go while swinging: he flies and bowls over every terrorist he hits. Practise on the sparring partner in the dojo ring', 'H']);
  if (h.deathPunch) out.push(['THE SPLITS', `press Y (B for left-handed): you drop into the splits. Your next punch is the DEATH PUNCH (kills outright, sends him flying), and nothing can hurt you for ${h.deathPunch.invuln} s. ${h.deathPunch.cool} s to come back`, 'J']);
  if (h.dance) out.push(['DANCE', `hold your left hand up in the air for ${h.dance.raise} s: the music starts (everyone hears it, the terrorists too: they come looking). Dance - head and both hands moving - and you heal ${h.dance.heal} a second. Stop for ${h.dance.stop} s and the music stops`, '']);
  if (h.runProof) out.push(['UNTOUCHABLE RUNNER', 'bullets and blasts miss you while you run (punches still land)', ''])
  if (h.punch && !h.pair) out.push(h.punch.dmg >= 100 ? ['CLAWS', 'make a fist (grip + trigger) and swing it into a terrorist: one slash kills', 'G']
    : ['PUNCH', 'make a fist (grip + trigger) and swing it into a terrorist: 3 punches drop him', 'G']);
  if (h.kick) out.push(['KICK', 'pull the trigger of the hand without a gun' + (h.punch && h.punch.dmg < 100 ? '; 2 punches then a kick finishes him' : ''), 'F']);
  if (h.bleed) out.push(['WEAKNESS', `once shot you bleed (about ${Math.round(100 / h.bleed.rate)} s to empty); every kill heals ${h.bleed.heal} and stops it`, '']);
  return out.map(r => [r[0], r[1], r[2] === 'KEEP STILL' ? r[2] : '']);
}

export class Abilities {
  constructor(hero = 'jcvd') { this.hero = HEROES[hero] || HEROES.jcvd; this.meter = 1; this.cloakT = 0; this.cloakCharge = 1; this.dartCool = 0; this.sprinting = false; this.kickCool = 0; this.punchCool = { L: 0, R: 0 }; this.combo = null; this.t = 0; this.fuel = 1; this.flying = false; }
  // click: the sprint button was pressed this frame; moving: the move stick is pushed. Returns the speed multiplier.
  sprint(dt, click, moving) {
    const S = this.hero.sprint; if (!S) { this.sprinting = false; return 1; }
    if (click && !this.sprinting && this.meter >= S.minStart && moving) this.sprinting = true;
    else if (click && this.sprinting) this.sprinting = false;
    if (this.sprinting && (!moving || this.meter <= 0)) this.sprinting = false;
    if (this.sprinting) this.meter = Math.max(0, this.meter - dt / S.time);
    else this.meter = Math.min(1, this.meter + dt / S.recharge);
    return this.sprinting ? S.mult : 1;
  }
  // flight: hold = the fly button is held, grounded = standing on something. Returns whether you are flying this frame.
  fly(dt, hold, grounded) {
    const F = this.hero.fly; if (!F) return false;
    if (!hold) this.flyLatch = false;   // after the fuel runs out, take off again only with a fresh press
    if (hold && !this.flying && !this.flyLatch && this.fuel >= F.minStart) this.flying = true;
    if (this.flying && (!hold || this.fuel <= 0)) { if (hold) this.flyLatch = true; this.flying = false; }
    if (this.flying) this.fuel = Math.max(0, this.fuel - dt / F.time);
    else if (grounded) this.fuel = Math.min(1, this.fuel + dt / F.recharge);
    return this.flying;
  }
  // Ethan Prey's disguise: dg = the terrorist model he looks like, null when himself; dgCool: seconds until he can again
  get disguised() { return !!this.dg; }
  toggleDisguise(models) {
    const D = this.hero.disguise; if (!D) return false;
    if (this.dg) { this.breakDisguise(); return false; }
    if ((this.dgCool || 0) > 0 || !models.length) return false;
    this.dg = models[Math.floor(Math.random() * models.length)]; return true;
  }
  breakDisguise() { if (!this.dg) return false; this.dg = null; this.dgCool = this.hero.disguise.cool; return true; }
  tick(dt) {
    this.t += dt; if (this.dgCool > 0) this.dgCool = Math.max(0, this.dgCool - dt); this.kickCool = Math.max(0, this.kickCool - dt); this.stabCool = Math.max(0, (this.stabCool || 0) - dt); this.slashTick(dt); if (this.thermalT > 0) this.thermalT = Math.max(0, this.thermalT - dt); for (const sd of ['L', 'R']) { if (this.dartCools && this.dartCools[sd] > 0) this.dartCools[sd] -= dt; if (this.dartReload && this.dartReload[sd] > 0) { this.dartReload[sd] -= dt; if (this.dartReload[sd] <= 0) { this.dartReload[sd] = 0; this.darts[sd] = this.hero.dart.shots; } } }   // each arm's 4 darts back after its reload
    const C = this.hero.cloak; if (C) { if (this.cloakT > 0) { this.cloakT = Math.max(0, this.cloakT - dt); this.cloakCharge = this.cloakT / C.time; } else this.cloakCharge = Math.min(1, this.cloakCharge + dt / C.recharge); }
    if (this.stopT > 0) { this.stopT = Math.max(0, this.stopT - dt); if (this.stopT === 0) this.stopCool = this.hero.stop.recharge; } else if (this.stopCool > 0) this.stopCool = Math.max(0, this.stopCool - dt);
    for (const k in this.punchCool) this.punchCool[k] = Math.max(0, this.punchCool[k] - dt);
    if (this.combo && this.t - this.combo.t > this.hero.punch.combo) this.combo = null;
  }
  // a fist (side 'L' | 'R') at `fist` moving at `vel` (m/s, world): the terrorist it lands on, or null. Bodies are upright
  // cylinders from 0.8 m to 1.85 m above their feet. Returns { target, dmg, stun, push, combo } and starts that hand's cooldown.
  punch(side, fist, vel, enemies) {
    const P = this.hero.punch, sp = Math.hypot(vel[0], vel[1], vel[2]);
    if (this.punchCool[side] > 0 || sp < P.speed) return null;
    let best = null, bd = Infinity;
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.pos[0] - fist[0], dz = e.pos[2] - fist[2], d = Math.hypot(dx, dz), y = fist[1] - e.pos[1];
      if (d > P.reach || y < 0.8 || y > 1.85) continue;
      if (d > 0.05 && (dx * vel[0] + dz * vel[2]) / (d * sp) < 0.2) continue;   // moving into him, not pulling back
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) return null;
    this.punchCool[side] = P.cool; this.uncloak();
    if (this.combo && this.combo.id === best.id) { this.combo.n++; this.combo.t = this.t; } else this.combo = { id: best.id, n: 1, t: this.t };
    const h = Math.hypot(vel[0], vel[2]) || 1;
    return { target: best, dmg: P.dmg, stun: P.stun, push: [vel[0] / h * P.push, 0, vel[2] / h * P.push], combo: this.combo.n };
  }
  // Predator: cloak on (a full charge needed) or off; any attack drops it
  get cloaked() { return this.cloakT > 0; }
  get stopping() { return this.stopT > 0; }   // Neo's bullet time
  toggleCloak() { const C = this.hero.cloak; if (!C) return false; if (this.cloakT > 0) { this.cloakT = 0; return false; } if (this.cloakCharge < 0.999) return false; this.cloakT = C.time; return true; }
  uncloak() { if (this.cloakT > 0) { this.cloakT = 0; return true; } return false; }
  // a dart (when cooled down); returns true when one flies
  // a dart from one arm's wrist cannon (side 'L' / 'R'; desktop: 'R'); 4 an arm, then that arm reloads
  dart(side = 'R') {
    const D = this.hero.dart; if (!D) return false; this.darts = this.darts || {}; this.dartReload = this.dartReload || {}; this.dartCools = this.dartCools || {};
    if ((this.dartCools[side] || 0) > 0 || (this.dartReload[side] || 0) > 0) return false;
    this.dartCools[side] = D.cool; this.uncloak();
    if (D.shots) { this.darts[side] = (this.darts[side] ?? D.shots) - 1; if (this.darts[side] <= 0) { this.dartReload[side] = D.reload; this.darts[side] = 0; } }
    return true;
  }
  dartsLeftOn(side) { const D = this.hero.dart; if (!D || !D.shots) return Infinity; return (this.dartReload && this.dartReload[side] > 0) ? 0 : (this.darts && this.darts[side] !== undefined ? this.darts[side] : D.shots); }
  reloadOn(side) { return (this.dartReload && this.dartReload[side]) || 0; }
  // Rambo's knife: the blade tip moving into a terrorist's body kills him in one stab. Same rules as a punch, from the tip, and
  // anywhere from the thigh to the head. Silent (no shot for the others to hear).
  stab(tip, vel, enemies) {
    const K = this.hero.knife, sp = Math.hypot(vel[0], vel[1], vel[2]);
    if (!K || this.stabCool > 0 || sp < K.speed) return null;
    let best = null, bd = Infinity;
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.pos[0] - tip[0], dz = e.pos[2] - tip[2], d = Math.hypot(dx, dz), y = tip[1] - e.pos[1];
      if (d > K.reach || y < 0.5 || y > 1.9) continue;
      if (d > 0.05 && (dx * vel[0] + dz * vel[2]) / (d * sp) < 0.1 && vel[1] > -K.speed) continue;   // moving into him, or stabbing down
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) return null;
    this.stabCool = K.cool;
    return { target: best, dmg: K.dmg, stun: 0, push: [0, 0, 0], combo: 0 };
  }
  // West Pipes' sword: points along the edge (world), each with its velocity; an edge point moving at least `speed` m/s inside a
  // terrorist's body (within `reach` of his middle, thigh to head) cuts him. Every terrorist cut gets `cool` s before the same swing
  // (or the next) can cut him again, so one pass through him is one slash. Returns the cuts: [{ target, dmg, stun, push, combo }]
  slash(pts, vels, enemies) {
    const S = this.hero.sword, out = []; if (!S) return out;
    this.slashCools = this.slashCools || new Map();
    for (const e of enemies) {
      if (!e.alive || (this.slashCools.get(e.id) || 0) > 0) continue;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], v = vels[i], sp = Math.hypot(v[0], v[1], v[2]); if (sp < S.speed) continue;
        const d = Math.hypot(e.pos[0] - p[0], e.pos[2] - p[2]), y = p[1] - e.pos[1];
        if (d > S.reach || y < 0.35 || y > 1.95) continue;
        this.slashCools.set(e.id, S.cool); out.push({ target: e, dmg: S.dmg, stun: 0.3, push: [v[0] / sp * 0.15, 0, v[2] / sp * 0.15], combo: 0 }); break;
      }
    }
    return out;
  }
  slashTick(dt) { if (this.slashCools) for (const [k, v] of this.slashCools) { if (v - dt <= 0) this.slashCools.delete(k); else this.slashCools.set(k, v - dt); } }
  // the terrorist a kick from `at` facing `yaw` (0 = -z) lands on, or null. enemies: [{ id, pos, alive }]
  kickTarget(at, yaw, enemies) {
    const K = this.hero.kick; if (!K) return null; const fx = -Math.sin(yaw), fz = -Math.cos(yaw); let best = null, bd = Infinity;
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.pos[0] - at[0], dz = e.pos[2] - at[2], d = Math.hypot(dx, dz), dy = Math.abs(e.pos[1] - at[1]);
      if (d > K.range || dy > 1.2) continue;
      if (d > 0.3 && (dx * fx + dz * fz) / d < K.cone) continue;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  // try a kick: returns { target, dmg, stun, push:[x,0,z] } or { target: null } for a whiff, or null while it is cooling down
  kick(at, yaw, enemies) {
    if (this.kickCool > 0 || !this.hero.kick) return null;
    const K = this.hero.kick; this.kickCool = K.cool;
    const t = this.kickTarget(at, yaw, enemies); if (!t) return { target: null }; this.uncloak();
    const dx = t.pos[0] - at[0], dz = t.pos[2] - at[2], d = Math.hypot(dx, dz) || 1;
    const finish = !!(this.combo && this.combo.id === t.id && this.combo.n >= 2); this.combo = null;   // two punches, then the kick
    return { target: t, dmg: finish ? 999 : K.dmg, stun: K.stun, push: [dx / d * K.push, 0, dz / d * K.push], finish };
  }
  // wrist panel line
  label() {
    const n = Math.round(this.meter * 6), bar = '#'.repeat(n) + '-'.repeat(6 - n);
    const fly = this.hero.fly ? '  FLY ' + '#'.repeat(Math.round(this.fuel * 4)) + '-'.repeat(4 - Math.round(this.fuel * 4)) : '';
    const ck = this.hero.cloak ? '  CLOAK ' + (this.cloakT > 0 ? 'ON ' + Math.ceil(this.cloakT) + 'S' : this.cloakCharge < 0.999 ? 'IN ' + Math.ceil((1 - this.cloakCharge) * this.hero.cloak.recharge) + 'S' : 'READY') : '';   // on: seconds left; charging: seconds to ready
    const arm = sd => this.reloadOn(sd) > 0 ? Math.ceil(this.reloadOn(sd)) + 'S' : String(this.dartsLeftOn(sd));
    const dt_ = this.hero.dart && this.hero.dart.shots ? `  DARTS L${arm('L')} R${arm('R')}` : '';
    const st = this.hero.stop ? '  STOP ' + (this.stopT > 0 ? 'ON ' + Math.ceil(this.stopT) + 'S' : this.stopCool > 0 ? 'IN ' + Math.ceil(this.stopCool) + 'S' : 'READY') : '';
    const dg = this.hero.disguise ? '  DISGUISE ' + (this.dg ? 'ON' : this.dgCool > 0 ? 'IN ' + Math.ceil(this.dgCool) + 'S' : 'READY') : '';
    const th = this.hero.thermal ? (this.thermalT > 0 ? '  HEAT ' + Math.ceil(this.thermalT) + 'S' : '') : '';
    return `${this.hero.sprint ? 'RUN ' + bar + '  ' : ''}${this.hero.kick === null ? '' : 'KICK ' + (this.kickCool > 0 ? '..' : 'OK')}${fly}${ck}${dg}${dt_}${th}${st}`;
  }
  // the cool-down strip at the top of your view: [{ label, icon, color, frac 0..1, state ready | wait | on }]
  bars(power = null) {
    const H = this.hero, out = [];
    if (H.sprint) out.push({ label: 'RUN', icon: 'run', color: '#ffe23a', frac: this.meter, state: this.sprinting ? 'on' : this.meter < 0.999 ? 'wait' : 'ready' });
    if (H.fly) out.push({ label: 'FLY', icon: 'fly', color: '#8fc4ff', frac: this.fuel, state: this.flying ? 'on' : this.fuel < 0.999 ? 'wait' : 'ready' });
    if (H.dart && H.dart.shots) for (const sd of ['L', 'R']) { const rl = this.reloadOn(sd); out.push({ label: 'DART ' + sd, icon: 'dart' + sd, color: sd === 'L' ? '#ff3f3f' : '#ff5fc8', frac: rl > 0 ? 1 - rl / H.dart.reload : this.dartsLeftOn(sd) / H.dart.shots, state: rl > 0 ? 'wait' : 'ready' }); }
    if (H.cloak) out.push({ label: 'CLOAK', icon: 'cloak', color: '#3fe0ff', frac: this.cloakT > 0 ? this.cloakT / H.cloak.time : this.cloakCharge, state: this.cloakT > 0 ? 'on' : this.cloakCharge < 0.999 ? 'wait' : 'ready' });
    if (H.disguise) out.push({ label: 'DISGUISE', icon: 'mask', color: '#ff4fd8', frac: this.dg ? 1 : 1 - (this.dgCool || 0) / H.disguise.cool, state: this.dg ? 'on' : this.dgCool > 0 ? 'wait' : 'ready' });
    if (H.thermal) out.push({ label: 'HEAT', icon: 'heat', color: '#ff9420', frac: this.thermalT > 0 ? this.thermalT / H.thermal.time : 1, state: this.thermalT > 0 ? 'on' : 'ready' });
    if (H.stop) out.push({ label: 'STOP', icon: 'stop', color: '#2bff9a', frac: this.stopT > 0 ? this.stopT / H.stop.time : 1 - (this.stopCool || 0) / H.stop.recharge, state: this.stopT > 0 ? 'on' : this.stopCool > 0 ? 'wait' : 'ready' });
    if (H.power && power !== null && power !== undefined) out.push({ label: 'POWER', icon: 'power', color: '#3dff6e', frac: Math.min(1, power / H.power.time), state: power < 30 ? 'wait' : 'on' });   // (charging in the sun: game.js)
    return out;
  }
  // the same as wrist lines: moving abilities, then the ones with cool-downs (only lines with something on them)
  labelLines() { const L = this.label(), i = L.search(/  (CLOAK|DISGUISE|DARTS|HEAT|STOP)/); return i > 0 ? [L.slice(0, i), L.slice(i + 2)] : [L];
  }
}
