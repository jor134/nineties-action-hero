// The one component the scene needs: put it on any object and point it at the player rig.
// Everything else (levels, characters, weapons, UI, co-op) is built in code by js/game/game.js.
import { Component, Property } from '@wonderlandengine/api';
import { Game } from '../game/game.js';

export class NahGame extends Component {
  static TypeName = 'nah-game';
  static Properties = {
    player: Property.object(),        // tracking-space root: moved by locomotion, eyes and hands are its children
    nonVrCamera: Property.object(),   // desktop camera (child of player)
    leftHand: Property.object(),
    rightHand: Property.object(),
  };
  start() {
    const find = n => (this.engine.scene.findByName(n, true) || [])[0] || null;
    const rig = { player: this.player || find('Player'), cam: this.nonVrCamera || find('NonVrCamera'), left: this.leftHand || find('LeftHand'), right: this.rightHand || find('RightHand') };
    if (!rig.player) { console.error('nah-game: no Player object in the scene'); return; }
    // the desktop camera is moved by the game; switch off template look/move components if they are there
    for (const o of [rig.player, rig.cam]) if (o) for (const c of o.getComponents()) if (['mouse-look', 'wasd-controls', 'player-height'].includes(c.type)) c.active = false;
    this.game = new Game(this.engine, rig);
    if (typeof window !== 'undefined') window.NAH = this.game;   // handy in the browser console
    this.game.boot().catch(e => console.error('boot failed', e));
  }
  update(dt) { if (this.game) { try { this.game.tick(Math.min(dt, 0.05)); } catch (e) { if (!this.err) { this.err = true; console.error(e); } } } }
}
