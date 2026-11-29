// CHAOS FOUNDRY — ChallengeManager: goals beyond free play.
// Three starred challenges, each with a staged scene, a live check and a
// banner when it clears. A sandbox with a goal beats a sandbox without one,
// and the banner is the screenshot that proves the game has structure.

import { CHALLENGES } from './config.js';

export class ChallengeManager {
  constructor(game) {
    this.game = game;
    this.list = CHALLENGES;
    this.active = null; // {id, name, goal, stars, state, progress}
    this.target = null; // {x,y,w,h} green zone, or {x,y,r} ring
    this.completed = new Set();
  }

  start(id) {
    const def = this.list.find((c) => c.id === id);
    if (!def) return;
    this.active = { ...def, state: 'playing', progress: 0 };
    this.game.buildChallengeScene(id);
    this.game.banner(`${def.name}`, def.goal, 4200);
  }

  stop() { this.active = null; this.target = null; }

  update() {
    if (!this.active || this.active.state !== 'playing') return;
    const { game } = this;
    const a = this.active;
    if (a.id === 'tower') {
      // Win: the tower's flag crate rests inside the green zone.
      const flag = game.phys.bodies.find((b) => b.label === 'Flag');
      if (flag) {
        const c = game.phys.bodyCenter(flag);
        const t = this.target;
        if (t && c.x > t.x && c.x < t.x + t.w && c.y > t.y && c.y < t.y + t.h) {
          a.progress = Math.min(1, a.progress + 0.02);
          if (a.progress >= 1) this.complete();
        } else a.progress = Math.max(0, a.progress - 0.005);
      }
    } else if (a.id === 'bridge') {
      const ball = game.phys.bodies.find((b) => b.label === 'Roller');
      const t = this.target;
      if (ball && t) {
        const c = game.phys.bodyCenter(ball);
        if (c.x > t.x && c.x < t.x + t.w && c.y > t.y && c.y < t.y + t.h) this.complete();
      }
    } else if (a.id === 'target') {
      const ball = game.phys.bodies.find((b) => b.label === 'Shot');
      const t = this.target;
      if (ball && t) {
        const c = game.phys.bodyCenter(ball);
        if (Math.hypot(c.x - t.x, c.y - t.y) < t.r) this.complete();
      }
    }
  }

  complete() {
    const a = this.active;
    a.state = 'done';
    this.completed.add(a.id);
    const bonus = 5000 + a.stars * 1000;
    this.game.addScore(bonus, 'CHALLENGE CLEAR');
    this.game.banner(`${a.name} — CLEAR!`, `+${bonus.toLocaleString()} pts · ${this.completed.size}/3 challenges done`, 6000);
    this.game.sfx.fanfare();
    this.game.onChallengeComplete(a.id);
  }
}
