// CHAOS FOUNDRY — TntChain and explosions.
// A TNT crate lights on click, on lava contact, or from a neighbour's blast.
// The blast throws every nearby point, snaps links inside its core, lights
// gunpowder and other TNT, and reports the event so the renderer can flash,
// shake and throw fire. Chain reactions are the game's loudest toy.

import { TUNING, POWDER } from './config.js';

export class Explosives {
  constructor(phys, powder, fx) {
    this.phys = phys;
    this.powder = powder;
    this.fx = fx; // {burst(x,y,opts), shake(amount), onBoom(x,y)}
  }

  // Light every TNT whose centre is near (x, y).
  lightNear(x, y, radius = 46) {
    for (const b of this.phys.bodies) {
      if (b.kind !== 'tnt' || b.fuse >= 0) continue;
      const c = this.phys.bodyCenter(b);
      if (Math.hypot(c.x - x, c.y - y) < radius) b.fuse = 36;
    }
  }

  step() {
    const { phys, powder } = this;
    // Lava lights TNT and gunpowder cells.
    for (const b of [...phys.bodies]) {
      if (b.kind !== 'tnt' || b.fuse >= 0) continue;
      const c = phys.bodyCenter(b);
      if (powder.near(c.x, c.y, POWDER.LAVA, 2)) b.fuse = 30;
    }
    for (const ev of powder.events) {
      if (ev.type === 'ignite') this.detonate(ev.x, ev.y, 70, 9);
    }
    // Fuse countdown.
    for (const b of [...phys.bodies]) {
      if (b.kind !== 'tnt' || b.fuse < 0) continue;
      b.fuse--;
      if (b.fuse === 24 || b.fuse === 12) this.fx.burst(this.phys.bodyCenter(b).x, this.phys.bodyCenter(b).y - 18, { n: 3, color: '#ffb347', speed: 1.2, life: 22 });
      if (b.fuse <= 0) {
        const c = phys.bodyCenter(b);
        this.detonate(c.x, c.y, TUNING.explosionRadius, 26);
        phys.eraseAt(c.x, c.y, 30);
      }
    }
  }

  detonate(x, y, radius, power) {
    const { phys, powder } = this;
    phys.impulseAt(x, y, radius, power);
    // Snap links whose midpoint is inside the hot core.
    for (let i = phys.links.length - 1; i >= 0; i--) {
      const l = phys.links[i];
      const a = phys.points[l.a], b = phys.points[l.b];
      if (!a || !b) continue;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius * 0.55) {
        phys.events.push({ type: 'break', x: mx, y: my, body: l.body });
        phys.links.splice(i, 1);
      }
    }
    // Gunpowder cells in the blast turn into fire.
    const cell = powder.cell;
    const r = Math.ceil(radius / cell);
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        if (powder.get(cx + dx, cy + dy) === POWDER.GUNPOWDER) powder.set(cx + dx, cy + dy, POWDER.EMPTY);
      }
    }
    this.fx.burst(x, y, { n: 46, color: '#ff7a1a', speed: 7, life: 40, size: 5 });
    this.fx.burst(x, y, { n: 26, color: '#ffd166', speed: 4, life: 30, size: 4 });
    this.fx.burst(x, y, { n: 18, color: '#5c6470', speed: 2.5, life: 60, size: 6 });
    this.fx.shake(TUNING.breakShake + 6);
    this.fx.onBoom(x, y);
    // Chain: light TNT caught in the blast.
    this.lightNear(x, y, radius * 0.8);
  }
}
