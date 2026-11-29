// CHAOS FOUNDRY — ForceFields: magnets, black holes, fans, portals and
// spring pads. Gadgets are fixed points in the world; each tick they push,
// pull, spin or teleport the points (and powder) around them. The black
// hole is the screenshot's "wow, never seen that" gadget.

import { POWDER } from './config.js';

export class ForceFields {
  constructor(phys, powder, fx) {
    this.phys = phys;
    this.powder = powder;
    this.fx = fx;
    this.magnets = []; // {x,y,r}
    this.holes = []; // {x,y,r}
    this.fans = []; // {x,y,dir,angle}
    this.portals = []; // {ax,ay,bx,by,r} — one pair per placement, newest two
    this.springs = []; // {x,y,w}
    this.portalCooldown = new Map();
  }

  addMagnet(x, y) { this.magnets.push({ x, y, r: 170 }); }
  addHole(x, y) { this.holes.push({ x, y, r: 260 }); }
  addFan(x, y, dir = 1) { this.fans.push({ x, y, dir, angle: dir > 0 ? 0 : Math.PI }); }
  addSpring(x, y) { this.springs.push({ x, y, w: 90 }); }
  addPortal(x, y) {
    const last = this.portals[this.portals.length - 1];
    if (last && last.bx === null) { last.bx = x; last.by = y; }
    else this.portals.push({ ax: x, ay: y, bx: null, by: null, r: 26 });
  }

  clear() {
    this.magnets = []; this.holes = []; this.fans = [];
    this.portals = []; this.springs = [];
  }

  step(frame) {
    const { phys, powder } = this;
    for (const m of this.magnets) {
      for (const p of phys.points) {
        if (p.fixed || p.inv === 0 || p.mat !== 'metal') continue;
        const dx = m.x - p.x, dy = m.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < m.r && d > 12) {
          const f = (1 - d / m.r) * 0.9;
          p.px -= (dx / d) * f; p.py -= (dy / d) * f;
        }
      }
    }
    for (const h of this.holes) {
      for (const p of phys.points) {
        if (p.fixed || p.inv === 0) continue;
        const dx = h.x - p.x, dy = h.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < h.r) {
          const pull = (1 - d / h.r) * 1.6 + 0.25;
          const swirl = 0.55;
          p.px -= (dx / d) * pull + (-dy / d) * swirl;
          p.py -= (dy / d) * pull + (dx / d) * swirl;
          if (d < 16) { p.x = h.x; p.y = h.y; p.px = p.x; p.py = p.y; }
        }
      }
      // The hole drinks powder too.
      const cell = powder.cell;
      const cx = Math.floor(h.x / cell), cy = Math.floor(h.y / cell);
      const rr = Math.ceil(60 / cell);
      for (let dy = -rr; dy <= rr; dy++) {
        for (let dx = -rr; dx <= rr; dx++) {
          if (dx * dx + dy * dy > rr * rr) continue;
          const t = powder.get(cx + dx, cy + dy);
          if (t !== POWDER.EMPTY && t !== POWDER.STONE && Math.random() < 0.3) {
            powder.set(cx + dx, cy + dy, POWDER.EMPTY);
            if (Math.random() < 0.05) this.fx.burst(h.x, h.y, { n: 1, color: '#c77dff', speed: 1, life: 18, size: 3 });
          }
        }
      }
    }
    for (const f of this.fans) {
      for (const p of phys.points) {
        if (p.fixed || p.inv === 0) continue;
        const dx = p.x - f.x, dy = p.y - f.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 240 && Math.abs(dy) < 70 && ((f.dir > 0 && dx > 0) || (f.dir < 0 && dx < 0))) {
          p.px -= f.dir * (1 - d / 240) * 1.4;
        }
      }
      if (frame % 6 === 0) this.fx.burst(f.x + f.dir * 30, f.y, { n: 1, color: '#7fd4ff', speed: 0.8, life: 26, size: 2 });
    }
    for (const s of this.springs) {
      for (const p of phys.points) {
        if (p.fixed || p.inv === 0) continue;
        if (Math.abs(p.x - s.x) < s.w / 2 && p.y > s.y - 6 && p.y < s.y + 26 && (p.y - p.py) > -1) {
          p.py = p.y + 16;
          this.fx.burst(p.x, s.y, { n: 4, color: '#2ee6a8', speed: 1.5, life: 20, size: 3 });
        }
      }
    }
    for (const portal of this.portals) {
      if (portal.bx === null) continue;
      for (const p of phys.points) {
        if (p.fixed || p.inv === 0) continue;
        const cool = this.portalCooldown.get(p) || 0;
        if (frame < cool) continue;
        const dA = Math.hypot(p.x - portal.ax, p.y - portal.ay);
        const dB = Math.hypot(p.x - portal.bx, p.y - portal.by);
        const vx = p.x - p.px, vy = p.y - p.py;
        if (dA < portal.r && vx * vx + vy * vy > 0.2) {
          p.px = portal.bx - vx; p.py = portal.by - vy;
          p.x = portal.bx; p.y = portal.by;
          this.portalCooldown.set(p, frame + 30);
          this.fx.burst(portal.bx, portal.by, { n: 8, color: '#38f2d6', speed: 2, life: 22, size: 3 });
        } else if (dB < portal.r && vx * vx + vy * vy > 0.2) {
          p.px = portal.ax - vx; p.py = portal.ay - vy;
          p.x = portal.ax; p.y = portal.ay;
          this.portalCooldown.set(p, frame + 30);
          this.fx.burst(portal.ax, portal.ay, { n: 8, color: '#38f2d6', speed: 2, life: 22, size: 3 });
        }
      }
    }
  }
}
